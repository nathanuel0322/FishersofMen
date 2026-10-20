# Fishers of Men

Find a church near you, join it, and stay connected with its members.

An Expo Router app (iOS, Android and web) backed by Supabase, with a small Express server on Render that issues
Backblaze B2 upload credentials for profile and cover photos.

## Features

- **Map** of churches, sorted by distance, with search by name or address. Native uses `react-native-maps`; the
  web build uses Leaflet (`components/maps/ViewMap.web.tsx`).
- **Churches**: join (instantly, or by request when a church requires approval), favorite, get directions, see
  service times, contact info and upcoming events.
- **Church management**: leaders claim a church listing; once a platform admin approves the claim they become its
  owner and can edit the profile, choose who can join, approve/remove members, promote admins, transfer ownership,
  schedule events and post pinned announcements.
- **Feed** for each church: posts, announcements, likes, comments, "New"/"Top" sorting, live updates.
- **Church chat**: a live group chat for each church's members.
- **Friends**: follow people (private accounts approve requests first); people who follow each other are friends.
  Search, follow requests, suggestions from your church, follower/following lists.
- **Safety**: block and report users, posts, comments and messages; private accounts.
- **Account**: edit profile, change password, forgot password, delete account.

## Setup

1. Install dependencies:

    ```bash
    cd client && npm install
    ```

2. Copy `client/.env.example` to `client/.env` and fill in the keys.

3. Apply the database migration in `supabase/migrations/` (Supabase dashboard > SQL editor, or
   `supabase db push`). It only adds tables, columns, functions and policies, and is safe to run more than once.

    It also turns on row level security for `users`, `churches` and `posts`. Anything that writes those tables
    outside the app (such as a church import script) must use the **service role** key, not the anon key.

4. Make yourself a platform admin so you can approve church claims (find your id under Authentication > Users):

    ```sql
    insert into public.platform_admins (user_id) values ('<your user id>');
    ```

    The "Review Church Claims" option then appears in Settings.

5. Run the app:

    ```bash
    cd client && npx expo start
    ```

    Press `w` for web, `i` for the iOS simulator, `a` for Android.

## Database tests

`supabase/tests` runs the migration against an in-memory Postgres (PGlite) with a stub of the Supabase schema,
twice to check it is re-runnable, then checks every permission rule as real users:

```bash
cd supabase/tests && npm install && npm test
```

## Notes

- The web map uses free CARTO/OpenStreetMap tiles, which have usage limits; switch to a paid tile provider before
  heavy production traffic.
- The old `followers`, `following` and `blocked` array columns on `users` are no longer used; follows and blocks
  now live in their own tables. Existing data in those columns isn't migrated.
- `react-native-google-mobile-ads` (`components/feed/InlineAd.tsx`) is installed but not wired up: it needs its
  Expo config plugin and a development build.
