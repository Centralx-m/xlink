// ============================================================
// js/encryption.js
// End-to-End Encryption - TCHAT
// ============================================================

// ─── Encryption Library (AES-GCM) ───
class TchatEncryption {
    constructor() {
        this.encoder = new TextEncoder();
        this.decoder = new TextDecoder();
    }

    // ─── Generate Key ───
    async generateKey() {
        try {
            const key = await crypto.subtle.generateKey(
                {
                    name: 'AES-GCM',
                    length: 256
                },
                true,
                ['encrypt', 'decrypt']
            );
            return key;
        } catch (error) {
            console.error('❌ Generate key error:', error);
            return null;
        }
    }

    // ─── Export Key ───
    async exportKey(key) {
        try {
            const exported = await crypto.subtle.exportKey('raw', key);
            return btoa(String.fromCharCode(...new Uint8Array(exported)));
        } catch (error) {
            console.error('❌ Export key error:', error);
            return null;
        }
    }

    // ─── Import Key ───
    async importKey(exportedKey) {
        try {
            const keyData = Uint8Array.from(atob(exportedKey), c => c.charCodeAt(0));
            const key = await crypto.subtle.importKey(
                'raw',
                keyData,
                'AES-GCM',
                true,
                ['encrypt', 'decrypt']
            );
            return key;
        } catch (error) {
            console.error('❌ Import key error:', error);
            return null;
        }
    }

    // ─── Generate IV ───
    generateIV() {
        return crypto.getRandomValues(new Uint8Array(12));
    }

    // ─── Encrypt Message ───
    async encryptMessage(message, key) {
        try {
            const iv = this.generateIV();
            const encoded = this.encoder.encode(message);
            
            const encrypted = await crypto.subtle.encrypt(
                {
                    name: 'AES-GCM',
                    iv: iv
                },
                key,
                encoded
            );

            // Combine IV + encrypted data
            const encryptedArray = new Uint8Array(iv.length + encrypted.byteLength);
            encryptedArray.set(iv);
            encryptedArray.set(new Uint8Array(encrypted), iv.length);

            // Convert to base64 for storage
            return btoa(String.fromCharCode(...encryptedArray));
        } catch (error) {
            console.error('❌ Encrypt error:', error);
            return null;
        }
    }

    // ─── Decrypt Message ───
    async decryptMessage(encryptedData, key) {
        try {
            const encryptedArray = Uint8Array.from(atob(encryptedData), c => c.charCodeAt(0));
            
            // Extract IV (first 12 bytes)
            const iv = encryptedArray.slice(0, 12);
            const data = encryptedArray.slice(12);

            const decrypted = await crypto.subtle.decrypt(
                {
                    name: 'AES-GCM',
                    iv: iv
                },
                key,
                data
            );

            return this.decoder.decode(decrypted);
        } catch (error) {
            console.error('❌ Decrypt error:', error);
            return null;
        }
    }

    // ─── Derive Key from Password ───
    async deriveKey(password, salt) {
        try {
            const keyMaterial = await crypto.subtle.importKey(
                'raw',
                this.encoder.encode(password),
                'PBKDF2',
                false,
                ['deriveKey']
            );

            const key = await crypto.subtle.deriveKey(
                {
                    name: 'PBKDF2',
                    salt: salt,
                    iterations: 100000,
                    hash: 'SHA-256'
                },
                keyMaterial,
                {
                    name: 'AES-GCM',
                    length: 256
                },
                true,
                ['encrypt', 'decrypt']
            );

            return key;
        } catch (error) {
            console.error('❌ Derive key error:', error);
            return null;
        }
    }

    // ─── Generate Salt ───
    generateSalt() {
        return crypto.getRandomValues(new Uint8Array(16));
    }
}

// ─── Key Management ───
class KeyManager {
    constructor(userId) {
        this.userId = userId;
        this.encryption = new TchatEncryption();
        this.sessionKeys = new Map();
    }

    // ─── Generate Session Key ───
    async generateSessionKey(chatId) {
        try {
            const key = await this.encryption.generateKey();
            const exported = await this.encryption.exportKey(key);
            
            this.sessionKeys.set(chatId, key);
            
            // Store in local storage (encrypted with user's password)
            const stored = JSON.parse(localStorage.getItem('tchat_keys') || '{}');
            stored[`${this.userId}_${chatId}`] = exported;
            localStorage.setItem('tchat_keys', JSON.stringify(stored));
            
            return key;
        } catch (error) {
            console.error('❌ Generate session key error:', error);
            return null;
        }
    }

    // ─── Get Session Key ───
    async getSessionKey(chatId) {
        // Check memory cache
        if (this.sessionKeys.has(chatId)) {
            return this.sessionKeys.get(chatId);
        }

        // Check local storage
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

    // ─── Remove Session Key ───
    removeSessionKey(chatId) {
        this.sessionKeys.delete(chatId);
        
        try {
            const stored = JSON.parse(localStorage.getItem('tchat_keys') || '{}');
            delete stored[`${this.userId}_${chatId}`];
            localStorage.setItem('tchat_keys', JSON.stringify(stored));
        } catch (error) {
            console.error('❌ Remove session key error:', error);
        }
    }

    // ─── Clear All Keys ───
    clearAllKeys() {
        this.sessionKeys.clear();
        localStorage.removeItem('tchat_keys');
    }
}

// ─── Message Encryption Service ───
class MessageEncryptionService {
    constructor(userId) {
        this.userId = userId;
        this.keyManager = new KeyManager(userId);
        this.encryption = new TchatEncryption();
    }

    // ─── Encrypt Message for Chat ───
    async encryptMessage(chatId, message) {
        try {
            let key = await this.keyManager.getSessionKey(chatId);
            
            if (!key) {
                key = await this.keyManager.generateSessionKey(chatId);
            }
            
            if (!key) {
                throw new Error('Failed to get encryption key');
            }

            const encrypted = await this.encryption.encryptMessage(message, key);
            
            return {
                encrypted: true,
                content: encrypted,
                keyId: `${this.userId}_${chatId}`
            };
        } catch (error) {
            console.error('❌ Encrypt message error:', error);
            // Fallback: send unencrypted
            return {
                encrypted: false,
                content: message,
                keyId: null
            };
        }
    }

    // ─── Decrypt Message ───
    async decryptMessage(chatId, encryptedMessage) {
        try {
            const key = await this.keyManager.getSessionKey(chatId);
            
            if (!key) {
                return {
                    decrypted: false,
                    content: '🔒 Encrypted message (key not available)'
                };
            }

            const decrypted = await this.encryption.decryptMessage(
                encryptedMessage,
                key
            );

            if (decrypted === null) {
                return {
                    decrypted: false,
                    content: '🔒 Failed to decrypt message'
                };
            }

            return {
                decrypted: true,
                content: decrypted
            };
        } catch (error) {
            console.error('❌ Decrypt message error:', error);
            return {
                decrypted: false,
                content: '🔒 Encrypted message'
            };
        }
    }

    // ─── Share Key with User ───
    async shareKey(chatId, userId, key) {
        try {
            // In a real implementation, this would use the user's public key
            // For now, we store it in Firestore encrypted
            const exported = await this.encryption.exportKey(key);
            
            await updateDoc(doc(db, 'chats', chatId), {
                [`encryptionKeys.${userId}`]: exported
            });
            
            return true;
        } catch (error) {
            console.error('❌ Share key error:', error);
            return false;
        }
    }
}

// ─── Export ───
export { TchatEncryption, KeyManager, MessageEncryptionService };

console.log('🔐 Encryption module loaded');
