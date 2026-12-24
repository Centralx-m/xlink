import { getCurrentUser, signOutUser, getUserData } from './auth.js';
import {
  db, collection, doc, getDoc, getDocs, query, where, orderBy, limit, onSnapshot, arrayUnion,
  addDoc, setDoc, serverTimestamp, updateDoc, updateProfile, deleteDoc, storage, ref, uploadBytes, getDownloadURL
} from './firebase/config.js';
import { createChat, listenToChats, listenToMessages, sendMessage, markAllAsRead } from './chat.js';
import './calls.js';
import { requestNotificationPermission, registerServiceWorker, showLocalNotification } from './notifications.js';

const panelId = 'xlAppPanel';
let activeChatId = null;
let activeChatParticipantId = null;
let activeChatName = 'XLink Member';
let stopChats = null;
let stopMessages = null;

function esc(value = '') {
  return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function initials(name = 'Member') {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0] || '').join('').toUpperCase() || 'M';
}
function panel() {
  let el = document.getElementById(panelId);
  if (!el) {
    document.getElementById('mainContent')?.insertAdjacentHTML('beforeend', '<section id="' + panelId + '" style="display:none;max-width:680px;margin:0 auto;padding:10px 0 28px"></section>');
    el = document.getElementById(panelId);
  }
  return el;
}
function showPanel(title, subtitle = '') {
  const social = document.getElementById('xlSocialHome');
  if (social) social.style.display = 'none';
  const el = panel();
  el.style.display = 'block';
  el.innerHTML = '<div style="padding:8px 2px 16px"><h2 style="font-size:20px;color:#fff">' + esc(title) + '</h2><p style="color:#9aa7b9;font-size:12px;margin-top:5px">' + esc(subtitle) + '</p></div><div id="xlPanelBody"></div>';
  return document.getElementById('xlPanelBody');
}
function showFeed() {
  const social = document.getElementById('xlSocialHome');
  const el = panel();
  if (social) social.style.display = 'block';
  if (el) el.style.display = 'none';
  document.getElementById('mainContent')?.scrollTo({ top: 0, behavior: 'smooth' });
}
function card(content) {
  return '<div style="background:linear-gradient(145deg,#14243b,#101d31);border:1px solid rgba(255,255,255,.09);border-radius:16px;padding:14px;margin:10px 0;color:#f5f6fa">' + content + '</div>';
}
function actionButton(label, action, value = '') {
  return '<button type="button" data-action="' + esc(action) + '" data-value="' + esc(value) + '" style="border:0;border-radius:20px;background:linear-gradient(135deg,#f0d080,#bd8b35);color:#101827;font-weight:800;padding:9px 14px;margin-top:9px">' + esc(label) + '</button>';
}
async function openTab(tab) {
  if (tab === 'feed') { showFeed(); return; }
  if (tab === 'friends') return renderFriends();
  if (tab === 'videos') return renderVideos();
  if (tab === 'groups') return renderGroups();
  if (tab === 'chats') return renderChats();
  if (tab === 'profile') return renderProfile();
  if (tab === 'calls') return renderCalls();
  if (tab === 'settings') return renderSettings();
  if (tab === 'notifications') return renderNotifications();
  if (tab === 'admin') return renderAdmin();
  showPanel('XLink', 'Select a section from the navigation.');
}
async function renderFriends() {
  const body = showPanel('Friends', 'Discover members and start conversations.');
  body.innerHTML = '<h3 style="font-size:14px;margin:4px 0 10px">Friend requests</h3><div id="xlFriendRequests"></div><h3 style="font-size:14px;margin:16px 0 10px">My friends</h3><div id="xlMyFriends">Loading friends…</div><input id="xlFriendSearch" placeholder="Find XLink members…" style="width:100%;padding:13px;border-radius:12px;border:1px solid #31415a;background:#0b1728;color:white;margin-top:12px"><div id="xlPeopleList"></div>';
  const list = document.getElementById('xlPeopleList');
  const requests = document.getElementById('xlFriendRequests');
  const me = getCurrentUser();
  try {
    const incoming = await getDocs(query(collection(db, 'friendRequests'), where('recipientId', '==', me.uid), where('status', '==', 'pending'), orderBy('createdAt', 'desc'), limit(20)));
    requests.innerHTML = incoming.empty ? '<p style="font-size:12px;color:#9aa7b9">No pending requests.</p>' : incoming.docs.map(item => {
      const request = item.data();
      return card('<strong>' + esc(request.senderName || 'XLink member') + '</strong><div style="display:flex;gap:8px">' + actionButton('Accept', 'accept-friend', item.id) + actionButton('Decline', 'decline-friend', item.id) + '</div>');
    }).join('');
  } catch (error) { console.warn('Friend requests unavailable', error); requests.innerHTML = ''; }
  const myFriends = document.getElementById('xlMyFriends');
  try {
    const myProfile = await getUserData(me.uid);
    const friendIds = myProfile.data?.following || [];
    const friends = await Promise.all(friendIds.map(async id => ({ id, result: await getUserData(id) })));
    const visibleFriends = friends.filter(item => item.result.success && item.result.data);
    myFriends.innerHTML = visibleFriends.length ? visibleFriends.map(item => {
      const person = item.result.data;
      const name = person.displayName || 'XLink Member';
      return card('<div style="display:flex;align-items:center;gap:10px"><div class="xl-avatar">' + (person.photoURL ? '<img src="' + esc(person.photoURL) + '" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%">' : esc(initials(name))) + '</div><div style="flex:1"><strong>' + esc(name) + '</strong><div style="font-size:11px;color:#9aa7b9">@' + esc(person.username || 'member') + '</div></div>' + actionButton('Profile', 'user', item.id) + actionButton('Message', 'message-user', item.id) + '</div>');
    }).join('') : '<p style="font-size:12px;color:#9aa7b9">Your accepted friends will appear here.</p>';
  } catch (error) { console.warn('Friends list unavailable', error); myFriends.textContent = 'Friends list could not be loaded.'; }
  async function load(term = '') {
    try {
      let q = query(collection(db, 'users'), where('privacy.profileVisibility', '==', 'public'), orderBy('displayName'), limit(30));
      if (term.length > 1) q = query(collection(db, 'users'), where('privacy.profileVisibility', '==', 'public'), where('displayName', '>=', term), where('displayName', '<=', term + '\uf8ff'), orderBy('displayName'), limit(20));
      const snap = await getDocs(q);
      const people = snap.docs.filter(item => item.id !== me?.uid);
      list.innerHTML = people.length ? people.map(item => {
        const p = item.data();
        return card('<div style="display:flex;align-items:center;gap:10px"><div class="xl-avatar">' + esc(initials(p.displayName || 'Member')) + '</div><div style="flex:1"><strong>' + esc(p.displayName || 'XLink Member') + '</strong><div style="font-size:11px;color:#9aa7b9">@' + esc(p.username || 'member') + '</div></div>' + actionButton('View profile', 'user', item.id) + actionButton('Add friend', 'add-friend', item.id) + '</div>');
      }).join('') : card('No matching members found yet.');
    } catch (error) {
      console.error('Friends load failed', error);
      list.innerHTML = card('Members could not be loaded. Check Firestore access and indexes.');
    }
  }
  document.getElementById('xlFriendSearch').addEventListener('input', e => load(e.target.value.trim()));
  await load();
}
async function renderVideos() {
  const body = showPanel('Videos', 'Video posts shared by the XLink community.');
  body.innerHTML = card('Loading videos…');
  try {
    const snap = await getDocs(query(collection(db, 'posts'), where('visibility', '==', 'public'), orderBy('createdAt', 'desc'), limit(50)));
    const videos = snap.docs.map(item => ({ id: item.id, ...item.data() })).filter(post => String(post.mediaType || '').startsWith('video/') && post.mediaUrl);
    body.innerHTML = videos.length ? videos.map(post => card('<strong>' + esc(post.authorName || 'XLink Member') + '</strong><p style="font-size:12px;margin:8px 0">' + esc(post.text || '') + '</p><video controls playsinline preload="metadata" style="width:100%;border-radius:12px" src="' + esc(post.mediaUrl) + '"></video>')).join('') : card('No videos have been shared yet. Use the Video button when creating a post.');
  } catch (error) {
    console.error('Video feed failed', error);
    body.innerHTML = card('Videos are temporarily unavailable.');
  }
}
async function renderGroups() {
  const body = showPanel('Groups', 'Communities for interests, teams and projects.');
  body.innerHTML = actionButton('＋ Create a group', 'new-group') + '<div id="xlGroupList">' + card('Loading your groups…') + '</div>';
  try {
    const user = getCurrentUser();
    const snap = await getDocs(query(collection(db, 'groups'), where('members', 'array-contains', user.uid), orderBy('createdAt', 'desc'), limit(50)));
    const list = document.getElementById('xlGroupList');
    list.innerHTML = snap.empty ? card('You have not joined a group yet. Create one to start a community.') : snap.docs.map(item => {
      const g = item.data();
      return card('<div style="font-size:24px">' + esc(g.icon || '👥') + '</div><strong>' + esc(g.name || 'Community') + '</strong><p style="font-size:12px;color:#aeb8c8;margin-top:6px">' + esc(g.description || '') + '</p><small style="color:#d8ad52">' + (g.members?.length || 0) + ' members</small><div>' + actionButton('Open group chat', 'group-chat', item.id) + actionButton('Invite member', 'invite-member', item.id) + '</div>');
    }).join('');
  } catch (error) {
    console.error('Groups load failed', error);
    document.getElementById('xlGroupList').innerHTML = card('Groups are temporarily unavailable.');
  }
}
async function renderChats() {
  const body = showPanel('Messages', 'Your private and group conversations.');
  body.innerHTML = '<div style="color:#aeb8c8;font-size:12px">Loading conversations…</div><div id="xlChatList"></div>';
  if (stopChats) stopChats();
  stopChats = listenToChats(async chats => {
    const list = document.getElementById('xlChatList');
    if (!list) return;
    if (!chats.length) { list.innerHTML = card('No conversations yet. Find a member from Friends to start chatting.'); return; }
    const user = getCurrentUser();
    const unreadTotal = chats.reduce((sum, chat) => sum + Number(chat.unreadCount?.[user.uid] || 0), 0);
    ['chatBadge', 'tcSidebarChatBadge'].forEach(id => {
      const badge = document.getElementById(id);
      if (badge) { badge.textContent = String(unreadTotal > 99 ? '99+' : unreadTotal); badge.style.display = unreadTotal ? 'inline-block' : 'none'; }
    });
    const rows = await Promise.all(chats.map(async chat => {
      const otherId = (chat.participants || []).find(id => id !== user?.uid);
      const other = otherId ? await getUserData(otherId) : null;
      const name = chat.groupName || other?.data?.displayName || 'XLink Member';
      const last = chat.lastMessage?.content || 'Start a conversation';
      return card('<button type="button" data-action="open-chat" data-value="' + esc(chat.id) + '" data-name="' + esc(name) + '" data-other-id="' + esc(otherId || '') + '" style="display:flex;width:100%;text-align:left;align-items:center;gap:12px;background:none;border:0;color:inherit"><div class="xl-avatar">' + esc(initials(name)) + '</div><div style="min-width:0"><strong>' + esc(name) + '</strong><div style="font-size:12px;color:#9aa7b9;margin-top:4px;overflow:hidden;text-overflow:ellipsis">' + esc(last) + '</div></div></button>');
    }));
    if (document.getElementById('xlChatList')) list.innerHTML = rows.join('');
  });
}
async function renderProfile() {
  const body = showPanel('My Profile', 'Manage your public XLink identity.');
  const user = getCurrentUser();
  const result = await getUserData(user.uid);
  const profile = result.data || {};
  body.innerHTML = card('<div style="display:flex;align-items:center;gap:12px;margin-bottom:12px"><img id="xlProfilePhotoPreview" src="' + esc(profile.photoURL || '/xlink-mark.svg') + '" alt="Profile photo" style="width:64px;height:64px;border-radius:50%;object-fit:cover;border:2px solid #d8ad52"><div><strong>' + esc(profile.displayName || user.displayName || 'XLink Member') + '</strong><div style="font-size:11px;color:#9aa7b9">Profile photo</div></div></div><label style="display:block;font-size:12px;color:#aeb8c8;margin:8px 0">Choose profile photo<input id="xlProfilePhoto" type="file" accept="image/*" style="display:block;width:100%;margin-top:6px;color:#fff"></label><button type="button" id="xlUploadProfilePhoto" style="padding:9px 13px;border:1px solid #d8ad52;border-radius:18px;background:#14243b;color:#fff">Upload photo</button><p id="xlPhotoStatus" style="font-size:11px;color:#d8ad52;margin:6px 0"></p><form id="xlProfileForm"><label style="display:block;font-size:12px;color:#aeb8c8;margin:8px 0">Display name<input name="displayName" required maxlength="60" value="' + esc(profile.displayName || user.displayName || '') + '" style="display:block;width:100%;padding:12px;margin-top:5px;border-radius:10px;border:1px solid #31415a;background:#0b1728;color:#fff"></label><label style="display:block;font-size:12px;color:#aeb8c8;margin:8px 0">Bio<textarea name="bio" maxlength="300" style="display:block;width:100%;padding:12px;margin-top:5px;border-radius:10px;border:1px solid #31415a;background:#0b1728;color:#fff">' + esc(profile.bio || '') + '</textarea></label><label style="display:block;font-size:12px;color:#aeb8c8;margin:8px 0">Location<input name="location" maxlength="80" value="' + esc(profile.location || '') + '" style="display:block;width:100%;padding:12px;margin-top:5px;border-radius:10px;border:1px solid #31415a;background:#0b1728;color:#fff"></label><button type="submit" style="border:0;border-radius:20px;background:linear-gradient(135deg,#f0d080,#bd8b35);color:#101827;font-weight:800;padding:11px 16px;margin-top:10px">Save profile</button><p id="xlProfileStatus" role="status" style="color:#d8ad52;font-size:12px;margin-top:9px"></p></form>');
  document.getElementById('xlUploadProfilePhoto').addEventListener('click', async () => {
    const input = document.getElementById('xlProfilePhoto');
    const file = input.files?.[0];
    const status = document.getElementById('xlPhotoStatus');
    if (!file) { status.textContent = 'Choose an image first.'; return; }
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) { status.textContent = 'Choose an image under 5 MB.'; return; }
    try {
      status.textContent = 'Uploading photo…';
      const photoRef = ref(storage, 'profiles/' + user.uid + '/photo.jpg');
      await uploadBytes(photoRef, file, { contentType: file.type });
      const photoURL = await getDownloadURL(photoRef);
      await updateDoc(doc(db, 'users', user.uid), { photoURL, updatedAt: serverTimestamp() });
      await updateProfile(user, { photoURL });
      document.getElementById('xlProfilePhotoPreview').src = photoURL;
      const avatar = document.getElementById('tcHeaderAvatar');
      if (avatar) avatar.innerHTML = '<img src="' + esc(photoURL) + '" alt="Profile" style="width:100%;height:100%;object-fit:cover;border-radius:50%">';
      status.textContent = 'Profile photo updated.';
    } catch (error) {
      console.error('Profile photo upload failed', error);
      status.textContent = 'Could not upload photo. Check Storage permissions.';
    }
  });
  document.getElementById('xlProfileForm').addEventListener('submit', async e => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const displayName = String(form.get('displayName') || '').trim();
    const bio = String(form.get('bio') || '').trim();
    const location = String(form.get('location') || '').trim();
    const status = document.getElementById('xlProfileStatus');
    try {
      await updateDoc(doc(db, 'users', user.uid), { displayName, bio, location, updatedAt: serverTimestamp() });
      await updateProfile(user, { displayName });
      status.textContent = 'Profile updated.';
    } catch (error) {
      console.error('Profile update failed', error);
      status.textContent = 'Could not save profile. Please try again.';
    }
  });
}
async function renderNotifications() {
  const body = showPanel('Notifications', 'Updates about your XLink activity.');
  const user = getCurrentUser();
  body.innerHTML = card('Loading notifications…');
  try {
    const snap = await getDocs(query(collection(db, 'notifications'), where('userId', '==', user.uid), orderBy('createdAt', 'desc'), limit(40)));
    body.innerHTML = snap.empty ? card('You are all caught up.') : snap.docs.map(item => {
      const n = item.data();
      return card('<div style="display:flex;justify-content:space-between;gap:8px"><div><strong>' + esc(n.fromName || 'XLink') + '</strong><p style="font-size:12px;color:#c2cbd8;margin-top:5px">' + esc(n.message || 'You have a new notification.') + '</p></div><span style="color:#d8ad52;font-size:11px">' + (n.read ? 'Read' : 'New') + '</span></div>' + (n.chatId ? actionButton('Open chat', 'open-notification-chat', n.chatId) : '') + (!n.read ? actionButton('Mark as read', 'read-notification', item.id) : ''));
    }).join('');
  } catch (error) {
    console.error('Notifications load failed', error);
    body.innerHTML = card('Notifications are temporarily unavailable.');
  }
}
async function renderAdmin() {
  const body = showPanel('Admin Console', 'Moderation and platform oversight.');
  const user = getCurrentUser();
  const profile = await getUserData(user.uid);
  if (!['admin', 'super_admin'].includes(profile.data?.role)) {
    body.innerHTML = card('Administrator access is required.');
    return;
  }
  body.innerHTML = card('Loading moderation queue…');
  try {
    const reports = await getDocs(query(collection(db, 'reports'), where('status', '==', 'open'), orderBy('createdAt', 'desc'), limit(50)));
    body.innerHTML = '<h3 style="font-size:14px;margin:6px 0">Open reports (' + reports.size + ')</h3>' +
      (reports.empty ? card('No open reports. The moderation queue is clear.') : reports.docs.map(item => {
        const report = item.data();
        return card('<strong>Report: ' + esc(report.reason || 'Content report') + '</strong><p style="font-size:11px;color:#9aa7b9;margin:6px 0">Post ID: ' + esc(report.postId || 'N/A') + '</p><p style="font-size:11px;color:#9aa7b9">Reporter: ' + esc(report.reporterId || 'N/A') + '</p>' + actionButton('Resolve report', 'resolve-report', item.id) + (report.postId ? actionButton('Remove reported post', 'remove-reported-post', item.id + '|' + report.postId) : ''));
      }).join(''));
  } catch (error) {
    console.error('Admin queue load failed', error);
    body.innerHTML = card('Moderation queue could not be loaded.');
  }
}
async function renderCalls() {
  const body = showPanel('Calls', 'Your recent voice and video call activity.');
  body.innerHTML = card('Loading call history…');
  try {
    const user = getCurrentUser();
    const [outgoing, incoming] = await Promise.all([
      getDocs(query(collection(db, 'calls'), where('callerId', '==', user.uid), orderBy('createdAt', 'desc'), limit(20))),
      getDocs(query(collection(db, 'calls'), where('calleeId', '==', user.uid), orderBy('createdAt', 'desc'), limit(20)))
    ]);
    const calls = [...outgoing.docs, ...incoming.docs].map(item => ({ id: item.id, ...item.data() }));
    calls.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    const unique = [...new Map(calls.map(item => [item.id, item])).values()].slice(0, 30);
    body.innerHTML = unique.length ? (await Promise.all(unique.map(async call => {
      const otherId = call.callerId === user.uid ? call.calleeId : call.callerId;
      const other = await getUserData(otherId);
      const name = other.data?.displayName || 'XLink Member';
      const when = call.createdAt?.toDate ? call.createdAt.toDate().toLocaleString() : 'Recent call';
      return card('<div style="display:flex;justify-content:space-between;gap:8px"><div><strong>' + esc(name) + '</strong><p style="font-size:11px;color:#9aa7b9;margin-top:5px">' + (call.type === 'video' ? '📹 Video' : '📞 Voice') + ' · ' + esc(when) + '</p></div><span style="color:#d8ad52;font-size:11px;text-transform:capitalize">' + esc(call.status || 'ended') + '</span></div>');
    }))).join('') : card('No calls yet. Open a direct conversation to start a voice or video call.');
  } catch (error) {
    console.error('Call history load failed', error);
    body.innerHTML = card('Call history is temporarily unavailable.');
  }
}
async function renderSettings() {
  const body = showPanel('Settings', 'Control your XLink experience.');
  const theme = localStorage.getItem('xlink-theme') || 'dark';
  const profile = await getUserData(getCurrentUser().uid);
  const privacy = profile.data?.privacy || { profileVisibility: 'public', allowFriendRequests: true, showOnlineStatus: true };
  body.innerHTML = card('<strong>Notifications</strong><p style="font-size:12px;color:#aeb8c8;margin:8px 0">Allow this device to show XLink alerts while the app is open.</p><button data-action="enable-notifications" style="padding:10px;border-radius:10px;border:1px solid #d8ad52;background:#14243b;color:white">Enable notifications</button><hr style="border-color:#31415a;margin:15px 0"><strong>Appearance</strong><p style="font-size:12px;color:#aeb8c8;margin:8px 0">Choose your preferred display mode.</p><button data-action="theme-dark" style="padding:10px;border-radius:10px;border:1px solid #d8ad52;background:#14243b;color:white">Dark mode</button><button data-action="theme-light" style="padding:10px;border-radius:10px;border:1px solid #d8ad52;background:#14243b;color:white;margin-left:8px">Light mode</button><p style="font-size:11px;color:#9aa7b9;margin-top:8px">Current: ' + esc(theme) + '</p><hr style="border-color:#31415a;margin:15px 0"><form id="xlPrivacyForm"><strong>Privacy</strong><label style="display:block;font-size:12px;margin-top:10px">Profile visibility<select name="profileVisibility" style="display:block;width:100%;padding:10px;margin-top:5px;background:#0b1728;color:white;border:1px solid #31415a;border-radius:10px"><option value="public" ' + (privacy.profileVisibility === 'public' ? 'selected' : '') + '>Public</option><option value="friends" ' + (privacy.profileVisibility === 'friends' ? 'selected' : '') + '>Friends only</option><option value="private" ' + (privacy.profileVisibility === 'private' ? 'selected' : '') + '>Private</option></select></label><label style="display:flex;gap:8px;align-items:center;font-size:12px;margin-top:12px"><input type="checkbox" name="allowFriendRequests" ' + (privacy.allowFriendRequests !== false ? 'checked' : '') + '> Allow friend requests</label><label style="display:flex;gap:8px;align-items:center;font-size:12px;margin-top:8px"><input type="checkbox" name="showOnlineStatus" ' + (privacy.showOnlineStatus !== false ? 'checked' : '') + '> Show online status</label><button type="submit" style="padding:10px 15px;border:0;border-radius:20px;background:#d8ad52;color:#101827;font-weight:800;margin-top:12px">Save privacy settings</button><p id="xlPrivacyStatus" style="font-size:11px;color:#d8ad52;margin-top:8px"></p></form>');
  document.getElementById('xlPrivacyForm').addEventListener('submit', async e => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const nextPrivacy = { profileVisibility: String(form.get('profileVisibility')), allowFriendRequests: form.get('allowFriendRequests') === 'on', showOnlineStatus: form.get('showOnlineStatus') === 'on' };
    try { await updateDoc(doc(db, 'users', getCurrentUser().uid), { privacy: nextPrivacy, updatedAt: serverTimestamp() }); document.getElementById('xlPrivacyStatus').textContent = 'Privacy settings saved.'; }
    catch (error) { console.error('Privacy update failed', error); document.getElementById('xlPrivacyStatus').textContent = 'Could not save privacy settings.'; }
  });
}
async function showUserProfile(userId) {
  const body = showPanel('Member profile', 'XLink community member.');
  const result = await getUserData(userId);
  if (!result.success) { body.innerHTML = card('Member profile could not be loaded.'); return; }
  const person = result.data;
  body.innerHTML = card('<div style="display:flex;align-items:center;gap:12px"><div class="xl-avatar">' + esc(initials(person.displayName || 'Member')) + '</div><div><strong>' + esc(person.displayName || 'XLink Member') + '</strong><div style="font-size:11px;color:#9aa7b9">@' + esc(person.username || 'member') + '</div></div></div><p style="font-size:13px;margin-top:12px">' + esc(person.bio || 'No bio added yet.') + '</p><p style="font-size:11px;color:#9aa7b9;margin-top:8px">' + esc(person.location || '') + '</p>' + actionButton('Message', 'message-user', userId) + actionButton('Add friend', 'add-friend', userId));
}
async function handleGroupCreated(detail) {
  const user = getCurrentUser();
  try {
    await addDoc(collection(db, 'groups'), {
      name: detail.name, icon: detail.icon || '👥', description: detail.description || '',
      ownerId: user.uid, admins: [user.uid], members: [user.uid], createdAt: serverTimestamp()
    });
    await renderGroups();
  } catch (error) {
    console.error('Group creation failed', error);
    alert('Could not create group. Check Firestore rules and connection.');
  }
}
function renderMessages(messages) {
  const area = document.getElementById('tcChatMessages');
  if (!area) return;
  if (!messages.length) {
    area.innerHTML = '<div class="empty-state"><div class="empty-icon">💬</div><div class="empty-title">No messages yet</div><div class="empty-sub">Say hello!</div></div>';
    return;
  }
  const uid = getCurrentUser()?.uid;
  area.innerHTML = messages.map(message => {
    const mine = message.senderId === uid;
    const time = message.createdAt?.toDate ? message.createdAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
    const media = message.mediaURL ? (String(message.type || '').startsWith('image/') ? '<img src="' + esc(message.mediaURL) + '" alt="Shared image" style="max-width:100%;border-radius:10px">' : (String(message.type || '').startsWith('video/') ? '<video controls playsinline src="' + esc(message.mediaURL) + '" style="max-width:100%;border-radius:10px"></video>' : '<a href="' + esc(message.mediaURL) + '" target="_blank" rel="noopener" style="color:#f0d080">Open attachment</a>')) : '';
    return '<div style="display:flex;justify-content:' + (mine ? 'flex-end' : 'flex-start') + ';margin:7px 0"><div style="max-width:82%;padding:10px 13px;border-radius:14px;background:' + (mine ? '#5c4822' : '#172943') + ';color:#fff">' + media + '<div style="font-size:13px;white-space:pre-wrap;overflow-wrap:anywhere">' + esc(message.content || '') + '</div><small style="display:block;text-align:right;color:#c2b48e;margin-top:5px">' + esc(time) + '</small></div></div>';
  }).join('');
  area.scrollTop = area.scrollHeight;
}
function init() {
  document.addEventListener('tabChange', e => openTab(e.detail?.tab || 'feed'));
  const me = getCurrentUser();
  registerServiceWorker().catch(error => console.warn('Service worker registration failed', error));
  if (me) {
    onSnapshot(query(collection(db, 'notifications'), where('userId', '==', me.uid), where('read', '==', false)), snap => {
      const badge = document.getElementById('tcNotificationBadge');
      if (badge) { badge.textContent = String(snap.size > 99 ? '99+' : snap.size); badge.style.display = snap.size ? 'block' : 'none'; }
      snap.docChanges().filter(change => change.type === 'added').forEach(change => {
        const notification = change.doc.data();
        if (document.visibilityState === 'hidden') showLocalNotification('XLink', notification.message || 'You have a new notification.');
      });
    }, error => console.warn('Notification badge unavailable', error));
  }
  document.addEventListener('viewProfile', () => openTab('profile'));
  document.addEventListener('viewNotifications', () => renderNotifications());
  const current = getCurrentUser();
  if (current) {
    const avatar = document.getElementById('tcHeaderAvatar');
    if (avatar) {
      if (current.photoURL) avatar.innerHTML = '<img src="' + esc(current.photoURL) + '" alt="Profile" style="width:100%;height:100%;object-fit:cover;border-radius:50%">';
      else avatar.textContent = initials(current.displayName || current.email || 'XLink');
    }
  }
  if (current) (async () => {
    const userRef = doc(db, 'users', current.uid);
    const profileResult = await getUserData(current.uid);
    let profile = profileResult.data;

    // Accounts created manually in Firebase Authentication may not yet have
    // a Firestore profile. Provision only the missing document; never replace
    // an existing profile or overwrite its role and user data.
    if (!profile) {
      const displayName = current.displayName || current.email?.split('@')[0] || 'XLink Member';
      const usernameBase = String(displayName).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) || 'member';
      const profileData = {
        uid: current.uid,
        email: current.email || '',
        displayName,
        username: usernameBase + current.uid.slice(0, 5).toLowerCase(),
        photoURL: current.photoURL || '',
        bio: '',
        location: '',
        role: 'user',
        status: 'online',
        online: true,
        followers: [],
        following: [],
        chats: [],
        privacy: {
          profileVisibility: 'public',
          allowFriendRequests: true,
          showOnlineStatus: true
        },
        preferences: { theme: 'dark', notifications: true, language: 'en' },
        createdAt: serverTimestamp(),
        lastSeen: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      await setDoc(userRef, profileData);
      profile = profileData;
      console.log('XLink Firestore profile provisioned for existing Auth account.');
    } else if (!profile.privacy) {
      await updateDoc(userRef, {
        privacy: {
          profileVisibility: 'public',
          allowFriendRequests: true,
          showOnlineStatus: true
        },
        updatedAt: serverTimestamp()
      });
      profile.privacy = {
        profileVisibility: 'public',
        allowFriendRequests: true,
        showOnlineStatus: true
      };
    }

    if (['admin', 'super_admin'].includes(profile?.role)) {
      const adminLink = document.getElementById('tcAdminNav');
      if (adminLink) adminLink.style.display = 'flex';
    }
  })().catch(error => console.error('XLink account profile initialization failed:', error));
  document.addEventListener('viewUserProfile', e => showUserProfile(e.detail?.userId));
  document.addEventListener('signOut', async () => {
    const result = await signOutUser();
    if (result.success) location.href = 'login.html';
    else alert('Sign out failed: ' + result.error);
  });
  document.addEventListener('groupCreated', e => handleGroupCreated(e.detail || {}));
  document.addEventListener('chatOpened', e => {
    activeChatId = e.detail?.chatId || null;
    if (stopMessages) stopMessages();
    if (activeChatId) {
      stopMessages = listenToMessages(activeChatId, renderMessages);
      markAllAsRead(activeChatId).catch(error => console.warn('Could not mark messages read', error));
    }
  });
  document.addEventListener('chatClosed', () => {
    activeChatId = null;
    if (stopMessages) stopMessages();
    stopMessages = null;
  });
  document.addEventListener('sendChatMedia', async e => {
    const file = e.detail?.file;
    if (!activeChatId || !file) return;
    if (file.size > 20 * 1024 * 1024) { alert('Attachments must be 20 MB or smaller.'); return; }
    if (!/^(image|video)\//.test(file.type) && file.type !== 'application/pdf') { alert('Only images, videos and PDF files are supported.'); return; }
    try {
      const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100) || 'attachment';
      const objectRef = ref(storage, 'chats/' + activeChatId + '/' + Date.now() + '_' + cleanName);
      await uploadBytes(objectRef, file, { contentType: file.type });
      const url = await getDownloadURL(objectRef);
      const result = await sendMessage(activeChatId, file.name, file.type, url);
      if (!result.success) alert('Attachment could not be sent: ' + result.error);
    } catch (error) {
      console.error('Chat attachment failed', error);
      alert('Attachment upload failed. Check Storage permissions and connection.');
    }
  });
  document.addEventListener('startXLinkCall', e => {
    if (!activeChatParticipantId) { alert('Voice and video calls are available in direct conversations.'); return; }
    document.dispatchEvent(new CustomEvent('startXLinkCallInternal', { detail: { calleeId: activeChatParticipantId, displayName: activeChatName, type: e.detail?.type || 'voice' } }));
  });
  document.addEventListener('sendChatMessage', async e => {
    if (!activeChatId) return;
    const result = await sendMessage(activeChatId, e.detail?.content || '');
    if (!result.success) alert('Message could not be sent: ' + result.error);
  });
  document.getElementById('mainContent')?.addEventListener('click', async e => {
    const button = e.target.closest('[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    const value = button.dataset.value;
    if (action === 'add-friend') {
      try {
        const user = getCurrentUser();
        await addDoc(collection(db, 'friendRequests'), {
          senderId: user.uid,
          senderName: user.displayName || user.email || 'XLink member',
          recipientId: value,
          status: 'pending',
          createdAt: serverTimestamp()
        });
        button.disabled = true;
        button.textContent = 'Request sent';
      } catch (error) {
        console.error('Friend request failed', error);
        alert('Friend request could not be sent.');
      }
    }
    if (action === 'accept-friend' || action === 'decline-friend') {
      try {
        await updateDoc(doc(db, 'friendRequests', value), {
          status: action === 'accept-friend' ? 'accepted' : 'declined',
          updatedAt: serverTimestamp()
        });
        await renderFriends();
      } catch (error) {
        console.error('Friend request update failed', error);
        alert('Could not update friend request.');
      }
    }
    if (action === 'resolve-report') {
      try { await updateDoc(doc(db, 'reports', value), { status: 'resolved', reviewedBy: getCurrentUser().uid, reviewedAt: serverTimestamp() }); await renderAdmin(); }
      catch (error) { console.error('Report resolution failed', error); alert('Could not resolve report.'); }
    }
    if (action === 'remove-reported-post') {
      try {
        const [reportId, postId] = value.split('|');
        await deleteDoc(doc(db, 'posts', postId));
        await updateDoc(doc(db, 'reports', reportId), { status: 'resolved', reviewedBy: getCurrentUser().uid, reviewedAt: serverTimestamp() });
        await renderAdmin();
      } catch (error) { console.error('Moderation removal failed', error); alert('Could not remove the post.'); }
    }
    if (action === 'enable-notifications') {
      const granted = await requestNotificationPermission();
      alert(granted ? 'XLink notifications are enabled on this device.' : 'Notification permission was not granted.');
    }
    if (action === 'open-notification-chat') {
      try {
        const chatSnap = await getDoc(doc(db, 'chats', value));
        if (!chatSnap.exists()) throw new Error('Conversation no longer exists');
        const chat = chatSnap.data();
        const otherId = (chat.participants || []).find(id => id !== getCurrentUser().uid);
        const other = otherId ? await getUserData(otherId) : null;
        activeChatParticipantId = otherId || null;
        activeChatName = chat.groupName || other?.data?.displayName || 'XLink Member';
        window.tcChatView?.openChat(value, { name: activeChatName });
      } catch (error) { console.error('Notification chat open failed', error); alert('Could not open this conversation.'); }
    }
    if (action === 'read-notification') {
      try { await updateDoc(doc(db, 'notifications', value), { read: true, readAt: serverTimestamp() }); await renderNotifications(); }
      catch (error) { console.error('Could not mark notification read', error); }
    }
    if (action === 'theme-dark' || action === 'theme-light') {
      const theme = action === 'theme-light' ? 'light' : 'dark';
      localStorage.setItem('xlink-theme', theme);
      document.body.className = 'theme-' + theme;
      await renderSettings();
    }
    if (action === 'group-chat') {
      try {
        const snap = await getDoc(doc(db, 'groups', value));
        if (!snap.exists()) throw new Error('Group not found');
        const group = snap.data();
        const members = (group.members || []).filter(id => id !== getCurrentUser().uid);
        if (!members.length) { alert('Invite members to this group before starting its group chat.'); return; }
        const result = await createChat(members, 'group', group.name || 'XLink Group');
        if (!result.success) throw new Error(result.error);
        activeChatId = result.chatId;
        activeChatParticipantId = null;
        activeChatName = group.name || 'XLink Group';
        window.tcChatView?.openChat(result.chatId, { name: activeChatName });
      } catch (error) { console.error('Group chat failed', error); alert(error.message || 'Could not open group chat.'); }
    }
    if (action === 'invite-member') {
      const username = window.prompt('Enter the XLink username of the member to invite:');
      if (!username) return;
      try {
        const matches = await getDocs(query(collection(db, 'users'), where('username', '==', username.trim()), where('privacy.profileVisibility', '==', 'public'), limit(1)));
        if (matches.empty) { alert('No public member found with that username.'); return; }
        await updateDoc(doc(db, 'groups', value), { members: arrayUnion(matches.docs[0].id) });
        await renderGroups();
      } catch (error) { console.error('Group invite failed', error); alert('Could not invite this member.'); }
    }
    if (action === 'new-group') document.dispatchEvent(new CustomEvent('newGroup'));
    if (action === 'user') showUserProfile(value);
    if (action === 'message-user') {
      const result = await createChat([value]);
      if (!result.success) { alert('Could not start chat: ' + result.error); return; }
      const person = await getUserData(value);
      activeChatParticipantId = value;
      activeChatName = person.data?.displayName || 'XLink Member';
      window.tcChatView?.openChat(result.chatId, { name: activeChatName, online: person.data?.online });
      openTab('chats');
    }
    if (action === 'open-chat') {
      activeChatId = value;
      activeChatParticipantId = button.dataset.otherId || null;
      activeChatName = button.dataset.name || 'XLink Member';
      window.tcChatView?.openChat(value, { name: activeChatName, online: false });
    }
  });
  console.log('🚀 XLink app router initialized');
}
init();
