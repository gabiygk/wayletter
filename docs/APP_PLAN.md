# Wayletter for iPhone and Android

This folder is the store app. The live trip site is a different folder (`~/Developer/travelplan`) and isn't linked from here.

## Works now
- iPhone and Android apps from the same screens, using Capacitor.
- People: a name and a sticker, no password. Several trips each, a look per trip, invite codes (seven days, twelve people), remove, leave, delete trip, delete account.
- 60 places in Japan with 18 pictures, sorted by region.
- The server is `netlify/functions/app.mts` with its rules in `netlify/lib/cloud.ts`. Storage sits behind `netlify/lib/shelf.ts`, so it can move.
- To try it on a simulated iPhone: run the site on port 5175, then `npm run app:try` and run it from Xcode. A real phone needs the server online first.
- `npm run app:ios` and `npm run app:android` build and open them in Xcode and Android Studio. Android needs Java 21 or newer (Android Studio's own works).
- `node scripts/app-icons.mjs` redraws icons and opening screens.

## Order of work
1. **Real sign in and a server online.** Sign in with Apple, Google or email. Until then an account lives on one phone, and losing the phone loses it. Put the server on its own address, apart from the live trip site. Invite links that open the app or the store.
2. **Mail and spending limits.** One private forwarding address per person, sharing PDFs from the phone, permission before AI reads anything, a cap per person and per month. Drop the Gmail script. Until then the Mail tab and the AI ideas only show in the example or not at all.
3. **Phone features.** Push for quakes and bookings, offline trip, a "today" view, first-time setup.
4. **Payments.** About $9.99 per trip. Planning by hand stays free.
5. **Beta and stores.** iPhone first with TestFlight. Android later: Google closed test (12 testers for 14 days on new personal accounts), privacy policy, store pictures, review.

## Decide before the first upload
- App id `com.wayletter.app` can't change after it's in a store. Check the name is free.
- Personal or company developer account.
