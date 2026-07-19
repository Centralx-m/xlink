// ============================================================
// js/app.js
// Main Application with Firebase Integration
// ============================================================

import { initAuth, currentUser, isLoggedIn, loginUser, signupUser, logoutUser } from './auth.js';
import { loadComponent, navigateTo, showLoginModal, showSignupModal, closeAllModals } from './modules/navigation.js';
import { renderChatList, loadChats } from './modules/sidebar.js';
import { loadMessages, sendMessage, listenToMessages } from './modules/chat.js';
import { loadProfile, updateProfileUI } from './modules/profile.js';
import { db, doc, getDoc, updateDoc, onSnapshot } from './firebase/config.js';

// ============================================================
// STATE
// ============================================================
export let currentBalance = 0;
export let currentChatId = null;

// ============================================================
// DOM REFS
// ============================================================
export const dom = {
  header: document.getElementById('headerContainer'),
  sidebar: document.getElementById('sidebarContainer'),
  footer: document.getElementById('footerContainer'),
  pageContent: document.getElementById('pageContent'),
  chatView: document.getElementById('chatView'),
  messagesArea: document.getElementById('messagesArea'),
  messageInput: document.getElementById('messageInput'),
  sendBtn: document.getElementById('sendBtn'),
  closeChat: document.getElementById('closeChat'),
  searchInput: document.getElementById('searchInput'),
  typingIndicator: document.getElementById('typingIndicator'),
  chatPartnerName: document.getElementById('chatPartnerName'),
  chatStatus: document.getElementById('chatStatus'),
  chatAvatar: document.getElementById('chatAvatar'),
  hamburgerBtn: document.getElementById('hamburgerBtn'),
  sidebarOverlay: document.getElementById('sidebarOverlay'),
  sidebarBalance: document.getElementById('sidebarBalanceDisplay'),
  sidebarAvatar: document.getElementById('sidebarAvatar'),
  sidebarName: document.getElementById('sidebarName'),
  authButtons: document.getElementById('authButtons'),
  showLoginBtn: document.getElementById('showLoginBtn'),
  showSignupBtn: document.getElementById('showSignupBtn'),
};

// ============================================================
// SIDEBAR CONTROLS
// ============================================================
export function toggleSidebar() {
  dom.sidebar.classList.toggle('open');
  dom.sidebarOverlay.classList.toggle('active');
}

export function closeSidebar() {
  dom.sidebar.classList.remove('open');
  dom.sidebarOverlay.classList.remove('active');
}

// ============================================================
// UPDATE UI BASED ON AUTH
// ============================================================
export function updateAuthUI() {
  const authBtns = dom.authButtons;
  const sendBtn = dom.sendBtn;
  
  if (isLoggedIn && currentUser) {
    if (authBtns) authBtns.style.display = 'none';
    if (sendBtn) {
      sendBtn.disabled = false;
      sendBtn.textContent = 'Send';
    }
    if (dom.sidebarAvatar) dom.sidebarAvatar.textContent = currentUser.displayName?.charAt(0).toUpperCase() || 'U';
    if (dom.sidebarName) dom.sidebarName.textContent = currentUser.displayName || 'User';
    document.querySelectorAll('.chat-item').forEach(el => el.classList.remove('disabled'));
    
    // Load user balance
    loadUserBalance();
  } else {
    if (authBtns) authBtns.style.display = 'flex';
    if (sendBtn) {
      sendBtn.disabled = true;
      sendBtn.textContent = '🔒 Login';
    }
    document.querySelectorAll('.chat-item').forEach(el => el.classList.add('disabled'));
    if (dom.sidebarBalance) dom.sidebarBalance.textContent = '₦0.00';
  }
}

// ============================================================
// LOAD USER BALANCE
// ============================================================
async function loadUserBalance() {
  if (!currentUser) return;
  try {
    const userRef = doc(db, 'users', currentUser.uid);
    const userDoc = await getDoc(userRef);
    if (userDoc.exists()) {
      const data = userDoc.data();
      currentBalance = data.balance || 0;
      if (dom.sidebarBalance) dom.sidebarBalance.textContent = `₦${currentBalance.toFixed(2)}`;
    }
  } catch (error) {
    console.error('Error loading balance:', error);
  }
}

// ============================================================
// UPDATE BALANCE
// ============================================================
export async function updateBalance(amount) {
  if (!currentUser) return;
  try {
    const userRef = doc(db, 'users', currentUser.uid);
    currentBalance += amount;
    await updateDoc(userRef, {
      balance: currentBalance,
      totalEarned: (await getDoc(userRef)).data().totalEarned + amount
    });
    if (dom.sidebarBalance) dom.sidebarBalance.textContent = `₦${currentBalance.toFixed(2)}`;
  } catch (error) {
    console.error('Error updating balance:', error);
  }
}

// ============================================================
// OPEN CHAT
// ============================================================
export function openChat(chatId, chatName, chatAvatar, isBot = false) {
  if (!isLoggedIn) { showLoginModal(); return; }
  
  currentChatId = chatId;
  dom.chatPartnerName.textContent = chatName || 'Unknown';
  dom.chatAvatar.textContent = chatAvatar || '👤';
  dom.chatStatus.textContent = isBot ? '🟢 Online · ₦0.50/msg' : '🟢 Online';
  dom.chatView.classList.add('active');
  
  // Load messages
  loadMessages(chatId);
  listenToMessages(chatId);
  dom.messageInput.focus();
  closeSidebar();
}

// ============================================================
// CLOSE CHAT
// ============================================================
export function closeChat() {
  dom.chatView.classList.remove('active');
  currentChatId = null;
}

// ============================================================
// INITIALIZE APP
// ============================================================
export async function initApp() {
  // Initialize auth
  initAuth((user) => {
    updateAuthUI();
    if (user) {
      loadChats();
      loadUserBalance();
    } else {
      // Show login modal if not on auth page
      const path = window.location.pathname;
      if (!path.includes('index.html') && !path.includes('login') && !path.includes('signup')) {
        // showLoginModal();
      }
    }
  });

  // Load components
  await loadComponent('headerContainer', 'components/ui/Header.html');
  await loadComponent('sidebarContainer', 'components/ui/Sidebar.html');
  await loadComponent('footerContainer', 'components/ui/Footer.html');

  // ============================================================
  // EVENT LISTENERS
  // ============================================================
  
  // Send message
  dom.sendBtn.addEventListener('click', () => {
    if (!isLoggedIn) { showLoginModal(); return; }
    sendMessage(dom.messageInput.value);
  });
  
  dom.messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      if (!isLoggedIn) { showLoginModal(); return; }
      sendMessage(dom.messageInput.value);
    }
  });
  
  // Close chat
  dom.closeChat.addEventListener('click', closeChat);
  
  // Hamburger menu
  dom.hamburgerBtn?.addEventListener('click', toggleSidebar);
  dom.sidebarOverlay?.addEventListener('click', closeSidebar);
  
  // Auth buttons
  dom.showLoginBtn?.addEventListener('click', showLoginModal);
  dom.showSignupBtn?.addEventListener('click', showSignupModal);
  
  // Search
  dom.searchInput?.addEventListener('input', (e) => {
    // Filter chat list
    loadChats(e.target.value);
  });

  // Withdraw button
  document.getElementById('sidebarWithdrawBtn')?.addEventListener('click', function() {
    if (!isLoggedIn) { showLoginModal(); return; }
    alert(`💳 Withdraw ₦${currentBalance.toFixed(2)}\n\nMinimum: ₦5.00\n\nProcessing time: 1-3 business days`);
  });

  // New chat button
  document.getElementById('newChatBtn')?.addEventListener('click', function() {
    if (!isLoggedIn) { showLoginModal(); return; }
    alert('✏️ Start a new chat\n\nSearch for users to start a conversation.');
  });

  console.log('🌾 Tchat with Firebase initialized!');
}

// ============================================================
// START APP
// ============================================================
document.addEventListener('DOMContentLoaded', initApp);
