// ============================================================
// js/auth.js
// Authentication Logic - TCHAT by TAAGC
// ============================================================

import {
  auth,
  db,
  googleProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
  sendEmailVerification,
  signInWithPopup,
  doc,
  setDoc,
  getDoc,
  serverTimestamp
} from './firebase/config.js';

let currentUser = null;
let authListeners = [];

export function initAuth(callback) {
  return onAuthStateChanged(auth, async (user) => {
    currentUser = user;
    if (user) {
      await updateUserStatus(user.uid, 'online');
      console.log('✅ User signed in:', user.email);
    } else {
      console.log('❌ User signed out');
    }
    authListeners.forEach(fn => fn(user));
    if (callback) callback(user);
  });
}

export function addAuthListener(fn) {
  authListeners.push(fn);
  if (currentUser) fn(currentUser);
}

export function getCurrentUser() {
  return currentUser;
}

export async function signUp(email, password, displayName, phone = '') {
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    await updateProfile(user, { displayName });
    await setDoc(doc(db, 'users', user.uid), {
      uid: user.uid,
      email: user.email,
      displayName: displayName || user.email.split('@')[0],
      phone: phone,
      photoURL: '',
      status: 'online',
      lastSeen: serverTimestamp(),
      createdAt: serverTimestamp(),
      bio: '',
      role: 'user',
      followers: [],
      following: [],
      preferences: { theme: 'dark', notifications: true, language: 'en' },
      online: true
    });
    await sendEmailVerification(user);
    return { success: true, user };
  } catch (error) {
    console.error('❌ Sign up error:', error);
    return { success: false, error: error.message };
  }
}

export async function signIn(email, password) {
  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    await updateUserStatus(userCredential.user.uid, 'online');
    return { success: true, user: userCredential.user };
  } catch (error) {
    console.error('❌ Sign in error:', error);
    return { success: false, error: error.message };
  }
}

export async function signInWithGoogle() {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;
    const userDoc = await getDoc(doc(db, 'users', user.uid));
    if (!userDoc.exists()) {
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName || user.email.split('@')[0],
        photoURL: user.photoURL || '',
        status: 'online',
        lastSeen: serverTimestamp(),
        createdAt: serverTimestamp(),
        bio: '',
        role: 'user',
        followers: [],
        following: [],
        preferences: { theme: 'dark', notifications: true, language: 'en' },
        online: true
      });
    } else {
      await updateUserStatus(user.uid, 'online');
    }
    return { success: true, user };
  } catch (error) {
    console.error('❌ Google sign in error:', error);
    return { success: false, error: error.message };
  }
}

export async function signOutUser() {
  try {
    if (currentUser) {
      await updateUserStatus(currentUser.uid, 'offline');
    }
    await signOut(auth);
    return { success: true };
  } catch (error) {
    console.error('❌ Sign out error:', error);
    return { success: false, error: error.message };
  }
}

export async function resetPassword(email) {
  try {
    await sendPasswordResetEmail(auth, email);
    return { success: true };
  } catch (error) {
    console.error('❌ Reset password error:', error);
    return { success: false, error: error.message };
  }
}

export async function updateUserStatus(uid, status) {
  try {
    await updateDoc(doc(db, 'users', uid), {
      status: status,
      lastSeen: serverTimestamp(),
      online: status === 'online'
    });
    return { success: true };
  } catch (error) {
    console.error('❌ Update status error:', error);
    return { success: false, error: error.message };
  }
}

export async function getUserData(uid) {
  try {
    const docSnap = await getDoc(doc(db, 'users', uid));
    if (docSnap.exists()) {
      return { success: true, data: docSnap.data() };
    }
    return { success: false, error: 'User not found' };
  } catch (error) {
    console.error('❌ Get user error:', error);
    return { success: false, error: error.message };
  }
}

console.log('🔐 Auth module loaded');
