// ============================================================
// js/app.js
// Complete Main Application - TCHAT by TAAGC
// ============================================================

import { 
  initAuth, 
  signOutUser, 
  getCurrentUser, 
  signIn, 
  signUp, 
  signInWithGoogle,
  updateUserStatus
} from './auth.js';

import { 
  createChat, 
  sendMessage, 
  listenToMessages, 
  listenToChats,
  markAllAsRead,
  markMessageAsRead,
  deleteMessage,
  addReaction
} from './chat.js';

import { 
  getUserProfile, 
  updateProfileData, 
  uploadProfilePhoto 
} from './profile.js';

import { 
  requestNotificationPermission,
  registerServiceWorker,
  saveFCMToken,
  subscribeToPush,
  showLocalNotification
} from './notifications.js';

import { MessageEncryptionService } from './encryption.js';

console.log('🚀 TCHAT v2.0 — Full Integration');

// ─── State ───
let currentUser = null;
let currentChatId = null;
let encryptionService = null;
let unsubscribeChats = null;
let unsubscribeMessages = null;

// ─── DOM ───
const DOM = {
  authContainer: document.getElementById('authContainer'),
  appContainer: document.getElementById('appContainer'),
  chatList: document.getElementById('chatList'),
  messageList: document.getElementById('messageList'),
  messageInput: document.getElementById('messageInput'),
  sendBtn: document.getElementById('sendBtn'),
  userName: document.getElementById('userName'),
  userAvatar: document.getElementById('userAvatar'),
  userStatus: document.getElementById('userStatus'),
  notifBadge: document.getElementById('notifBadge'),
  currentChatName: document.getElementById('currentChatName'),
  chatArea: document.getElementById('chatArea'),
  emptyState: document.getElementById('emptyState'),
};

// ═══════════════════════════════════════════════════════════
// 1. AUTHENTICATION
// ═══════════════════════════════════════════════════════════

initAuth(async (user) => {
  currentUser = user;
  
  if (user) {
    // User is signed in
    DOM.authContainer.style.display = 'none';
    DOM.appContainer.style.display = 'flex';
    
    // Load user profile
    const profile = await getUserProfile(user.uid);
    if (profile.success) {
      updateUI(profile.data);
      
      // Initialize encryption
      encryptionService = new MessageEncryptionService(user.uid);
      
      // Setup push notifications
      await setupPushNotifications(user.uid);
    }
    
    // Load chats
    loadChats();
    
    // Set user online
    await updateUserStatus(user.uid, 'online');
    
  } else {
    // User is signed out
    DOM.authContainer.style.display = 'flex';
    DOM.appContainer.style.display = 'none';
    if (unsubscribeChats) unsubscribeChats();
    if (unsubscribeMessages) unsubscribeMessages();
  }
});

// ─── Setup Push Notifications ───
async function setupPushNotifications(userId) {
  try {
    const hasPermission = await requestNotificationPermission();
    if (!hasPermission) return;
    
    const registration = await registerServiceWorker();
    if (!registration) return;
    
    const subscribed = await subscribeToPush();
    if (subscribed) {
      // Save FCM token
      const token = await registration.pushManager.getSubscription();
      if (token) {
        await saveFCMToken(userId, JSON.stringify(token));
        console.log('📨 Push notifications enabled');
      }
    }
  } catch (error) {
    console.error('❌ Push setup error:', error);
  }
}

// ─── Update UI ───
function updateUI(userData) {
  const name = userData.displayName || userData.email?.split('@')[0] || 'User';
  const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  
  DOM.userName.textContent = name;
  DOM.userAvatar.textContent = initials;
  
  // Set avatar color
  const colors = ['#6C63FF', '#3B82F6', '#00C853', '#FFB300', '#FF1744'];
  const colorIndex = (userData.uid?.charCodeAt(0) || 0) % colors.length;
  DOM.userAvatar.style.background = colors[colorIndex];
  
  // Update status
  if (userData.online) {
    DOM.userStatus.innerHTML = '🟢 Online';
  } else {
    DOM.userStatus.innerHTML = '🔴 Offline';
  }
}

// ═══════════════════════════════════════════════════════════
// 2. CHATS
// ═══════════════════════════════════════════════════════════

function loadChats() {
  if (unsubscribeChats) unsubscribeChats();
  
  unsubscribeChats = listenToChats((chats) => {
    renderChats(chats);
    
    // Update chat view if currently open
    if (currentChatId && window.tcChatView) {
      const chat = chats.find(c => c.id === currentChatId);
      if (chat) {
        window.tcChatView.updateChat(chat);
      }
    }
    
    // Update badge
    const totalUnread = chats.reduce((sum, c) => {
      return sum + (c.unreadCount?.[currentUser?.uid] || 0);
    }, 0);
    updateBadge(totalUnread);
  });
}

function renderChats(chats) {
  if (!DOM.chatList) return;
  
  if (chats.length === 0) {
    DOM.chatList.innerHTML = `
      <div class="tc-empty-state">
        <div class="empty-icon">💬</div>
        <div class="empty-title">No conversations yet</div>
        <div class="empty-sub">Start a new chat or create a group</div>
      </div>
    `;
    return;
  }
  
  DOM.chatList.innerHTML = chats.map(chat => {
    const lastMsg = chat.lastMessage?.content || 'No messages yet';
    const time = chat.lastMessage?.createdAt?.toDate?.()?.toLocaleTimeString() || '';
    const unread = chat.unreadCount?.[currentUser?.uid] || 0;
    
    let chatName = chat.groupName || 'Chat';
    let avatar = chat.groupIcon || '👥';
    let isGroup = chat.type === 'group';
    
    if (!isGroup) {
      const otherId = chat.participants?.find(id => id !== currentUser?.uid);
      // In production, fetch user name from users collection
      chatName = otherId ? `User ${otherId.slice(0, 6)}` : 'Unknown';
      avatar = chatName.slice(0, 2).toUpperCase();
    }
    
    const color = chat.color || '#6C63FF';
    const isOnline = chat.online || false;
    
    return `
      <div class="tc-chat-item" data-chat-id="${chat.id}" onclick="window.openChat('${chat.id}')">
        <div class="chat-avatar ${isOnline ? 'online' : ''} ${isGroup ? 'group' : ''}" style="background:${color};">
          ${avatar}
        </div>
        <div class="chat-info">
          <div class="chat-name">
            ${chatName}
            ${isGroup ? '<span class="chat-type">👥 Group</span>' : ''}
          </div>
          <div class="chat-message">
            ${lastMsg}
            <span class="msg-time">${time}</span>
          </div>
        </div>
        <div class="chat-meta">
          ${time ? `<span class="time">${time}</span>` : ''}
          ${unread > 0 ? `<span class="unread ${unread > 5 ? 'urgent' : ''}">${unread}</span>` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function updateBadge(count) {
  if (DOM.notifBadge) {
    if (count > 0) {
      DOM.notifBadge.textContent = count > 99 ? '99+' : count;
      DOM.notifBadge.style.display = 'flex';
    } else {
      DOM.notifBadge.style.display = 'none';
    }
  }
}

// ─── Open Chat ───
window.openChat = async function(chatId) {
  currentChatId = chatId;
  
  // Get chat data
  const chatSnapshot = await getDoc(doc(db, 'chats', chatId));
  const chatData = chatSnapshot.data();
  
  if (!chatData) {
    console.error('❌ Chat not found');
    return;
  }
  
  // Build chat object
  const chat = {
    id: chatId,
    name: chatData.groupName || 'Chat',
    type: chatData.type || 'direct',
    participants: chatData.participants || [],
    members: chatData.members || [],
    admins: chatData.admins || [],
    groupIcon: chatData.groupIcon || '👥',
    online: chatData.online || false
  };
  
  // Open in chat view
  if (window.tcChatView) {
    window.tcChatView.openChat(chat, currentUser);
  }
  
  // Load messages
  loadMessages(chatId);
  
  // Mark all as read
  await markAllAsRead(chatId);
  
  // Update UI
  DOM.chatArea?.classList.add('active');
  DOM.currentChatName.textContent = chat.name;
};

// ─── Load Messages ───
function loadMessages(chatId) {
  if (unsubscribeMessages) unsubscribeMessages();
  
  unsubscribeMessages = listenToMessages(chatId, async (messages) => {
    // Decrypt messages
    const decryptedMessages = await Promise.all(
      messages.map(async (msg) => {
        if (msg.encrypted && encryptionService) {
          const decrypted = await encryptionService.decryptMessage(
            chatId,
            msg.content
          );
          return { ...msg, content: decrypted.content, decrypted: decrypted.decrypted };
        }
        return msg;
      })
    );
    
    // Render messages
    if (window.tcChatView) {
      window.tcChatView.renderMessages(decryptedMessages);
    }
  });
}

// ─── Send Message ───
async function sendMessageHandler() {
  const content = DOM.messageInput?.value.trim();
  if (!content || !currentChatId) return;
  
  let encryptedContent = content;
  let isEncrypted = false;
  
  // Encrypt message
  if (encryptionService) {
    const encrypted = await encryptionService.encryptMessage(currentChatId, content);
    encryptedContent = encrypted.content;
    isEncrypted = encrypted.encrypted;
  }
  
  const result = await sendMessage(
    currentChatId,
    encryptedContent,
    'text',
    '',
    isEncrypted
  );
  
  if (result.success) {
    DOM.messageInput.value = '';
    DOM.messageInput.style.height = 'auto';
    
    // Add message locally
    const messageData = {
      id: result.messageId,
      chatId: currentChatId,
      senderId: currentUser.uid,
      content: content, // Show decrypted locally
      type: 'text',
      encrypted: isEncrypted,
      createdAt: new Date().toISOString(),
      readBy: [currentUser.uid],
      deliveredTo: [currentUser.uid],
      reactions: {}
    };
    
    if (window.tcChatView) {
      window.tcChatView.addMessage(messageData);
    }
  } else {
    alert('❌ Failed to send message: ' + result.error);
  }
}

// ─── Message Input ───
DOM.sendBtn?.addEventListener('click', sendMessageHandler);
DOM.messageInput?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessageHandler();
  }
});

// ─── Auto-resize ───
DOM.messageInput?.addEventListener('input', function() {
  this.style.height = 'auto';
  this.style.height = Math.min(this.scrollHeight, 120) + 'px';
});

// ═══════════════════════════════════════════════════════════
// 3. GROUP MANAGEMENT EVENTS
// ═══════════════════════════════════════════════════════════

document.addEventListener('groupCreated', async function(e) {
  const { group, editing, groupId } = e.detail;
  
  try {
    if (editing && groupId) {
      // Update existing group
      await updateDoc(doc(db, 'chats', groupId), {
        groupName: group.name,
        groupIcon: group.icon,
        groupDescription: group.description,
        updatedAt: serverTimestamp()
      });
      console.log('✅ Group updated');
    } else {
      // Create new group
      const memberIds = group.members.map(m => m.id);
      const result = await createChat(memberIds, 'group', group.name);
      
      if (result.success) {
        await updateDoc(doc(db, 'chats', result.chatId), {
          groupName: group.name,
          groupIcon: group.icon,
          groupDescription: group.description || '',
          admins: [currentUser.uid],
          members: [currentUser.uid, ...memberIds],
          createdBy: currentUser.uid,
          createdAt: serverTimestamp()
        });
        console.log('✅ Group created:', result.chatId);
        
        // Show success notification
        showLocalNotification(
          '👥 Group Created',
          `"${group.name}" has been created with ${group.members.length} members`
        );
      }
    }
  } catch (error) {
    console.error('❌ Group operation error:', error);
    alert('Failed to create/update group: ' + error.message);
  }
});

// ═══════════════════════════════════════════════════════════
// 4. CALL EVENTS
// ═══════════════════════════════════════════════════════════

document.addEventListener('sendCallOffer', async function(e) {
  const { calleeId, offer, callType, callerId } = e.detail;
  
  try {
    // Store in Firestore
    await setDoc(doc(db, 'calls', `offer_${calleeId}_${Date.now()}`), {
      callerId: callerId,
      calleeId: calleeId,
      offer: offer,
      callType: callType || 'video',
      status: 'ringing',
      createdAt: serverTimestamp()
    });
    
    // Send push notification to callee
    const callerName = currentUser?.displayName || 'Someone';
    showLocalNotification(
      '📞 Incoming Call',
      `${callerName} is calling you`,
      { type: 'call', callerId: callerId }
    );
    
    console.log('📞 Call offer sent to:', calleeId);
  } catch (error) {
    console.error('❌ Call offer error:', error);
  }
});

document.addEventListener('sendCallAnswer', async function(e) {
  const { callerId, answer } = e.detail;
  
  try {
    await setDoc(doc(db, 'calls', `answer_${callerId}_${Date.now()}`), {
      callerId: callerId,
      answer: answer,
      status: 'connected',
      createdAt: serverTimestamp()
    });
    console.log('📞 Call answer sent');
  } catch (error) {
    console.error('❌ Call answer error:', error);
  }
});

document.addEventListener('sendIceCandidate', async function(e) {
  const { to, candidate } = e.detail;
  
  try {
    await addDoc(collection(db, 'iceCandidates'), {
      to: to,
      candidate: candidate,
      createdAt: serverTimestamp()
    });
  } catch (error) {
    console.error('❌ ICE candidate error:', error);
  }
});

// ═══════════════════════════════════════════════════════════
// 5. KEYBOARD SHORTCUTS
// ═══════════════════════════════════════════════════════════

document.addEventListener('keydown', function(e) {
  // Ctrl+G = New Group
  if ((e.ctrlKey || e.metaKey) && e.key === 'g') {
    e.preventDefault();
    document.dispatchEvent(new CustomEvent('newGroup'));
  }
  
  // Ctrl+Shift+C = Open Calls
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'C') {
    e.preventDefault();
    alert('📞 Call panel coming soon!');
  }
  
  // Escape = Close chat
  if (e.key === 'Escape' && currentChatId) {
    DOM.chatArea?.classList.remove('active');
    currentChatId = null;
    if (unsubscribeMessages) {
      unsubscribeMessages();
      unsubscribeMessages = null;
    }
  }
});

// ═══════════════════════════════════════════════════════════
// 6. USER ACTIONS
// ═══════════════════════════════════════════════════════════

// ─── Sign Out ───
document.getElementById('signOutBtn')?.addEventListener('click', async () => {
  await signOutUser();
  window.location.reload();
});

// ─── Theme Toggle ───
let currentTheme = localStorage.getItem('tchat-theme') || 'dark';
document.body.className = `theme-${currentTheme}`;

document.getElementById('themeToggle')?.addEventListener('click', () => {
  currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
  document.body.className = `theme-${currentTheme}`;
  localStorage.setItem('tchat-theme', currentTheme);
});

// ─── Auth Form Toggle ───
document.getElementById('showSignup')?.addEventListener('click', (e) => {
  e.preventDefault();
  document.getElementById('loginForm').style.display = 'none';
  document.getElementById('signupForm').style.display = 'block';
});

document.getElementById('showLogin')?.addEventListener('click', (e) => {
  e.preventDefault();
  document.getElementById('loginForm').style.display = 'block';
  document.getElementById('signupForm').style.display = 'none';
});

// ─── Login ───
document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('loginEmail')?.value;
  const password = document.getElementById('loginPassword')?.value;
  
  if (!email || !password) {
    alert('Please fill in all fields');
    return;
  }
  
  const result = await signIn(email, password);
  if (!result.success) {
    alert('❌ Login failed: ' + result.error);
  }
});

// ─── Signup ───
document.getElementById('signupForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = document.getElementById('signupName')?.value;
  const email = document.getElementById('signupEmail')?.value;
  const phone = document.getElementById('signupPhone')?.value;
  const password = document.getElementById('signupPassword')?.value;
  
  if (!name || !email || !password) {
    alert('Please fill in all required fields');
    return;
  }
  
  const result = await signUp(email, password, name, phone);
  if (!result.success) {
    alert('❌ Signup failed: ' + result.error);
  }
});

// ─── Google Sign In ───
document.getElementById('googleSignIn')?.addEventListener('click', async () => {
  const result = await signInWithGoogle();
  if (!result.success) {
    alert('❌ Google sign in failed: ' + result.error);
  }
});

// ─── New Chat from Empty State ───
document.getElementById('newChatBtn')?.addEventListener('click', () => {
  alert('✏️ Start a new chat! (Coming soon)');
});
// Add these to your existing app.js

// ═══════════════════════════════════════════════════════════
// DASHBOARD & PROFILE INTEGRATION
// ═══════════════════════════════════════════════════════════

// ─── Load Dashboard ───
function loadDashboard() {
  const contentArea = document.getElementById('contentArea');
  if (!contentArea) return;
  
  fetch('components/dashboard.html')
    .then(res => res.text())
    .then(html => {
      contentArea.innerHTML = html;
      
      // Notify dashboard of user data
      if (window.tcDashboard && currentUser) {
        window.tcDashboard.setUser(currentUser);
      }
      
      // Load user stats
      loadUserStats();
    })
    .catch(err => console.error('❌ Dashboard load error:', err));
}

// ─── Load Profile ───
function loadProfile() {
  const contentArea = document.getElementById('contentArea');
  if (!contentArea) return;
  
  fetch('components/profile.html')
    .then(res => res.text())
    .then(html => {
      contentArea.innerHTML = html;
      
      // Notify profile of user data
      if (window.tcProfile && currentUser) {
        window.tcProfile.setUser(currentUser);
      }
    })
    .catch(err => console.error('❌ Profile load error:', err));
}

// ─── Load User Stats ───
async function loadUserStats() {
  if (!currentUser) return;
  
  try {
    const stats = await getUserStats(currentUser.uid);
    if (stats.success) {
      // Update dashboard
      if (window.tcDashboard) {
        window.tcDashboard.updateStats(stats.data);
      }
    }
  } catch (error) {
    console.error('❌ Stats error:', error);
  }
}

// ─── Event Listeners ───
document.addEventListener('viewProfile', function() {
  loadProfile();
});

document.addEventListener('closeProfile', function() {
  loadDashboard();
});

document.addEventListener('saveProfile', async function(e) {
  const { data } = e.detail;
  const result = await updateProfileData(data);
  if (result.success) {
    // Update user data
    if (currentUser) {
      currentUser.displayName = data.displayName;
      document.getElementById('userName').textContent = data.displayName;
    }
    // Show success
    showNotification('✅ Profile updated successfully!', 'success');
  } else {
    showNotification('❌ Failed to update: ' + result.error, 'error');
  }
});

document.addEventListener('uploadPhoto', async function(e) {
  const { file } = e.detail;
  const result = await uploadProfilePhoto(file);
  if (result.success) {
    showNotification('✅ Photo updated successfully!', 'success');
    // Update avatar
    document.getElementById('userAvatar').style.backgroundImage = `url(${result.photoURL})`;
    document.getElementById('userAvatar').textContent = '';
  } else {
    showNotification('❌ Failed to upload photo: ' + result.error, 'error');
  }
});

document.addEventListener('deleteAccount', async function() {
  const result = await deleteAccount();
  if (result.success) {
    showNotification('✅ Account deleted successfully', 'info');
    await signOutUser();
    window.location.reload();
  } else {
    showNotification('❌ Failed to delete account: ' + result.error, 'error');
  }
});

// ─── Show Notification ───
function showNotification(message, type = 'info') {
  const colors = {
    success: 'var(--tc-green)',
    error: 'var(--tc-red)',
    info: 'var(--tc-blue)'
  };
  
  const div = document.createElement('div');
  div.style.cssText = `
    position: fixed;
    bottom: 70px;
    left: 50%;
    transform: translateX(-50%);
    padding: 12px 24px;
    background: var(--tc-card);
    border: 1px solid ${colors[type]};
    border-radius: var(--tc-radius-md);
    color: var(--tc-white);
    font-size: var(--tc-sm);
    z-index: 9999;
    animation: tcFadeIn 0.3s ease;
    box-shadow: var(--tc-shadow-lg);
    max-width: 90%;
    text-align: center;
  `;
  div.textContent = message;
  document.body.appendChild(div);
  
  setTimeout(() => {
    div.style.opacity = '0';
    div.style.transition = 'opacity 0.3s';
    setTimeout(() => div.remove(), 300);
  }, 3000);
}

// ─── Navigation: Dashboard as default ───
// In your initAuth success callback, call loadDashboard()
// After loading user data, call loadDashboard()
// ═══════════════════════════════════════════════════════════
// 7. SERVICE WORKER MESSAGES
// ═══════════════════════════════════════════════════════════

// Listen for messages from service worker
navigator.serviceWorker?.addEventListener('message', function(event) {
  if (event.data?.type === 'notification-click') {
    const data = event.data.data;
    if (data?.chatId) {
      window.openChat(data.chatId);
    }
  }
});

// ═══════════════════════════════════════════════════════════
// 8. INITIALIZATION COMPLETE
// ═══════════════════════════════════════════════════════════

console.log('✅ TCHAT app fully initialized');
console.log('🔐 Encryption:', encryptionService ? 'Enabled' : 'Disabled');
console.log('📨 Notifications:', 'Notification' in window ? 'Available' : 'Not available');

// ─── Expose for debugging ───
window.__tchat = {
  currentUser,
  currentChatId,
  encryptionService,
  openChat: window.openChat
};
