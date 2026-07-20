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
  setPersistence,
  browserLocalPersistence,
  doc,
  setDoc,
  getDoc,
  serverTimestamp
} from './firebase/config.js';

// ─── State ───
let currentUser = null;
let authListeners = [];
let authInitialized = false;

// ─── Initialize Auth with Persistence ───
export async function initAuth(callback) {
  if (authInitialized) return;
  authInitialized = true;

  // Set persistence to LOCAL (keeps user logged in)
  try {
    await setPersistence(auth, browserLocalPersistence);
    console.log('🔐 Auth persistence set to LOCAL');
  } catch (error) {
    console.error('❌ Auth persistence error:', error);
  }

  return onAuthStateChanged(auth, async (user) => {
    currentUser = user;
    
    if (user) {
      console.log('✅ User signed in:', user.email);
      // Update user status
      await updateUserStatus(user.uid, 'online');
    } else {
      console.log('❌ User signed out');
    }
    
    // Notify all listeners
    authListeners.forEach(fn => {
      try { fn(user); } catch (e) { console.error('Listener error:', e); }
    });
    
    if (callback) {
      try { callback(user); } catch (e) { console.error('Callback error:', e); }
    }
  });
}

// ─── Add Auth Listener ───
export function addAuthListener(fn) {
  authListeners.push(fn);
  if (currentUser) {
    try { fn(currentUser); } catch (e) { console.error('Listener error:', e); }
  }
  // Return unsubscribe function
  return () => {
    const index = authListeners.indexOf(fn);
    if (index > -1) authListeners.splice(index, 1);
  };
}

// ─── Get Current User ───
export function getCurrentUser() {
  return currentUser || auth.currentUser;
}

// ─── Check if User is Authenticated ───
export function isAuthenticated() {
  return !!getCurrentUser();
}

// ─── Sign Up ───
export async function signUp(email, password, displayName, phone = '') {
  try {
    console.log('📝 Signing up:', email);
    
    // Validate inputs
    if (!email || !password || !displayName) {
      throw new Error('All fields are required');
    }
    if (password.length < 6) {
      throw new Error('Password must be at least 6 characters');
    }

    // Create user
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    console.log('✅ User created:', user.uid);

    // Update profile
    await updateProfile(user, { displayName });
    console.log('✅ Profile updated');

    // Create user document in Firestore
    const userData = {
      uid: user.uid,
      email: user.email,
      displayName: displayName || user.email.split('@')[0],
      phone: phone || '',
      photoURL: '',
      status: 'online',
      lastSeen: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      bio: '',
      role: 'user',
      followers: [],
      following: [],
      chats: [],
      preferences: {
        theme: 'dark',
        notifications: true,
        language: 'en'
      },
      online: true,
      emailVerified: user.emailVerified
    };

    await setDoc(doc(db, 'users', user.uid), userData);
    console.log('✅ User document created');

    // Send verification email
    try {
      await sendEmailVerification(user);
      console.log('✅ Verification email sent');
    } catch (e) {
      console.warn('⚠️ Could not send verification email:', e.message);
    }

    return { success: true, user };

  } catch (error) {
    console.error('❌ Sign up error:', error);
    return { 
      success: false, 
      error: error.message,
      code: error.code
    };
  }
}

// ─── Sign In ───
export async function signIn(email, password) {
  try {
    console.log('🔑 Signing in:', email);
    
    if (!email || !password) {
      throw new Error('Email and password are required');
    }

    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    console.log('✅ User signed in:', user.uid);

    // Update status
    await updateUserStatus(user.uid, 'online');

    return { success: true, user };

  } catch (error) {
    console.error('❌ Sign in error:', error);
    
    let message = error.message;
    if (error.code === 'auth/user-not-found') {
      message = 'No account found with this email';
    } else if (error.code === 'auth/wrong-password') {
      message = 'Incorrect password';
    } else if (error.code === 'auth/invalid-email') {
      message = 'Invalid email address';
    } else if (error.code === 'auth/user-disabled') {
      message = 'This account has been disabled';
    } else if (error.code === 'auth/too-many-requests') {
      message = 'Too many attempts. Please try again later';
    }
    
    return { 
      success: false, 
      error: message,
      code: error.code
    };
  }
}

// ─── Sign In with Google ───
export async function signInWithGoogle() {
  try {
    console.log('🔑 Signing in with Google');
    
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;
    console.log('✅ Google user:', user.uid);

    // Check if user document exists
    const userDoc = await getDoc(doc(db, 'users', user.uid));
    
    if (!userDoc.exists()) {
      // Create user document
      const userData = {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName || user.email.split('@')[0],
        photoURL: user.photoURL || '',
        status: 'online',
        lastSeen: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        bio: '',
        role: 'user',
        followers: [],
        following: [],
        chats: [],
        preferences: {
          theme: 'dark',
          notifications: true,
          language: 'en'
        },
        online: true,
        emailVerified: user.emailVerified
      };
      await setDoc(doc(db, 'users', user.uid), userData);
      console.log('✅ Google user document created');
    } else {
      // Update existing user
      await updateDoc(doc(db, 'users', user.uid), {
        status: 'online',
        online: true,
        lastSeen: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }

    return { success: true, user };

  } catch (error) {
    console.error('❌ Google sign in error:', error);
    
    let message = error.message;
    if (error.code === 'auth/popup-closed-by-user') {
      message = 'Sign in cancelled';
    } else if (error.code === 'auth/popup-blocked') {
      message = 'Pop-up blocked. Please allow pop-ups for this site';
    }
    
    return { 
      success: false, 
      error: message,
      code: error.code
    };
  }
}

// ─── Sign Out ───
export async function signOutUser() {
  try {
    const user = getCurrentUser();
    if (user) {
      await updateUserStatus(user.uid, 'offline');
    }
    await signOut(auth);
    currentUser = null;
    console.log('✅ User signed out');
    return { success: true };
  } catch (error) {
    console.error('❌ Sign out error:', error);
    return { success: false, error: error.message };
  }
}

// ─── Reset Password ───
export async function resetPassword(email) {
  try {
    await sendPasswordResetEmail(auth, email);
    console.log('✅ Password reset email sent');
    return { success: true };
  } catch (error) {
    console.error('❌ Reset password error:', error);
    return { success: false, error: error.message };
  }
}

// ─── Update User Status ───
export async function updateUserStatus(uid, status) {
  try {
    await updateDoc(doc(db, 'users', uid), {
      status: status,
      online: status === 'online',
      lastSeen: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    return { success: true };
  } catch (error) {
    console.error('❌ Update status error:', error);
    return { success: false, error: error.message };
  }
}

// ─── Get User Data ───
export async function getUserData(uid) {
  try {
    const docSnap = await getDoc(doc(db, 'users', uid));
    if (docSnap.exists()) {
      return { success: true, data: { id: docSnap.id, ...docSnap.data() } };
    }
    return { success: false, error: 'User not found' };
  } catch (error) {
    console.error('❌ Get user error:', error);
    return { success: false, error: error.message };
  }
}

// ─── Resend Verification Email ───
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

console.log('🔐 Auth module loaded');
