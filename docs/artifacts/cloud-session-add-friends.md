# Cloud session: "FishersofMen: add-friends feature"

Source: Claude Code cloud session `session_01S1h5SHckszTU7WojjQD6bz`
(repo `nathanuel0322/FishersofMen`, branch `claude/friends`). Pulled 2026-12-03 from all 304 session events.
User and Claude messages are complete; tool calls, tool output and subagent chatter are left out.

---

## User (2026-11-05 07:13)

In FishersofMen (README.md first, then client/, supabase/migrations/ and supabase/tests/), build the first item in notes.txt: letting users add friends or people they know. The app already has following (with private accounts), blocking and reporting, so build on that rather than duplicating it. Look at what exists and add mutual friends: send, accept, decline and cancel a request, unfriend, a friends list on profiles, and a "people you may know" list (for example, members of your churches, or friends of friends). Blocking must hide and cancel friendships both ways, and private accounts must stay private.
Put the schema, RLS policies and RPCs in a new migration file under supabase/migrations/, and add database tests in supabase/tests/ in the existing style, covering the RLS edges (a stranger can't read another user's requests, a blocked user can't send one, no self-friending, no duplicate requests). Don't apply anything to the live Supabase project. Build the client screens with the existing expo-router, NativeWind and Supabase patterns. Typecheck the files you touched, and run the database tests locally if you can (Supabase CLI or a Postgres in the container). Document what Nathanuel has to apply by hand. Commit and push to your session branch only. Don't open a PR (he merges himself), and don't deploy. Work autonomously, without stopping to ask questions.

## Claude (2026-11-05 07:13)

I'll start by reading the README and notes, then the existing schema.

## Claude (2026-11-05 07:13)

Now the client.

## Claude (2026-11-05 07:13)

Postgres 16 is available. I'll install client deps in the background for the typecheck, and run the existing DB tests as a baseline.

## Claude (2026-11-05 07:15)

Baseline tests pass. Let me check a few remaining client details (typed routes, AuthProvider user shape, the church-admin screen for patterns).

_(Background `npm ci` finished, exit code 0.)_

## Claude (2026-11-05 07:15)

Deps installed and baseline typecheck is clean. Now the migration.

## Claude (2026-11-05 07:16)

Two fixes: tidy the header wording and make the mutual-friends count walk the caller's friendships instead of every user.

## Claude (2026-11-05 07:17)

Now the tests. `run.sh` runs a single test file; I'll make it run each `*_test.sql` against its own fresh database so the files don't share state.

## Claude (2026-11-05 07:18)

Everything passed on the first run, which is suspicious, so I'll confirm the harness really catches failures: count the checks, then break one on purpose.

## Claude (2026-11-05 07:18)

The ERROR shows up, but that `EXIT 0` belongs to `tail`. Checking the script's own exit code:

## Claude (2026-11-05 07:18)

Failures exit non-zero (3), so the harness is sound: 272 checks across both church_id types. Now the client: typed helpers first.

## Claude (2026-11-05 07:18)

A shared row component for the three people lists (search/suggestions, friends, requests):

## Claude (2026-11-05 07:18)

Tailwind has both colors, good. Now the other user's profile: a friend button beside Follow, a friends stat, and updated private-account copy.

## Claude (2026-11-05 07:19)

Now the friends list screen and the requests screen.

## Claude (2026-11-05 07:19)

Now the Find People screen gets "People you may know" when the search box is empty:

## Claude (2026-11-05 07:19)

Now the own-profile tab: a Friends button and a friend-requests badge next to the existing follow-requests one.

## Claude (2026-11-05 07:20)

Typecheck is clean. I'll also try a web bundle export to catch bundling problems tsc can't see (it may fail on native-only modules regardless of my change).

## Claude (2026-11-05 07:20)

The web bundle fails on react-native-maps, which is already the case on master and isn't mine. An Android JS bundle should exercise the same code:

## Claude (2026-11-05 07:21)

The Android bundle builds. Now the README: the feature list, what Nathanuel has to apply by hand, and the test runner change.

## Claude (2026-11-05 07:21)

Final pass: run both checks again on the finished tree, and check for a Prettier config to match the house formatting.

## Claude (2026-11-05 07:21)

Both pass. Committing and pushing to the session branch.

## Claude (2026-11-05 07:22)

While reading the follow rules I found a privacy gap that's outside this task, so I'll queue it separately rather than change it here.

## Claude (2026-11-05 07:22)

I've built mutual friends on top of the existing follows. It's committed and pushed to `claude/friends`, with no PR opened and nothing applied to the live Supabase project. The database tests pass locally (272 checks against Postgres 16), and the client typechecks and builds an Android bundle. I haven't run the app against a real backend, so none of the screens have been used yet.

**Database** (`supabase/migrations/20261106120000_friends.sql`)
- **Requests:** there's a new `friendships` table where each pair of people gets at most one row, whichever of them sent the request. Self-friending is blocked.
- **Access:** only the two people in a row can read it. The app can't write to the table directly; every change goes through a database function: send, accept, decline, cancel and unfriend. If you send a request to someone who already sent you one, you become friends.
- **Blocking:** a block deletes any friendship or pending request between the two people, both ways, and neither can send a new one while blocked. It also works when the app updates `users.blocked` directly instead of calling `block_user()`. Blocked people are left out of friends lists, requests and suggestions.
- **Private accounts:** a friend can see a private account's bio, church and friends, the same as an accepted follower does today. A friends list leaves out private accounts the viewer isn't allowed to see. "People you may know" suggests friends of friends and members of your church, but only accounts you're allowed to see, so it never reveals a private account's church or friendships.
- **Profiles:** `get_profile()` is replaced with a version that adds friend status, friend count, mutual-friend count and pending friend requests. Everything it returned before is unchanged.

**Tests:** the new `supabase/tests/friends_test.sql` covers the cases you listed and the blocking and privacy rules above. I changed `run.sh` so each test file gets its own fresh database. I also broke a check on purpose to confirm the runner exits with an error when a test fails.

**App**
- Other people's profiles get an Add friend / Request sent / Accept / Friends button (with decline and unfriend), a tappable friends count and a mutual-friends line.
- There are two new screens: a friends list at `/friends/[userId]` and `/friend-requests` (received and sent).
- Find People shows "People you may know" with an Add button when the search box is empty. I removed the search box's autofocus so the keyboard doesn't cover the suggestions.
- Your profile tab gets a Friends button and a friend-requests badge.

**What you need to apply by hand** (also written up in the README):
1. Run the new migration file in the Supabase SQL Editor (or `supabase db push`). It stops with a message if the two earlier migrations aren't applied, and it's safe to re-run.
2. If you ever re-run `20261104120000_social_features.sql`, run the friends migration again afterwards, because the older file puts back the previous `get_profile()`.
3. Apply the migration before shipping the new build, or the friends screens will show errors. Older builds keep working without it.

**Decision for you:** I let friends see private profiles, on the basis that accepting a request is consent. If you'd rather only accepted followers can, it's a one-line change in `fom_can_view`.

I also found an existing gap: any signed-in user can read the whole follows table, including who private accounts follow and who follows them. That's outside this task, so I queued it as a separate suggested task rather than changing it here.

## User (2026-11-05 07:23)

Do this task here: "Hide private accounts' follow lists"

## Claude (2026-11-05 07:24)

All pass, existing rules and friends tests included. To prove the new test actually detects the leak, I'll run it once without the new migration:

## Claude (2026-11-05 07:24)

Without the migration the test fails at the leak, and with it the test passes. Now the README, then commit and push.

## Claude (2026-11-05 07:24)

Follow rows are now private: only the follower and the followed account can read a row. The fix is pushed to `claude/friends` as a second commit after the friends work. Nothing has been applied to the live project.

**What changed:** a new migration, `supabase/migrations/20261107120000_private_follows.sql`, replaces the open `fom_follows_select` policy (`using (true)`) with one that only allows reading rows you're part of. Before this, any signed-in user could query the table directly and see who a private account follows, who follows it, and its pending requests.

**No app change needed:** the app only ever reads its own follow rows: your own follow status, and requests sent to you. Follower and following counts still appear on every profile because they come from `get_profile()`, which doesn't depend on this policy. Profiles show counts only, not lists of followers, so I didn't add follower-list functions. That's easy to add later in the same way friends lists work.

**Tests:** the new `supabase/tests/follows_privacy_test.sql` checks that:
- a stranger can't see a private account's followers or who someone follows;
- both sides still see their own rows;
- a private account can still accept requests and remove followers;
- the counts still work;
- logged-out users can't read the table at all.

All three test files pass (294 checks). I also ran the new test without the migration, and it fails at the leak.

**What you need to apply by hand** (also in the README):
1. Run the new file in the Supabase SQL Editor (or `supabase db push`) after the friends migration. It's safe to re-run, and no new app build is needed.
2. If you ever re-run `20261104120000_social_features.sql`, run this file again afterwards, because the older file puts the open policy back.

If you also started the suggested task as a separate session, that session will be doing the same work, so you can close it.

## User (2026-11-05 07:24)

Now do the second item in notes.txt

## Claude (2026-11-05 07:24)

Let me see what church admins already have.

## Claude (2026-11-05 07:24)

A basic "Manage church" screen exists already, reachable only from the church's page on the map. Let me check what else is there: reports UI, church photos, and how admins are detected.

## Claude (2026-11-05 07:26)

Now the tests for it:

## Claude (2026-11-05 07:26)

That's my test being wrong, not the schema: a direct insert into `church_admins` is refused outright, which is the stronger outcome. I'll assert the error, and drop a placeholder check I left in.

## Claude (2026-11-05 07:27)

An update with no matching policy just touches zero rows rather than erroring, so I'll check that nothing changed instead.

## Claude (2026-11-05 07:27)

First a helper module for the admin RPCs:

## Claude (2026-11-05 07:28)

Now the profile screen, cut down to just the form. It also loads the church itself when it isn't already in the app's list:

## Claude (2026-11-05 07:28)

Now the "Churches you manage" list and the per-church dashboard:

## Claude (2026-11-05 07:28)

Now the Members screen, covering admins, members and bans:

## Claude (2026-11-05 07:29)

Now the Reports screen:

## Claude (2026-11-05 07:30)

Now the entry points: a "Churches you manage" row in Settings (shown only to admins), and a clear message on the church page when a banned user tries to join.

## Claude (2026-11-05 07:30)

Typecheck is clean. Building the Android bundle to confirm the new nested routes resolve:

## Claude (2026-11-05 07:30)

Bundles fine. Now the README's church admin and reports sections.

## Claude (2026-11-05 07:31)

Both checks pass. Committing and pushing.

## Claude (2026-11-05 07:31)

The church admin area is built and pushed to `claude/friends` as a third commit after the friends and follow-privacy work. Nothing is applied to the live project and there's no PR. The database tests pass (374 checks across four test files), and the app typechecks and builds an Android bundle. I haven't used the screens against a real backend.

**What existed before:** one "Manage church" screen, reachable only from the church's page on the map. It edited the profile and could remove members, but a removed member could rejoin straight away, and reports could only be handled in the Supabase dashboard.

**The new admin area**
- **Getting in:** Settings shows "Manage your church" (or "Churches you manage" for admins of more than one) only to admins, with a badge for open reports. The existing button on the church page leads to the same place.
- **Dashboard:** each church gets one, with member, admin and open-report counts, a reminder to act on reports within 24 hours, and links to the sections below.
- **Church profile:** the existing form, moved onto its own screen. The name, address and photo come from the map listing, so they stay read-only.
- **Members:** search, make a member an admin, remove an admin's role or step down yourself, remove a member, and ban or unban. A church always keeps at least one admin. A banned person can't rejoin until an admin unbans them, and if they try to join they're told they can't.
- **Reports:** open or all reports about the church's posts and comments. Admins see what was reported and who wrote it, but not who reported it. From there they can view the post, delete the content, dismiss the report, or ban the author. Resolving a report also closes other open reports about the same content.

**Database:** everything lives in `supabase/migrations/20261108120000_church_admin_tools.sql`. Every admin action checks that the caller is an admin of that church. I also removed admins' ability to edit report rows directly: before, they could change any column, including the reason and the saved copy of the content. Reports now change only through the resolve action. `supabase/tests/church_admin_test.sql` checks that members and admins of other churches are refused, the last admin can't step down, admins can't be banned, banned users can't rejoin, and the reporter is never shown.

**Decisions for you:**
- **Promoting admins in the app:** admins can now make other members admins, so the dashboard is only needed for a church's first admin. Any admin can also remove another admin's role, so there's no owner who outranks the rest. If you'd rather keep admins dashboard-only, that's easy to remove.
- **Admins who aren't members:** admins added from the dashboard who never joined the church don't appear in the Members list, so they can't be managed in the app.
- **Account reports:** reports about user accounts aren't tied to a church, so they still have to be reviewed in the dashboard. The README says so.

**What you need to apply by hand** (also in the README):
1. Run `20261108120000_church_admin_tools.sql` in the Supabase SQL Editor (or `supabase db push`) after the earlier migrations. It's safe to re-run.
2. Ship a new build. Older builds' "Manage church" screen keeps working with the migration applied, so the order doesn't matter.

Both items in `notes.txt` are now done. I left the file as it is, so you can clear it yourself.

---

_Unsent draft left in the session's message box: "clear the done items from notes.txt"._
