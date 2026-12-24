import { getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore, collection, addDoc, onSnapshot, query, orderBy,
  serverTimestamp, doc, updateDoc, arrayUnion, arrayRemove, limit
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyB19fKuMp_E2fXJeoPDK7EhUeTE80SIYnU",
  authDomain: "tchat-26536.firebaseapp.com",
  projectId: "tchat-26536",
  storageBucket: "tchat-26536.firebasestorage.app",
  messagingSenderId: "880145634022",
  appId: "1:880145634022:web:38f3bbe5f60487075ae127",
  measurementId: "G-Y1DTZ1CQ23"
};
const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const root = document.getElementById('xlSocialHome');
if (root) boot();

function safe(value='') {
  return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function initials(name='Member') {
  return name.trim().split(/\\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase() || 'M';
}
function boot() {
  const feed = document.getElementById('xlFeed');
  const composer = document.getElementById('xlPostText');
  const publish = document.getElementById('xlPublish');
  const status = document.getElementById('xlComposerStatus');
  const user = auth.currentUser;
  const displayName = user?.displayName || user?.email?.split('@')[0] || 'XLink Member';
  document.getElementById('xlUserInitials').textContent = initials(displayName);
  document.getElementById('xlComposerName').textContent = displayName;
  document.getElementById('xlGreeting').textContent = 'Your world. Your people. Your XLink.';
  const stories = document.getElementById('xlStories');
  stories.addEventListener('click', e => {
    if (e.target.closest('[data-story-add]')) alert('Story publishing is being connected next. Your feed is ready to use.');
  });
  document.getElementById('xlSearch').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const term = e.target.value.trim();
      if (term) status.textContent = 'Search is ready for: ' + term + '. People and post search will appear here.';
    }
  });
  publish.addEventListener('click', async () => {
    const text = composer.value.trim();
    if (!text) { status.textContent = 'Write something before publishing.'; composer.focus(); return; }
    if (!auth.currentUser) { status.textContent = 'Please sign in again to publish.'; return; }
    publish.disabled = true; status.textContent = 'Publishing…';
    try {
      await addDoc(collection(db, 'posts'), {
        text, userId: auth.currentUser.uid, authorId: auth.currentUser.uid, authorName: displayName,
        authorPhoto: auth.currentUser.photoURL || '', createdAt: serverTimestamp(),
        likes: [], commentCount: 0, visibility: 'public'
      });
      composer.value = ''; status.textContent = 'Your post is live on XLink.';
    } catch (error) {
      console.error('XLink publish failed', error);
      status.textContent = 'Could not publish. Check your connection and Firestore permissions.';
    } finally { publish.disabled = false; }
  });
  const postsQuery = query(collection(db, 'posts'), orderBy('createdAt', 'desc'), limit(50));
  onSnapshot(postsQuery, snapshot => {
    if (snapshot.empty) {
      feed.innerHTML = '<div class="xl-empty"><div class="xl-empty-icon">✦</div><strong>Your feed starts here</strong><p>Share your first update or connect with people to see what they post.</p></div>';
      return;
    }
    feed.innerHTML = snapshot.docs.map(postDoc => renderPost(postDoc.id, postDoc.data(), auth.currentUser?.uid)).join('');
  }, error => {
    console.error('XLink feed subscription failed', error);
    feed.innerHTML = '<div class="xl-empty"><strong>Feed temporarily unavailable</strong><p>Check your connection or Firestore access rules, then reload.</p></div>';
  });
  feed.addEventListener('click', async e => {
    const like = e.target.closest('[data-like]');
    const share = e.target.closest('[data-share]');
    const comment = e.target.closest('[data-comment]');
    if (like) {
      if (!auth.currentUser) return;
      const postRef = doc(db, 'posts', like.dataset.like);
      const liked = like.dataset.liked === 'true';
      try { await updateDoc(postRef, { likes: liked ? arrayRemove(auth.currentUser.uid) : arrayUnion(auth.currentUser.uid) }); }
      catch (err) { console.error(err); status.textContent = 'Like could not be saved.'; }
    }
    if (share) {
      const url = location.origin + location.pathname + '#post-' + share.dataset.share;
      if (navigator.share) { try { await navigator.share({title:'XLink post',url}); } catch {} }
      else { try { await navigator.clipboard.writeText(url); status.textContent = 'Post link copied.'; } catch { status.textContent = url; } }
    }
    if (comment) {
      const id = comment.dataset.comment;
      const field = feed.querySelector('[data-comment-input="' + id + '"]');
      const value = field?.value.trim();
      if (!value) { field?.focus(); return; }
      if (!auth.currentUser) return;
      comment.disabled = true;
      try {
        await addDoc(collection(db, 'posts', id, 'comments'), {
          text: value, userId: auth.currentUser.uid, authorId: auth.currentUser.uid, authorName: displayName, createdAt: serverTimestamp()
        });
        field.value = ''; status.textContent = 'Comment posted.';
      } catch (err) { console.error(err); status.textContent = 'Comment could not be saved.'; }
      finally { comment.disabled = false; }
    }
  });
}
function renderPost(id, post, uid) {
  const name = post.authorName || 'XLink Member';
  const likes = Array.isArray(post.likes) ? post.likes : [];
  const liked = uid && likes.includes(uid);
  const date = post.createdAt?.toDate ? post.createdAt.toDate().toLocaleString() : 'Just now';
  return `<article class="xl-post" id="post-${safe(id)}">
    <header class="xl-post-head"><div class="xl-avatar">${safe(initials(name))}</div><div class="xl-author"><strong>${safe(name)} ${post.authorId === 'taagc-official' ? '<span class="xl-verified">✓</span>' : ''}</strong><small>${safe(date)} · 🌐 Public</small></div><button class="xl-more" aria-label="More options">•••</button></header>
    <p class="xl-post-copy">${safe(post.text || '')}</p>
    <footer class="xl-actions"><button data-like="${safe(id)}" data-liked="${!!liked}" class="${liked?'is-liked':''}">♥ <span>${likes.length}</span> Like</button><button type="button" onclick="document.querySelector('[data-comment-input=&quot;${safe(id)}&quot;]')?.focus()">▢ Comment</button><button data-share="${safe(id)}">↗ Share</button><button type="button" class="xl-save" aria-label="Save post">⌑</button></footer>
    <div class="xl-comment-box"><input data-comment-input="${safe(id)}" placeholder="Write a comment…" maxlength="500"><button data-comment="${safe(id)}">Send</button></div>
  </article>`;
}
