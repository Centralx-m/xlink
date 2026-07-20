// ============================================================
// js/social.js
// Social Features - TCHAT by TAAGC
// Posts, Likes, Comments, Follow, Invite, Share
// ============================================================

import {
  db,
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
  addDoc,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
  increment,
  runTransaction
} from './firebase/config.js';

import { getCurrentUser } from './auth.js';

// ─── State ───
let postsListeners = [];
let notificationsListeners = [];

// ═══════════════════════════════════════════════════════════
// POSTS
// ═══════════════════════════════════════════════════════════

// ─── Create Post ───
export async function createPost(content, mediaURL = '') {
  try {
    const user = getCurrentUser();
    if (!user) throw new Error('User not authenticated');

    const postData = {
      userId: user.uid,
      userName: user.displayName || user.email,
      userAvatar: user.displayName?.slice(0, 2).toUpperCase() || 'U',
      userColor: '#6C63FF',
      content: content,
      mediaURL: mediaURL,
      likes: [],
      comments: [],
      shares: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    const docRef = await addDoc(collection(db, 'posts'), postData);
    return { success: true, postId: docRef.id };
  } catch (error) {
    console.error('❌ Create post error:', error);
    return { success: false, error: error.message };
  }
}

// ─── Get Posts (Real-time) ───
export function listenToPosts(callback, limitCount = 50) {
  const q = query(
    collection(db, 'posts'),
    orderBy('createdAt', 'desc'),
    limit(limitCount)
  );

  const unsubscribe = onSnapshot(q, (snapshot) => {
    const posts = [];
    snapshot.forEach((doc) => {
      posts.push({ id: doc.id, ...doc.data() });
    });
    callback(posts);
  }, (error) => {
    console.error('❌ Posts listener error:', error);
  });

  postsListeners.push(unsubscribe);
  return unsubscribe;
}

// ─── Toggle Like ───
export async function toggleLike(postId) {
  try {
    const user = getCurrentUser();
    if (!user) throw new Error('User not authenticated');

    const postRef = doc(db, 'posts', postId);
    await runTransaction(db, async (transaction) => {
      const postSnap = await transaction.get(postRef);
      if (!postSnap.exists()) return;

      const data = postSnap.data();
      const likes = data.likes || [];
      const index = likes.indexOf(user.uid);

      if (index > -1) {
        likes.splice(index, 1);
      } else {
        likes.push(user.uid);
      }

      transaction.update(postRef, { likes: likes });
    });

    return { success: true };
  } catch (error) {
    console.error('❌ Toggle like error:', error);
    return { success: false, error: error.message };
  }
}

// ─── Add Comment ───
export async function addComment(postId, text) {
  try {
    const user = getCurrentUser();
    if (!user) throw new Error('User not authenticated');

    const comment = {
      userId: user.uid,
      userName: user.displayName || user.email,
      userAvatar: user.displayName?.slice(0, 2).toUpperCase() || 'U',
      userColor: '#6C63FF',
      text: text,
      createdAt: new Date().toISOString()
    };

    await updateDoc(doc(db, 'posts', postId), {
      comments: arrayUnion(comment)
    });

    return { success: true };
  } catch (error) {
    console.error('❌ Add comment error:', error);
    return { success: false, error: error.message };
  }
}

// ─── Delete Post ───
export async function deletePost(postId) {
  try {
    const user = getCurrentUser();
    if (!user) throw new Error('User not authenticated');

    const postRef = doc(db, 'posts', postId);
    const postSnap = await getDoc(postRef);
    
    if (!postSnap.exists()) {
      throw new Error('Post not found');
    }

    // Only author or admin can delete
    if (postSnap.data().userId !== user.uid && user.role !== 'admin') {
      throw new Error('Not authorized to delete this post');
    }

    await deleteDoc(postRef);
    return { success: true };
  } catch (error) {
    console.error('❌ Delete post error:', error);
    return { success: false, error: error.message };
  }
}

// ─── Share Post ───
export async function sharePost(postId, targetUserId) {
  try {
    const user = getCurrentUser();
    if (!user) throw new Error('User not authenticated');

    // Add to shares
    await updateDoc(doc(db, 'posts', postId), {
      shares: arrayUnion(user.uid)
    });

    // Send notification
    await setDoc(doc(db, 'notifications', `${targetUserId}_${Date.now()}`), {
      userId: targetUserId,
      fromId: user.uid,
      fromName: user.displayName || user.email,
      type: 'share',
      postId: postId,
      message: `${user.displayName} shared a post with you`,
      read: false,
      createdAt: serverTimestamp()
    });

    return { success: true };
  } catch (error) {
    console.error('❌ Share post error:', error);
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════════════════════
// FOLLOW
// ═══════════════════════════════════════════════════════════

// ─── Follow User ───
export async function followUser(userId) {
  try {
    const user = getCurrentUser();
    if (!user) throw new Error('User not authenticated');

    const targetRef = doc(db, 'users', userId);
    await runTransaction(db, async (transaction) => {
      const targetSnap = await transaction.get(targetRef);
      if (!targetSnap.exists()) return;

      const data = targetSnap.data();
      const followers = data.followers || [];
      const index = followers.indexOf(user.uid);

      if (index > -1) {
        followers.splice(index, 1);
      } else {
        followers.push(user.uid);
      }

      transaction.update(targetRef, { followers: followers });
    });

    return { success: true };
  } catch (error) {
    console.error('❌ Follow error:', error);
    return { success: false, error: error.message };
  }
}

// ─── Get Followers ───
export async function getFollowers(userId) {
  try {
    const docSnap = await getDoc(doc(db, 'users', userId));
    if (!docSnap.exists()) {
      return { success: false, error: 'User not found' };
    }
    return { success: true, data: docSnap.data().followers || [] };
  } catch (error) {
    console.error('❌ Get followers error:', error);
    return { success: false, error: error.message };
  }
}

// ─── Get Following ───
export async function getFollowing(userId) {
  try {
    const docSnap = await getDoc(doc(db, 'users', userId));
    if (!docSnap.exists()) {
      return { success: false, error: 'User not found' };
    }
    return { success: true, data: docSnap.data().following || [] };
  } catch (error) {
    console.error('❌ Get following error:', error);
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════════════════════
// INVITES
// ═══════════════════════════════════════════════════════════

// ─── Invite to Group ───
export async function inviteToGroup(groupId, userId) {
  try {
    const user = getCurrentUser();
    if (!user) throw new Error('User not authenticated');

    // Check if user is admin
    const groupSnap = await getDoc(doc(db, 'chats', groupId));
    if (!groupSnap.exists()) {
      throw new Error('Group not found');
    }

    const groupData = groupSnap.data();
    if (!groupData.admins?.includes(user.uid)) {
      throw new Error('Only admins can invite members');
    }

    // Send invite notification
    await setDoc(doc(db, 'notifications', `${userId}_${groupId}_${Date.now()}`), {
      userId: userId,
      fromId: user.uid,
      fromName: user.displayName || user.email,
      type: 'group_invite',
      groupId: groupId,
      groupName: groupData.groupName || 'Group',
      message: `${user.displayName} invited you to join "${groupData.groupName || 'Group'}"`,
      read: false,
      createdAt: serverTimestamp()
    });

    return { success: true };
  } catch (error) {
    console.error('❌ Invite error:', error);
    return { success: false, error: error.message };
  }
}

// ─── Accept Invite ───
export async function acceptInvite(notificationId, groupId) {
  try {
    const user = getCurrentUser();
    if (!user) throw new Error('User not authenticated');

    // Add user to group
    await updateDoc(doc(db, 'chats', groupId), {
      members: arrayUnion(user.uid),
      participants: arrayUnion(user.uid)
    });

    // Mark notification as read
    await updateDoc(doc(db, 'notifications', notificationId), {
      read: true,
      accepted: true
    });

    return { success: true };
  } catch (error) {
    console.error('❌ Accept invite error:', error);
    return { success: false, error: error.message };
  }
}

// ─── Reject Invite ───
export async function rejectInvite(notificationId) {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      read: true,
      rejected: true
    });
    return { success: true };
  } catch (error) {
    console.error('❌ Reject invite error:', error);
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════════════════════
// NOTIFICATIONS
// ═══════════════════════════════════════════════════════════

// ─── Get Notifications (Real-time) ───
export function listenToNotifications(callback) {
  const user = getCurrentUser();
  if (!user) return null;

  const q = query(
    collection(db, 'notifications'),
    where('userId', '==', user.uid),
    orderBy('createdAt', 'desc'),
    limit(50)
  );

  const unsubscribe = onSnapshot(q, (snapshot) => {
    const notifications = [];
    snapshot.forEach((doc) => {
      notifications.push({ id: doc.id, ...doc.data() });
    });
    callback(notifications);
  }, (error) => {
    console.error('❌ Notifications error:', error);
  });

  notificationsListeners.push(unsubscribe);
  return unsubscribe;
}

// ─── Mark Notification as Read ───
export async function markNotificationRead(notificationId) {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      read: true
    });
    return { success: true };
  } catch (error) {
    console.error('❌ Mark read error:', error);
    return { success: false, error: error.message };
  }
}

// ─── Mark All Notifications as Read ───
export async function markAllNotificationsRead() {
  try {
    const user = getCurrentUser();
    if (!user) throw new Error('User not authenticated');

    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', user.uid),
      where('read', '==', false)
    );

    const snapshot = await getDocs(q);
    const batch = db.batch();
    snapshot.forEach((doc) => {
      batch.update(doc.ref, { read: true });
    });

    await batch.commit();
    return { success: true };
  } catch (error) {
    console.error('❌ Mark all read error:', error);
    return { success: false, error: error.message };
  }
}

// ─── Cleanup ───
export function cleanupSocialListeners() {
  postsListeners.forEach(unsubscribe => unsubscribe());
  notificationsListeners.forEach(unsubscribe => unsubscribe());
  postsListeners = [];
  notificationsListeners = [];
}

console.log('📱 Social module loaded');
