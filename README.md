# XLink — TAAGC Social Network

XLink is TAAGC's social-network application. The current implementation is a mobile-first web app packaged for Android with Capacitor and backed by Firebase Authentication, Firestore and Storage.

## Implemented application modules

- Social feed with public posts, photo/video media, likes, comments, saved posts and sharing.
- 24-hour story uploads and viewing.
- Public member discovery, friend requests and accepted-friend lists.
- Member profiles, profile-photo uploads and profile visibility controls.
- Groups, member invitations and group conversations.
- Direct and group messaging with real-time updates, read receipts and image/video/PDF attachments.
- WebRTC voice/video call signaling, call controls and call history.
- In-app notifications, unread badges and browser notifications while the app is open.
- Post reporting and a role-gated moderation queue.
- Responsive TAAGC navy-and-gold interface and PWA assets.

## Important release limitations

- Voice/video calls use public STUN servers by default. A production TURN relay must be configured for reliable calls across restrictive networks.
- Background push notifications require Firebase Cloud Messaging and native Android notification configuration.
- End-to-end message encryption, screen sharing, AI assistant features, account blocking, full admin analytics and production moderation workflows are not certified as complete.
- Firestore/Storage rules and Cloud Functions are included in the repository. They must be deployed to the existing Firebase project after the emulator security tests pass.
- The generated APK is a debug build. A signed production APK requires a protected Android signing key and release configuration.
- The APK has passed compilation; real-device installation, camera/microphone behavior, account flows and end-to-end feature tests remain required.

## Build and validation

```bash
npm install
npm run check:js
npm --prefix functions run lint
npm --prefix functions run build
npm run test:rules
npm run prepare:web
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
```

The Firebase emulator security tests run in a separate GitHub Actions workflow. Do not deploy live Firebase rules or Cloud Functions until those tests pass and the deployment target has been reviewed.

## 📁 Project Structure
