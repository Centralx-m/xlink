// ============================================================
// js/modules/notifications.js
// Real-time Notifications System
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
  arrayUnion
} from '../firebase/config.js';

// ============================================================
// CREATE NOTIFICATION
// ============================================================
export async function createNotification(userId, type, data) {
  try {
    const notificationData = {
      userId: userId,
      type: type, // 'like', 'comment', 'follow', 'message', 'share', 'mention'
      data: data,
      read: false,
      createdAt: serverTimestamp()
    };
    
    await addDoc(collection(db, 'notifications'), notificationData);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// GET NOTIFICATIONS (Real-time)
// ============================================================
export function getNotifications(userId, callback) {
  const q = query(
    collection(db, 'notifications'),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  
  return onSnapshot(q, (snapshot) => {
    const notifications = [];
    snapshot.forEach((doc) => {
      notifications.push({ id: doc.id, ...doc.data() });
    });
    callback(notifications);
  });
}

// ============================================================
// MARK NOTIFICATION AS READ
// ============================================================
export async function markNotificationAsRead(notificationId) {
  try {
    const notifRef = doc(db, 'notifications', notificationId);
    await updateDoc(notifRef, { read: true });
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// MARK ALL NOTIFICATIONS AS READ
// ============================================================
export async function markAllNotificationsAsRead(userId) {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', userId),
      where('read', '==', false)
    );
    
    const snapshot = await getDocs(q);
    const batch = [];
    snapshot.forEach((doc) => {
      batch.push(updateDoc(doc.ref, { read: true }));
    });
    await Promise.all(batch);
    
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================
// DELETE NOTIFICATION
// ============================================================
export async function deleteNotification(notificationId) {
  try {
    await deleteDoc(doc(db, 'notifications', notificationId));
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}
