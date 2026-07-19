// ============================================================
// js/modules/chat.js
// Chat Page - Messages and sending
// ============================================================

import { isLoggedIn, showLoginModal, messages, currentBalance, updateAuthUI } from '../app.js';

export function renderMessages(messageData) {
  const messagesArea = document.getElementById('messagesArea');
  if (!messagesArea) return;
  
  const typingIndicator = document.getElementById('typingIndicator');
  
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
  
  messagesArea.innerHTML = msgsHtml;
  if (typingIndicator) {
    messagesArea.appendChild(typingIndicator);
  }
  messagesArea.scrollTop = messagesArea.scrollHeight;
}

export function sendMessage(text) {
  if (!isLoggedIn) {
    showLoginModal();
    return;
  }
  if (!text.trim()) return;
  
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
  document.getElementById('messageInput').value = '';
  
  const typingIndicator = document.getElementById('typingIndicator');
  if (typingIndicator) {
    typingIndicator.classList.remove('hidden');
  }
  document.getElementById('messagesArea').scrollTop = document.getElementById('messagesArea').scrollHeight;
  
  setTimeout(() => {
    if (typingIndicator) {
      typingIndicator.classList.add('hidden');
    }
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
    document.getElementById('messagesArea').scrollTop = document.getElementById('messagesArea').scrollHeight;
  }, 1500);
}

export function updateBalance(amount) {
  // Update global balance
  const balanceDisplay = document.getElementById('sidebarBalanceDisplay');
  if (balanceDisplay) {
    const current = parseFloat(balanceDisplay.textContent.replace('₦', ''));
    balanceDisplay.textContent = `₦${(current + amount).toFixed(2)}`;
  }
}
