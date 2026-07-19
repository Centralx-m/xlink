// ============================================================
// js/modules/profile.js
// Profile with Firestore Data
// ============================================================

import { db, doc, getDoc, updateDoc, serverTimestamp } from '../firebase/config.js';
import { currentUser, isLoggedIn, currentBalance } from '../app.js';

// ============================================================
// LOAD PROFILE
// ============================================================
export async function loadProfile() {
  if (!isLoggedIn || !currentUser) {
    window.location.href = 'index.html';
    return;
  }

  try {
    const userRef = doc(db, 'users', currentUser.uid);
    const userDoc = await getDoc(userRef);
    
    if (userDoc.exists()) {
      const data = userDoc.data();
      
      // Update profile UI
      document.getElementById('profileAvatarLarge').textContent = data.displayName?.charAt(0).toUpperCase() || 'U';
      document.getElementById('profileName').textContent = data.displayName || 'User';
      document.getElementById('profileStatusBadge').textContent = '🟢 Online';
      document.getElementById('profileBalanceDisplay').textContent = `₦${(data.balance || 0).toFixed(2)}`;
      document.getElementById('totalEarned').textContent = `₦${(data.totalEarned || 0).toFixed(2)}`;
      
      // Stats
      const messagesSent = data.messagesSent || 0;
      document.getElementById('messagesSent').textContent = messagesSent;
      
      // Streak (placeholder)
      document.getElementById('chatStreak').textContent = data.streak || 0;
    }
  } catch (error) {
    console.error('Error loading profile:', error);
  }
}

// ============================================================
// UPDATE PROFILE
// ============================================================
export async function updateProfileUI(balance) {
  const display = document.getElementById('profileBalanceDisplay');
  if (display) {
    display.textContent = `₦${balance.toFixed(2)}`;
  }
  const earned = document.getElementById('totalEarned');
  if (earned) {
    earned.textContent = `₦${balance.toFixed(2)}`;
  }
}

// ============================================================
// UPDATE USER PROFILE IN FIRESTORE
// ============================================================
export async function updateUserProfile(data) {
  if (!currentUser) return;
  
  try {
    const userRef = doc(db, 'users', currentUser.uid);
    await updateDoc(userRef, {
      ...data,
      updatedAt: serverTimestamp()
    });
    return { success: true };
  } catch (error) {
    console.error('Error updating profile:', error);
    return { success: false, error: error.message };
  }
}
