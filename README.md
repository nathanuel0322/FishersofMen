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

Moderator emails (printed to the function log locally) need `supabase/functions/.env`, also gitignored, holding the
local webhook secret from `supabase/seed.sql`:

```
MODERATOR_WEBHOOK_SECRET=local-dev-only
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
2. **App config.** Store builds read the hosted project's URL and publishable key from `client/eas.json` (both are
   safe to ship in the app). `client/.env` holds the same values for running against the hosted project locally;
   `client/.env.local` (the Docker backend) overrides it during development.
3. **Moderator emails.** Each new report and each church claim is emailed to you. (App Review requires acting on reports within 24 hours.)
   1. Make a free account at resend.com **using the address you want these sent to**, and create an API key.
      (Until you verify a domain with Resend, it can only send to that account's own address, which is all this needs.)
   2. Pick a long random secret (`openssl rand -hex 32`) and set the function's secrets:
      `npx supabase secrets set RESEND_API_KEY=<key> MODERATOR_EMAIL_TO=<your email> MODERATOR_WEBHOOK_SECRET=<secret>`
   3. Deploy the function: `npx supabase functions deploy notify-moderator`
   4. In the dashboard's SQL editor, tell the database where to send them (same secret as above):
      ```sql
      select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
      select vault.create_secret('<secret>', 'moderator_webhook_secret');
      ```
   Locally the email is printed to the function log instead: `docker logs supabase_edge_runtime_FishersofMen`.
4. **Privacy policy URL.** App Store Connect needs a public link. Host the text from `client/app/legal.tsx` (GitHub Pages or a Notion page works).
5. **Build and submit** with EAS: `npx eas-cli build --platform ios --profile production`, then `npx eas-cli submit --platform ios`.
   The bundle identifier is `com.nathanueldixon.fishersofmen` (in `client/app.json`); change it before your first upload if you want a different one.
6. **App privacy answers** in App Store Connect: you collect email, name, photos and user content, all linked to the user and used only for app functionality. No tracking, no ads. Location is used on-device only and isn't collected.

## Moderating

- **Reports:** delete the post or comment in the Table Editor, or the user under Authentication → Users.
  A church's admins can also remove posts and comments in their own feed, and see and clear its reports under Manage Church.
- **Church claims:** the claim email says how to confirm the person really works there (their email matches the
  church website's domain, or call the church's listed number). Then approve or reject it in the SQL editor:
  ```sql
  update church_claims set status = 'approved' where id = <id>;
  update church_claims set status = 'rejected' where id = <id>;
  ```
  Approving makes them an admin (the first one is the owner) and marks the church verified. The church importer
  never overwrites verified churches, so their edits stick. To remove an admin, delete their row from `church_admins`.
