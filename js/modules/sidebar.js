// ============================================================
// js/modules/sidebar.js
// Sidebar - Chat List rendering
// ============================================================

import { isLoggedIn, showLoginModal } from '../app.js';

export function renderChatList(chatData, loggedIn = false) {
  const chatList = document.getElementById('chatList');
  if (!chatList) return;
  
  chatList.innerHTML = chatData.map(chat => `
    <div class="chat-item ${!loggedIn ? 'disabled' : ''}" data-id="${chat.id}" onclick="${loggedIn ? `openChat('${chat.id}')` : 'showLoginModal()'}">
      <div class="chat-avatar">
        <div class="avatar-circle ${chat.isBot ? 'bot' : ''}">
          ${chat.avatar}
          ${chat.isBot ? '<span class="ai-badge">AI</span>' : ''}
        </div>
      </div>
      <div class="chat-info">
        <div class="row">
          <span class="name">${chat.name}</span>
          <span class="time">${chat.time}</span>
        </div>
        <div class="row">
          <span class="message-preview">${!loggedIn ? '🔒 Login to chat' : chat.lastMsg}</span>
          ${loggedIn && chat.unread > 0 ? `<span class="unread">${chat.unread}</span>` : ''}
        </div>
        ${loggedIn && chat.earnRate > 0 ? `<div class="earn-tag">💰 ₦${chat.earnRate.toFixed(2)}/msg</div>` : ''}
      </div>
    </div>
  `).join('');
}

// Make functions globally accessible for onclick
window.openChat = function(chatId) {
  window.location.href = `chat.html?id=${chatId}`;
};

window.showLoginModal = function() {
  // This will be overridden by app.js
  document.getElementById('showLoginBtn')?.click();
};
