# Forget Me Not — agent playbook

Use this skill when working in the `patron29/forget-me-not` repo (local
checkout `~/workspace/forget-me-not/`). It is the working playbook for an
agent opening this project cold. The repo's own
[AGENTS.md](../../../AGENTS.md) is the authority; this skill summarizes it
with the extra context an agent needs.

## What it is

Location-based reminder app: a reminder tied to a place ("Buy milk" at the
grocery store) fires a local notification when the user arrives there.
**Local storage only — no backend, no sync, no accounts.** Not in the app
stores yet; deploy path is EAS Build/Submit. Privacy policy is live; the
release checklist in [README.md](../../../README.md) lists what is still open.

## Stack (verified in package.json / app.json)

- React Native 0.88.1 + Expo SDK 58 (`expo` 58.1.1), React 19.3.1, new
  architecture enabled
- React Navigation 7 (bottom tabs + native stack)
- NativeWind 4.2.7 + Tailwind 3.4.19
- TypeScript 7.0.2 for `src/` (`.tsx`/`.ts`); JavaScript for tests and `App.js`
- AsyncStorage 3.1.1 — the only persistence
- `expo-location` + `expo-task-manager` (background geofencing),
  `expo-notifications`, `expo-speech`, `expo-speech-recognition`
- RevenueCat (`react-native-purchases` 12.1.0) — **demo mode, no project/keys**
- Google Places API (New, v1) via direct HTTPS calls
- Jest 30 + jest-expo preset; 10 suites, 68 tests
- npm only; `package-lock.json` committed

## Where things live

- `index.js` → `registerRootComponent(App)`; `App.js` → tabs Reminders /
  History / Locations / Settings + stack Paywall, Terms, Privacy
- `src/screens/` — one file per screen
- `src/components/` — ReminderItem, LocationPicker, BusinessSearch,
  VoiceInput, PremiumBadge, ErrorBoundary, `ui/` shared primitives
- `src/services/placesService.ts` — Places client (`autocompleteSearch`,
  `getPlaceDetailsNew`; text search powers chain mode)
- `src/utils/ReminderContext.tsx` — reminder state + geofencing lifecycle
  (serialized start/stop, `startLocationUpdatesAsync` + `TaskManager.defineTask`)
- `src/utils/geofencing.ts` — pure helpers: Haversine distance,
  `isWithinRadius`, 15-min re-trigger throttle, default radius 100 m
- `src/utils/SubscriptionContext.tsx` — RevenueCat state; products
  `premium_monthly` / `premium_yearly`, entitlement `premium`
- `src/utils/ThemeContext.tsx` — light/dark tokens
- `src/types.ts`, `src/navigation.ts`, `src/test-utils.tsx`
- `__tests__/` — 8 suites; `app.json` (bundle ids `com.forgetmenot.app`,
  EAS project id `fcef49a9-0d48-46fd-882a-213e95f716fe`); `eas.json`
  (development / preview / production profiles)

## Exact commands

```bash
npm install
npm start                 # expo start
npm run android | ios | web
npm test                  # Jest — 10 suites, 68 tests, must be green
npm run test:watch
npm run test:coverage
npm run typecheck         # tsc --noEmit, must be clean
npx expo export           # static web export into dist/ (gitignored)
eas build --profile production --platform all
eas submit --platform android   # uses ./google-service-account.json (gitignored)
eas submit --platform ios       # prompts for Apple credentials on first run
```

**No lint exists.** Do not add ESLint: `@typescript-eslint` has no support
for the TypeScript 7 native compiler yet and crashes at startup. That is an
upstream block, not a config problem — retrying it wastes a cycle.

**Do not run in Expo Go.** The app needs a dev client (background location
+ native modules). Use `eas build --profile development` or
`npx expo run:android` / `npx expo run:ios`.

## Env vars (names only — never values)

From `.env.example`: `EXPO_PUBLIC_GOOGLE_PLACES_API_KEY`,
`EXPO_PUBLIC_REVENUECAT_IOS_KEY`, `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`,
`EXPO_PUBLIC_ANDROID_CERT_SHA1` (optional, Android app restriction only).
Real values live in gitignored `.env` locally and in EAS env vars
(`eas env:create --environment production --name <NAME> --value <VALUE>`).
`EXPO_PUBLIC_` vars are embedded in the client bundle — the Places key
must be restricted in Google Cloud Console.

## Conventions

- TypeScript in `src/`, JS for tests and `App.js`.
- State in context providers; Places calls only in `placesService.ts`;
  geofencing helpers only in `geofencing.ts`.
- NativeWind/Tailwind classes over inline styles where a utility exists.
- Add or update a Jest test with any behavior change; verify with
  `npm test` + `npm run typecheck` before calling work done.
- Chain/franchise mode exists (`isChain` on `LocationData`, chain search
  in `placesService.ts`) — see [CHAIN_MODE_SETUP.md](../../../CHAIN_MODE_SETUP.md).

## Common tasks

- **Fix a bug / add a feature:** find the screen/component/context above,
  change only the files the task needs, add or update the matching test in
  `__tests__/`, run `npm test` and `npm run typecheck`.
- **Places search issue:** check `placesService.ts` endpoints and the
  `EXPO_PUBLIC_GOOGLE_PLACES_API_KEY` in `.env` (dev server must restart
  after `.env` changes). Never paste a real key anywhere.
- **Geofencing / notification issue:** check `ReminderContext.tsx`
  lifecycle + `geofencing.ts` throttle (15 min) and radius; permissions
  (background location "Always") are the usual real-world cause.
- **Paywall issue:** it is demo mode by design — no RevenueCat project
  exists. Do not rework it; creating the project is an owner task.
- **Release work:** follow the checklist in
  [README.md](../../../README.md). Production builds auto-increment the
  Android `versionCode`; bump `version` in `app.json` manually per release.
- **Docs change:** update the matching doc in the same change —
  [AGENTS.md](../../../AGENTS.md), [docs/SETUP.md](../../../docs/SETUP.md),
  [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md), or
  [README.md](../../../README.md). Link only to files that exist.

## What NOT to do

- Never commit secrets: no API/SDK keys, tokens, service-account JSON, or
  populated `.env`. `.env` and `google-service-account.json` are
  gitignored — keep it that way.
- Never push to GitHub unless the task explicitly says so.
- Never rewrite git history: a Places key is exposed in public history
  (removed in `cf404ff`); rotation happens in Google Cloud Console by the
  owner, not by history surgery.
- Never put a real key in `public/index.html` — the
  `YOUR_GOOGLE_MAPS_API_KEY` placeholder is intentional.
- Never "fix" demo mode, the empty `IOS_APP_STORE_ID` in SettingsScreen,
  or the unverified `support@forgetmenot.app` in code — those wait on the
  store listing / owner actions.
- Never change files the task does not need. No drive-by refactors.
- Never run a plain `git pull` if local is ahead/behind `origin/main`
  with an empty diff (web-flow duplicate commit): commit first, then
  `git fetch && git rebase origin/main`. Never `git reset --hard` with
  uncommitted changes.

## Known quirks

- `ThemeContext > exposes design tokens` timed out once under full-suite
  parallel load; passes alone. Investigate a repeat, don't assume flaky.
- CI (`.github/workflows/ci.yml`) runs typecheck, tests and the web export.
- `LocationPicker` (732 lines) and `BusinessSearch` (258) both do Places
  search for different flows — merging them is a refactor, out of scope.
- `public/index.html` placeholder key, SettingsScreen TODOs (App Store ID,
  support email) are intentionally left as-is.
