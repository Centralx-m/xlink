// ============================================================
// js/app.js
// Main Application - TCHAT by TAAGC
// ============================================================

import { 
  initAuth, 
  signOutUser, 
  getCurrentUser, 
  signIn, 
  signUp, 
  signInWithGoogle 
} from './auth.js';
import { 
  createChat, 
  sendMessage, 
  listenToMessages, 
  listenToChats,
  markAllAsRead,
  cleanupChatListeners
} from './chat.js';
import { getUserProfile, updateProfileData, uploadProfilePhoto } from './profile.js';
import { 
  createPost, 
  listenToPosts, 
  toggleLike, 
  addComment, 
  deletePost,
  listenToNotifications,
  cleanupSocialListeners
} from './social.js';
import { requestNotificationPermission, registerServiceWorker } from './notifications.js';
import { MessageEncryptionService } from './encryption.js';

console.log('🚀 TCHAT v2.0 — Full Integration');

let currentUser = null;
let currentChatId = null;
let encryptionService = null;
let unsubscribeChats = null;
let unsubscribeMessages = null;
let unsubscribePosts = null;
let unsubscribeNotifs = null;

// ─── DOM ───
const $ = (id) => document.getElementById(id);
const DOM = {
  authContainer: $('authContainer'),
  appContainer: $('appContainer'),
  chatList: $('tcChatList'),
  postsFeed: $('tcPostsFeed'),
  notifList: $('tcNotificationsList'),
  headerAvatar: $('tcHeaderAvatar'),
  sidebarUserName: $('tcSidebarUserName'),
  sidebarAvatarText: $('tcSidebarAvatarText'),
  chatBadge: $('tcChatBadge'),
  tabChatBadge: $('tcTabChatBadge'),
  sidebarChatBadge: $('tcSidebarChatBadge'),
  notifBadge: $('tcTabNotifBadge'),
  sidebarNotifBadge: document.querySelector('.sidebar-nav .nav-item[data-page="notifications"] .ni-badge'),
};

// ─── Auth ───
initAuth(async (user) => {
  currentUser = user;
  if (user) {
    DOM.authContainer.style.display = 'none';
    DOM.appContainer.style.display = 'flex';
    encryptionService = new MessageEncryptionService(user.uid);
    await loadUserData(user.uid);
    loadChats(user.uid);
    loadPosts();
    loadNotifications(user.uid);
    setupPushNotifications();
  } else {
    DOM.authContainer.style.display = 'flex';
    DOM.appContainer.style.display = 'none';
    cleanupChatListeners();
    cleanupSocialListeners();
  }
});

async function loadUserData(uid) {
  const profile = await getUserProfile(uid);
  if (profile.success) {
    updateUI(profile.data);
  }
}

function updateUI(data) {
  const name = data.displayName || data.email?.split('@')[0] || 'User';
  const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  DOM.headerAvatar.textContent = initials;
  DOM.sidebarUserName.textContent = name;
  DOM.sidebarAvatarText.textContent = initials;
}

async function setupPushNotifications() {
  await requestNotificationPermission();
  await registerServiceWorker();
}

// ─── Chats ───
function loadChats(uid) {
  if (unsubscribeChats) unsubscribeChats();
  unsubscribeChats = listenToChats((chats) => {
    renderChats(chats);
    updateChatBadges(chats);
  });
}

function renderChats(chats) {
  if (!DOM.chatList) return;
  if (chats.length === 0) {
    DOM.chatList.innerHTML = `<div class="tc-empty-state"><div class="empty-icon">💬</div><div class="empty-title">No chats yet</div><div class="empty-sub">Start a conversation!</div></div>`;
    return;
  }
  let html = '';
  chats.forEach((chat, index) => {
    let chatName = chat.groupName || 'Chat';
    let avatar = chat.groupIcon || '👥';
    let color = '#6C63FF';
    let isGroup = chat.type === 'group';
    const lastMsg = chat.lastMessage?.content || 'No messages yet';
    const time = chat.lastMessage?.createdAt?.toDate?.()?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) || '';
    const unread = chat.unreadCount?.[currentUser?.uid] || 0;
    if (!isGroup) {
      const otherId = chat.participants?.find(id => id !== currentUser?.uid);
      chatName = otherId ? `User ${otherId.slice(0, 6)}` : 'Unknown';
      avatar = chatName.slice(0, 2).toUpperCase();
    }
    html += `
      <div class="tc-chat-item" data-chat-id="${chat.id}" onclick="window.openChat('${chat.id}')">
        <div class="chat-avatar" style="background:${color};">${avatar}</div>
        <div class="chat-info">
          <div class="chat-name">${chatName} ${isGroup ? '👥' : ''}</div>
          <div class="chat-message"><span>${lastMsg}</span><span class="msg-time">${time}</span></div>
        </div>
        <div class="chat-meta">${time ? `<span class="time">${time}</span>` : ''}${unread > 0 ? `<span class="unread">${unread}</span>` : ''}</div>
      </div>
    `;
  });
  DOM.chatList.innerHTML = html;
}

function updateChatBadges(chats) {
  const totalUnread = chats.reduce((sum, c) => sum + (c.unreadCount?.[currentUser?.uid] || 0), 0);
  [DOM.chatBadge, DOM.tabChatBadge, DOM.sidebarChatBadge].forEach(el => {
    if (el) {
      if (totalUnread > 0) {
        el.textContent = totalUnread > 99 ? '99+' : totalUnread;
        el.style.display = 'inline-block';
      } else {
        el.style.display = 'none';
      }
    }
  });
}

// ─── Posts ───
function loadPosts() {
  if (unsubscribePosts) unsubscribePosts();
  unsubscribePosts = listenToPosts((posts) => renderPosts(posts));
}

function renderPosts(posts) {
  if (!DOM.postsFeed) return;
  if (posts.length === 0) {
    DOM.postsFeed.innerHTML = `<div class="tc-empty-state"><div class="empty-icon">📰</div><div class="empty-title">No posts yet</div><div class="empty-sub">Be the first to share something!</div></div>`;
    return;
  }
  let html = '';
  posts.forEach((post) => {
    const isLiked = post.likes?.includes(currentUser?.uid) || false;
    const likeCount = post.likes?.length || 0;
    const commentCount = post.comments?.length || 0;
    html += `
      <div class="post-card" data-post-id="${post.id}">
        <div class="post-header">
          <div class="post-avatar" style="background:${post.userColor || '#6C63FF'};">${post.userAvatar || 'U'}</div>
          <div class="post-user"><div class="post-name">${post.userName || 'User'}</div><div class="post-time">${formatTime(post.createdAt)}</div></div>
          ${post.userId === currentUser?.uid ? `<div class="post-actions"><button onclick="window.deletePost('${post.id}')">🗑️</button></div>` : ''}
        </div>
        <div class="post-content">${post.content}${post.mediaURL ? `<img src="${post.mediaURL}" class="post-media" />` : ''}</div>
        <div class="post-stats"><span onclick="window.toggleLike('${post.id}')">❤️ ${likeCount}</span><span>💬 ${commentCount}</span></div>
        <div class="post-actions-bar">
          <button class="${isLiked ? 'liked' : ''}" onclick="window.toggleLike('${post.id}')">${isLiked ? '❤️' : '🤍'} ${isLiked ? 'Liked' : 'Like'}</button>
          <button onclick="document.getElementById('commentInput_${post.id}')?.focus()">💬 Comment</button>
        </div>
        <div class="post-comments">
          ${post.comments?.slice(0, 2).map(c => `<div class="comment"><div class="comment-avatar" style="background:#6C63FF;">${c.userAvatar || 'U'}</div><div class="comment-content"><div class="comment-user">${c.userName}</div><div class="comment-text">${c.text}</div></div></div>`).join('')}
          <div class="comment-input"><input type="text" id="commentInput_${post.id}" placeholder="Write a comment..." /><button onclick="window.addComment('${post.id}')">Post</button></div>
        </div>
      </div>
    `;
  });
  DOM.postsFeed.innerHTML = html;
}

// ─── Notifications ───
function loadNotifications(uid) {
  if (unsubscribeNotifs) unsubscribeNotifs();
  unsubscribeNotifs = listenToNotifications((notifications) => {
    renderNotifications(notifications);
    updateNotifBadges(notifications);
  });
}

function renderNotifications(notifications) {
  if (!DOM.notifList) return;
  const unread = notifications.filter(n => !n.read);
  if (notifications.length === 0) {
    DOM.notifList.innerHTML = `<div class="tc-empty-state"><div class="empty-icon">🔔</div><div class="empty-title">No notifications</div><div class="empty-sub">You're all caught up!</div></div>`;
    return;
  }
  let html = '';
  notifications.slice(0, 20).forEach((notif) => {
    html += `
      <div class="post-card" style="${!notif.read ? 'border-color:var(--tc-accent);' : ''}">
        <div class="post-header">
          <div class="post-avatar" style="background:#6C63FF;">${notif.fromName?.slice(0,2).toUpperCase() || 'U'}</div>
          <div class="post-user"><div class="post-name">${notif.fromName || 'Someone'}</div><div class="post-time">${formatTime(notif.createdAt)}</div></div>
        </div>
        <div class="post-content" style="font-size:13px;">${notif.message || 'No message'}</div>
      </div>
    `;
  });
  DOM.notifList.innerHTML = html;
}

function updateNotifBadges(notifications) {
  const unread = notifications.filter(n => !n.read).length;
  [DOM.notifBadge, DOM.sidebarNotifBadge].forEach(el => {
    if (el) {
      if (unread > 0) {
        el.textContent = unread > 99 ? '99+' : unread;
        el.style.display = 'inline-block';
        el.className = 'ni-badge red';
      } else {
        el.style.display = 'none';
      }
    }
  });
}

// ─── Open Chat ───
window.openChat = async function(chatId) {
  currentChatId = chatId;
  if (window.tcChatView) {
    const chatSnapshot = await getDoc(doc(db, 'chats', chatId));
    if (chatSnapshot.exists()) {
      const chatData = chatSnapshot.data();
      window.tcChatView.openChat(chatId, {
        name: chatData.groupName || 'Chat',
        avatar: chatData.groupIcon || 'U',
        online: true
      });
    }
  }
};

// ─── Delete Post ───
window.deletePost = async function(postId) {
  if (!confirm('Delete this post?')) return;
  const result = await deletePost(postId);
  if (result.success) loadPosts();
  else alert('Failed to delete post');
};

// ─── Toggle Like ───
window.toggleLike = async function(postId) {
  await toggleLike(postId);
};

// ─── Add Comment ───
window.addComment = async function(postId) {
  const input = document.getElementById(`commentInput_${postId}`);
  const text = input?.value.trim();
  if (!text) return;
  await addComment(postId, text);
  input.value = '';
};

// ─── Format Time ───
function formatTime(timestamp) {
  if (!timestamp) return 'Just now';
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  const diff = Math.floor((Date.now() - date) / 1000);
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return date.toLocaleDateString();
}

// ─── Events ───
document.addEventListener('signOut', async () => {
  await signOutUser();
  window.location.reload();
});

document.addEventListener('viewProfile', () => {
  alert('👤 Profile coming soon!');
});

document.addEventListener('newGroup', () => {
  if (window.tcGroupManager) {
    window.tcGroupManager.openModal();
  }
});

document.addEventListener('toggleTheme', () => {
  let theme = localStorage.getItem('tchat-theme') || 'dark';
  theme = theme === 'dark' ? 'light' : 'dark';
  document.body.className = `theme-${theme}`;
  localStorage.setItem('tchat-theme', theme);
});

// ─── Login ───
document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value;
  const password = document.getElementById('loginPassword').value;
  const result = await signIn(email, password);
  if (!result.success) {
    document.getElementById('loginError').textContent = result.error;
    document.getElementById('loginError').style.display = 'block';
  }
});

// ─── Signup ───
document.getElementById('signupForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = document.getElementById('signupName').value;
  const email = document.getElementById('signupEmail').value;
  const phone = document.getElementById('signupPhone').value;
  const password = document.getElementById('signupPassword').value;
  const result = await signUp(email, password, name, phone);
  if (!result.success) {
    document.getElementById('signupError').textContent = result.error;
    document.getElementById('signupError').style.display = 'block';
  }
});

// ─── Google Sign In ───
document.getElementById('googleSignIn')?.addEventListener('click', async () => {
  const result = await signInWithGoogle();
  if (!result.success) alert('Google sign in failed: ' + result.error);
});

// ─── Auth Toggle ───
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

console.log('✅ TCHAT app fully loaded');
