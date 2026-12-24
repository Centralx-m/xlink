import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails
} from '@firebase/rules-unit-testing';
import {
  doc, setDoc, getDoc, updateDoc, collection, addDoc, arrayUnion
} from 'firebase/firestore';
import { ref, uploadString, getBytes } from 'firebase/storage';

const projectId = 'demo-xlink-rules';
const testEnv = await initializeTestEnvironment({
  projectId,
  firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  storage: { rules: readFileSync('storage.rules', 'utf8') }
});

try {
  await testEnv.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, 'users/alice'), {
      uid: 'alice', role: 'user', displayName: 'Alice',
      privacy: { profileVisibility: 'private', allowFriendRequests: true, showOnlineStatus: true },
      followers: [], following: []
    });
    await setDoc(doc(db, 'users/bob'), {
      uid: 'bob', role: 'user', displayName: 'Bob',
      privacy: { profileVisibility: 'public', allowFriendRequests: true, showOnlineStatus: true },
      followers: [], following: []
    });
    await setDoc(doc(db, 'users/carol'), {
      uid: 'carol', role: 'user', displayName: 'Carol',
      privacy: { profileVisibility: 'public', allowFriendRequests: true, showOnlineStatus: true },
      followers: [], following: []
    });
    await setDoc(doc(db, 'users/admin'), {
      uid: 'admin', role: 'admin', displayName: 'Moderator',
      privacy: { profileVisibility: 'public', allowFriendRequests: true, showOnlineStatus: true },
      followers: [], following: []
    });
    await setDoc(doc(db, 'posts/public-post'), {
      userId: 'bob', authorId: 'bob', authorName: 'Bob',
      text: 'Public post', visibility: 'public', likes: [],
      commentCount: 0, createdAt: new Date()
    });
    await setDoc(doc(db, 'posts/private-post'), {
      userId: 'alice', authorId: 'alice', authorName: 'Alice',
      text: 'Private post', visibility: 'private', likes: [],
      commentCount: 0, createdAt: new Date()
    });
    await setDoc(doc(db, 'chats/chat-1'), {
      participants: ['alice', 'bob'], admins: ['alice'],
      type: 'direct', createdAt: new Date(), updatedAt: new Date()
    });
    await setDoc(doc(db, 'reports/report-1'), {
      reporterId: 'bob', postId: 'public-post', reason: 'test', status: 'open',
      createdAt: new Date()
    });
  });

  const alice = testEnv.authenticatedContext('alice').firestore();
  const bob = testEnv.authenticatedContext('bob').firestore();
  const carol = testEnv.authenticatedContext('carol').firestore();
  const admin = testEnv.authenticatedContext('admin').firestore();

  await assertSucceeds(getDoc(doc(alice, 'users/alice')));
  await assertFails(getDoc(doc(bob, 'users/alice')));
  await assertSucceeds(getDoc(doc(bob, 'users/bob')));
  await assertFails(updateDoc(doc(bob, 'users/alice'), { displayName: 'Impersonated' }));
  await assertFails(updateDoc(doc(alice, 'users/alice'), { role: 'admin' }));
  await assertSucceeds(updateDoc(doc(alice, 'users/alice'), { displayName: 'Alice Updated' }));

  await assertSucceeds(getDoc(doc(alice, 'posts/public-post')));
  await assertSucceeds(getDoc(doc(bob, 'posts/public-post')));
  await assertFails(getDoc(doc(bob, 'posts/private-post')));
  await assertSucceeds(updateDoc(doc(alice, 'posts/public-post'), { likes: arrayUnion('alice') }));
  await assertFails(updateDoc(doc(alice, 'posts/public-post'), { text: 'Tampered post' }));

  await assertSucceeds(addDoc(collection(alice, 'posts/public-post/comments'), {
    userId: 'alice', authorId: 'alice', authorName: 'Alice',
    text: 'A permitted comment', createdAt: new Date()
  }));
  await assertFails(addDoc(collection(carol, 'posts/private-post/comments'), {
    userId: 'carol', authorId: 'carol', authorName: 'Carol',
    text: 'Should be denied', createdAt: new Date()
  }));

  await assertSucceeds(addDoc(collection(bob, 'friendRequests'), {
    senderId: 'bob', senderName: 'Bob', recipientId: 'alice',
    status: 'pending', createdAt: new Date()
  }));
  await assertFails(addDoc(collection(carol, 'friendRequests'), {
    senderId: 'bob', senderName: 'Bob', recipientId: 'alice',
    status: 'pending', createdAt: new Date()
  }));

  const message = await addDoc(collection(bob, 'messages'), {
    chatId: 'chat-1', senderId: 'bob', senderName: 'Bob',
    content: 'Hello', type: 'text', mediaURL: '',
    readBy: ['bob'], deliveredTo: ['bob'], reactions: {},
    isDeleted: false, createdAt: new Date()
  });
  await assertSucceeds(getDoc(doc(alice, 'messages', message.id)));
  await assertFails(getDoc(doc(carol, 'messages', message.id)));

  const aliceStorage = testEnv.authenticatedContext('alice').storage();
  const bobStorage = testEnv.authenticatedContext('bob').storage();
  await assertSucceeds(uploadString(ref(aliceStorage, 'profiles/alice/photo.jpg'), 'image-bytes', 'raw', { contentType: 'image/jpeg' }));
  await assertFails(uploadString(ref(bobStorage, 'profiles/alice/photo.jpg'), 'bad-image', 'raw', { contentType: 'image/jpeg' }));
  await assertSucceeds(uploadString(ref(bobStorage, 'posts/public-post/photo.jpg'), 'public-image', 'raw', { contentType: 'image/jpeg' }));
  await assertSucceeds(uploadString(ref(aliceStorage, 'posts/private-post/private.jpg'), 'private-image', 'raw', { contentType: 'image/jpeg' }));
  await assertSucceeds(getBytes(ref(aliceStorage, 'posts/public-post/photo.jpg')));
  await assertFails(getBytes(ref(bobStorage, 'posts/private-post/private.jpg')));

  await assertSucceeds(getDoc(doc(admin, 'reports/report-1')));
  await assertFails(getDoc(doc(carol, 'reports/report-1')));

  console.log('XLink Firestore and Storage security tests passed.');
} finally {
  await testEnv.cleanup();
}
