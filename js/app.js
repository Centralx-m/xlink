// ============================================================
// js/app.js
// Main Application - Loads all components and handles routing
// ============================================================

import { renderChatList } from './modules/sidebar.js';
import { renderMessages, sendMessage, openChat, closeChat } from './modules/chat.js';
import { openProfileModal, closeProfileModal, updateProfile } from './modules/profile.js';
import { 
  showLoginModal, showSignupModal, closeAllModals,
  handleLogin, handleSignup, checkAuth, logoutUser
} from './auth.js';
import { chats, initialMessages } from './data/mockData.js';

// ============================================================
// STATE
// ============================================================
export let currentBalance = 0;
export let messages = [...initialMessages];
export let currentChatId = null;
export let isLoggedIn = false;
export let currentUser = null;

// ============================================================
// DOM REFS
// ============================================================
export const dom = {
  header: document.getElementById('headerContainer'),
  sidebar: document.getElementById('sidebarContainer'),
  footer: document.getElementById('footerContainer'),
  chatList: document.getElementById('chatList'),
  chatView: document.getElementById('chatView'),
  messagesArea: document.getElementById('messagesArea'),
  messageInput: document.getElementById('messageInput'),
  sendBtn: document.getElementById('sendBtn'),
  closeChatBtn: document.getElementById('closeChat'),
  searchInput: document.getElementById('searchInput'),
  typingIndicator: document.getElementById('typingIndicator'),
  chatPartnerName: document.getElementById('chatPartnerName'),
  chatStatus: document.getElementById('chatStatus'),
  chatAvatar: document.getElementById('chatAvatar'),
  headerAvatar: document.getElementById('headerAvatar'),
  userAvatarHeader: document.getElementById('userAvatarHeader'),
  authButtons: document.getElementById('authButtons'),
  showLoginBtn: document.getElementById('showLoginBtn'),
  showSignupBtn: document.getElementById('showSignupBtn'),
  hamburgerBtn: document.getElementById('hamburgerBtn'),
  sidebarOverlay: document.getElementById('sidebarOverlay'),
};

// ============================================================
// LOAD COMPONENTS
// ============================================================
async function loadComponent(id, url) {
  try {
    const response = await fetch(url);
    const html = await response.text();
    const container = document.getElementById(id);
    if (container) {
      container.innerHTML = html;
    }
    return true;
  } catch (error) {
    console.error(`Failed to load ${url}:`, error);
    return false;
  }
}

async function loadAllComponents() {
  await loadComponent('headerContainer', 'components/ui/Header.html');
  await loadComponent('sidebarContainer', 'components/ui/Sidebar.html');
  await loadComponent('footerContainer', 'components/ui/Footer.html');
  
  // Re-initialize after components are loaded
  initApp();
}

// ============================================================
// NAVIGATION
// ============================================================
export function navigateTo(page) {
  // Update footer active tab
  document.querySelectorAll('.footer-item').forEach(item => {
    item.classList.toggle('active', item.dataset.tab === page);
  });
  
  // Close sidebar on mobile
  closeSidebar();
}

// ============================================================
// SIDEBAR CONTROLS
// ============================================================
export function toggleSidebar() {
  const sidebar = document.getElementById('sidebarContainer');
  const overlay = document.getElementById('sidebarOverlay');
  if (sidebar) {
    sidebar.classList.toggle('open');
    overlay.classList.toggle('active');
  }
}

export function closeSidebar() {
  const sidebar = document.getElementById('sidebarContainer');
  const overlay = document.getElementById('sidebarOverlay');
  if (sidebar) {
    sidebar.classList.remove('open');
    overlay.classList.remove('active');
  }
}

// ============================================================
// AUTH UI UPDATE
// ============================================================
export function updateAuthUI() {
  const avatar = document.getElementById('headerAvatar');
  const userAvatar = document.getElementById('userAvatarHeader');
  const authBtns = document.getElementById('authButtons');
  const sendBtn = document.getElementById('sendBtn');
  
  if (isLoggedIn && currentUser) {
    if (userAvatar) userAvatar.style.display = 'block';
    if (authBtns) authBtns.style.display = 'none';
    if (avatar) avatar.textContent = currentUser.avatar || currentUser.name.charAt(0).toUpperCase();
    if (sendBtn) {
      sendBtn.disabled = false;
      sendBtn.textContent = 'Send';
    }
    document.querySelectorAll('.chat-item').forEach(el => el.classList.remove('disabled'));
  } else {
    if (userAvatar) userAvatar.style.display = 'none';
    if (authBtns) authBtns.style.display = 'flex';
    if (sendBtn) {
      sendBtn.disabled = true;
      sendBtn.textContent = '🔒 Login to Chat';
    }
    document.querySelectorAll('.chat-item').forEach(el => el.classList.add('disabled'));
  }
}

// ============================================================
// PROFILE FUNCTIONS
// ============================================================
export function openProfile() {
  if (!isLoggedIn) {
    showLoginModal();
    return;
  }
  window.location.href = 'profile.html';
}

// ============================================================
// INITIALIZE APP
// ============================================================
export function initApp() {
  // Check auth state
  const authState = checkAuth();
  isLoggedIn = authState.isLoggedIn;
  currentUser = authState.user;
  
  // Update UI
  updateAuthUI();
  
  // Render chat list if on home page
  const chatList = document.getElementById('chatList');
  if (chatList) {
    renderChatList(chats, isLoggedIn);
  }
  
  // Render messages if on chat page
  const messagesArea = document.getElementById('messagesArea');
  if (messagesArea) {
    renderMessages(messages);
  }
  
  // Set balance if logged in
  if (isLoggedIn) {
    currentBalance = 342.50;
    updateProfile(currentBalance);
  }
  
  // ============================================================
  // EVENT LISTENERS
  // ============================================================
  
  // Send message (chat page)
  const sendBtn = document.getElementById('sendBtn');
  const messageInput = document.getElementById('messageInput');
  
  sendBtn?.addEventListener('click', () => {
    if (!isLoggedIn) { showLoginModal(); return; }
    sendMessage(messageInput.value);
  });
  
  messageInput?.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      if (!isLoggedIn) { showLoginModal(); return; }
      sendMessage(messageInput.value);
    }
  });
  
  // Close chat
  document.getElementById('closeChat')?.addEventListener('click', () => {
    window.location.href = 'home.html';
  });
  
  // Search (home page)
  const searchInput = document.getElementById('searchInput');
  searchInput?.addEventListener('input', (e) => {
    const filtered = chats.filter(c => 
      c.name.toLowerCase().includes(e.target.value.toLowerCase())
    );
    renderChatList(filtered, isLoggedIn);
  });
  
  // Hamburger menu
  document.getElementById('hamburgerBtn')?.addEventListener('click', toggleSidebar);
  document.getElementById('sidebarOverlay')?.addEventListener('click', closeSidebar);
  
  // Login/Signup buttons
  document.getElementById('showLoginBtn')?.addEventListener('click', showLoginModal);
  document.getElementById('showSignupBtn')?.addEventListener('click', showSignupModal);
  
  console.log('🌾 Tchat loaded successfully!');
  console.log('💡 Login/Signup are modal overlays on the same page.');
}

// ============================================================
// START APP
// ============================================================
loadAllComponents();
