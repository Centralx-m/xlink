// ============================================================
// js/auth.js
// Firebase Authentication Logic
// ============================================================

import { 
  auth, 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  signOut,
  updateProfile,
  db,
  doc,
  setDoc,
  serverTimestamp
} from './firebase/config.js';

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
      // User is signed in
      isLoggedIn = true;
      currentUser = {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName || user.email?.split('@')[0] || 'User',
        photoURL: user.photoURL || null
      };
      
      // Update user profile in Firestore if needed
      const userRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userRef);
      if (!userDoc.exists()) {
        await setDoc(userRef, {
          uid: user.uid,
          email: user.email,
          displayName: currentUser.displayName,
          photoURL: currentUser.photoURL,
          createdAt: serverTimestamp(),
          lastSeen: serverTimestamp(),
          balance: 0,
          totalEarned: 0
        });
      } else {
        // Update last seen
        await updateDoc(userRef, {
          lastSeen: serverTimestamp()
        });
      }
      
      console.log('✅ User logged in:', currentUser.displayName);
    } else {
      // User is signed out
      isLoggedIn = false;
      currentUser = null;
      console.log('❌ User logged out');
    }
    
    if (onAuthChange) onAuthChange(currentUser);
  });
}

// ============================================================
// LOGIN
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
// SIGNUP
// ============================================================
export async function signupUser(email, password, displayName) {
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    // Update profile
    await updateProfile(userCredential.user, { displayName });
    
    // Create user document in Firestore
    await setDoc(doc(db, 'users', userCredential.user.uid), {
      uid: userCredential.user.uid,
      email: email,
      displayName: displayName,
      photoURL: null,
      createdAt: serverTimestamp(),
      lastSeen: serverTimestamp(),
      balance: 0,
      totalEarned: 0
    });
    
    return { success: true, user: userCredential.user };
  } catch (error) {
    console.error('Signup error:', error);
    return { success: false, error: error.message };
  }
}

// ============================================================
// LOGOUT
// ============================================================
export async function logoutUser() {
  try {
    await signOut(auth);
    return { success: true };
  } catch (error) {
    console.error('Logout error:', error);
    return { success: false, error: error.message };
  }
}

// ============================================================
// GET CURRENT USER
// ============================================================
export function getCurrentUser() {
  return currentUser;
}

export function isUserLoggedIn() {
  return isLoggedIn;
}
