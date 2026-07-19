// ============================================================
// js/notifications.js
// Push Notification Service - TCHAT
// ============================================================

import { auth, db, doc, updateDoc, arrayUnion, getDocs, collection, query, where } from './firebase/config.js';

// ─── Request Permission ───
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
        } else {
            console.log('📨 Notification permission denied');
            return false;
        }
    } catch (error) {
        console.error('❌ Notification permission error:', error);
        return false;
    }
}

// ─── Register Service Worker ───
export async function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) {
        console.log('📨 Service workers not supported');
        return null;
    }

    try {
        const registration = await navigator.serviceWorker.register('/sw.js', {
            scope: '/'
        });
        console.log('📨 Service worker registered:', registration);
        return registration;
    } catch (error) {
        console.error('❌ Service worker registration error:', error);
        return null;
    }
}

// ─── Get FCM Token ───
export async function getFCMToken() {
    if (!('Notification' in window) || Notification.permission !== 'granted') {
        return null;
    }

    try {
        const registration = await navigator.serviceWorker.ready;
        const token = await registration.pushManager.getSubscription();
        return token;
    } catch (error) {
        console.error('❌ FCM token error:', error);
        return null;
    }
}

// ─── Send Token to Server ───
export async function saveFCMToken(userId, token) {
    try {
        if (!userId || !token) return;
        
        await updateDoc(doc(db, 'users', userId), {
            fcmToken: token,
            fcmTokenUpdated: new Date().toISOString()
        });
        
        console.log('📨 FCM token saved');
    } catch (error) {
        console.error('❌ Save FCM token error:', error);
    }
}

// ─── Subscribe to Push Notifications ───
export async function subscribeToPush() {
    try {
        // 1. Request permission
        const hasPermission = await requestNotificationPermission();
        if (!hasPermission) return false;

        // 2. Register service worker
        const registration = await registerServiceWorker();
        if (!registration) return false;

        // 3. Subscribe to push
        const subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(
                'YOUR_VAPID_PUBLIC_KEY' // Replace with your VAPID key
            )
        });

        // 4. Save token
        const user = auth.currentUser;
        if (user) {
            await saveFCMToken(user.uid, JSON.stringify(subscription));
        }

        console.log('📨 Push subscription successful');
        return true;

    } catch (error) {
        console.error('❌ Push subscription error:', error);
        return false;
    }
}

// ─── Utility: Convert VAPID key ───
function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding).replace(/\-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

// ─── Unsubscribe from Push ───
export async function unsubscribeFromPush() {
    try {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        
        if (subscription) {
            await subscription.unsubscribe();
            console.log('📨 Unsubscribed from push');
            return true;
        }
        return false;
    } catch (error) {
        console.error('❌ Unsubscribe error:', error);
        return false;
    }
}

// ─── Show Local Notification ───
export function showLocalNotification(title, body, data = {}) {
    if (!('Notification' in window) || Notification.permission !== 'granted') {
        return;
    }

    try {
        const notification = new Notification(title, {
            body: body,
            icon: '/icon-192x192.png',
            data: data,
            requireInteraction: true,
            vibrate: [100, 50, 100],
            tag: data.chatId || 'tchat'
        });

        notification.onclick = function(event) {
            event.preventDefault();
            window.focus();
            this.close();
            
            if (data.chatId) {
                // Navigate to chat
                document.dispatchEvent(new CustomEvent('chatSelected', {
                    detail: { chatId: data.chatId }
                }));
            }
        };

        return notification;
    } catch (error) {
        console.error('❌ Local notification error:', error);
    }
}

console.log('📨 Notification module loaded');
