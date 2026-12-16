# Fishers of Men

Expo (SDK 58, expo-router, NativeWind) church finder and church feed app in `client/`, backed by Supabase.
`README.md` covers setup, going live and moderating; this file is what isn't obvious from it.

## Layout

- `client/app/` routes (expo-router), `client/components/` UI, `client/supabase.ts` the one Supabase client.
- `supabase/migrations/` is the whole backend: tables, row-level security, triggers, storage policies. Access
  rules live in RLS and security-definer functions, not in the app, so permission changes go in a new migration.
- `supabase/functions/notify-moderator/` emails new reports and church claims; a database trigger calls it via
  pg_net with a shared secret (Vault `moderator_webhook_secret` must equal the function's `MODERATOR_WEBHOOK_SECRET`).
- `landing/` is the static pre-launch page (no build step). Signups go through the `join_waitlist` RPC into
  `public.waitlist`, which only the service role can read; `?ref=<channel>` on the URL is saved as `source`.
  It deploys to GitHub Pages (getfishersofmen.com) via `.github/workflows/landing.yml` when `landing/` changes.
- `scripts/import-churches.mjs` loads churches from OpenStreetMap (not Google Places: cost and caching terms).
  It never overwrites verified (claimed) churches.

## Running and checking

- `npm run db:start`, `npm start`, `npm run ios` from the repo root. Use `npm run ios`, not `npx expo run:ios`:
  Xcode 27 replaced Simulator.app with DeviceHub, which Expo doesn't handle yet. CocoaPods needs `LANG=en_US.UTF-8`.
- Type check: `cd client && npx tsc --noEmit`.
- Node 24 (`.nvmrc`; `nvm use`): Expo 58 and React Native 0.88 don't support Node 23.
- `master` and `app-store-readiness` point at the same commit; to change both, `git push --atomic origin master master:app-store-readiness`.
- Database tests: `npm run db:test` (pgTAP files in `supabase/tests/`, run against the local DB after `npm run db:reset`).
- Import `ThemeProvider`/`useIsFocused` from `expo-router`, not `@react-navigation/native` (expo-router 58 bundles
  its own copy).

## Environments

- `client/.env.local` (local Docker backend) overrides `client/.env` (hosted) during development. To point a dev
  build at the hosted project, start Metro with `EXPO_PUBLIC_SUPABASE_URL`/`EXPO_PUBLIC_SUPABASE_KEY` set in the
  shell; those win over both files. Store builds get the hosted values from `client/eas.json` (EAS doesn't upload
  gitignored `.env` files).
- Open: `20261215000000_audit_fixes.sql` is pushed but not yet applied to the hosted project (`supabase db push --db-url`, below); its pgTAP cases in `church_admin_test.sql` have not been run. Audit items left for a decision: report and claim inserts send an email each with no rate limit, posts and comments are readable by every signed-in user (the new-post copy says "members of your church"), and church admins can read `reports.reporter_id`.
- Hosted project ref: `akrqfgiijljdrcggnokg`. Email confirmation is off there; the default Supabase sender only
  reaches team addresses, so password-reset emails need custom SMTP before launch.
- Local function secrets go in `supabase/functions/.env` (gitignored). Never add `[edge_runtime.secrets]` to
  `supabase/config.toml`: `supabase secrets set` uploads that table to the hosted project and overwrites its secrets.
- Linked CLI database commands (`db push`, `db dump` with `--linked`) fail on the hosted project with
  `DbConfigLoginRoleStatusError` or `DbConfigLoginRoleMissingPrivilegedRoleError`, even after `supabase login`. Use the database password instead: `supabase db push --db-url
  "postgresql://postgres.<ref>:<url-encoded password>@aws-1-us-east-1.pooler.supabase.com:5432/postgres"`.
  Management API commands (`secrets set`, `functions deploy --use-api`, `config push`) work normally.
- Never print or commit the service role key, database password or Resend key. `backups/` holds hosted data dumps
  and is gitignored.

## Debugging moderator emails

- Each trigger call's result is in `net._http_response` (status and body). `401 Unauthorized` means the Vault and
  function secrets differ; compare them by sha256 fingerprint (`supabase secrets list` shows digests), never by value.
- `Email failed` (502) is Resend refusing: without a verified domain it only sends to the Resend account's own
  address, which is why `MODERATOR_EMAIL_TO` is fishersofmenapp@gmail.com.
- The function's own log lines (including Resend's error text) are in the Management API logs endpoint
  (`/v1/projects/<ref>/analytics/endpoints/logs`, table `logs`). Locally: `docker logs supabase_edge_runtime_FishersofMen`.
- End-to-end tests against the hosted project should create confirmed throwaway users with the admin API (no email
  sent), restore anything they edit, and delete the users afterwards.
