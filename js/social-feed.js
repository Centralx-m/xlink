import { getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore, collection, addDoc, onSnapshot, query, orderBy, limit,
  serverTimestamp, doc, updateDoc, arrayUnion, arrayRemove, getDocs, where, getDoc, setDoc, deleteDoc,
  Timestamp
} from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';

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
const storage = getStorage(app);
const root = document.getElementById('xlSocialHome');
if (root) boot();

function safe(value = '') {
  return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function initials(name = 'Member') {
  return name.trim().split(/\s+/).slice(0, 2).map(x => x[0] || '').join('').toUpperCase() || 'M';
}
function currentName() {
  const user = auth.currentUser;
  return user?.displayName || user?.email?.split('@')[0] || 'XLink Member';
}
function setStatus(message) {
  const status = document.getElementById('xlComposerStatus');
  if (status) status.textContent = message;
}
function validMedia(file) {
  if (!file) return 'Choose a file first.';
  if (!/^(image|video)\//.test(file.type)) return 'Choose an image or video file.';
  if (file.size > 20 * 1024 * 1024) return 'Media must be 20 MB or smaller.';
  return '';
}
async function uploadMedia(file, folder, documentId) {
  const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100) || 'upload';
  const objectRef = ref(storage, folder + '/' + documentId + '/' + Date.now() + '_' + cleanName);
  await uploadBytes(objectRef, file, { contentType: file.type });
  return getDownloadURL(objectRef);
}

function boot() {
  const feed = document.getElementById('xlFeed');
  const composer = document.getElementById('xlPostText');
  const publish = document.getElementById('xlPublish');
  const displayName = currentName();
  const user = auth.currentUser;
  const composerAvatar = document.getElementById('xlUserInitials');
  if (user?.photoURL) composerAvatar.innerHTML = '<img src="' + safe(user.photoURL) + '" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%">';
  else composerAvatar.textContent = initials(displayName);
  document.getElementById('xlComposerName').textContent = displayName;
  document.getElementById('xlGreeting').textContent = 'Your world. Your people. Your XLink.';

  const postMedia = document.getElementById('xlPostMedia');
  const storyMedia = document.getElementById('xlStoryMedia');
  const selectedMedia = document.getElementById('xlSelectedMedia');
  document.getElementById('xlPhotoButton')?.addEventListener('click', () => {
    postMedia.accept = 'image/*';
    postMedia.click();
  });
  document.getElementById('xlVideoButton')?.addEventListener('click', () => {
    postMedia.accept = 'video/*';
    postMedia.click();
  });
  document.getElementById('xlStoryButton')?.addEventListener('click', () => storyMedia.click());
  postMedia?.addEventListener('change', () => {
    const file = postMedia.files?.[0];
    const error = file ? validMedia(file) : '';
    selectedMedia.textContent = error || (file ? 'Attached: ' + file.name : '');
    if (error) postMedia.value = '';
  });
  storyMedia?.addEventListener('change', async () => {
    const file = storyMedia.files?.[0];
    if (!file) return;
    const error = validMedia(file);
    if (error) { setStatus(error); storyMedia.value = ''; return; }
    if (!auth.currentUser) { setStatus('Please sign in to publish a story.'); return; }
    const button = document.getElementById('xlStoryButton');
    button.disabled = true;
    setStatus('Uploading your story…');
    try {
      const storyRef = await addDoc(collection(db, 'stories'), {
        userId: auth.currentUser.uid,
        authorName: currentName(),
        mediaUrl: '',
        mediaType: file.type,
        createdAt: serverTimestamp(),
        expiresAt: Timestamp.fromDate(new Date(Date.now() + 24 * 60 * 60 * 1000))
      });
      const mediaUrl = await uploadMedia(file, 'stories', storyRef.id);
      await updateDoc(storyRef, { mediaUrl });
      setStatus('Your story is live for 24 hours.');
    } catch (error) {
      console.error('XLink story upload failed', error);
      setStatus('Story upload failed. Check your connection and Storage permissions.');
    } finally {
      button.disabled = false;
      storyMedia.value = '';
    }
  });

  publish.addEventListener('click', async () => {
    const text = composer.value.trim();
    const file = postMedia.files?.[0] || null;
    if (!text && !file) { setStatus('Write something or attach media before publishing.'); composer.focus(); return; }
    if (!auth.currentUser) { setStatus('Please sign in again to publish.'); return; }
    const error = file ? validMedia(file) : '';
    if (error) { setStatus(error); return; }
    publish.disabled = true;
    setStatus(file ? 'Publishing your post and uploading media…' : 'Publishing…');
    try {
      const postRef = await addDoc(collection(db, 'posts'), {
        text,
        userId: auth.currentUser.uid,
        authorId: auth.currentUser.uid,
        authorName: currentName(),
        authorPhoto: auth.currentUser.photoURL || '',
        mediaUrl: '',
        mediaType: file?.type || '',
        createdAt: serverTimestamp(),
        likes: [],
        commentCount: 0,
        visibility: 'public'
      });
      if (file) {
        const mediaUrl = await uploadMedia(file, 'posts', postRef.id);
        await updateDoc(postRef, { mediaUrl });
      }
      composer.value = '';
      postMedia.value = '';
      selectedMedia.textContent = '';
      setStatus('Your post is live on XLink.');
    } catch (error) {
      console.error('XLink publish failed', error);
      setStatus('Could not publish. Check your connection, Firestore and Storage permissions.');
    } finally {
      publish.disabled = false;
    }
  });

  const postsQuery = query(collection(db, 'posts'), where('visibility', '==', 'public'), orderBy('createdAt', 'desc'), limit(50));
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

  const stories = document.getElementById('xlStories');
  const storiesQuery = query(collection(db, 'stories'), orderBy('createdAt', 'desc'), limit(30));
  onSnapshot(storiesQuery, snapshot => {
    const liveStories = snapshot.docs
      .map(item => ({ id: item.id, ...item.data() }))
      .filter(item => item.mediaUrl && item.expiresAt?.toDate && item.expiresAt.toDate().getTime() > Date.now());
    stories.innerHTML = '<button class="xl-story" type="button" data-story-add><div class="xl-story-ring"><div class="xl-story-inner xl-story-add">+</div></div>Your story</button>' +
      liveStories.map(item => '<button class="xl-story" type="button" data-story-url="' + safe(item.mediaUrl) + '"><div class="xl-story-ring"><div class="xl-story-inner" style="background-image:url(&quot;' + safe(item.mediaUrl) + '&quot;);background-size:cover;background-position:center"></div></div>' + safe(item.authorName || 'Member') + '</button>').join('');
  }, error => console.warn('XLink stories unavailable', error));
  stories.addEventListener('click', e => {
    const add = e.target.closest('[data-story-add]');
    const view = e.target.closest('[data-story-url]');
    if (add) storyMedia.click();
    if (view) window.open(view.dataset.storyUrl, '_blank', 'noopener');
  });

  const search = document.getElementById('xlSearch');
  const results = document.getElementById('xlSearchResults');
  let searchTimer;
  search.addEventListener('input', () => {
    clearTimeout(searchTimer);
    const term = search.value.trim();
    if (term.length < 2) { results.classList.remove('active'); results.innerHTML = ''; return; }
    searchTimer = setTimeout(async () => {
      results.classList.add('active');
      results.innerHTML = '<div class="xl-search-result">Searching members…</div>';
      try {
        const peopleQuery = query(
          collection(db, 'users'),
          where('privacy.profileVisibility', '==', 'public'),
          where('displayName', '>=', term),
          where('displayName', '<=', term + '\uf8ff'),
          orderBy('displayName'),
          limit(8)
        );
        const snapshot = await getDocs(peopleQuery);
        results.innerHTML = snapshot.empty
          ? '<div class="xl-search-result">No matching members found.</div>'
          : snapshot.docs.map(item => {
              const person = item.data();
              return '<button class="xl-search-result" type="button" data-user="' + safe(item.id) + '"><span class="xl-avatar">' + safe(initials(person.displayName || 'Member')) + '</span><span>' + safe(person.displayName || 'XLink Member') + '<small>@' + safe(person.username || 'member') + '</small></span></button>';
            }).join('');
      } catch (error) {
        console.error('XLink people search failed', error);
        results.innerHTML = '<div class="xl-search-result">Member search is temporarily unavailable.</div>';
      }
    }, 300);
  });
  results.addEventListener('click', e => {
    const person = e.target.closest('[data-user]');
    if (person) document.dispatchEvent(new CustomEvent('viewUserProfile', { detail: { userId: person.dataset.user } }));
  });

  feed.addEventListener('click', async e => {
    const focusComment = e.target.closest('[data-focus-comment]');
    if (focusComment) {
      const id = focusComment.dataset.focusComment;
      feed.querySelector('[data-comment-input=\"' + id + '\"]')?.focus();
      const list = feed.querySelector('[data-comments-list=\"' + id + '\"]');
      if (list) {
        try {
          const comments = await getDocs(query(collection(db, 'posts', id, 'comments'), orderBy('createdAt', 'asc'), limit(20)));
          list.innerHTML = comments.empty ? '<p style=\"font-size:10px;color:#9aa7b9;margin-top:8px\">No comments yet.</p>' : comments.docs.map(item => {
            const data = item.data();
            return '<p style=\"font-size:11px;color:#c8d0dc;margin-top:7px\"><strong>' + safe(data.authorName || 'Member') + ':</strong> ' + safe(data.text || '') + '</p>';
          }).join('');
        } catch (error) { console.error('Could not load comments', error); }
      }
      return;
    }
    const like = e.target.closest('[data-like]');
    const share = e.target.closest('[data-share]');
    const report = e.target.closest('[data-report]');
    const comment = e.target.closest('[data-comment]');
    const save = e.target.closest('[data-save]');
    if (like) {
      if (!auth.currentUser) return;
      const postRef = doc(db, 'posts', like.dataset.like);
      const liked = like.dataset.liked === 'true';
      try {
        await updateDoc(postRef, { likes: liked ? arrayRemove(auth.currentUser.uid) : arrayUnion(auth.currentUser.uid) });
      } catch (err) { console.error(err); setStatus('Like could not be saved.'); }
    }
    if (save) {
      if (!auth.currentUser) return;
      const savedRef = doc(db, 'posts', save.dataset.save, 'saves', auth.currentUser.uid);
      try {
        const existing = await getDoc(savedRef);
        if (existing.exists()) { await deleteDoc(savedRef); save.textContent = '⌑ Save'; }
        else { await setDoc(savedRef, { userId: auth.currentUser.uid, createdAt: serverTimestamp() }); save.textContent = '✓ Saved'; }
      } catch (error) { console.error('Save post failed', error); setStatus('Could not save this post.'); }
    }
    if (report) {
      if (!auth.currentUser) return;
      if (!window.confirm('Report this post to XLink moderators?')) return;
      try {
        await addDoc(collection(db, 'reports'), {
          reporterId: auth.currentUser.uid,
          postId: report.dataset.report,
          reason: 'reported_post',
          status: 'open',
          createdAt: serverTimestamp()
        });
        setStatus('Report submitted for moderator review.');
      } catch (error) { console.error('Post report failed', error); setStatus('Could not submit report.'); }
    }
    if (share) {
      const url = location.origin + location.pathname + '#post-' + share.dataset.share;
      if (navigator.share) { try { await navigator.share({ title: 'XLink post', url }); } catch {} }
      else { try { await navigator.clipboard.writeText(url); setStatus('Post link copied.'); } catch { setStatus(url); } }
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
          text: value,
          userId: auth.currentUser.uid,
          authorId: auth.currentUser.uid,
          authorName: currentName(),
          createdAt: serverTimestamp()
        });
        field.value = '';
        setStatus('Comment posted.');
      } catch (err) { console.error(err); setStatus('Comment could not be saved.'); }
      finally { comment.disabled = false; }
    }
  });
}

function renderPost(id, post, uid) {
  const name = post.authorName || 'XLink Member';
  const likes = Array.isArray(post.likes) ? post.likes : [];
  const liked = uid && likes.includes(uid);
  const date = post.createdAt?.toDate ? post.createdAt.toDate().toLocaleString() : 'Just now';
  const media = post.mediaUrl
    ? (String(post.mediaType || '').startsWith('video/')
      ? '<video class="xl-post-media" controls playsinline preload="metadata" src="' + safe(post.mediaUrl) + '"></video>'
      : '<img class="xl-post-media" loading="lazy" alt="Post media" src="' + safe(post.mediaUrl) + '">')
    : '';
  return '<article class="xl-post" id="post-' + safe(id) + '">' +
    '<header class="xl-post-head"><div class="xl-avatar">' + safe(initials(name)) + '</div><div class="xl-author"><strong>' + safe(name) + (post.authorId === 'taagc-official' ? ' <span class="xl-verified">✓</span>' : '') + '</strong><small>' + safe(date) + ' · 🌐 Public</small></div><button class="xl-more" data-report="' + safe(id) + '" aria-label="Report post">•••</button></header>' +
    (post.text ? '<p class="xl-post-copy">' + safe(post.text) + '</p>' : '') + media +
    '<footer class="xl-actions"><button data-like="' + safe(id) + '" data-liked="' + !!liked + '" class="' + (liked ? 'is-liked' : '') + '">♥ <span>' + likes.length + '</span> Like</button><button type="button" data-focus-comment="' + safe(id) + '">▢ Comment ' + (Number(post.commentCount) || 0) + '</button><button data-share="' + safe(id) + '">↗ Share</button><button data-save="' + safe(id) + '">⌑ Save</button></footer>' +
    '<div class="xl-comment-box"><input data-comment-input="' + safe(id) + '" placeholder="Write a comment…" maxlength="500" aria-label="Write a comment"><button data-comment="' + safe(id) + '">Send</button></div></article>';
}
