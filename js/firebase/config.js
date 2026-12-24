// ============================================================
// js/firebase/config.js
// Firebase Configuration - TCHAT by TAAGC
// ============================================================

import { initializeApp, getApps, getApp } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js';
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
  linkWithCredential,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  indexedDBLocalPersistence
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
  writeBatch,
  Timestamp,
  enableIndexedDbPersistence,
  enableMultiTabIndexedDbPersistence
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { 
  getStorage, 
  ref, 
  uploadBytes, 
  getDownloadURL, 
  deleteObject,
  uploadBytesResumable
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-storage.js';

// ─── 🔥 YOUR FIREBASE CONFIG ───
// IMPORTANT: Replace with your actual Firebase project config
const firebaseConfig = {
  apiKey: "AIzaSyB19fKuMp_E2fXJeoPDK7EhUeTE80SIYnU",
  authDomain: "tchat-26536.firebaseapp.com",
  projectId: "tchat-26536",
  storageBucket: "tchat-26536.firebasestorage.app",
  messagingSenderId: "880145634022",
  appId: "1:880145634022:web:38f3bbe5f60487075ae127",
  measurementId: "G-Y1DTZ1CQ23"
};

// ─── Initialize Firebase ───
// Reuse the app created by the dashboard bootstrap. This prevents duplicate-app
// exceptions when legacy and modular XLink modules load together.
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// ─── Auth ───
const auth = getAuth(app);
auth.useDeviceLanguage();

// ─── Firestore ───
const db = getFirestore(app);

// ─── Storage ───
const storage = getStorage(app);

// ─── Google Provider ───
const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('profile');
googleProvider.addScope('email');

// ─── Exports ───
export {
  app,
  auth,
  db,
  storage,
  googleProvider,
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
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  indexedDBLocalPersistence,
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
  Timestamp,
  enableIndexedDbPersistence,
  enableMultiTabIndexedDbPersistence,
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject,
  uploadBytesResumable
};

console.log('🔥 Firebase initialized - XLink by TAAGC');
