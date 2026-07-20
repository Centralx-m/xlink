// ============================================================
// js/profile.js
// Full Profile Management - TCHAT
// ============================================================

import {
  db,
  auth,
  storage,
  doc,
  getDoc,
  updateDoc,
  serverTimestamp,
  ref,
  uploadBytes,
  getDownloadURL,
  updateProfile,
  updatePassword,
  sendEmailVerification,
  deleteDoc,
  collection,
  query,
  where,
  getDocs,
  deleteUser
} from './firebase/config.js';

import { getCurrentUser, signOutUser } from './auth.js';

// ─── State ───
let profileListeners = [];

// ─── Get User Profile ───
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

// ─── Update Profile ───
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

// ─── Upload Profile Photo ───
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

// ─── Change Password ───
export async function changePassword(currentPassword, newPassword) {
  try {
    const user = getCurrentUser();
    if (!user) throw new Error('User not authenticated');

    // Re-authenticate first
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
    
    await updatePassword(user, newPassword);
    return { success: true };
  } catch (error) {
    console.error('❌ Change password error:', error);
    return { success: false, error: error.message };
  }
}

// ─── Send Verification Email ───
export async function resendVerificationEmail() {
  try {
    const user = getCurrentUser();
    if (!user) throw new Error('User not authenticated');

    await sendEmailVerification(user);
    return { success: true };
  } catch (error) {
    console.error('❌ Resend verification error:', error);
    return { success: false, error: error.message };
  }
}

// ─── Delete Account ───
export async function deleteAccount() {
  try {
    const user = getCurrentUser();
    if (!user) throw new Error('User not authenticated');

    // Delete user document
    await deleteDoc(doc(db, 'users', user.uid));
    
    // Delete user's messages
    const messagesQuery = query(
      collection(db, 'messages'),
      where('senderId', '==', user.uid)
    );
    const messagesSnap = await getDocs(messagesQuery);
    const batch = db.batch();
    messagesSnap.forEach(doc => batch.delete(doc.ref));
    await batch.commit();

    // Delete user's chats
    const userDoc = await getDoc(doc(db, 'users', user.uid));
    const chats = userDoc.data()?.chats || [];
    for (const chatId of chats) {
      await updateDoc(doc(db, 'chats', chatId), {
        participants: arrayRemove(user.uid)
      });
    }

    // Delete storage files
    const storageRef = ref(storage, `profiles/${user.uid}`);
    try {
      await deleteObject(storageRef);
    } catch (e) {}

    // Delete auth account
    await deleteUser(user);
    
    return { success: true };
  } catch (error) {
    console.error('❌ Delete account error:', error);
    return { success: false, error: error.message };
  }
}

// ─── Get User Stats ───
export async function getUserStats(uid) {
  try {
    const user = getCurrentUser();
    if (!user) throw new Error('User not authenticated');

    // Count messages
    const messagesQuery = query(
      collection(db, 'messages'),
      where('senderId', '==', uid)
    );
    const messagesSnap = await getDocs(messagesQuery);
    const totalMessages = messagesSnap.size;

    // Count groups
    const groupsQuery = query(
      collection(db, 'chats'),
      where('participants', 'array-contains', uid),
      where('type', '==', 'group')
    );
    const groupsSnap = await getDocs(groupsQuery);

    // Count files
    const filesQuery = query(
      collection(db, 'messages'),
      where('senderId', '==', uid),
      where('type', 'in', ['image', 'file', 'video', 'audio'])
    );
    const filesSnap = await getDocs(filesQuery);

    return {
      success: true,
      data: {
        totalMessages,
        groupsJoined: groupsSnap.size,
        filesShared: filesSnap.size
      }
    };
  } catch (error) {
    console.error('❌ Get stats error:', error);
    return { success: false, error: error.message };
  }
}

// ─── Listen to Profile Changes ───
export function listenToProfile(uid, callback) {
  const unsubscribe = onSnapshot(doc(db, 'users', uid), (docSnap) => {
    if (docSnap.exists()) {
      callback({ id: docSnap.id, ...docSnap.data() });
    }
  });
  
  profileListeners.push(unsubscribe);
  return unsubscribe;
}

// ─── Cleanup ───
export function cleanupProfileListeners() {
  profileListeners.forEach(unsubscribe => unsubscribe());
  profileListeners = [];
}

console.log('👤 Profile module loaded');
