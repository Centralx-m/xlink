// ============================================================
// js/encryption.js
// End-to-End Encryption - TCHAT by TAAGC
// ============================================================

class TchatEncryption {
  constructor() {
    this.encoder = new TextEncoder();
    this.decoder = new TextDecoder();
  }

  async generateKey() {
    try {
      return await crypto.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        true,
        ['encrypt', 'decrypt']
      );
    } catch (error) {
      console.error('❌ Generate key error:', error);
      return null;
    }
  }

  async exportKey(key) {
    try {
      const exported = await crypto.subtle.exportKey('raw', key);
      return btoa(String.fromCharCode(...new Uint8Array(exported)));
    } catch (error) {
      console.error('❌ Export key error:', error);
      return null;
    }
  }

  async importKey(exportedKey) {
    try {
      const keyData = Uint8Array.from(atob(exportedKey), c => c.charCodeAt(0));
      return await crypto.subtle.importKey(
        'raw',
        keyData,
        'AES-GCM',
        true,
        ['encrypt', 'decrypt']
      );
    } catch (error) {
      console.error('❌ Import key error:', error);
      return null;
    }
  }

  generateIV() {
    return crypto.getRandomValues(new Uint8Array(12));
  }

  async encryptMessage(message, key) {
    try {
      const iv = this.generateIV();
      const encoded = this.encoder.encode(message);
      const encrypted = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: iv },
        key,
        encoded
      );
      const encryptedArray = new Uint8Array(iv.length + encrypted.byteLength);
      encryptedArray.set(iv);
      encryptedArray.set(new Uint8Array(encrypted), iv.length);
      return btoa(String.fromCharCode(...encryptedArray));
    } catch (error) {
      console.error('❌ Encrypt error:', error);
      return null;
    }
  }

  async decryptMessage(encryptedData, key) {
    try {
      const encryptedArray = Uint8Array.from(atob(encryptedData), c => c.charCodeAt(0));
      const iv = encryptedArray.slice(0, 12);
      const data = encryptedArray.slice(12);
      const decrypted = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: iv },
        key,
        data
      );
      return this.decoder.decode(decrypted);
    } catch (error) {
      console.error('❌ Decrypt error:', error);
      return null;
    }
  }
}

export class MessageEncryptionService {
  constructor(userId) {
    this.userId = userId;
    this.encryption = new TchatEncryption();
    this.sessionKeys = new Map();
  }

  async getSessionKey(chatId) {
    if (this.sessionKeys.has(chatId)) {
      return this.sessionKeys.get(chatId);
    }
    try {
      const stored = JSON.parse(localStorage.getItem('tchat_keys') || '{}');
      const exported = stored[`${this.userId}_${chatId}`];
      if (exported) {
        const key = await this.encryption.importKey(exported);
        this.sessionKeys.set(chatId, key);
        return key;
      }
    } catch (error) {
      console.error('❌ Get session key error:', error);
    }
    return null;
  }

  async encryptMessage(chatId, message) {
    try {
      let key = await this.getSessionKey(chatId);
      if (!key) {
        key = await this.encryption.generateKey();
        const exported = await this.encryption.exportKey(key);
        const stored = JSON.parse(localStorage.getItem('tchat_keys') || '{}');
        stored[`${this.userId}_${chatId}`] = exported;
        localStorage.setItem('tchat_keys', JSON.stringify(stored));
        this.sessionKeys.set(chatId, key);
      }
      const encrypted = await this.encryption.encryptMessage(message, key);
      return { encrypted: true, content: encrypted };
    } catch (error) {
      console.error('❌ Encrypt message error:', error);
      return { encrypted: false, content: message };
    }
  }

  async decryptMessage(chatId, encryptedMessage) {
    try {
      const key = await this.getSessionKey(chatId);
      if (!key) {
        return { decrypted: false, content: '🔒 Encrypted message' };
      }
      const decrypted = await this.encryption.decryptMessage(encryptedMessage, key);
      if (decrypted === null) {
        return { decrypted: false, content: '🔒 Failed to decrypt' };
      }
      return { decrypted: true, content: decrypted };
    } catch (error) {
      console.error('❌ Decrypt message error:', error);
      return { decrypted: false, content: '🔒 Encrypted message' };
    }
  }
}

console.log('🔐 Encryption module loaded');
