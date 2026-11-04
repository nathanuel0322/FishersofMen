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
