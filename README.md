# Fishers of Men

A mobile app for finding churches nearby and connecting with their communities: a map of churches,
church pages, joining a church, a church feed with posts, comments and likes, following people (with
private accounts), blocking and reporting, and admin tools for churches.

- `client/`: the Expo (React Native) app, using expo-router, NativeWind and Supabase
- `supabase/migrations/`: database tables, row level security and RPCs the app depends on
- `supabase/tests/`: tests for those database rules
- `server/`: the upload server for profile photos (Backblaze B2), deployed on Render
- `docs/`: draft privacy policy and terms of service

## Setup

1. **Database.** In the Supabase dashboard's SQL Editor, run each file in `supabase/migrations/` in
   order (or use `supabase db push`). Each runs in a single transaction, checks the existing tables
   first and is safe to re-run. The last one ends by listing older access policies to review.
2. **Environment.** `cp client/.env.example client/.env` and fill it in. For EAS builds, add the same
   variables to the project's EAS environments.
3. **Run.**
   ```bash
   cd client && npm install && npx expo start
   ```
   The app uses native modules (maps), so use a development build (`npm run dev:build:ios` /
   `npm run dev:build:android`) rather than Expo Go where they differ.

### Church admins

Make someone the admin of a church by adding a row to `church_admins` (church id + user id) in the
dashboard. Admins see "Manage church" on that church's page.

### Reports

Reports from the app land in the `reports` table. Review them in the dashboard and act within 24 hours
(an App Store requirement for apps with user-generated content). Church admins can also read reports
about their church's content.

## Checks

```bash
cd client && npx tsc --noEmit
```

```bash
supabase/tests/run.sh
```

`buffer` is listed in `client/package.json` because `react-native-svg` imports it without declaring it;
keep it even though the app code doesn't import it.

`run.sh` applies the migrations to a throwaway local Postgres (16+) twice and checks the access rules
as signed-in users.

## Releasing

```bash
cd client && npx eas-cli build --profile production --platform all
```

Before submitting, set the bundle identifier / package name in `client/app.json` if you want something
other than `com.nathanuel0322.fishersofmen` (it can't change after the first release), publish the
privacy policy and terms from `docs/`, and set their URLs in the environment.

## Upload server

`server/` is a small Express app that stores profile and header photos in Backblaze B2. The client
(`client/components/GlobalFunctions.ts`) sends the photo to `POST /upload` with the user's Supabase access
token, and the server checks the session and that the file is a JPEG, PNG or WebP image under 10 MB. It
uploads the photo as `profilepic/profile<user id>.jpeg` or `headers/header<user id>.jpeg` and deletes the
versions it replaces, so a user can only ever write their own two photos and the app never holds a B2
token. It runs on Render at `https://fishers-of-men.onrender.com`.

Render settings: root directory `server`, build command `npm install`, start command `npm start`, and
the variables from `server/.env.example` in the service's environment. To run it locally:

```bash
cd server && cp .env.example .env && npm install && npm run dev
```

App builds from before `/upload` call `/uploaddetails`, `/listfilenames` and `/deletefile` instead. Those
can't be tied to a user (`/uploaddetails` hands out a bucket-wide upload token), so once those builds are
no longer in use, set `DISABLE_LEGACY_ENDPOINTS=true` on Render to turn them off.

It gets B2 authorization from the latest run of a cron-job.org job (4833053) that calls
`b2_authorize_account` on a schedule, and falls back to authorizing directly with `AUTH_HEADER_VALUE` when
that's unavailable or the token has expired. If uploads start failing, check both.
