import {
  db, auth, collection, doc, getDoc, addDoc, onSnapshot, query, where,
  orderBy, limit, updateDoc, serverTimestamp
} from './firebase/config.js';

const rtcConfig = {
  iceServers: [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
    ...(Array.isArray(window.XLINK_TURN_SERVERS) ? window.XLINK_TURN_SERVERS : [])
  ]
};
let peer = null;
let localStream = null;
let remoteStream = null;
let activeCallId = null;
let activeRole = null;
let remoteCandidateStop = null;
let callDocStop = null;
let callTimer = null;
let seconds = 0;
let pendingCandidates = [];
const handledIncoming = new Set();

function byId(id) { return document.getElementById(id); }
function setCallStatus(text) { if (byId('tcCallStatus')) byId('tcCallStatus').textContent = text; }
function showCall(name, type) {
  byId('tcCallName').textContent = name || 'XLink Member';
  byId('tcCallStatus').textContent = type === 'video' ? 'Starting video call…' : 'Starting voice call…';
  byId('tcCallDuration').textContent = '00:00';
  byId('tcCallContainer').classList.add('active');
  document.body.style.overflow = 'hidden';
  byId('tcLocalVideo').style.display = type === 'video' ? 'block' : 'none';
  byId('tcRemoteVideo').style.display = type === 'video' ? 'block' : 'none';
}
function startTimer() {
  if (callTimer) clearInterval(callTimer);
  seconds = 0;
  callTimer = setInterval(() => {
    seconds += 1;
    byId('tcCallDuration').textContent =
      String(Math.floor(seconds / 60)).padStart(2, '0') + ':' +
      String(seconds % 60).padStart(2, '0');
  }, 1000);
}
function stopSubscriptions() {
  if (remoteCandidateStop) remoteCandidateStop();
  if (callDocStop) callDocStop();
  remoteCandidateStop = null;
  callDocStop = null;
}
async function acquireMedia(type) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera and microphone access is not available in this browser.');
  }
  return navigator.mediaDevices.getUserMedia({
    audio: true,
    video: type === 'video' ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } : false
  });
}
function setupPeer(callId, role, type) {
  peer = new RTCPeerConnection(rtcConfig);
  remoteStream = new MediaStream();
  const remoteVideo = byId('tcRemoteVideo');
  if (remoteVideo) remoteVideo.srcObject = remoteStream;
  peer.ontrack = event => {
    event.streams[0].getTracks().forEach(track => remoteStream.addTrack(track));
    if (remoteVideo) remoteVideo.play().catch(() => {});
  };
  localStream.getTracks().forEach(track => peer.addTrack(track, localStream));
  peer.onicecandidate = async event => {
    if (!event.candidate || !activeCallId) return;
    const path = role === 'caller' ? 'callerCandidates' : 'calleeCandidates';
    try {
      await addDoc(collection(db, 'calls', callId, path), event.candidate.toJSON());
    } catch (error) {
      console.error('Call ICE candidate write failed', error);
    }
  };
  peer.onconnectionstatechange = () => {
    if (!peer) return;
    if (peer.connectionState === 'connected') {
      setCallStatus('Connected');
      startTimer();
    } else if (['failed', 'disconnected'].includes(peer.connectionState)) {
      setCallStatus('Connection interrupted…');
    } else if (peer.connectionState === 'closed') {
      setCallStatus('Call ended');
    }
  };
  const remotePath = role === 'caller' ? 'calleeCandidates' : 'callerCandidates';
  const seen = new Set();
  remoteCandidateStop = onSnapshot(collection(db, 'calls', callId, remotePath), snapshot => {
    snapshot.docChanges().forEach(change => {
      if (change.type !== 'added' || seen.has(change.doc.id)) return;
      seen.add(change.doc.id);
      const candidate = new RTCIceCandidate(change.doc.data());
      if (peer?.remoteDescription) {
        peer.addIceCandidate(candidate).catch(error => console.warn('Unable to add remote ICE candidate', error));
      } else {
        pendingCandidates.push(candidate);
      }
    });
  });
}
async function flushPendingCandidates() {
  if (!peer?.remoteDescription || !pendingCandidates.length) return;
  const candidates = pendingCandidates;
  pendingCandidates = [];
  for (const candidate of candidates) {
    try { await peer.addIceCandidate(candidate); }
    catch (error) { console.warn('Queued ICE candidate could not be added', error); }
  }
}
function watchCall(callId, role) {
  callDocStop = onSnapshot(doc(db, 'calls', callId), async snapshot => {
    if (!snapshot.exists()) return;
    const data = snapshot.data();
    if (role === 'caller' && data.answer && peer && !peer.currentRemoteDescription) {
      try { await peer.setRemoteDescription(new RTCSessionDescription(data.answer)); await flushPendingCandidates(); }
      catch (error) { console.error('Unable to apply call answer', error); }
    }
    if (['ended', 'rejected', 'missed'].includes(data.status)) {
      setCallStatus(data.status === 'rejected' ? 'Call declined' : 'Call ended');
      cleanupCall(false);
    }
  });
}
export async function startOutgoingCall(calleeId, type = 'voice', displayName = 'XLink Member') {
  if (!auth.currentUser || !calleeId) throw new Error('Choose a member before calling.');
  if (activeCallId) throw new Error('You are already in a call.');
  if (calleeId === auth.currentUser.uid) throw new Error('You cannot call yourself.');
  localStream = await acquireMedia(type);
  const callRef = await addDoc(collection(db, 'calls'), {
    callerId: auth.currentUser.uid,
    calleeId,
    type,
    status: 'ringing',
    createdAt: serverTimestamp()
  });
  activeCallId = callRef.id;
  activeRole = 'caller';
  showCall(displayName, type);
  byId('tcLocalVideo').srcObject = localStream;
  byId('tcLocalVideo').muted = true;
  setupPeer(activeCallId, 'caller', type);
  const offer = await peer.createOffer();
  await peer.setLocalDescription(offer);
  await updateDoc(callRef, { offer: { type: offer.type, sdp: offer.sdp } });
  setCallStatus('Ringing…');
  watchCall(activeCallId, 'caller');
  return { callId: activeCallId };
}
export async function acceptIncomingCall(callId, displayName = 'XLink Member') {
  if (activeCallId) throw new Error('You are already in a call.');
  const callRef = doc(db, 'calls', callId);
  const snapshot = await getDoc(callRef);
  if (!snapshot.exists()) throw new Error('This call is no longer available.');
  const data = snapshot.data();
  if (data.calleeId !== auth.currentUser?.uid || data.status !== 'ringing' || !data.offer) {
    throw new Error('This call can no longer be accepted.');
  }
  localStream = await acquireMedia(data.type || 'voice');
  activeCallId = callId;
  activeRole = 'callee';
  showCall(displayName, data.type || 'voice');
  byId('tcLocalVideo').srcObject = localStream;
  byId('tcLocalVideo').muted = true;
  setupPeer(callId, 'callee', data.type || 'voice');
  await peer.setRemoteDescription(new RTCSessionDescription(data.offer));
  await flushPendingCandidates();
  const answer = await peer.createAnswer();
  await peer.setLocalDescription(answer);
  await updateDoc(callRef, { answer: { type: answer.type, sdp: answer.sdp }, status: 'active' });
  watchCall(callId, 'callee');
}
export async function rejectIncomingCall(callId) {
  await updateDoc(doc(db, 'calls', callId), { status: 'rejected' });
}
function cleanupCall(updateServer = true) {
  const callId = activeCallId;
  stopSubscriptions();
  if (callTimer) clearInterval(callTimer);
  callTimer = null;
  if (peer) peer.close();
  peer = null;
  if (localStream) localStream.getTracks().forEach(track => track.stop());
  localStream = null;
  if (remoteStream) remoteStream.getTracks().forEach(track => track.stop());
  remoteStream = null;
  activeCallId = null;
  activeRole = null;
  pendingCandidates = [];
  if (byId('tcLocalVideo')) byId('tcLocalVideo').srcObject = null;
  if (byId('tcRemoteVideo')) byId('tcRemoteVideo').srcObject = null;
  byId('tcCallContainer')?.classList.remove('active');
  document.body.style.overflow = '';
  if (updateServer && callId) {
    updateDoc(doc(db, 'calls', callId), { status: 'ended', endedAt: serverTimestamp() }).catch(console.warn);
  }
}
export async function endActiveCall() { cleanupCall(true); }
function toggleMute() {
  if (!localStream) return;
  const track = localStream.getAudioTracks()[0];
  if (!track) return;
  track.enabled = !track.enabled;
  byId('tcCallMute').textContent = track.enabled ? '🎙️' : '🔇';
  byId('tcCallMute').classList.toggle('muted', !track.enabled);
}
function toggleCamera() {
  if (!localStream) return;
  const track = localStream.getVideoTracks()[0];
  if (!track) return;
  track.enabled = !track.enabled;
  byId('tcCallCamera').textContent = track.enabled ? '📹' : '🚫';
}
function toggleSpeaker() {
  const video = byId('tcRemoteVideo');
  if (video) video.muted = !video.muted;
  byId('tcCallSpeaker')?.classList.toggle('active', !video?.muted);
}

function listenForIncomingCalls() {
  const user = auth.currentUser;
  if (!user) return;
  const incomingQuery = query(
    collection(db, 'calls'),
    where('calleeId', '==', user.uid),
    where('status', '==', 'ringing'),
    orderBy('createdAt', 'desc'),
    limit(5)
  );
  onSnapshot(incomingQuery, async snapshot => {
    for (const item of snapshot.docs) {
      if (handledIncoming.has(item.id) || activeCallId) continue;
      const call = item.data();
      if (!call.offer) continue;
      handledIncoming.add(item.id);
      const caller = await getDoc(doc(db, 'users', call.callerId));
      const name = caller.data()?.displayName || 'XLink member';
      const typeLabel = call.type === 'video' ? 'video' : 'voice';
      const accept = window.confirm('Incoming ' + typeLabel + ' call from ' + name + '. Accept?');
      try {
        if (accept) await acceptIncomingCall(item.id, name);
        else await rejectIncomingCall(item.id);
      } catch (error) {
        console.error('Incoming call failed', error);
        alert(error.message || 'Unable to join this call.');
        rejectIncomingCall(item.id).catch(() => {});
      }
    }
  }, error => console.error('Incoming call listener failed', error));
}

document.addEventListener('startXLinkCallInternal', async event => {
  try {
    await startOutgoingCall(event.detail?.calleeId, event.detail?.type || 'voice', event.detail?.displayName);
  } catch (error) {
    console.error('Could not start call', error);
    alert(error.message || 'Could not start the call.');
  }
});
document.addEventListener('endXLinkCall', endActiveCall);
byId('tcCallMute')?.addEventListener('click', toggleMute);
byId('tcCallCamera')?.addEventListener('click', toggleCamera);
byId('tcCallSpeaker')?.addEventListener('click', toggleSpeaker);
byId('tcCallEnd')?.addEventListener('click', endActiveCall);
listenForIncomingCalls();
console.log('📞 XLink WebRTC call module ready');
