// ============================================================
// js/modules/auth.js
// Authentication with Email + Phone
// ============================================================

import { 
  auth, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
  onAuthStateChanged,
  db,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  serverTimestamp
} from '../firebase/config.js';

// ============================================================
// STATE
// ============================================================
export let currentUser = null;
export let isLoggedIn = false;
export let authReady = false;

// ============================================================
// AUTH STATE OBSERVER
// ============================================================
export function initAuth(onAuthChange) {
  onAuthStateChanged(auth, async (user) => {
    authReady = true;
    
    if (user) {
      isLoggedIn = true;
      currentUser = {
        uid: user.uid,
        email: user.email,
        phoneNumber: user.phoneNumber || null,
        displayName: user.displayName || user.email?.split('@')[0] || 'User',
        photoURL: user.photoURL || null
      };
      
      await updateUserDocument(user);
      console.log('✅ User logged in:', currentUser.displayName);
    } else {
      isLoggedIn = false;
      currentUser = null;
      console.log('❌ User logged out');
    }
    
    if (onAuthChange) onAuthChange(currentUser);
  });
}

// ============================================================
// UPDATE USER DOCUMENT
// ============================================================
async function updateUserDocument(user) {
  try {
    const userRef = doc(db, 'users', user.uid);
    const userDoc = await getDoc(userRef);
    
    if (!userDoc.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        email: user.email,
        phoneNumber: user.phoneNumber || null,
        displayName: user.displayName || user.email?.split('@')[0] || 'User',
        username: user.displayName?.toLowerCase().replace(/\s/g, '') || user.email?.split('@')[0] || 'user',
        photoURL: user.photoURL || null,
        coverPhoto: null,
        bio: '',
        location: '',
        website: '',
        createdAt: serverTimestamp(),
        lastSeen: serverTimestamp(),
        isOnline: true,
        balance: 0,
        totalEarned: 0,
        messagesSent: 0,
        followers: 0,
        following: 0,
        posts: 0
      });
    } else {
      await updateDoc(userRef, {
        lastSeen: serverTimestamp(),
        isOnline: true
      });
    }
  } catch (error) {
    console.error('Error updating user document:', error);
  }
}

// ============================================================
// LOGIN WITH EMAIL
// ============================================================
export async function loginUser(email, password) {
  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    return { success: true, user: userCredential.user };
  } catch (error) {
    console.error('Login error:', error);
    return { success: false, error: error.message };
  }
}

// ============================================================
// REGISTER WITH EMAIL + PHONE
// ============================================================
export async function registerUser(email, password, displayName, phoneNumber = '') {
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    
    await updateProfile(userCredential.user, { 
      displayName: displayName
    });
    
    await setDoc(doc(db, 'users', userCredential.user.uid), {
      uid: userCredential.user.uid,
      email: email,
      phoneNumber: phoneNumber || null,
      displayName: displayName,
      username: displayName.toLowerCase().replace(/\s/g, '') + Math.floor(Math.random() * 1000),
      photoURL: null,
      coverPhoto: null,
      bio: '',
      location: '',
      website: '',
      createdAt: serverTimestamp(),
      lastSeen: serverTimestamp(),
      isOnline: true,
      balance: 0,
      totalEarned: 0,
      messagesSent: 0,
      followers: 0,
      following: 0,
      posts: 0
    });
    
    return { success: true, user: userCredential.user };
  } catch (error) {
    console.error('Registration error:', error);
    return { success: false, error: error.message };
  }
}

// ============================================================
// GET USER PROFILE
// ============================================================
export async function getUserProfile(uid) {
  try {
    const userRef = doc(db, 'users', uid);
    const userDoc = await getDoc(userRef);
    if (userDoc.exists()) {
      return { success: true, data: userDoc.data() };
    }
    return { success: false, error: 'User not found' };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// UPDATE USER PROFILE
// ============================================================
export async function updateUserProfile(uid, data) {
  try {
    const userRef = doc(db, 'users', uid);
    await updateDoc(userRef, data);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// LOGOUT
// ============================================================
export async function logoutUser() {
  try {
    const user = auth.currentUser;
    if (user) {
      const userRef = doc(db, 'users', user.uid);
      await updateDoc(userRef, { isOnline: false });
    }
    await signOut(auth);
    localStorage.removeItem('tchat_user');
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

export function getCurrentUser() { return currentUser; }
export function isUserLoggedIn() { return isLoggedIn; }
