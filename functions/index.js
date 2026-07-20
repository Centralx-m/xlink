// ============================================================
// functions/index.js
// Cloud Functions - TCHAT with Social Features
// ============================================================

const functions = require('firebase-functions');
const admin = require('firebase-admin');

admin.initializeApp();
const db = admin.firestore();

// ─── On New Post ───
exports.onNewPost = functions.firestore
    .document('posts/{postId}')
    .onCreate(async (snap, context) => {
        const post = snap.data();
        const { userId, content } = post;

        try {
            // Get user info
            const userDoc = await db.collection('users').doc(userId).get();
            const userName = userDoc.data()?.displayName || 'Someone';

            // Notify followers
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
            console.log(`📰 Post ${snap.id} notifications sent to ${followers.length} followers`);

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

            // Notify post owner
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

            console.log(`💬 Comment notification sent to ${postOwnerId}`);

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

            // Get liker name
            const likerDoc = await db.collection('users').doc(newLikerId).get();
            const likerName = likerDoc.data()?.displayName || 'Someone';

            // Notify post owner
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

            console.log(`❤️ Like notification sent to ${postOwnerId}`);

        } catch (error) {
            console.error('❌ Like notification error:', error);
        }
    });

console.log('🔥 Cloud Functions with social features deployed');
