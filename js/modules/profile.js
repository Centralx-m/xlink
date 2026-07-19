// ============================================================
// js/modules/profile.js
// Profile Modal Functions
// ============================================================

import { isLoggedIn, currentUser, currentBalance, showLoginModal } from '../app.js';

const profileModal = document.getElementById('profileModal');
const closeProfileModalBtn = document.getElementById('closeProfileModal');

export function openProfileModal() {
  if (!isLoggedIn) {
    showLoginModal();
    return;
  }
  
  // Update profile info
  document.getElementById('profileAvatarLarge').textContent = currentUser?.avatar || 'JD';
  document.getElementById('profileName').textContent = currentUser?.name || 'John Doe';
  document.getElementById('profileBalanceDisplay').textContent = `₦${currentBalance.toFixed(2)}`;
  document.getElementById('totalEarned').textContent = `₦${currentBalance.toFixed(2)}`;
  
  profileModal.classList.add('active');
}

export function closeProfileModal() {
  profileModal.classList.remove('active');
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

// Close profile modal on backdrop click
profileModal?.addEventListener('click', function(e) {
  if (e.target === this) closeProfileModal();
});

closeProfileModalBtn?.addEventListener('click', closeProfileModal);

// Profile withdraw button
document.getElementById('profileWithdrawBtn')?.addEventListener('click', function() {
  if (!isLoggedIn) {
    showLoginModal();
    return;
  }
  alert(`💳 Withdraw ₦${currentBalance.toFixed(2)}\n\nMinimum: ₦5.00\n\nPayment will be sent to your bank account.`);
  closeProfileModal();
});

// Profile settings items
document.getElementById('editProfileBtn')?.addEventListener('click', function() {
  alert('✏️ Edit Profile (demo)');
});

document.getElementById('notificationsBtn')?.addEventListener('click', function() {
  alert('🔔 Notifications (demo)');
});

document.getElementById('privacyBtn')?.addEventListener('click', function() {
  alert('🔒 Privacy (demo)');
});

// Logout from profile
document.getElementById('logoutBtn')?.addEventListener('click', function() {
  if (confirm('Are you sure you want to sign out?')) {
    logoutUser();
    closeProfileModal();
  }
});
