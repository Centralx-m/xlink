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

        } catch (error) {
            console.error('❌ Message processing error:', error);
        }
    });

// ─── On New Post ───
exports.onNewPost = functions.firestore
    .document('posts/{postId}')
    .onCreate(async (snap, context) => {
        const post = snap.data();
        const { userId, content } = post;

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
    .document('posts/{postId}')
    .onUpdate(async (change, context) => {
        const before = change.before.data();
        const after = change.after.data();
        
        const oldComments = before.comments || [];
        const newComments = after.comments || [];
        
        if (newComments.length === oldComments.length) return;
        
        const newComment = newComments[newComments.length - 1];
        if (!newComment) return;

        try {
            const post = after;
            const postOwnerId = post.userId;
            const commenterId = newComment.userId;
            
            if (commenterId === postOwnerId) return;

            await db.collection('notifications').add({
                userId: postOwnerId,
                fromId: commenterId,
                fromName: newComment.userName || 'Someone',
                type: 'comment',
                postId: context.params.postId,
                message: `${newComment.userName || 'Someone'} commented: ${newComment.text.slice(0, 50)}${newComment.text.length > 50 ? '...' : ''}`,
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
