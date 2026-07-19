// ============================================================
// js/auth.js
// Authentication logic - Login, Signup, Logout
// ============================================================

import { onLoginSuccess, onSignupSuccess, onLogout } from './app.js';

// ----- DOM Refs -----
const loginModal = document.getElementById('loginModal');
const signupModal = document.getElementById('signupModal');
const loginForm = document.getElementById('loginForm');
const signupForm = document.getElementById('signupForm');

// ----- Modal Controls -----
export function showLoginModal() {
  loginModal.classList.add('active');
  signupModal.classList.remove('active');
}

export function showSignupModal() {
  signupModal.classList.add('active');
  loginModal.classList.remove('active');
}

export function closeAllModals() {
  loginModal.classList.remove('active');
  signupModal.classList.remove('active');
}

// Close modals on backdrop click
loginModal.addEventListener('click', function(e) {
  if (e.target === this) closeAllModals();
});
signupModal.addEventListener('click', function(e) {
  if (e.target === this) closeAllModals();
});

// Close buttons
document.getElementById('closeLoginModal').addEventListener('click', closeAllModals);
document.getElementById('closeSignupModal').addEventListener('click', closeAllModals);

// Switch between login and signup
document.getElementById('switchToSignup').addEventListener('click', function(e) {
  e.preventDefault();
  showSignupModal();
});
document.getElementById('switchToLogin').addEventListener('click', function(e) {
  e.preventDefault();
  showLoginModal();
});

// ----- Password Toggle -----
document.querySelectorAll('.toggle-password').forEach(btn => {
  btn.addEventListener('click', function() {
    const input = this.parentElement.querySelector('input');
    const icon = this.querySelector('i');
    if (input.type === 'password') {
      input.type = 'text';
      icon.className = 'fas fa-eye-slash';
    } else {
      input.type = 'password';
      icon.className = 'fas fa-eye';
    }
  });
});

// ----- Helper Functions -----
function showError(form, message) {
  const existing = form.querySelector('.auth-error');
  if (existing) existing.remove();
  const errorDiv = document.createElement('div');
  errorDiv.className = 'auth-error';
  errorDiv.innerHTML = `<i class="fas fa-exclamation-circle"></i> ${message}`;
  form.insertBefore(errorDiv, form.firstChild);
}

function showSuccess(form, message) {
  const existing = form.querySelector('.auth-success');
  if (existing) existing.remove();
  const successDiv = document.createElement('div');
  successDiv.className = 'auth-success';
  successDiv.innerHTML = `<i class="fas fa-check-circle"></i> ${message}`;
  form.insertBefore(successDiv, form.firstChild);
}

function removeMessages(form) {
  form.querySelectorAll('.auth-error, .auth-success').forEach(el => el.remove());
}

// ----- Login Handler -----
loginForm.addEventListener('submit', function(e) {
  e.preventDefault();
  removeMessages(this);

  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const remember = document.getElementById('rememberMe').checked;

  if (!email || !password) {
    showError(this, 'Please fill in all fields');
    return;
  }
  if (!email.includes('@')) {
    showError(this, 'Please enter a valid email address');
    return;
  }
  if (password.length < 6) {
    showError(this, 'Password must be at least 6 characters');
    return;
  }

  const btn = this.querySelector('.auth-btn');
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Signing in...';
  btn.disabled = true;

  // Simulate authentication
  setTimeout(() => {
    const user = {
      name: email.split('@')[0],
      email: email,
      avatar: email.split('@')[0].charAt(0).toUpperCase(),
      loggedIn: true
    };
    localStorage.setItem('tchat_user', JSON.stringify(user));
    if (remember) {
      localStorage.setItem('tchat_remember', 'true');
    }
    onLoginSuccess(user);
    btn.innerHTML = '<i class="fas fa-sign-in-alt"></i> Sign In';
    btn.disabled = false;
    loginForm.reset();
  }, 1200);
});

// ----- Signup Handler -----
signupForm.addEventListener('submit', function(e) {
  e.preventDefault();
  removeMessages(this);

  const name = document.getElementById('signupName').value.trim();
  const email = document.getElementById('signupEmail').value.trim();
  const password = document.getElementById('signupPassword').value;
  const confirm = document.getElementById('signupConfirmPassword').value;
  const agree = document.getElementById('agreeTerms').checked;

  if (!name || !email || !password || !confirm) {
    showError(this, 'Please fill in all fields');
    return;
  }
  if (name.length < 2) {
    showError(this, 'Name must be at least 2 characters');
    return;
  }
  if (!email.includes('@')) {
    showError(this, 'Please enter a valid email address');
    return;
  }
  if (password.length < 6) {
    showError(this, 'Password must be at least 6 characters');
    return;
  }
  if (password !== confirm) {
    showError(this, 'Passwords do not match');
    return;
  }
  if (!agree) {
    showError(this, 'You must agree to the Terms of Service');
    return;
  }

  const btn = this.querySelector('.auth-btn');
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creating account...';
  btn.disabled = true;

  // Simulate signup
  setTimeout(() => {
    const user = {
      name: name,
      email: email,
      avatar: name.charAt(0).toUpperCase(),
      loggedIn: true
    };
    localStorage.setItem('tchat_user', JSON.stringify(user));
    onSignupSuccess(user);
    btn.innerHTML = '<i class="fas fa-user-plus"></i> Create Account';
    btn.disabled = false;
    signupForm.reset();
  }, 1500);
});

// ----- Check Auth State -----
export function checkAuth() {
  const user = JSON.parse(localStorage.getItem('tchat_user'));
  if (user && user.loggedIn) {
    return { isLoggedIn: true, user: user };
  }
  return { isLoggedIn: false, user: null };
}

// ----- Logout -----
export function logoutUser() {
  localStorage.removeItem('tchat_user');
  localStorage.removeItem('tchat_remember');
  onLogout();
}

// ----- Forgot Password (Demo) -----
document.querySelector('.forgot-link')?.addEventListener('click', function(e) {
  e.preventDefault();
  alert('🔐 Password reset (demo)\n\nA reset link will be sent to your email.');
});

console.log('🔐 Auth module loaded');
