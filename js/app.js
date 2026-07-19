// ============================================================
// js/app.js
// Main Application - Loads all components
// ============================================================

import { renderChatList } from './modules/sidebar.js';
import { renderMessages, sendMessage } from './modules/chat.js';
import { 
  showLoginModal, showSignupModal, closeAllModals,
  checkAuth
} from './auth.js';
import { chats, initialMessages } from './data/mockData.js';

// ============================================================
// STATE
// ============================================================
export let currentBalance = 342.50;
export let messages = [...initialMessages];
export let currentChatId = null;
export let isLoggedIn = false;
export let currentUser = null;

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
  const authBtns = document.getElementById('authButtons');
  const sendBtn = document.getElementById('sendBtn');
  
  if (isLoggedIn && currentUser) {
    if (authBtns) authBtns.style.display = 'none';
    if (sendBtn) {
      sendBtn.disabled = false;
      sendBtn.textContent = 'Send';
    }
    document.querySelectorAll('.chat-item').forEach(el => el.classList.remove('disabled'));
    // Update sidebar profile
    const avatar = document.getElementById('sidebarAvatar');
    const name = document.getElementById('sidebarName');
    if (avatar) avatar.textContent = currentUser.avatar || currentUser.name.charAt(0).toUpperCase();
    if (name) name.textContent = currentUser.name || 'John Doe';
    // Update balance
    const balanceDisplay = document.getElementById('sidebarBalanceDisplay');
    if (balanceDisplay) balanceDisplay.textContent = `₦${currentBalance.toFixed(2)}`;
  } else {
    if (authBtns) authBtns.style.display = 'flex';
    if (sendBtn) {
      sendBtn.disabled = true;
      sendBtn.textContent = '🔒 Login to Chat';
    }
    document.querySelectorAll('.chat-item').forEach(el => el.classList.add('disabled'));
  }
}

// ============================================================
// GLOBAL FUNCTIONS
// ============================================================
window.goToProfile = function() {
  if (!isLoggedIn) {
    showLoginModal();
    return;
  }
  window.location.href = 'profile.html';
};

window.goToSettings = function() {
  window.location.href = 'settings.html';
};

window.handleLogout = function() {
  if (confirm('Are you sure you want to sign out?')) {
    localStorage.removeItem('tchat_user');
    isLoggedIn = false;
    currentUser = null;
    currentBalance = 0;
    updateAuthUI();
    window.location.href = 'index.html';
  }
};

window.openChat = function(chatId) {
  if (!isLoggedIn) {
    showLoginModal();
    return;
  }
  window.location.href = `chat.html?id=${chatId}`;
};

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
  
  // Withdraw button
  document.getElementById('sidebarWithdrawBtn')?.addEventListener('click', function() {
    if (!isLoggedIn) {
      showLoginModal();
      return;
    }
    alert(`💳 Withdraw ₦${currentBalance.toFixed(2)}\n\nMinimum: ₦5.00`);
  });
  
  // New Chat button
  document.getElementById('newChatBtn')?.addEventListener('click', function() {
    if (!isLoggedIn) {
      showLoginModal();
      return;
    }
    alert('✏️ Start a new chat (demo)');
  });
  
  console.log('🌾 Tchat loaded - Everything is in the Sidebar!');
}

// ============================================================
// START APP
// ============================================================
loadAllComponents();
