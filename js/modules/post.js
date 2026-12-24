// ============================================================
// js/modules/posts.js
// Facebook-Style Posts with Likes, Comments, Shares, Saves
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
  startAfter,
  addDoc,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
  increment,
  runTransaction,
  writeBatch,
  writeBatch
} from '../firebase/config.js';

// ============================================================
// CREATE POST
// ============================================================
export async function createPost(userId, content, images = [], privacy = 'public') {
  try {
    const postData = {
      userId: userId,
      authorId: userId,
      authorName: userId,
      text: content,
      content: content,
      images: images,
      privacy: privacy, // 'public', 'friends', 'private'
      visibility: privacy,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      likes: [],
      commentCount: 0,
      shares: 0,
      saves: 0,
      likedBy: [],
      savedBy: [],
      sharedBy: []
    };
    
    const docRef = await addDoc(collection(db, 'posts'), postData);
    
    // Update user's post count
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, {
      posts: increment(1)
    });
    
    return { success: true, postId: docRef.id };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// GET POSTS (Feed)
// ============================================================
export function getPosts(userId, callbackOrLimit = () => {}, maybeLimit = 20) {
  const callback = typeof callbackOrLimit === 'function' ? callbackOrLimit : () => {};
  const limitCount = typeof callbackOrLimit === 'number' ? callbackOrLimit : maybeLimit;
  const q = query(
    collection(db, 'posts'),
    where('visibility', '==', 'public'),
    orderBy('createdAt', 'desc'),
    limit(limitCount)
  );
  return onSnapshot(q, snapshot => {
    const posts = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
    callback(posts);
  }, error => console.error('Post feed listener failed:', error));
}

// ============================================================
// LIKE POST
// ============================================================
export async function likePost(postId, userId) {
  try {
    const postRef = doc(db, 'posts', postId);
    await runTransaction(db, async (transaction) => {
      const postDoc = await transaction.get(postRef);
      if (!postDoc.exists()) throw new Error('Post not found');
      const likes = Array.isArray(postDoc.data().likes) ? postDoc.data().likes : [];
      transaction.update(postRef, {
        likes: likes.includes(userId) ? arrayRemove(userId) : arrayUnion(userId)
      });
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// SAVE POST
// ============================================================
export async function savePost(postId, userId) {
  try {
    const saveRef = doc(db, 'posts', postId, 'saves', userId);
    const existing = await getDoc(saveRef);
    if (existing.exists()) await deleteDoc(saveRef);
    else await setDoc(saveRef, { userId, createdAt: serverTimestamp() });
    return { success: true, saved: !existing.exists() };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// SHARE POST
// ============================================================
export async function sharePost(postId, userId) {
  try {
    await setDoc(doc(db, 'posts', postId, 'shares', userId), {
      userId,
      createdAt: serverTimestamp()
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// ADD COMMENT
// ============================================================
export async function addComment(postId, userId, comment, userName, userPhoto) {
  try {
    await addDoc(collection(db, 'posts', postId, 'comments'), {
      userId,
      authorId: userId,
      authorName: userName || 'XLink Member',
      userPhoto: userPhoto || null,
      text: comment,
      createdAt: serverTimestamp()
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// GET COMMENTS
// ============================================================
export function getComments(postId, callback = () => {}) {
  const q = query(
    collection(db, 'posts', postId, 'comments'),
    orderBy('createdAt', 'asc'),
    limit(100)
  );
  return onSnapshot(q, snapshot => {
    const comments = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
    callback(comments);
  }, error => console.error('Comment listener failed:', error));
}

// ============================================================
// DELETE POST
// ============================================================
export async function deletePost(postId, userId) {
  try {
    const postRef = doc(db, 'posts', postId);
    await deleteDoc(postRef);
    
    // Update user's post count
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, {
      posts: increment(-1)
    });
    
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// FOLLOW USER
// ============================================================
export async function followUser(currentUserId, targetUserId) {
  try {
    if (!currentUserId || !targetUserId || currentUserId === targetUserId) throw new Error('Invalid member');
    const pending = await getDocs(query(
      collection(db, 'friendRequests'),
      where('senderId', '==', currentUserId),
      where('recipientId', '==', targetUserId),
      where('status', '==', 'pending'),
      limit(1)
    ));
    if (!pending.empty) return { success: true, pending: true };
    const request = await addDoc(collection(db, 'friendRequests'), {
      senderId: currentUserId,
      senderName: currentUserId,
      recipientId: targetUserId,
      status: 'pending',
      createdAt: serverTimestamp()
    });
    return { success: true, pending: true, requestId: request.id };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// UNFOLLOW USER
// ============================================================
export async function unfollowUser(currentUserId, targetUserId) {
  try {
    const requests = await getDocs(query(
      collection(db, 'friendRequests'),
      where('status', '==', 'accepted'),
      where('senderId', 'in', [currentUserId, targetUserId]),
      where('recipientId', 'in', [currentUserId, targetUserId])
    ));
    const batch = writeBatch(db);
    requests.docs.filter(item => {
      const data = item.data();
      return (data.senderId === currentUserId && data.recipientId === targetUserId) ||
        (data.senderId === targetUserId && data.recipientId === currentUserId);
    }).forEach(item => batch.delete(item.ref));
    await batch.commit();
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// CHECK IF FOLLOWING
// ============================================================
export async function isFollowing(currentUserId, targetUserId) {
  try {
    const current = await getDoc(doc(db, 'users', currentUserId));
    return current.exists() && (current.data().following || []).includes(targetUserId);
  } catch (error) {
    return false;
  }
}
