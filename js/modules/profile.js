// ============================================================
// js/modules/profile.js
// User Profile with Picture, Cover, Follow, etc.
// ============================================================

import { 
  db, 
  storage,
  ref, 
  uploadBytes,
  getDownloadURL,
  deleteObject,
  doc, 
  getDoc, 
  updateDoc,
  serverTimestamp
} from '../firebase/config.js';

// ============================================================
// UPLOAD PROFILE PICTURE
// ============================================================
export async function uploadProfilePicture(userId, file) {
  try {
    const storageRef = ref(storage, `users/${userId}/profile.jpg`);
    await uploadBytes(storageRef, file);
    const downloadURL = await getDownloadURL(storageRef);
    
    // Update user document
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, { photoURL: downloadURL });
    
    return { success: true, url: downloadURL };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// UPLOAD COVER PHOTO
// ============================================================
export async function uploadCoverPhoto(userId, file) {
  try {
    const storageRef = ref(storage, `users/${userId}/cover.jpg`);
    await uploadBytes(storageRef, file);
    const downloadURL = await getDownloadURL(storageRef);
    
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, { coverPhoto: downloadURL });
    
    return { success: true, url: downloadURL };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// UPDATE USER BIO
// ============================================================
export async function updateUserBio(userId, bio) {
  try {
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, { bio: bio });
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// UPDATE USER LOCATION
// ============================================================
export async function updateUserLocation(userId, location) {
  try {
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, { location: location });
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// UPDATE USER WEBSITE
// ============================================================
export async function updateUserWebsite(userId, website) {
  try {
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, { website: website });
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// UPDATE USERNAME
// ============================================================
export async function updateUsername(userId, username) {
  try {
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, { username: username });
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// GET USER PROFILE (with follow status)
// ============================================================
export async function getUserProfileWithFollowStatus(userId, currentUserId) {
  try {
    const userRef = doc(db, 'users', userId);
    const userDoc = await getDoc(userRef);
    
    if (!userDoc.exists()) {
      return { success: false, error: 'User not found' };
    }
    
    const userData = userDoc.data();
    
    // Check if current user follows this user
    let isFollowing = false;
    if (currentUserId) {
      const followerRef = doc(db, 'followers', `${userId}_${currentUserId}`);
      const followerDoc = await getDoc(followerRef);
      isFollowing = followerDoc.exists();
    }
    
    return { 
      success: true, 
      data: { ...userData, isFollowing } 
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
}
