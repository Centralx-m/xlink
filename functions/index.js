// ============================================================
// functions/index.js
// Firebase Cloud Functions - TCHAT by TAAGC
// ============================================================

const functions = require('firebase-functions');
const admin = require('firebase-admin');
const { Timestamp } = require('firebase-admin/firestore');
const crypto = require('crypto');

// ─── Initialize ───
admin.initializeApp();
const db = admin.firestore();
const messaging = admin.messaging();

// ─── Constants ───
const MAX_MESSAGES_PER_CHAT = 10000;
const MESSAGE_RETENTION_DAYS = 365;
const TYPING_TIMEOUT = 5000;

// ═══════════════════════════════════════════════════════════
// 1. MESSAGE HANDLING
// ═══════════════════════════════════════════════════════════

// ─── On New Message ───
exports.onNewMessage = functions.firestore
    .document('messages/{messageId}')
    .onCreate(async (snap, context) => {
        const message = snap.data();
        const { chatId, senderId, content, type } = message;

        try {
            // 1. Update chat's last message
            await db.collection('chats').doc(chatId).update({
                lastMessage: {
                    content: content || '[Media]',
                    senderId: senderId,
                    createdAt: Timestamp.now()
                },
                updatedAt: Timestamp.now()
            });

            // 2. Increment unread count for all participants except sender
            const chat = await db.collection('chats').doc(chatId).get();
            const participants = chat.data().participants || [];
            
            const unreadUpdates = {};
            participants.forEach(uid => {
                if (uid !== senderId) {
                    unreadUpdates[`unreadCount.${uid}`] = admin.firestore.FieldValue.increment(1);
                }
            });
            
            await db.collection('chats').doc(chatId).update(unreadUpdates);

            // 3. Send push notifications to offline users
            await sendPushNotifications(chatId, message, participants, senderId);

            // 4. Auto-delete old messages (keep last 10000)
            await cleanupOldMessages(chatId);

            // 5. Update user's last activity
            await db.collection('users').doc(senderId).update({
                lastSeen: Timestamp.now(),
                online: true
            });

            console.log(`✅ Message ${snap.id} processed`);

        } catch (error) {
            console.error('❌ Error processing message:', error);
        }
    });

// ─── Send Push Notifications ───
async function sendPushNotifications(chatId, message, participants, senderId) {
    try {
        // Get sender info
        const senderDoc = await db.collection('users').doc(senderId).get();
        const senderName = senderDoc.data()?.displayName || 'Someone';

        // Get chat info
        const chatDoc = await db.collection('chats').doc(chatId).get();
        const chatName = chatDoc.data()?.groupName || 'Chat';

        // Get FCM tokens for all participants except sender
        const tokens = [];
        for (const uid of participants) {
            if (uid === senderId) continue;
            const userDoc = await db.collection('users').doc(uid).get();
            const token = userDoc.data()?.fcmToken;
            if (token) {
                tokens.push(token);
            }
        }

        if (tokens.length === 0) return;

        // Prepare notification
        const notification = {
            title: chatName,
            body: `${senderName}: ${message.content || '📎 Media'}`,
            data: {
                chatId: chatId,
                messageId: message.id || 'new',
                senderId: senderId,
                type: message.type || 'text',
                clickAction: 'FLUTTER_NOTIFICATION_CLICK'
            },
            android: {
                priority: 'high',
                notification: {
                    sound: 'default',
                    channelId: 'tchat_messages'
                }
            },
            apns: {
                payload: {
                    aps: {
                        sound: 'default'
                    }
                }
            }
        };

        // Send to all tokens
        const response = await messaging.sendEachForMulticast({
            tokens: tokens,
            ...notification
        });

        console.log(`📨 Push notifications sent: ${response.successCount} successful`);

        // Handle invalid tokens
        const invalidTokens = [];
        response.responses.forEach((resp, idx) => {
            if (!resp.success) {
                invalidTokens.push(tokens[idx]);
            }
        });

        // Remove invalid tokens from database
        for (const token of invalidTokens) {
            await removeInvalidToken(token);
        }

    } catch (error) {
        console.error('❌ Push notification error:', error);
    }
}

// ─── Remove Invalid Token ───
async function removeInvalidToken(token) {
    try {
        const usersSnapshot = await db.collection('users')
            .where('fcmToken', '==', token)
            .get();
        
        for (const doc of usersSnapshot.docs) {
            await doc.ref.update({
                fcmToken: admin.firestore.FieldValue.delete()
            });
        }
        console.log('🗑️ Invalid token removed');
    } catch (error) {
        console.error('❌ Error removing token:', error);
    }
}

// ─── Cleanup Old Messages ───
async function cleanupOldMessages(chatId) {
    try {
        const messagesRef = db.collection('messages')
            .where('chatId', '==', chatId)
            .orderBy('createdAt', 'desc');
        
        const snapshot = await messagesRef.get();
        const count = snapshot.size;

        // Keep only the last MAX_MESSAGES_PER_CHAT messages
        if (count > MAX_MESSAGES_PER_CHAT) {
            const toDelete = count - MAX_MESSAGES_PER_CHAT;
            let deleted = 0;
            
            // Get oldest messages to delete
            const oldestMessages = await db.collection('messages')
                .where('chatId', '==', chatId)
                .orderBy('createdAt', 'asc')
                .limit(toDelete)
                .get();

            const batch = db.batch();
            oldestMessages.forEach(doc => {
                batch.delete(doc.ref);
                deleted++;
            });
            
            await batch.commit();
            console.log(`🧹 Cleaned up ${deleted} old messages from chat ${chatId}`);
        }

        // Also delete messages older than MESSAGE_RETENTION_DAYS
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - MESSAGE_RETENTION_DAYS);
        
        const oldMessages = await db.collection('messages')
            .where('chatId', '==', chatId)
            .where('createdAt', '<', cutoffDate)
            .limit(500)
            .get();

        const batch2 = db.batch();
        oldMessages.forEach(doc => {
            batch2.delete(doc.ref);
        });
        await batch2.commit();

    } catch (error) {
        console.error('❌ Cleanup error:', error);
    }
}

// ═══════════════════════════════════════════════════════════
// 2. TYPING INDICATORS
// ═══════════════════════════════════════════════════════════

// ─── Typing Status ───
exports.onTypingUpdate = functions.firestore
    .document('typingIndicators/{chatId}')
    .onWrite(async (change, context) => {
        const chatId = context.params.chatId;
        const newData = change.after.data();
        const oldData = change.before.data();

        if (!newData) return;

        const { userId, isTyping } = newData;

        // If typing, set a TTL to auto-clear after 5 seconds
        if (isTyping) {
            await change.after.ref.set({
                isTyping: true,
                userId: userId,
                updatedAt: Timestamp.now(),
                ttl: Timestamp.now().toMillis() + TYPING_TIMEOUT
            }, { merge: true });
        }

        // Notify other participants
        const chat = await db.collection('chats').doc(chatId).get();
        const participants = chat.data()?.participants || [];

        for (const uid of participants) {
            if (uid !== userId) {
                await db.collection('users').doc(uid).collection('typing').doc(chatId).set({
                    isTyping: isTyping,
                    userId: userId,
                    updatedAt: Timestamp.now()
                });
            }
        }
    });

// ─── Auto-clear Typing ───
exports.clearTypingStatus = functions.pubsub
    .schedule('every 5 seconds')
    .onRun(async (context) => {
        const now = Date.now();
        const expired = await db.collection('typingIndicators')
            .where('ttl', '<', now)
            .get();

        const batch = db.batch();
        expired.forEach(doc => {
            batch.delete(doc.ref);
        });
        await batch.commit();
    });

// ═══════════════════════════════════════════════════════════
// 3. USER PRESENCE
// ═══════════════════════════════════════════════════════════

// ─── User Online Status ───
exports.onUserStatusChange = functions.firestore
    .document('users/{userId}')
    .onUpdate(async (change, context) => {
        const userId = context.params.userId;
        const newData = change.after.data();
        const oldData = change.before.data();

        if (newData.online === oldData.online) return;

        // Update last seen
        await change.after.ref.update({
            lastSeen: Timestamp.now()
        });

        // Notify friends
        const friends = newData.contacts || [];
        for (const friendId of friends) {
            await db.collection('users').doc(friendId).collection('presence').doc(userId).set({
                online: newData.online,
                lastSeen: Timestamp.now()
            });
        }
    });

// ─── Auto-offline on Disconnect ───
exports.setUserOffline = functions.https.onCall(async (data, context) => {
    const uid = context.auth?.uid;
    if (!uid) throw new functions.https.HttpsError('unauthenticated', 'User not authenticated');

    await db.collection('users').doc(uid).update({
        online: false,
        lastSeen: Timestamp.now()
    });

    return { success: true };
});

// ═══════════════════════════════════════════════════════════
// 4. GROUP MANAGEMENT
// ═══════════════════════════════════════════════════════════

// ─── Create Group ───
exports.createGroup = functions.https.onCall(async (data, context) => {
    const uid = context.auth?.uid;
    if (!uid) throw new functions.https.HttpsError('unauthenticated', 'User not authenticated');

    const { name, members, icon, description } = data;

    if (!name || !members || members.length === 0) {
        throw new functions.https.HttpsError('invalid-argument', 'Name and members required');
    }

    try {
        // Create chat document
        const chatRef = await db.collection('chats').add({
            type: 'group',
            groupName: name,
            groupIcon: icon || '👥',
            groupDescription: description || '',
            participants: [uid, ...members],
            admins: [uid],
            members: [uid, ...members],
            createdAt: Timestamp.now(),
            updatedAt: Timestamp.now(),
            lastMessage: {
                content: 'Group created',
                senderId: uid,
                createdAt: Timestamp.now()
            },
            unreadCount: {}
        });

        // Add group to each member's chat list
        for (const memberId of [uid, ...members]) {
            await db.collection('users').doc(memberId).update({
                chats: admin.firestore.FieldValue.arrayUnion(chatRef.id)
            });
        }

        // Send notification to members
        const senderDoc = await db.collection('users').doc(uid).get();
        const senderName = senderDoc.data()?.displayName || 'Someone';

        for (const memberId of members) {
            await db.collection('users').doc(memberId).collection('notifications').add({
                type: 'group_invite',
                title: `${senderName} added you to ${name}`,
                body: `You've been added to the group "${name}"`,
                chatId: chatRef.id,
                senderId: uid,
                read: false,
                createdAt: Timestamp.now()
            });
        }

        return { success: true, chatId: chatRef.id };

    } catch (error) {
        console.error('❌ Create group error:', error);
        throw new functions.https.HttpsError('internal', 'Failed to create group');
    }
});

// ─── Add Group Member ───
exports.addGroupMember = functions.https.onCall(async (data, context) => {
    const uid = context.auth?.uid;
    if (!uid) throw new functions.https.HttpsError('unauthenticated', 'User not authenticated');

    const { chatId, memberId } = data;

    if (!chatId || !memberId) {
        throw new functions.https.HttpsError('invalid-argument', 'Chat ID and member ID required');
    }

    try {
        const chatRef = db.collection('chats').doc(chatId);
        const chat = await chatRef.get();

        if (!chat.exists) {
            throw new functions.https.HttpsError('not-found', 'Chat not found');
        }

        const chatData = chat.data();
        
        // Check if user is admin
        if (!chatData.admins?.includes(uid)) {
            throw new functions.https.HttpsError('permission-denied', 'Only admins can add members');
        }

        // Check if member already in group
        if (chatData.members?.includes(memberId)) {
            throw new functions.https.HttpsError('already-exists', 'Member already in group');
        }

        // Add member
        await chatRef.update({
            members: admin.firestore.FieldValue.arrayUnion(memberId),
            participants: admin.firestore.FieldValue.arrayUnion(memberId)
        });

        // Add chat to member's list
        await db.collection('users').doc(memberId).update({
            chats: admin.firestore.FieldValue.arrayUnion(chatId)
        });

        // Send notification
        const senderDoc = await db.collection('users').doc(uid).get();
        const senderName = senderDoc.data()?.displayName || 'Someone';
        const groupName = chatData.groupName || 'Group';

        await db.collection('users').doc(memberId).collection('notifications').add({
            type: 'group_invite',
            title: `${senderName} added you to ${groupName}`,
            body: `You've been added to the group "${groupName}"`,
            chatId: chatId,
            senderId: uid,
            read: false,
            createdAt: Timestamp.now()
        });

        return { success: true };

    } catch (error) {
        console.error('❌ Add member error:', error);
        throw new functions.https.HttpsError('internal', 'Failed to add member');
    }
});

// ─── Remove Group Member ───
exports.removeGroupMember = functions.https.onCall(async (data, context) => {
    const uid = context.auth?.uid;
    if (!uid) throw new functions.https.HttpsError('unauthenticated', 'User not authenticated');

    const { chatId, memberId } = data;

    if (!chatId || !memberId) {
        throw new functions.https.HttpsError('invalid-argument', 'Chat ID and member ID required');
    }

    try {
        const chatRef = db.collection('chats').doc(chatId);
        const chat = await chatRef.get();

        if (!chat.exists) {
            throw new functions.https.HttpsError('not-found', 'Chat not found');
        }

        const chatData = chat.data();
        
        // Check if user is admin or self-removal
        if (!chatData.admins?.includes(uid) && uid !== memberId) {
            throw new functions.https.HttpsError('permission-denied', 'Only admins can remove members');
        }

        // Cannot remove the last admin
        if (chatData.admins?.includes(memberId) && chatData.admins?.length === 1) {
            throw new functions.https.HttpsError('invalid-argument', 'Cannot remove the last admin');
        }

        // Remove member
        await chatRef.update({
            members: admin.firestore.FieldValue.arrayRemove(memberId),
            participants: admin.firestore.FieldValue.arrayRemove(memberId)
        });

        // Remove chat from member's list
        await db.collection('users').doc(memberId).update({
            chats: admin.firestore.FieldValue.arrayRemove(chatId)
        });

        return { success: true };

    } catch (error) {
        console.error('❌ Remove member error:', error);
        throw new functions.https.HttpsError('internal', 'Failed to remove member');
    }
});

// ═══════════════════════════════════════════════════════════
// 5. CALL HANDLING (WebRTC Signaling)
// ═══════════════════════════════════════════════════════════

// ─── Initiate Call ───
exports.initiateCall = functions.https.onCall(async (data, context) => {
    const uid = context.auth?.uid;
    if (!uid) throw new functions.https.HttpsError('unauthenticated', 'User not authenticated');

    const { calleeId, callType, offer } = data;

    if (!calleeId || !offer) {
        throw new functions.https.HttpsError('invalid-argument', 'Callee ID and offer required');
    }

    try {
        // Create call document
        const callRef = await db.collection('calls').add({
            callerId: uid,
            calleeId: calleeId,
            callType: callType || 'video',
            offer: offer,
            status: 'ringing',
            createdAt: Timestamp.now(),
            updatedAt: Timestamp.now()
        });

        // Notify callee
        const callerDoc = await db.collection('users').doc(uid).get();
        const callerName = callerDoc.data()?.displayName || 'Someone';

        await db.collection('users').doc(calleeId).collection('notifications').add({
            type: 'call_incoming',
            title: `${callerName} is calling you`,
            body: `${callType || 'Video'} call incoming...`,
            callId: callRef.id,
            callerId: uid,
            callType: callType || 'video',
            offer: offer,
            read: false,
            createdAt: Timestamp.now()
        });

        return { success: true, callId: callRef.id };

    } catch (error) {
        console.error('❌ Initiate call error:', error);
        throw new functions.https.HttpsError('internal', 'Failed to initiate call');
    }
});

// ─── Answer Call ───
exports.answerCall = functions.https.onCall(async (data, context) => {
    const uid = context.auth?.uid;
    if (!uid) throw new functions.https.HttpsError('unauthenticated', 'User not authenticated');

    const { callId, answer } = data;

    if (!callId || !answer) {
        throw new functions.https.HttpsError('invalid-argument', 'Call ID and answer required');
    }

    try {
        const callRef = db.collection('calls').doc(callId);
        const call = await callRef.get();

        if (!call.exists) {
            throw new functions.https.HttpsError('not-found', 'Call not found');
        }

        const callData = call.data();
        
        // Verify callee
        if (callData.calleeId !== uid) {
            throw new functions.https.HttpsError('permission-denied', 'Not the intended callee');
        }

        // Update call status
        await callRef.update({
            answer: answer,
            status: 'connected',
            answeredAt: Timestamp.now(),
            updatedAt: Timestamp.now()
        });

        // Notify caller
        await db.collection('users').doc(callData.callerId).collection('notifications').add({
            type: 'call_answered',
            title: `${callData.calleeId} answered your call`,
            body: 'Call connected',
            callId: callId,
            answer: answer,
            read: false,
            createdAt: Timestamp.now()
        });

        return { success: true };

    } catch (error) {
        console.error('❌ Answer call error:', error);
        throw new functions.https.HttpsError('internal', 'Failed to answer call');
    }
});

// ─── End Call ───
exports.endCall = functions.https.onCall(async (data, context) => {
    const uid = context.auth?.uid;
    if (!uid) throw new functions.https.HttpsError('unauthenticated', 'User not authenticated');

    const { callId, duration } = data;

    if (!callId) {
        throw new functions.https.HttpsError('invalid-argument', 'Call ID required');
    }

    try {
        const callRef = db.collection('calls').doc(callId);
        const call = await callRef.get();

        if (!call.exists) {
            throw new functions.https.HttpsError('not-found', 'Call not found');
        }

        const callData = call.data();
        
        // Verify participant
        if (callData.callerId !== uid && callData.calleeId !== uid) {
            throw new functions.https.HttpsError('permission-denied', 'Not a call participant');
        }

        // Update call status
        await callRef.update({
            status: 'ended',
            duration: duration || 0,
            endedAt: Timestamp.now(),
            updatedAt: Timestamp.now()
        });

        // Notify other participant
        const otherId = callData.callerId === uid ? callData.calleeId : callData.callerId;
        
        await db.collection('users').doc(otherId).collection('notifications').add({
            type: 'call_ended',
            title: 'Call ended',
            body: `Call duration: ${duration || 0}s`,
            callId: callId,
            read: false,
            createdAt: Timestamp.now()
        });

        return { success: true };

    } catch (error) {
        console.error('❌ End call error:', error);
        throw new functions.https.HttpsError('internal', 'Failed to end call');
    }
});

// ─── ICE Candidate Exchange ───
exports.sendIceCandidate = functions.https.onCall(async (data, context) => {
    const uid = context.auth?.uid;
    if (!uid) throw new functions.https.HttpsError('unauthenticated', 'User not authenticated');

    const { to, candidate, callId } = data;

    if (!to || !candidate || !callId) {
        throw new functions.https.HttpsError('invalid-argument', 'Missing required fields');
    }

    try {
        // Store ICE candidate
        await db.collection('iceCandidates').add({
            callId: callId,
            to: to,
            from: uid,
            candidate: candidate,
            createdAt: Timestamp.now()
        });

        // Notify recipient
        await db.collection('users').doc(to).collection('notifications').add({
            type: 'ice_candidate',
            callId: callId,
            candidate: candidate,
            from: uid,
            read: false,
            createdAt: Timestamp.now()
        });

        return { success: true };

    } catch (error) {
        console.error('❌ ICE candidate error:', error);
        throw new functions.https.HttpsError('internal', 'Failed to send ICE candidate');
    }
});

// ═══════════════════════════════════════════════════════════
// 6. NOTIFICATIONS
// ═══════════════════════════════════════════════════════════

// ─── Mark Notifications as Read ───
exports.markNotificationsRead = functions.https.onCall(async (data, context) => {
    const uid = context.auth?.uid;
    if (!uid) throw new functions.https.HttpsError('unauthenticated', 'User not authenticated');

    const { notificationIds } = data;

    try {
        const batch = db.batch();
        
        if (notificationIds && notificationIds.length > 0) {
            // Mark specific notifications as read
            for (const id of notificationIds) {
                const ref = db.collection('users').doc(uid).collection('notifications').doc(id);
                batch.update(ref, { read: true });
            }
        } else {
            // Mark all as read
            const snapshot = await db.collection('users')
                .doc(uid)
                .collection('notifications')
                .where('read', '==', false)
                .get();
            
            snapshot.forEach(doc => {
                batch.update(doc.ref, { read: true });
            });
        }

        await batch.commit();
        return { success: true };

    } catch (error) {
        console.error('❌ Mark read error:', error);
        throw new functions.https.HttpsError('internal', 'Failed to mark notifications as read');
    }
});

// ─── Delete Old Notifications ───
exports.deleteOldNotifications = functions.pubsub
    .schedule('every 24 hours')
    .onRun(async (context) => {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - 30); // Keep 30 days

        const usersSnapshot = await db.collection('users').listDocuments();
        
        for (const userDoc of usersSnapshot) {
            const oldNotifications = await db.collection('users')
                .doc(userDoc.id)
                .collection('notifications')
                .where('createdAt', '<', cutoffDate)
                .limit(100)
                .get();

            const batch = db.batch();
            oldNotifications.forEach(doc => {
                batch.delete(doc.ref);
            });
            await batch.commit();
        }
    });

// ═══════════════════════════════════════════════════════════
// 7. SCHEDULED CLEANUP
// ═══════════════════════════════════════════════════════════

// ─── Cleanup Inactive Chats ───
exports.cleanupInactiveChats = functions.pubsub
    .schedule('every 7 days')
    .onRun(async (context) => {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - 90); // 90 days inactive

        const inactiveChats = await db.collection('chats')
            .where('updatedAt', '<', cutoffDate)
            .limit(100)
            .get();

        const batch = db.batch();
        inactiveChats.forEach(doc => {
            // Archive instead of delete
            batch.update(doc.ref, { 
                archived: true,
                archivedAt: Timestamp.now()
            });
        });
        await batch.commit();
    });

// ─── Update User Statistics ───
exports.updateUserStats = functions.firestore
    .document('messages/{messageId}')
    .onCreate(async (snap, context) => {
        const message = snap.data();
        const { senderId } = message;

        try {
            // Increment message count
            const userRef = db.collection('users').doc(senderId);
            await userRef.update({
                'stats.totalMessages': admin.firestore.FieldValue.increment(1),
                'stats.lastMessageAt': Timestamp.now()
            });

            // Update streak
            const user = await userRef.get();
            const lastActive = user.data()?.stats?.lastActive?.toDate() || new Date(0);
            const today = new Date();
            const diffDays = Math.floor((today - lastActive) / (1000 * 60 * 60 * 24));

            if (diffDays === 1) {
                await userRef.update({
                    'stats.currentStreak': admin.firestore.FieldValue.increment(1)
                });
            } else if (diffDays > 1) {
                await userRef.update({
                    'stats.currentStreak': 1
                });
            }

        } catch (error) {
            console.error('❌ Update stats error:', error);
        }
    });

console.log('🔥 Cloud Functions deployed successfully');
