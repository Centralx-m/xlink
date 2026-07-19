// ============================================================
// js/app.js
// Main application - handles chat, auth, and UI state
// ============================================================

import { renderChatList } from './modules/sidebar.js';
import { renderMessages, sendMessage, openChat, closeChat } from './modules/chat.js';
import { updateBalance } from './modules/balance.js';
import { 
  showLoginModal, showSignupModal, closeAllModals,
  handleLogin, handleSignup, checkAuth, logoutUser
} from './auth.js';
import { chats, initialMessages } from './data/mockData.js';

// ----- State -----
export let currentBalance = 0;
export let messages = [...initialMessages];
export let currentChatId = null;
export let isLoggedIn = false;
export let currentUser = null;

// ----- DOM Refs -----
export const dom = {
  sidebar: document.getElementById('chatSidebar'),
  chatView: document.getElementById('chatView'),
  messagesArea: document.getElementById('messagesArea'),
  messageInput: document.getElementById('messageInput'),
  sendBtn: document.getElementById('sendBtn'),
  closeChatBtn: document.getElementById('closeChat'),
  searchInput: document.getElementById('searchInput'),
  balanceDisplay: document.getElementById('balanceDisplay'),
  typingIndicator: document.getElementById('typingIndicator'),
  chatPartnerName: document.getElementById('chatPartnerName'),
  chatStatus: document.getElementById('chatStatus'),
  chatAvatar: document.getElementById('chatAvatar'),
  headerAvatar: document.getElementById('headerAvatar'),
  userAvatarHeader: document.getElementById('userAvatarHeader'),
  authButtons: document.getElementById('authButtons'),
  showLoginBtn: document.getElementById('showLoginBtn'),
  showSignupBtn: document.getElementById('showSignupBtn'),
};

// ----- Initialize App -----
export function initApp() {
  // Check authentication state
  const authState = checkAuth();
  isLoggedIn = authState.isLoggedIn;
  currentUser = authState.user;

  // Update UI based on auth state
  updateAuthUI();

  // Render chat list (show locked state if not logged in)
  renderChatList(chats, isLoggedIn);

  // Render messages
  renderMessages(messages);

  // Update balance
  if (isLoggedIn) {
    currentBalance = 342.50;
    updateBalance(currentBalance);
  }

  // ----- Event Listeners -----
  dom.sendBtn.addEventListener('click', () => {
    if (!isLoggedIn) {
      showLoginModal();
      return;
    }
    sendMessage(dom.messageInput.value);
  });

  dom.messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      if (!isLoggedIn) {
        showLoginModal();
        return;
      }
      sendMessage(dom.messageInput.value);
    }
  });

  dom.closeChatBtn.addEventListener('click', closeChat);

  dom.searchInput.addEventListener('input', (e) => {
    const filtered = chats.filter(c => 
      c.name.toLowerCase().includes(e.target.value.toLowerCase())
    );
    renderChatList(filtered, isLoggedIn);
  });

  // ----- Auth button events -----
  dom.showLoginBtn.addEventListener('click', showLoginModal);
  dom.showSignupBtn.addEventListener('click', showSignupModal);

  // ----- Footer navigation -----
  document.querySelectorAll('.footer-item').forEach(item => {
    item.addEventListener('click', function() {
      document.querySelectorAll('.footer-item').forEach(i => i.classList.remove('active'));
      this.classList.add('active');
      if (this.dataset.tab !== 'chats' && dom.chatView.classList.contains('active')) {
        closeChat();
      }
      if (this.dataset.tab !== 'chats') {
        alert(`📱 ${this.dataset.tab.charAt(0).toUpperCase() + this.dataset.tab.slice(1)} tab (demo)\n\nThis feature is coming soon!`);
      }
    });
  });

  // ----- Withdraw button -----
  document.getElementById('withdrawBtn').addEventListener('click', function() {
    if (!isLoggedIn) {
      showLoginModal();
      return;
    }
    alert(`💳 Withdraw ₦${currentBalance.toFixed(2)}\n\nMinimum: ₦5.00\n\nPayment will be sent to your bank account.`);
  });

  // ----- Stats button -----
  document.getElementById('statsBtn').addEventListener('click', function() {
    if (!isLoggedIn) {
      showLoginModal();
      return;
    }
    alert(`📊 Your Stats\n\nTotal Earned: ₦${currentBalance.toFixed(2)}\nMessages Sent: 1,234\nStreak: 7 days`);
  });

  console.log('🌾 Tchat loaded');
  console.log('💡 Users must login/signup to chat and earn.');
}

// ----- Update UI based on auth state -----
export function updateAuthUI() {
  if (isLoggedIn && currentUser) {
    dom.userAvatarHeader.style.display = 'block';
    dom.authButtons.style.display = 'none';
    dom.headerAvatar.textContent = currentUser.avatar || currentUser.name.charAt(0).toUpperCase();
    dom.sendBtn.disabled = false;
    dom.sendBtn.textContent = 'Send';
    document.querySelectorAll('.chat-item').forEach(el => {
      el.classList.remove('disabled');
    });
  } else {
    dom.userAvatarHeader.style.display = 'none';
    dom.authButtons.style.display = 'flex';
    dom.sendBtn.disabled = true;
    dom.sendBtn.textContent = '🔒 Login to Chat';
    document.querySelectorAll('.chat-item').forEach(el => {
      el.classList.add('disabled');
    });
  }
}

// ----- Handle login success -----
export function onLoginSuccess(user) {
  isLoggedIn = true;
  currentUser = user;
  currentBalance = 342.50;
  updateBalance(currentBalance);
  updateAuthUI();
  renderChatList(chats, true);
  closeAllModals();
  alert(`👋 Welcome back, ${user.name}!`);
}

// ----- Handle signup success -----
export function onSignupSuccess(user) {
  isLoggedIn = true;
  currentUser = user;
  currentBalance = 0;
  updateBalance(currentBalance);
  updateAuthUI();
  renderChatList(chats, true);
  closeAllModals();
  alert(`🎉 Welcome to Tchat, ${user.name}! Start chatting to earn money.`);
}

// ----- Handle logout -----
export function onLogout() {
  isLoggedIn = false;
  currentUser = null;
  currentBalance = 0;
  updateBalance(currentBalance);
  updateAuthUI();
  renderChatList(chats, false);
  if (dom.chatView.classList.contains('active')) {
    closeChat();
  }
  alert('👋 You have been signed out.');
}

// Start the app
initApp();
