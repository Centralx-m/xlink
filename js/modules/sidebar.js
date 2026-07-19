// ============================================================
// js/modules/sidebar.js
// Sidebar with Firestore Chat List
// ============================================================

import { db, collection, query, where, orderBy, onSnapshot, doc, getDoc } from '../firebase/config.js';
import { currentUser, isLoggedIn, openChat } from '../app.js';

// ============================================================
// LOAD CHATS FROM FIRESTORE
// ============================================================
export function loadChats(searchTerm = '') {
  const chatList = document.getElementById('chatList');
  if (!chatList) return;

  if (!isLoggedIn || !currentUser) {
    chatList.innerHTML = `
      <div class="chat-item disabled">
        <div class="chat-info">
          <div class="row">
            <span class="name">🔒 Login to chat</span>
          </div>
        </div>
      </div>
    `;
    return;
  }

  // Query conversations where user is a participant
  const q = query(
    collection(db, 'conversations'),
    where('participants', 'array-contains', currentUser.uid),
    orderBy('lastMessageAt', 'desc')
  );

  const unsubscribe = onSnapshot(q, (snapshot) => {
    const chats = [];
    snapshot.forEach((doc) => {
      const data = doc.data();
      chats.push({
        id: doc.id,
        ...data
      });
    });

    renderChatList(chats, searchTerm);
  });

  return unsubscribe;
}

// ============================================================
// RENDER CHAT LIST
// ============================================================
export function renderChatList(chats, searchTerm = '') {
  const chatList = document.getElementById('chatList');
  if (!chatList) return;

  const filtered = searchTerm 
    ? chats.filter(c => c.name?.toLowerCase().includes(searchTerm.toLowerCase()))
    : chats;

  if (filtered.length === 0) {
    chatList.innerHTML = `
      <div class="chat-item disabled">
        <div class="chat-info">
          <div class="row">
            <span class="name">${searchTerm ? 'No results found' : 'No chats yet'}</span>
          </div>
          <div class="row">
            <span class="message-preview">${searchTerm ? 'Try a different search' : 'Start a conversation with someone'}</span>
          </div>
        </div>
      </div>
    `;
    return;
  }

  chatList.innerHTML = filtered.map(chat => {
    const isBot = chat.isBot || false;
    const unread = chat.unreadCount || 0;
    const earnRate = chat.earnRate || 0;
    
    return `
      <div class="chat-item" data-id="${chat.id}" onclick="window.openChat('${chat.id}', '${chat.name || 'Unknown'}', '${chat.avatar || '👤'}', ${isBot})">
        <div class="chat-avatar">
          <div class="avatar-circle ${isBot ? 'bot' : ''}">
            ${chat.avatar || '👤'}
            ${isBot ? '<span class="ai-badge">AI</span>' : ''}
          </div>
        </div>
        <div class="chat-info">
          <div class="row">
            <span class="name">${chat.name || 'Unknown'}</span>
            <span class="time">${chat.lastMessageTime || ''}</span>
          </div>
          <div class="row">
            <span class="message-preview">${chat.lastMessage || 'Start chatting'}</span>
            ${unread > 0 ? `<span class="unread">${unread}</span>` : ''}
          </div>
          ${earnRate > 0 ? `<div class="earn-tag">💰 ₦${earnRate.toFixed(2)}/msg</div>` : ''}
        </div>
      </div>
    `;
  }).join('');
}

// ============================================================
// CREATE NEW CONVERSATION
// ============================================================
export async function createConversation(otherUserId, otherUserName, otherUserAvatar) {
  if (!currentUser) return null;
  
  try {
    const conversation = {
      participants: [currentUser.uid, otherUserId],
      name: otherUserName,
      avatar: otherUserAvatar || '👤',
      createdAt: serverTimestamp(),
      lastMessage: '',
      lastMessageAt: serverTimestamp(),
      isBot: false,
      earnRate: 0
    };
    
    const docRef = await addDoc(collection(db, 'conversations'), conversation);
    return docRef.id;
  } catch (error) {
    console.error('Error creating conversation:', error);
    return null;
  }
}
