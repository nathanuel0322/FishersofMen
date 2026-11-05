# Fishers of Men

A mobile app for finding churches nearby and connecting with their communities: a map of churches,
church pages, joining a church, a church feed with posts, comments and likes, following people (with
private accounts), friends (mutual requests, friends lists, people you may know), blocking and
reporting, and an admin area for the people who run each church (profile, members, bans, reports).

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

Make someone the first admin of a church by adding a row to `church_admins` (church id + user id) in
the dashboard. After that, admins manage the church from the app:

- **Getting there:** Settings > "Manage your church" (or "Churches you manage" for admins of more than
  one, with a badge for open reports), or "Manage church" on the church's page. Each church has a
  dashboard with member, admin and open-report counts.
- **Church profile:** about, service times, website and phone. The name, address and photo come
  from the map listing and stay read-only.
- **Members:** search, make a member an admin, remove an admin's role (or step down yourself),
  remove a member, ban and unban. A church always keeps at least one admin. A banned person loses
  their membership and can't rejoin until an admin unbans them. Admins can't be banned until their
  admin role is removed. Any admin can remove another admin's role, so only make people you trust
  admins.
- **Reports:** open (or all) reports about the church's posts and comments, with what was reported
  and who wrote it, but not who reported it. Admins can view the post, delete the content, dismiss
  the report, or ban the author. Resolving a report also resolves other open reports about the same
  content.

All of this is enforced in the database by `20261108120000_church_admin_tools.sql`: every RPC checks
the caller is an admin of that church, bans are enforced by a trigger on `users.church_id`, and
clients can no longer update `reports` rows directly (only through `resolve_church_report`).

#### Applying it by hand

1. Run `supabase/migrations/20261108120000_church_admin_tools.sql` in the SQL Editor (or
   `supabase db push`) after the earlier migrations. It's safe to re-run.
2. Ship a new app build. The old "Manage church" screen in older builds keeps working with the
   migration applied, so the order doesn't matter, but the new admin screens need the migration.

### Reports

Reports from the app land in the `reports` table. They must be acted on within 24 hours (an App Store
requirement for apps with user-generated content). Church admins handle reports about their church's
posts and comments in the app (above). Reports about user accounts aren't tied to a church, so review
those in the dashboard (Table Editor > reports, `target_type = 'user'`).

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
as signed-in users. Each `*_test.sql` file (`rules_test.sql`, `friends_test.sql`, `follows_privacy_test.sql`,
`church_admin_test.sql`)
gets its own fresh database.

## Releasing

```bash
cd client && npx eas-cli build --profile production --platform all
```

Before submitting, set the bundle identifier / package name in `client/app.json` if you want something
other than `com.nathanuel0322.fishersofmen` (it can't change after the first release), publish the
privacy policy and terms from `docs/`, and set their URLs in the environment.
