// ============================================================
// js/firebase/config.js
// Firebase Configuration - TAAGC Tchat
// ============================================================

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js';
import { 
  getAuth, 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
  updatePassword,
  sendEmailVerification,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithPhoneNumber,
  RecaptchaVerifier,
  PhoneAuthProvider,
  linkWithCredential
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js';
import { 
  getFirestore, 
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
  Timestamp
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { 
  getStorage, 
  ref, 
  uploadBytes, 
  getDownloadURL, 
  deleteObject,
  uploadBytesResumable
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-storage.js';

// ============================================================
// 🔥 YOUR FIREBASE CONFIG
// ============================================================
const firebaseConfig = {
  apiKey: "AIzaSyB19fKuMp_E2fXJeoPDK7EhUeTE80SIYnU",
  authDomain: "tchat-26536.firebaseapp.com",
  projectId: "tchat-26536",
  storageBucket: "tchat-26536.firebasestorage.app",
  messagingSenderId: "880145634022",
  appId: "1:880145634022:web:38f3bbe5f60487075ae127",
  measurementId: "G-Y1DTZ1CQ23"
};

const app = initializeApp(firebaseConfig);

// ─── Auth ───
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

// ─── Firestore ───
export const db = getFirestore(app);

// ─── Storage ───
export const storage = getStorage(app);

// ─── Re-export all functions ───
export {
  // Auth
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
  updatePassword,
  sendEmailVerification,
  signInWithPopup,
  signInWithPhoneNumber,
  RecaptchaVerifier,
  PhoneAuthProvider,
  linkWithCredential,
  
  // Firestore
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
  Timestamp,
  
  // Storage
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject,
  uploadBytesResumable
};

console.log('🔥 Firebase initialized - TAAGC Tchat v2.0');
