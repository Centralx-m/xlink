// ============================================================
// js/chat.js
// Chat Operations - TCHAT by TAAGC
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
  increment,
  runTransaction
} from './firebase/config.js';
import { getCurrentUser } from './auth.js';

let chatListeners = [];

export async function createChat(participantIds, type = 'direct', groupName = '') {
  try {
    const currentUser = getCurrentUser();
    if (!currentUser) throw new Error('User not authenticated');

    if (type === 'direct') {
      const existing = await findExistingDirectChat(currentUser.uid, participantIds[0]);
      if (existing) return { success: true, chatId: existing.id };
    }

    const chatData = {
      type: type,
      participants: [currentUser.uid, ...participantIds],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastMessage: { content: '', senderId: '', createdAt: serverTimestamp() },
      unreadCount: {}
    };

    if (type === 'group') {
      chatData.groupName = groupName || 'Group Chat';
      chatData.groupIcon = '👥';
      chatData.admins = [currentUser.uid];
      chatData.members = [currentUser.uid, ...participantIds];
    }

    const docRef = await addDoc(collection(db, 'chats'), chatData);
    for (const uid of [currentUser.uid, ...participantIds]) {
      await updateDoc(doc(db, 'users', uid), {
        chats: arrayUnion(docRef.id)
      });
    }

    return { success: true, chatId: docRef.id };
  } catch (error) {
    console.error('❌ Create chat error:', error);
    return { success: false, error: error.message };
  }
}

async function findExistingDirectChat(userId1, userId2) {
  try {
    const q = query(
      collection(db, 'chats'),
      where('type', '==', 'direct'),
      where('participants', 'array-contains', userId1)
    );
    const snapshot = await getDocs(q);
    for (const doc of snapshot.docs) {
      const data = doc.data();
      if (data.participants.includes(userId2)) {
        return { id: doc.id, ...data };
      }
    }
    return null;
  } catch (error) {
    console.error('❌ Find chat error:', error);
    return null;
  }
}

export async function sendMessage(chatId, content, type = 'text', mediaURL = '') {
  try {
    const currentUser = getCurrentUser();
    if (!currentUser) throw new Error('User not authenticated');

    const messageData = {
      chatId: chatId,
      senderId: currentUser.uid,
      senderName: currentUser.displayName || currentUser.email,
      content: content,
      type: type,
      mediaURL: mediaURL,
      readBy: [currentUser.uid],
      deliveredTo: [currentUser.uid],
      createdAt: serverTimestamp(),
      isDeleted: false,
      reactions: {}
    };

    const docRef = await addDoc(collection(db, 'messages'), messageData);
    await updateDoc(doc(db, 'chats', chatId), {
      lastMessage: {
        content: content,
        senderId: currentUser.uid,
        senderName: currentUser.displayName || currentUser.email,
        createdAt: serverTimestamp()
      },
      updatedAt: serverTimestamp()
    });

    return { success: true, messageId: docRef.id };
  } catch (error) {
    console.error('❌ Send message error:', error);
    return { success: false, error: error.message };
  }
}

export function listenToMessages(chatId, callback) {
  const q = query(
    collection(db, 'messages'),
    where('chatId', '==', chatId),
    orderBy('createdAt', 'asc'),
    limit(100)
  );
  const unsubscribe = onSnapshot(q, (snapshot) => {
    const messages = [];
    snapshot.forEach((doc) => {
      messages.push({ id: doc.id, ...doc.data() });
    });
    callback(messages);
  }, (error) => console.error('❌ Messages error:', error));
  chatListeners.push(unsubscribe);
  return unsubscribe;
}

export function listenToChats(callback) {
  const currentUser = getCurrentUser();
  if (!currentUser) return null;

  const q = query(
    collection(db, 'chats'),
    where('participants', 'array-contains', currentUser.uid),
    orderBy('updatedAt', 'desc')
  );
  const unsubscribe = onSnapshot(q, (snapshot) => {
    const chats = [];
    snapshot.forEach((doc) => {
      chats.push({ id: doc.id, ...doc.data() });
    });
    callback(chats);
  }, (error) => console.error('❌ Chats error:', error));
  chatListeners.push(unsubscribe);
  return unsubscribe;
}

export async function markAllAsRead(chatId) {
  try {
    const currentUser = getCurrentUser();
    if (!currentUser) throw new Error('User not authenticated');

    const q = query(collection(db, 'messages'), where('chatId', '==', chatId));
    const snapshot = await getDocs(q);
    const batch = db.batch();
    snapshot.forEach((doc) => {
      const data = doc.data();
      if (!data.readBy?.includes(currentUser.uid)) {
        batch.update(doc.ref, { readBy: arrayUnion(currentUser.uid) });
      }
    });
    await batch.commit();
    await updateDoc(doc(db, 'chats', chatId), {
      [`unreadCount.${currentUser.uid}`]: 0
    });
    return { success: true };
  } catch (error) {
    console.error('❌ Mark read error:', error);
    return { success: false, error: error.message };
  }
}

export function cleanupChatListeners() {
  chatListeners.forEach(unsubscribe => unsubscribe());
  chatListeners = [];
}

console.log('💬 Chat module loaded');
