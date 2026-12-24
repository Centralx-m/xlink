// ============================================================
// functions/index.js
// Cloud Functions - TCHAT with Social Features
// ============================================================

const functions = require('firebase-functions');
const admin = require('firebase-admin');

admin.initializeApp();
const db = admin.firestore();

// ─── On New Message ───
exports.onNewMessage = functions.firestore
    .document('messages/{messageId}')
    .onCreate(async (snap, context) => {
        const message = snap.data();
        const { chatId, senderId, content } = message;

        try {
            await db.collection('chats').doc(chatId).update({
                lastMessage: {
                    content: content || '[Media]',
                    senderId: senderId,
                    createdAt: admin.firestore.FieldValue.serverTimestamp()
                },
                updatedAt: admin.firestore.FieldValue.serverTimestamp()
            });

            const chat = await db.collection('chats').doc(chatId).get();
            const participants = chat.data().participants || [];
            
            const unreadUpdates = {};
            participants.forEach(uid => {
                if (uid !== senderId) {
                    unreadUpdates[`unreadCount.${uid}`] = admin.firestore.FieldValue.increment(1);
                }
            });
            
            await db.collection('chats').doc(chatId).update(unreadUpdates);

            await Promise.all(participants.filter(uid => uid !== senderId).map(uid =>
                db.collection('notifications').add({
                    userId: uid,
                    fromId: senderId,
                    fromName: message.senderName || 'XLink member',
                    type: 'message',
                    chatId: chatId,
                    message: (message.senderName || 'Someone') + ' sent you a message',
                    read: false,
                    createdAt: admin.firestore.FieldValue.serverTimestamp()
                })
            ));

        } catch (error) {
            console.error('❌ Message processing error:', error);
        }
    });

// ─── On New Post ───
exports.onNewPost = functions.firestore
    .document('posts/{postId}')
    .onCreate(async (snap, context) => {
        const post = snap.data();
        const userId = post.userId;
        const content = String(post.text || post.content || '');

        try {
            const userDoc = await db.collection('users').doc(userId).get();
            const userName = userDoc.data()?.displayName || 'Someone';
            const followers = userDoc.data()?.followers || [];
            const batch = db.batch();

            for (const followerId of followers) {
                const notifRef = db.collection('notifications').doc();
                batch.set(notifRef, {
                    userId: followerId,
                    fromId: userId,
                    fromName: userName,
                    type: 'new_post',
                    postId: snap.id,
                    message: `${userName} posted: ${content.slice(0, 50)}${content.length > 50 ? '...' : ''}`,
                    read: false,
                    createdAt: admin.firestore.FieldValue.serverTimestamp()
                });
            }

            await batch.commit();

        } catch (error) {
            console.error('❌ Post notification error:', error);
        }
    });

// ─── On New Comment ───
exports.onNewComment = functions.firestore
    .document('posts/{postId}/comments/{commentId}')
    .onCreate(async (snap, context) => {
        const comment = snap.data();
        try {
            const postSnap = await db.collection('posts').doc(context.params.postId).get();
            if (!postSnap.exists) return;
            const post = postSnap.data();
            await postSnap.ref.update({ commentCount: admin.firestore.FieldValue.increment(1) });
            const commenterId = comment.userId || comment.authorId;
            const postOwnerId = post.userId;
            if (!postOwnerId || !commenterId || commenterId === postOwnerId) return;
            const commenter = await db.collection('users').doc(commenterId).get();
            const commenterName = commenter.data()?.displayName || comment.authorName || 'Someone';
            const text = String(comment.text || comment.comment || '');
            await db.collection('notifications').add({
                userId: postOwnerId,
                fromId: commenterId,
                fromName: commenterName,
                type: 'comment',
                postId: context.params.postId,
                message: commenterName + ' commented: ' + text.slice(0, 50),
                read: false,
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });
        } catch (error) {
            console.error('❌ Comment notification error:', error);
        }
    });

// ─── On New Like ───
exports.onNewLike = functions.firestore
    .document('posts/{postId}')
    .onUpdate(async (change, context) => {
        const before = change.before.data();
        const after = change.after.data();
        
        const oldLikes = before.likes || [];
        const newLikes = after.likes || [];
        
        if (newLikes.length === oldLikes.length) return;
        
        const newLikerId = newLikes.find(id => !oldLikes.includes(id));
        if (!newLikerId) return;

        try {
            const post = after;
            const postOwnerId = post.userId;
            
            if (newLikerId === postOwnerId) return;

            const likerDoc = await db.collection('users').doc(newLikerId).get();
            const likerName = likerDoc.data()?.displayName || 'Someone';

            await db.collection('notifications').add({
                userId: postOwnerId,
                fromId: newLikerId,
                fromName: likerName,
                type: 'like',
                postId: context.params.postId,
                message: `${likerName} liked your post`,
                read: false,
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });

        } catch (error) {
            console.error('❌ Like notification error:', error);
        }
    });

// ─── Friend Requests ───
exports.onFriendRequestCreated = functions.firestore
    .document('friendRequests/{requestId}')
    .onCreate(async (snap) => {
        const request = snap.data();
        if (!request.recipientId || !request.senderId) return;
        try {
            const sender = await db.collection('users').doc(request.senderId).get();
            await db.collection('notifications').add({
                userId: request.recipientId,
                fromId: request.senderId,
                fromName: sender.data()?.displayName || 'An XLink member',
                type: 'friend_request',
                requestId: snap.id,
                message: (sender.data()?.displayName || 'Someone') + ' sent you a friend request',
                read: false,
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });
        } catch (error) {
            console.error('❌ Friend request notification error:', error);
        }
    });

exports.onFriendRequestAccepted = functions.firestore
    .document('friendRequests/{requestId}')
    .onUpdate(async (change) => {
        const before = change.before.data();
        const after = change.after.data();
        if (before.status === 'accepted' || after.status !== 'accepted') return;
        const senderId = after.senderId;
        const recipientId = after.recipientId;
        if (!senderId || !recipientId) return;
        try {
            const batch = db.batch();
            batch.set(db.collection('users').doc(senderId), {
                following: admin.firestore.FieldValue.arrayUnion(recipientId),
                followers: admin.firestore.FieldValue.arrayUnion(recipientId)
            }, { merge: true });
            batch.set(db.collection('users').doc(recipientId), {
                following: admin.firestore.FieldValue.arrayUnion(senderId),
                followers: admin.firestore.FieldValue.arrayUnion(senderId)
            }, { merge: true });
            await batch.commit();
        } catch (error) {
            console.error('❌ Friend acceptance update failed:', error);
        }
    });

exports.onFriendRequestDeleted = functions.firestore
    .document('friendRequests/{requestId}')
    .onDelete(async (snap) => {
        const request = snap.data();
        if (request.status !== 'accepted' || !request.senderId || !request.recipientId) return;
        try {
            const batch = db.batch();
            batch.set(db.collection('users').doc(request.senderId), {
                following: admin.firestore.FieldValue.arrayRemove(request.recipientId),
                followers: admin.firestore.FieldValue.arrayRemove(request.recipientId)
            }, { merge: true });
            batch.set(db.collection('users').doc(request.recipientId), {
                following: admin.firestore.FieldValue.arrayRemove(request.senderId),
                followers: admin.firestore.FieldValue.arrayRemove(request.senderId)
            }, { merge: true });
            await batch.commit();
        } catch (error) {
            console.error('❌ Friend removal update failed:', error);
        }
    });

// ─── User Status ───
exports.onUserStatusChange = functions.firestore
    .document('users/{userId}')
    .onUpdate(async (change, context) => {
        const userId = context.params.userId;
        const newData = change.after.data();
        const oldData = change.before.data();

        if (newData.online === oldData.online) return;

        await change.after.ref.update({
            lastSeen: admin.firestore.FieldValue.serverTimestamp()
        });
    });

console.log('🔥 Cloud Functions with social features deployed');
