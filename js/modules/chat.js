// ============================================================
// js/modules/chat.js
// WhatsApp-Style Chat with Phone Numbers
// ============================================================

import { 
  db, 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  getDocs,
  updateDoc, 
  deleteDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
  addDoc,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
  increment
} from '../firebase/config.js';

// ============================================================
// CREATE CONVERSATION (1-on-1 Chat)
// ============================================================
export async function createConversation(userId1, userId2, user1Name, user2Name) {
  try {
    // Check if conversation already exists
    const q = query(
      collection(db, 'conversations'),
      where('participants', 'array-contains', userId1)
    );
    
    const snapshot = await getDocs(q);
    for (const doc of snapshot.docs) {
      const data = doc.data();
      if (data.participants.includes(userId2)) {
        return { success: true, conversationId: doc.id, exists: true };
      }
    }
    
    // Create new conversation
    const conversationData = {
      participants: [userId1, userId2],
      participantNames: {
        [userId1]: user1Name,
        [userId2]: user2Name
      },
      createdAt: serverTimestamp(),
      lastMessage: '',
      lastMessageAt: serverTimestamp(),
      lastSenderId: '',
      unreadCount: {
        [userId1]: 0,
        [userId2]: 0
      },
      isGroup: false
    };
    
    const docRef = await addDoc(collection(db, 'conversations'), conversationData);
    return { success: true, conversationId: docRef.id };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// CREATE GROUP CHAT
// ============================================================
export async function createGroupChat(groupName, participants, createdBy) {
  try {
    const groupData = {
      participants: participants,
      participantNames: {},
      groupName: groupName,
      groupPhoto: null,
      createdBy: createdBy,
      createdAt: serverTimestamp(),
      lastMessage: '',
      lastMessageAt: serverTimestamp(),
      lastSenderId: '',
      unreadCount: {},
      isGroup: true,
      admins: [createdBy]
    };
    
    const docRef = await addDoc(collection(db, 'conversations'), groupData);
    return { success: true, conversationId: docRef.id };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// SEND MESSAGE
// ============================================================
export async function sendMessage(conversationId, senderId, senderName, text, type = 'text', fileURL = null) {
  try {
    const messagesRef = collection(db, 'conversations', conversationId, 'messages');
    
    const messageData = {
      senderId: senderId,
      senderName: senderName,
      text: text || '',
      type: type, // 'text', 'image', 'video', 'audio', 'file'
      fileURL: fileURL || null,
      createdAt: serverTimestamp(),
      read: false,
      readBy: [],
      delivered: false,
      deliveredTo: [],
      replyTo: null,
      reactions: {}
    };
    
    await addDoc(messagesRef, messageData);
    
    // Update conversation
    const convRef = doc(db, 'conversations', conversationId);
    await updateDoc(convRef, {
      lastMessage: text || (type === 'image' ? '📷 Image' : type === 'video' ? '🎥 Video' : '📎 File'),
      lastMessageAt: serverTimestamp(),
      lastSenderId: senderId
    });
    
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// GET MESSAGES (Real-time)
// ============================================================
export function getMessages(conversationId, callback) {
  const q = query(
    collection(db, 'conversations', conversationId, 'messages'),
    orderBy('createdAt', 'asc')
  );
  
  return onSnapshot(q, (snapshot) => {
    const messages = [];
    snapshot.forEach((doc) => {
      messages.push({ id: doc.id, ...doc.data() });
    });
    callback(messages);
  });
}

// ============================================================
// MARK MESSAGES AS READ
// ============================================================
export async function markMessagesAsRead(conversationId, userId) {
  try {
    const messagesRef = collection(db, 'conversations', conversationId, 'messages');
    const q = query(messagesRef, where('read', '==', false));
    
    const snapshot = await getDocs(q);
    const batch = [];
    snapshot.forEach((doc) => {
      batch.push(updateDoc(doc.ref, {
        read: true,
        readBy: arrayUnion(userId)
      }));
    });
    
    await Promise.all(batch);
    
    // Reset unread count
    const convRef = doc(db, 'conversations', conversationId);
    await updateDoc(convRef, {
      [`unreadCount.${userId}`]: 0
    });
    
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// GET USER CONVERSATIONS
// ============================================================
export function getUserConversations(userId, callback) {
  const q = query(
    collection(db, 'conversations'),
    where('participants', 'array-contains', userId),
    orderBy('lastMessageAt', 'desc')
  );
  
  return onSnapshot(q, (snapshot) => {
    const conversations = [];
    snapshot.forEach((doc) => {
      conversations.push({ id: doc.id, ...doc.data() });
    });
    callback(conversations);
  });
}

// ============================================================
// ADD REACTION TO MESSAGE
// ============================================================
export async function addReaction(conversationId, messageId, userId, emoji) {
  try {
    const msgRef = doc(db, 'conversations', conversationId, 'messages', messageId);
    await updateDoc(msgRef, {
      [`reactions.${userId}`]: emoji
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// DELETE MESSAGE (for everyone)
// ============================================================
export async function deleteMessage(conversationId, messageId) {
  try {
    const msgRef = doc(db, 'conversations', conversationId, 'messages', messageId);
    await deleteDoc(msgRef);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}
