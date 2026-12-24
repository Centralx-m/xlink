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
  runTransaction
} from './firebase/config.js';
import { getCurrentUser } from './auth.js';

let postsListeners = [];
let notificationsListeners = [];

// ─── Posts ───
export async function createPost(content, mediaURL = '') {
  try {
    const user = getCurrentUser();
    if (!user) throw new Error('User not authenticated');
    const docRef = await addDoc(collection(db, 'posts'), {
      userId: user.uid,
      authorId: user.uid,
      authorName: user.displayName || user.email,
      authorPhoto: user.photoURL || '',
      text: content,
      userAvatar: user.displayName?.slice(0, 2).toUpperCase() || 'U',
      userColor: '#6C63FF',
      content: content,
      mediaURL: mediaURL,
      mediaUrl: mediaURL,
      visibility: 'public',
      likes: [],
      commentCount: 0,
      shares: [],
      createdAt: serverTimestamp()
    });
    return { success: true, postId: docRef.id };
  } catch (error) {
    console.error('❌ Create post error:', error);
    return { success: false, error: error.message };
  }
}

export function listenToPosts(callback) {
  const q = query(collection(db, 'posts'), where('visibility', '==', 'public'), orderBy('createdAt', 'desc'), limit(50));
  const unsubscribe = onSnapshot(q, (snapshot) => {
    const posts = [];
    snapshot.forEach((doc) => {
      posts.push({ id: doc.id, ...doc.data() });
    });
    callback(posts);
  }, (error) => console.error('❌ Posts error:', error));
  postsListeners.push(unsubscribe);
  return unsubscribe;
}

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
      if (index > -1) likes.splice(index, 1);
      else likes.push(user.uid);
      transaction.update(postRef, { likes: likes });
    });
    return { success: true };
  } catch (error) {
    console.error('❌ Toggle like error:', error);
    return { success: false, error: error.message };
  }
}

export async function addComment(postId, text) {
  try {
    const user = getCurrentUser();
    if (!user) throw new Error('User not authenticated');
    await addDoc(collection(db, 'posts', postId, 'comments'), {
      userId: user.uid,
      authorId: user.uid,
      authorName: user.displayName || user.email || 'XLink Member',
      text: text,
      createdAt: serverTimestamp()
    });
    return { success: true };
  } catch (error) {
    console.error('❌ Add comment error:', error);
    return { success: false, error: error.message };
  }
}

export async function deletePost(postId) {
  try {
    const user = getCurrentUser();
    if (!user) throw new Error('User not authenticated');
    await deleteDoc(doc(db, 'posts', postId));
    return { success: true };
  } catch (error) {
    console.error('❌ Delete post error:', error);
    return { success: false, error: error.message };
  }
}

// ─── Notifications ───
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
  }, (error) => console.error('❌ Notifications error:', error));
  notificationsListeners.push(unsubscribe);
  return unsubscribe;
}

export function cleanupSocialListeners() {
  postsListeners.forEach(unsubscribe => unsubscribe());
  notificationsListeners.forEach(unsubscribe => unsubscribe());
  postsListeners = [];
  notificationsListeners = [];
}

console.log('📱 Social module loaded');
