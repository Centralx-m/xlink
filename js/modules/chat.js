// ============================================================
// js/modules/chat.js
// Chat with Firestore Messages
// ============================================================

import { db, collection, query, orderBy, onSnapshot, addDoc, doc, updateDoc, serverTimestamp, getDoc } from '../firebase/config.js';
import { currentUser, isLoggedIn, currentChatId, updateBalance, dom } from '../app.js';

let messageUnsubscribe = null;

// ============================================================
// LOAD MESSAGES
// ============================================================
export function loadMessages(conversationId) {
  if (!conversationId) return;
  
  // Mark messages as read
  markMessagesAsRead(conversationId);
}

// ============================================================
// LISTEN TO MESSAGES (Real-time)
// ============================================================
export function listenToMessages(conversationId) {
  if (!conversationId) return;
  
  // Unsubscribe from previous listener
  if (messageUnsubscribe) {
    messageUnsubscribe();
    messageUnsubscribe = null;
  }

  const messagesRef = collection(db, 'conversations', conversationId, 'messages');
  const q = query(messagesRef, orderBy('createdAt', 'asc'));

  messageUnsubscribe = onSnapshot(q, (snapshot) => {
    const messages = [];
    snapshot.forEach((doc) => {
      messages.push({ id: doc.id, ...doc.data() });
    });
    
    renderMessages(messages);
    
    // Mark messages as read if current user is in conversation
    if (isLoggedIn && currentUser) {
      markMessagesAsRead(conversationId);
    }
  });
}

// ============================================================
// RENDER MESSAGES
// ============================================================
export function renderMessages(messages) {
  const messagesArea = dom.messagesArea;
  if (!messagesArea) return;
  
  const msgsHtml = messages.map(msg => {
    const isOwn = msg.senderId === currentUser?.uid;
    return `
      <div class="message-row ${isOwn ? 'sent' : 'received'}">
        <div class="bubble ${isOwn ? 'sent' : 'received'}">
          <div class="message-text">${msg.text || ''}</div>
          <div class="message-meta">
            <span>${msg.createdAt ? new Date(msg.createdAt.toDate()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</span>
            ${isOwn ? '<i class="fas fa-check-double"></i>' : ''}
          </div>
        </div>
        ${msg.earned ? `<div class="earn-badge">💰 +₦${msg.earned.toFixed(2)}</div>` : ''}
      </div>
    `;
  }).join('');
  
  messagesArea.innerHTML = msgsHtml;
  messagesArea.appendChild(dom.typingIndicator);
  messagesArea.scrollTop = messagesArea.scrollHeight;
}

// ============================================================
// SEND MESSAGE
// ============================================================
export async function sendMessage(text) {
  if (!isLoggedIn || !currentUser) {
    showLoginModal();
    return;
  }
  if (!text.trim() || !currentChatId) return;
  
  try {
    const messagesRef = collection(db, 'conversations', currentChatId, 'messages');
    
    const messageData = {
      text: text.trim(),
      senderId: currentUser.uid,
      senderName: currentUser.displayName || 'User',
      createdAt: serverTimestamp(),
      read: false,
      earned: 0
    };
    
    // Add message
    await addDoc(messagesRef, messageData);
    
    // Update conversation last message
    const convRef = doc(db, 'conversations', currentChatId);
    await updateDoc(convRef, {
      lastMessage: text.trim(),
      lastMessageAt: serverTimestamp(),
      lastSenderId: currentUser.uid
    });
    
    // Clear input
    dom.messageInput.value = '';
    
    // Auto-earn ₦0.50 per message
    await updateBalance(0.50);
    
    // Show typing indicator
    dom.typingIndicator.classList.remove('hidden');
    
    // Simulate AI response (if bot chat)
    const convDoc = await getDoc(convRef);
    const convData = convDoc.data();
    if (convData?.isBot) {
      setTimeout(() => {
        generateBotResponse(currentChatId);
      }, 1500);
    } else {
      dom.typingIndicator.classList.add('hidden');
    }
    
  } catch (error) {
    console.error('Error sending message:', error);
    alert('Failed to send message. Please try again.');
  }
}

// ============================================================
// GENERATE BOT RESPONSE
// ============================================================
async function generateBotResponse(conversationId) {
  try {
    const botReplies = [
      "That's a great point! Let me think about that.",
      "I understand. Here's what I recommend.",
      "Thanks for sharing! That's really interesting.",
      "Good question! Let me break it down for you.",
      "I'm here to help. What else would you like to know?",
      "That makes sense. Let me explain further.",
      "You're absolutely right about that!",
      "Let me check that for you."
    ];
    
    const reply = botReplies[Math.floor(Math.random() * botReplies.length)];
    
    const messagesRef = collection(db, 'conversations', conversationId, 'messages');
    await addDoc(messagesRef, {
      text: reply,
      senderId: 'ai_bot',
      senderName: 'TAAGC Bot',
      createdAt: serverTimestamp(),
      read: false,
      earned: 0.50,
      isBot: true
    });
    
    // Update conversation
    const convRef = doc(db, 'conversations', conversationId);
    await updateDoc(convRef, {
      lastMessage: reply,
      lastMessageAt: serverTimestamp()
    });
    
    dom.typingIndicator.classList.add('hidden');
    
  } catch (error) {
    console.error('Error generating bot response:', error);
    dom.typingIndicator.classList.add('hidden');
  }
}

// ============================================================
// MARK MESSAGES AS READ
// ============================================================
async function markMessagesAsRead(conversationId) {
  if (!conversationId || !currentUser) return;
  
  try {
    const messagesRef = collection(db, 'conversations', conversationId, 'messages');
    const q = query(messagesRef, where('read', '==', false), where('senderId', '!=', currentUser.uid));
    
    const snapshot = await getDocs(q);
    snapshot.forEach(async (doc) => {
      await updateDoc(doc.ref, { read: true });
    });
  } catch (error) {
    console.error('Error marking messages as read:', error);
  }
}

// ============================================================
// CLEANUP
// ============================================================
export function cleanupChat() {
  if (messageUnsubscribe) {
    messageUnsubscribe();
    messageUnsubscribe = null;
  }
}
