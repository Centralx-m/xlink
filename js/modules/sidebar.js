import { dom } from '../app.js';
import { openChat } from './chat.js';
import { isLoggedIn, showLoginModal } from '../app.js';

export function renderChatList(chatData, loggedIn = false) {
  dom.sidebar.innerHTML = chatData.map(chat => `
    <div class="chat-item ${!loggedIn ? 'disabled' : ''}" data-id="${chat.id}">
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

  document.querySelectorAll('.chat-item').forEach(el => {
    el.addEventListener('click', () => {
      if (!loggedIn) {
        showLoginModal();
        return;
      }
      const chat = chatData.find(c => c.id === el.dataset.id);
      if (chat) openChat(chat);
    });
  });
}
