# Fishers of Men

Expo Router app (iOS, Android, web) for finding and joining churches, backed by Supabase. See README.md for features
and setup.

## Layout

- `client/`: the Expo app (SDK 54, Expo Router 6, React Native 0.81, NativeWind 4). Routes live in `client/app/`;
  protected screens are registered in `client/app/_layout.tsx` with `Stack.Protected`.
- `client/components/data/`: all Supabase reads and writes (profiles, social, churches, posts). Screens call these
  instead of `supabase` directly. `check()` in `profiles.ts` unwraps `{ data, error }` and throws on error.
- `client/components/ui/`: shared UI (Avatar, ScreenHeader, Button, Field, EmptyState, Segmented, ActionSheet,
  ReportSheet). Reuse these before adding new ones.
- `client/components/types.ts`: shared types for every table and view.
- `client/components/GlobalFunctions.ts`: toasts, uploads, `confirmAction` (works on web), `openDirections`,
  distance helpers.
- `supabase/migrations/`: SQL migrations. `supabase/tests/`: PGlite tests for them.
- `server/`: only `package.json` is tracked. The Render server (`fishers-of-men.onrender.com`, Backblaze upload
  endpoints) and `church_fetcher.js` are not in the repo.
- `docs/artifacts/cloud-session-add-friends.md`: transcript of the 2026-11-05 cloud session that built friends,
  private follows and church admin tools on branch `claude/friends`.

## Commands

```bash
cd client && npx expo start            # dev server (w = web)
cd client && npx expo export -p web    # web build check (add --clear after changing .env)
cd client && ../node_modules/.bin/tsc --noEmit   # type check (tsc comes from the root install)
cd supabase/tests && npm test          # run the migration twice + permission checks
```

Install client deps with `cd client && npm install`.

## Conventions

- Formatting: Prettier with print width 120, tab width 4, `trailing-comma: es5`. Files are checked out with CRLF
  (`core.autocrlf=true`); use the Edit tool rather than line-based scripts that assume LF.
- Styling: NativeWind classes with the Tailwind colors in `client/tailwind.config.js` (`primary1` background,
  `neutral11` cards, `primary4` accent).
- Platform-specific code uses `.web.tsx` files (e.g. `components/maps/ViewMap.web.tsx` uses Leaflet because
  `react-native-maps` doesn't build for web). `Alert.alert` has no buttons on web; use `confirmAction`.
- Don't await Supabase calls inside `onAuthStateChange` (it deadlocks the client).

## Database

- The original tables (`users`, `churches`, `posts`, `messages`) were created in the Supabase dashboard and have no
  migration; their types were inferred from client code. Write schema changes as new additive, idempotent
  migrations (`if not exists`, drop-and-recreate policies) and add checks to `supabase/tests/migration.test.mjs`.
- RLS is on for every table. Policies are named `fom: ...`. Privileged actions (joining churches, approving
  members, role changes, claim review, account deletion) go through `security definer` RPCs, revoked from `anon`.
- Platform admins live in `platform_admins`; church roles (`member`/`admin`/`owner`) in `church_members`.
- There's no `client/.env` in the repo (copy `client/.env.example`), so signed-in flows can't be tested locally
  without the user's keys.

## Pull requests

- No pull requests. I'm the only programmer here, so never open, offer or suggest a PR. When work is ready, commit it, and push when I say.
