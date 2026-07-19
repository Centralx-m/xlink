// ============================================================
// js/app.js
// Main Application - Loads all components and pages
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
    document.getElementById(id).innerHTML = html;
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
  await loadComponent('sidebarOverlayContainer', 'components/ui/Sidebar.html');
  
  // Re-initialize after components are loaded
  initApp();
}

// ============================================================
// NAVIGATION
// ============================================================
export function navigateTo(page) {
  // Hide all pages
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  
  // Show target page
  const target = document.getElementById(`page-${page}`);
  if (target) {
    target.classList.add('active');
  }
  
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
  const overlay = document.getElementById('sidebarOverlayContainer');
  if (sidebar) {
    sidebar.classList.toggle('open');
    overlay.classList.toggle('active');
  }
}

export function closeSidebar() {
  const sidebar = document.getElementById('sidebarContainer');
  const overlay = document.getElementById('sidebarOverlayContainer');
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
// INITIALIZE APP
// ============================================================
export function initApp() {
  // Check auth state
  const authState = checkAuth();
  isLoggedIn = authState.isLoggedIn;
  currentUser = authState.user;
  
  // Update UI
  updateAuthUI();
  
  // Render chat list
  renderChatList(chats, isLoggedIn);
  
  // Render messages
  renderMessages(messages);
  
  // Set balance if logged in
  if (isLoggedIn) {
    currentBalance = 342.50;
    updateProfile(currentBalance);
  }
  
  // ============================================================
  // EVENT LISTENERS
  // ============================================================
  
  // Send message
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
  document.getElementById('closeChat')?.addEventListener('click', closeChat);
  
  // Search
  document.getElementById('searchInput')?.addEventListener('input', (e) => {
    const filtered = chats.filter(c => 
      c.name.toLowerCase().includes(e.target.value.toLowerCase())
    );
    renderChatList(filtered, isLoggedIn);
  });
  
  // Hamburger menu
  document.getElementById('hamburgerBtn')?.addEventListener('click', toggleSidebar);
  document.getElementById('sidebarOverlayContainer')?.addEventListener('click', closeSidebar);
  
  // Login/Signup buttons
  document.getElementById('showLoginBtn')?.addEventListener('click', showLoginModal);
  document.getElementById('showSignupBtn')?.addEventListener('click', showSignupModal);
  
  // Profile button in sidebar
  document.getElementById('sidebarProfileBtn')?.addEventListener('click', () => {
    if (!isLoggedIn) { showLoginModal(); return; }
    openProfileModal();
    closeSidebar();
  });
  
  // Settings button in sidebar
  document.getElementById('sidebarSettingsBtn')?.addEventListener('click', () => {
    navigateTo('settings');
  });
  
  // Logout button in sidebar
  document.getElementById('sidebarLogoutBtn')?.addEventListener('click', () => {
    if (confirm('Are you sure you want to sign out?')) {
      logoutUser();
      closeSidebar();
    }
  });
  
  console.log('🌾 Tchat loaded successfully!');
  console.log('💡 Login/Signup are modal overlays on the same page.');
}

// ============================================================
// START APP
// ============================================================
loadAllComponents();
