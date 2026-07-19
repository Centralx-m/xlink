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
  runTransaction
} from '../firebase/config.js';

// ============================================================
// CREATE POST
// ============================================================
export async function createPost(userId, content, images = [], privacy = 'public') {
  try {
    const postData = {
      userId: userId,
      content: content,
      images: images,
      privacy: privacy, // 'public', 'friends', 'private'
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      likes: 0,
      comments: 0,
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
export function getPosts(userId, limitCount = 20) {
  const q = query(
    collection(db, 'posts'),
    orderBy('createdAt', 'desc'),
    limit(limitCount)
  );
  
  return onSnapshot(q, (snapshot) => {
    const posts = [];
    snapshot.forEach((doc) => {
      posts.push({ id: doc.id, ...doc.data() });
    });
    return posts;
  });
}

// ============================================================
// LIKE POST
// ============================================================
export async function likePost(postId, userId) {
  try {
    const postRef = doc(db, 'posts', postId);
    
    await runTransaction(db, async (transaction) => {
      const postDoc = await transaction.get(postRef);
      if (!postDoc.exists()) return;
      
      const data = postDoc.data();
      const liked = data.likedBy?.includes(userId) || false;
      
      if (liked) {
        // Unlike
        transaction.update(postRef, {
          likes: increment(-1),
          likedBy: arrayRemove(userId)
        });
      } else {
        // Like
        transaction.update(postRef, {
          likes: increment(1),
          likedBy: arrayUnion(userId)
        });
      }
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
    const postRef = doc(db, 'posts', postId);
    
    await runTransaction(db, async (transaction) => {
      const postDoc = await transaction.get(postRef);
      if (!postDoc.exists()) return;
      
      const data = postDoc.data();
      const saved = data.savedBy?.includes(userId) || false;
      
      if (saved) {
        transaction.update(postRef, {
          saves: increment(-1),
          savedBy: arrayRemove(userId)
        });
      } else {
        transaction.update(postRef, {
          saves: increment(1),
          savedBy: arrayUnion(userId)
        });
      }
    });
    
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// SHARE POST
// ============================================================
export async function sharePost(postId, userId) {
  try {
    const postRef = doc(db, 'posts', postId);
    await updateDoc(postRef, {
      shares: increment(1),
      sharedBy: arrayUnion(userId)
    });
    
    // Create a share notification
    // (implement notification system)
    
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
    const commentsRef = collection(db, 'posts', postId, 'comments');
    await addDoc(commentsRef, {
      userId: userId,
      userName: userName,
      userPhoto: userPhoto || null,
      comment: comment,
      createdAt: serverTimestamp(),
      likes: 0,
      likedBy: []
    });
    
    // Update post comment count
    const postRef = doc(db, 'posts', postId);
    await updateDoc(postRef, {
      comments: increment(1)
    });
    
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// GET COMMENTS
// ============================================================
export function getComments(postId) {
  const q = query(
    collection(db, 'posts', postId, 'comments'),
    orderBy('createdAt', 'asc')
  );
  
  return onSnapshot(q, (snapshot) => {
    const comments = [];
    snapshot.forEach((doc) => {
      comments.push({ id: doc.id, ...doc.data() });
    });
    return comments;
  });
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
    // Add to followers collection
    const followerRef = doc(db, 'followers', `${targetUserId}_${currentUserId}`);
    await setDoc(followerRef, {
      followerId: currentUserId,
      followingId: targetUserId,
      createdAt: serverTimestamp()
    });
    
    // Update counts
    const targetRef = doc(db, 'users', targetUserId);
    await updateDoc(targetRef, {
      followers: increment(1)
    });
    
    const currentRef = doc(db, 'users', currentUserId);
    await updateDoc(currentRef, {
      following: increment(1)
    });
    
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// UNFOLLOW USER
// ============================================================
export async function unfollowUser(currentUserId, targetUserId) {
  try {
    const followerRef = doc(db, 'followers', `${targetUserId}_${currentUserId}`);
    await deleteDoc(followerRef);
    
    const targetRef = doc(db, 'users', targetUserId);
    await updateDoc(targetRef, {
      followers: increment(-1)
    });
    
    const currentRef = doc(db, 'users', currentUserId);
    await updateDoc(currentRef, {
      following: increment(-1)
    });
    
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
    const followerRef = doc(db, 'followers', `${targetUserId}_${currentUserId}`);
    const docSnap = await getDoc(followerRef);
    return docSnap.exists();
  } catch (error) {
    return false;
  }
}
