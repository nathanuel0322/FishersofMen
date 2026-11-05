# Fishers of Men

A mobile app for finding churches nearby and connecting with their communities: a map of churches,
church pages, joining a church, a church feed with posts, comments and likes, following people (with
private accounts), friends (mutual requests, friends lists, people you may know), blocking and
reporting, and admin tools for churches.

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

### Friends

Friends sit alongside follows rather than replacing them. Following stays one-way; friends are
mutual (one person sends a request, the other accepts, declines, or the sender cancels). Either side
can unfriend. Rules, all enforced in the database by `20261106120000_friends.sql`:

- Friendship rows are readable only by the two people in them, and clients can't write the table:
  every change goes through an RPC (`send_friend_request`, `accept_friend_request`,
  `decline_friend_request`, `cancel_friend_request`, `remove_friend`). No self-friending, and one row
  per pair, whichever way round it was sent. Sending a request to someone who already sent you one
  makes you friends.
- A friend can see a private account's bio, church and friends, the same as an accepted follower.
- Friends lists (`get_friends`) are only returned for accounts you're allowed to view, and leave out
  private accounts you can't view, so a public friend's list doesn't expose a private user's friends.
- People you may know (`get_people_you_may_know`) suggests friends of your friends and members of
  your church, ordered by mutual friends. It only suggests accounts you're allowed to view, so a
  private account's church or friendships are never revealed through it.
- Blocking deletes any friendship or pending request between the two people, both ways, and neither
  can send a new one until unblocked. Blocked people are left out of friends lists, requests and
  suggestions. This runs from a trigger on `users.blocked`, so it applies however the block is made.

In the app: the Friends button and request badge on your profile tab, Add friend / Accept / Unfriend
on other profiles, `/friends/<id>` for a friends list, `/friend-requests`, and suggestions on the
Find People screen when the search box is empty.

#### Applying it by hand

Nothing has been applied to the live project. To turn it on:

1. In the Supabase dashboard's SQL Editor, paste and run
   `supabase/migrations/20261106120000_friends.sql` (or `supabase db push`). It needs the two
   earlier migrations already applied and aborts with a message if they aren't. It creates
   `public.friendships`, its policies, the RPCs and two triggers, and replaces `get_profile()` with a
   version that also returns `friend_status`, `friends_count`, `mutual_friends_count` and
   `friend_requests_count`. It's safe to re-run.
2. If you ever re-run `20261104120000_social_features.sql`, re-run the friends migration after it,
   since the older file defines the previous `get_profile()`.
3. Ship a new app build. Older builds keep working: they ignore the new `get_profile()` fields. The
   new build needs the migration applied first, or the friends screens show errors.

### Follow privacy

`20261107120000_private_follows.sql` makes follow rows readable only by the two people in them.
Before it, any signed-in user could query `follows` directly and see who a private account follows,
who follows it and its pending requests. Follower and following counts are still shown on every
profile (they come from `get_profile()`), and the app only ever reads its own rows, so no app change
or new build is needed.

To apply by hand: run the file in the SQL Editor (or `supabase db push`) after the friends
migration. It's safe to re-run. If you ever re-run `20261104120000_social_features.sql`, re-run
this file afterwards, since the older file recreates the open policy.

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
as signed-in users. Each `*_test.sql` file (`rules_test.sql`, `friends_test.sql`, `follows_privacy_test.sql`)
gets its own fresh database.

## Releasing

```bash
cd client && npx eas-cli build --profile production --platform all
```

Before submitting, set the bundle identifier / package name in `client/app.json` if you want something
other than `com.nathanuel0322.fishersofmen` (it can't change after the first release), publish the
privacy policy and terms from `docs/`, and set their URLs in the environment.
