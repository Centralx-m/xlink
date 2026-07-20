// ============================================================
// js/profile.js
// Profile Management - TCHAT by TAAGC
// ============================================================

import {
  db,
  auth,
  storage,
  doc,
  getDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  ref,
  uploadBytes,
  getDownloadURL,
  updateProfile,
  updatePassword,
  sendEmailVerification
} from './firebase/config.js';
import { getCurrentUser, signOutUser } from './auth.js';

export async function getUserProfile(uid) {
  try {
    const docSnap = await getDoc(doc(db, 'users', uid));
    if (docSnap.exists()) {
      return { success: true, data: { id: docSnap.id, ...docSnap.data() } };
    }
    return { success: false, error: 'User not found' };
  } catch (error) {
    console.error('❌ Get profile error:', error);
    return { success: false, error: error.message };
  }
}

export async function updateProfileData(data) {
  try {
    const user = getCurrentUser();
    if (!user) throw new Error('User not authenticated');
    await updateDoc(doc(db, 'users', user.uid), {
      ...data,
      updatedAt: serverTimestamp()
    });
    if (data.displayName) {
      await updateProfile(user, { displayName: data.displayName });
    }
    return { success: true };
  } catch (error) {
    console.error('❌ Update profile error:', error);
    return { success: false, error: error.message };
  }
}

export async function uploadProfilePhoto(file) {
  try {
    const user = getCurrentUser();
    if (!user) throw new Error('User not authenticated');
    const storageRef = ref(storage, `profiles/${user.uid}/photo.jpg`);
    await uploadBytes(storageRef, file);
    const photoURL = await getDownloadURL(storageRef);
    await updateDoc(doc(db, 'users', user.uid), {
      photoURL: photoURL,
      updatedAt: serverTimestamp()
    });
    await updateProfile(user, { photoURL });
    return { success: true, photoURL };
  } catch (error) {
    console.error('❌ Upload photo error:', error);
    return { success: false, error: error.message };
  }
}

export async function changePassword(newPassword) {
  try {
    const user = getCurrentUser();
    if (!user) throw new Error('User not authenticated');
    await updatePassword(user, newPassword);
    return { success: true };
  } catch (error) {
    console.error('❌ Change password error:', error);
    return { success: false, error: error.message };
  }
}

export async function deleteAccount() {
  try {
    const user = getCurrentUser();
    if (!user) throw new Error('User not authenticated');
    await deleteDoc(doc(db, 'users', user.uid));
    await user.delete();
    return { success: true };
  } catch (error) {
    console.error('❌ Delete account error:', error);
    return { success: false, error: error.message };
  }
}

console.log('👤 Profile module loaded');
