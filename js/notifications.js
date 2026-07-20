// ============================================================
// js/notifications.js
// Push Notifications - TCHAT by TAAGC
// ============================================================

export async function requestNotificationPermission() {
  if (!('Notification' in window)) {
    console.log('📨 Notifications not supported');
    return false;
  }
  try {
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      console.log('📨 Notification permission granted');
      return true;
    }
    console.log('📨 Notification permission denied');
    return false;
  } catch (error) {
    console.error('❌ Notification permission error:', error);
    return false;
  }
}

export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) {
    console.log('📨 Service workers not supported');
    return null;
  }
  try {
    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    console.log('📨 Service worker registered');
    return registration;
  } catch (error) {
    console.error('❌ Service worker registration error:', error);
    return null;
  }
}

export function showLocalNotification(title, body, data = {}) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const notification = new Notification(title, {
      body: body,
      icon: '/icon-192x192.png',
      data: data,
      requireInteraction: true,
      vibrate: [100, 50, 100],
      tag: data.chatId || 'tchat'
    });
    notification.onclick = function() {
      window.focus();
      this.close();
      if (data.chatId) {
        document.dispatchEvent(new CustomEvent('chatSelected', { detail: { chatId: data.chatId } }));
      }
    };
    return notification;
  } catch (error) {
    console.error('❌ Local notification error:', error);
  }
}

console.log('📨 Notification module loaded');
