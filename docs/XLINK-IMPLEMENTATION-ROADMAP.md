# XLink full upgrade

Repository: Centralx-m/xlink  
Product: XLink — TAAGC Social Network  
Approved customer-app visual direction: dark navy, metallic gold/silver, eagle-and-globe identity, hamburger menu, notification bell, search, stories, post composer, feed actions, and Home/Friends/Videos/Groups/Messages/Profile navigation.

## Delivery phases

1. **Foundation and reliability** — single Firebase app instance, component script bootstrapping, module syntax checks, Android build reproducibility.
2. **Social network core** — feed, text/photo/video posts, 24-hour stories, member discovery, friend requests, comments, likes and share links.
3. **Communication** — direct/group chat, message delivery/read state, voice/video calls and call history.
4. **Identity and safety** — profiles, privacy controls, reporting, moderation, secure Firestore/Storage rules, notification preferences.
5. **Management and operations** — admin console, user/content moderation, reports, analytics, platform configuration and audit trails.
6. **Release engineering** — Firebase rules/index validation, Android device testing, signed release build, Play Store readiness.

## Current implementation status

- Firebase initialization is shared across the existing browser modules.
- Dynamically loaded component scripts are explicitly executed after insertion.
- Feed publishing uses a consistent userId/authorId and text schema.
- Photo/video post uploads and 24-hour story uploads are wired to Firebase Storage.
- Feed likes, comments, member search, profiles, group creation/listing, chat list and message rendering have implementation work in progress.
- Friend request creation/acceptance and notification records are wired to Firestore/Cloud Functions.
- Firestore and Storage rules have been tightened and need emulator validation before production deployment.
- Android debug APK workflow has JavaScript syntax validation and is configured to run on this branch.

## Not yet certified

A successful Gradle build does not prove real-device functionality. Voice/video calls, push notifications, moderation workflows, admin screens, full privacy controls, Android runtime behavior, and production Firebase deployment must each be implemented and tested before the product can be called complete. A signed production APK also requires a protected Android signing key and release configuration.

## Build commands

- npm install
- npm run check:js
- npm run prepare:web
- npx cap add android (first Android project generation)
- npx cap sync android
- cd android && ./gradlew assembleDebug

Do not deploy Firestore rules or Storage rules to the live Firebase project until emulator/security-rule tests pass.
