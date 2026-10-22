# Fishers of Men

Find churches near you, make one your home church, and share prayer requests and encouragement with its members.

- **App:** Expo SDK 58 / React Native, in `client/`
- **Backend:** Supabase (Postgres, auth, storage, realtime). Schema and security rules live in `supabase/migrations/`.
- **Church data:** OpenStreetMap, imported by `scripts/import-churches.mjs` (free; no Google API key needed)

## Run it on your Mac

You need Xcode (with an iOS simulator installed), Docker Desktop, Node 20+, and CocoaPods (`brew install cocoapods`).

```bash
npm install
cd client && npm install && cd ..
```

Start the local backend (Docker Desktop must be running). It creates the database and loads ~880 New York churches:

```bash
npm run db:start
```

The app reads the local backend's address from `client/.env.local`. If it's missing, create it from `npx supabase status` (API URL and anon key):

```
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
EXPO_PUBLIC_SUPABASE_KEY=<anon key>
```

In one terminal, start the JavaScript bundler:

```bash
npm start
```

In another, build and launch the app in the simulator (first build takes a few minutes):

```bash
npm run ios
```

Useful while testing:

- **Database browser:** `npm run db:studio` (or open http://127.0.0.1:54323) to see users, posts and reports.
- **Emails** (sign-up confirmations, password resets) are caught locally at http://127.0.0.1:54324.
- **Start over:** `npm run db:reset` wipes test accounts and reloads the churches.
- **Simulated location:** `xcrun simctl location booted set 40.7359,-73.9911`

Xcode 27 replaced Simulator.app with DeviceHub, which `npx expo run:ios` doesn't know about yet; `npm run ios` works around that.

## Add churches for another area

```bash
SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run import-churches -- <lat> <lng> [radiusKm]
```

Use the local values from `npx supabase status`, or your hosted project's (Dashboard → Project Settings → API). The service role key is a server secret: never put it in the app.

## Going live

1. **Supabase project.** Create one at supabase.com (the free tier is enough to launch), then link and push the schema:
   `npx supabase link --project-ref <ref>` and `npx supabase db push`.
   In the dashboard, under Authentication → URL Configuration, set the Site URL to `fishersofmen://` and add `fishersofmen://**` to the redirect URLs.
   Import churches for the areas you're launching in.
2. **App config.** Copy `client/.env.example` to `client/.env` and fill in the hosted project's URL and anon key.
3. **Contact email.** Replace `support@example.com` in `client/app/legal.tsx` with an address you'll answer.
4. **Moderation.** App Review requires acting on reports within 24 hours. Reports land in the `reports` table; check it daily in the dashboard, and delete offending posts or users there.
5. **Privacy policy URL.** App Store Connect needs a public link. Host the text from `client/app/legal.tsx` (GitHub Pages or a Notion page works).
6. **Build and submit** with EAS: `npx eas-cli build --platform ios --profile production`, then `npx eas-cli submit --platform ios`.
   The bundle identifier is `com.nathanueldixon.fishersofmen` (in `client/app.json`); change it before your first upload if you want a different one.
7. **App privacy answers** in App Store Connect: you collect email, name, photos and user content, all linked to the user and used only for app functionality. No tracking, no ads. Location is used on-device only and isn't collected.
