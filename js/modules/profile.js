// ============================================================
// js/modules/profile.js
// Profile Page - User profile with balance
// ============================================================

import { currentUser, currentBalance } from '../app.js';

// Load profile data
export function loadProfile() {
  const user = JSON.parse(localStorage.getItem('tchat_user'));
  if (user) {
    document.getElementById('profileAvatarLarge').textContent = user.avatar || user.name.charAt(0).toUpperCase();
    document.getElementById('profileName').textContent = user.name || 'John Doe';
  }
  
  // Update balance
  const balance = currentBalance || 342.50;
  document.getElementById('profileBalanceDisplay').textContent = `₦${balance.toFixed(2)}`;
  document.getElementById('totalEarned').textContent = `₦${balance.toFixed(2)}`;
}

export function updateProfile(balance) {
  const display = document.getElementById('profileBalanceDisplay');
  if (display) {
    display.textContent = `₦${balance.toFixed(2)}`;
  }
  const earned = document.getElementById('totalEarned');
  if (earned) {
    earned.textContent = `₦${balance.toFixed(2)}`;
  }
}

// Load on page ready
document.addEventListener('DOMContentLoaded', loadProfile);
