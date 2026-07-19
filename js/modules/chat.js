import { dom, messages, isLoggedIn, showLoginModal } from '../app.js';
import { updateBalance } from './balance.js';

export function renderMessages(messageData) {
  const msgsHtml = messageData.map(msg => `
    <div class="message-row ${msg.sender === 'user' ? 'sent' : 'received'}">
      <div class="bubble ${msg.sender === 'user' ? 'sent' : 'received'}">
        <div class="message-text">${msg.text}</div>
        <div class="message-meta">
          <span>${msg.time}</span>
          ${msg.sender === 'user' ? '<i class="fas fa-check-double"></i>' : ''}
        </div>
      </div>
      ${msg.earned ? `<div class="earn-badge">💰 +₦${msg.earned.toFixed(2)}</div>` : ''}
    </div>
  `).join('');
  
  dom.messagesArea.innerHTML = msgsHtml;
  dom.messagesArea.appendChild(dom.typingIndicator);
  dom.messagesArea.scrollTop = dom.messagesArea.scrollHeight;
}

export function openChat(chat) {
  if (!isLoggedIn) {
    showLoginModal();
    return;
  }
  dom.chatPartnerName.textContent = chat.name;
  dom.chatAvatar.textContent = chat.avatar;
  dom.chatStatus.textContent = chat.isBot ? '🟢 Online · ₦0.50/msg' : '🟢 Online';
  dom.chatView.classList.add('active');
  dom.messageInput.focus();
}

export function closeChat() {
  dom.chatView.classList.remove('active');
}

export function sendMessage(text) {
  if (!isLoggedIn) {
    showLoginModal();
    return;
  }
  if (!text.trim() || !dom.chatView.classList.contains('active')) return;
  
  const msg = {
    id: Date.now(),
    sender: 'user',
    text: text,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    earned: 0.50
  };
  messages.push(msg);
  updateBalance(0.50);
  renderMessages(messages);
  dom.messageInput.value = '';
  
  dom.typingIndicator.classList.remove('hidden');
  dom.messagesArea.scrollTop = dom.messagesArea.scrollHeight;
  
  setTimeout(() => {
    dom.typingIndicator.classList.add('hidden');
    const botReplies = [
      "That's a great point! Let me think about that.",
      "I understand. Here's what I recommend.",
      "Thanks for sharing! That's really interesting.",
      "Good question! Let me break it down for you.",
      "I'm here to help. What else would you like to know?"
    ];
    const reply = botReplies[Math.floor(Math.random() * botReplies.length)];
    const botMsg = {
      id: Date.now() + 1,
      sender: 'bot',
      text: reply,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      earned: 0.50
    };
    messages.push(botMsg);
    updateBalance(0.50);
    renderMessages(messages);
    dom.messagesArea.scrollTop = dom.messagesArea.scrollHeight;
  }, 1500);
}
