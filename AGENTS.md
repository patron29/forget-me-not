# AGENTS.md — Forget Me Not

How to work in this codebase. Read this before changing anything.

## What this is

Forget Me Not is a location-based reminder app: set a reminder tied to a place
("Buy milk" at the grocery store) and get notified when you arrive there.
Local storage only — no backend, no sync, no user accounts.

- Repo: `patron29/forget-me-not` (public), default branch `main`
- Live status: **not in the app stores yet**. Deploy path is EAS Build/Submit.
  No EAS iOS build has ever been run and there is no App Store Connect record
  yet. See [README.md](README.md) ("Production Release Checklist") for the
  remaining launch steps.
- Privacy policy is live at
  https://muse.ai/s/forget-me-not-privacy-policy-xcxh6xk1vbijxcg/5tXKm0chDeBsFEDN6O9G1y5ihqeFIz-PV9auPT5_Ftw
  (in-app copy: [PRIVACY_POLICY.md](PRIVACY_POLICY.md)).

## Stack

- React Native 0.88.1 + Expo SDK 58 (`expo` 58.1.1), React 19.3.1
- React Navigation 7 (bottom tabs + native stack)
- NativeWind 4.2.7 + Tailwind CSS 3.4.19 (`global.css`, `tailwind.config.js`)
- TypeScript 7.0.2 for `src/` (`.tsx`/`.ts`); JavaScript for tests and `App.js`
- AsyncStorage for all persistence; no database
- Jest 30 + jest-expo preset; 10 suites, 68 tests
- Package manager: npm (`package-lock.json` is committed)

## Entry points and layout

- `index.js` — `registerRootComponent(App)`
- `App.js` — `NavigationContainer`; tabs Reminders / History / Locations /
  Settings; stack screens Paywall, Terms, Privacy
- `src/screens/` — one file per screen (ReminderList, ReminderHistory,
  Locations, Settings, Paywall, Terms, Privacy)
- `src/components/` — ReminderItem, LocationPicker, BusinessSearch,
  VoiceInput, PremiumBadge, ErrorBoundary, plus `ui/` shared primitives
- `src/services/placesService.ts` — Google Places API (New, v1) client
  (`autocompleteSearch`, `getPlaceDetailsNew`)
- `src/utils/` — `ReminderContext.tsx` (global reminder state + geofencing),
  `SubscriptionContext.tsx` (RevenueCat state), `ThemeContext.tsx`
  (light/dark theme + design tokens), `geofencing.ts` (distance/throttle
  helpers)
- `src/types.ts`, `src/navigation.ts` (root stack param list),
  `src/test-utils.tsx`
- `__tests__/` — 10 Jest suites, one per major module
- Config: `app.json` (bundle ids `com.forgetmenot.app` iOS + Android,
  permissions incl. background location and `RECORD_AUDIO`, EAS project id
  `fcef49a9-0d48-46fd-882a-213e95f716fe`), `eas.json` (development / preview /
  production profiles), `babel.config.js`, `metro.config.js`,
  `tsconfig.json`, `.env.example`

## Commands

```bash
npm install          # install dependencies
npm start            # expo start (dev server)
npm run android      # run on Android emulator/device
npm run ios          # run on iOS simulator
npm run web          # web (limited: no geofencing/notifications)
npm test             # Jest — 10 suites, 68 tests
npm run test:watch   # Jest in watch mode
npm run test:coverage
npm run typecheck    # tsc --noEmit
npx expo export      # static web export into dist/ (gitignored)
```

There is **no lint setup**. ESLint + `eslint-config-expo` cannot run while the
project uses TypeScript 7.0.2: `@typescript-eslint` has no support for the TS 7
native compiler yet (it crashes in `ts-api-utils` at startup). Do not retry
adding lint until `@typescript-eslint` supports TS 7, or the project pins
TypeScript back to 5.9 — that is a maintainer decision, not a drive-by fix.

The app uses a dev client (`expo-dev-client`) and background location, so it
does **not** run fully in Expo Go. Use a development build
(`eas build --profile development` or `npx expo run:android` /
`npx expo run:ios` with native toolchains installed).

## Environment variables (names only — never values)

Defined in [.env.example](.env.example). Real values go in gitignored `.env`
locally and as EAS environment variables
(`eas env:create --environment production --name <NAME> --value <VALUE>`).

- `EXPO_PUBLIC_GOOGLE_PLACES_API_KEY` — Google Places API (New, v1)
- `EXPO_PUBLIC_GOOGLE_PLACES_WEB_API_KEY` — optional, website only: a second
  key restricted by web address. Without it, place search is off on the web
- `EXPO_PUBLIC_REVENUECAT_IOS_KEY` — RevenueCat iOS SDK key
- `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` — RevenueCat Android SDK key
- `EXPO_PUBLIC_ANDROID_CERT_SHA1` — optional, only if the Places key uses an
  Android app restriction

`EXPO_PUBLIC_` vars are embedded in the client bundle and are readable by
anyone with the app — restrict the Places key in Google Cloud Console (API
restriction to "Places API (New)", application restriction to the bundle id /
package name + release signing SHA-1) and set a daily quota cap.

## Deployment

```bash
eas build --profile production --platform all
eas submit --platform android   # uses ./google-service-account.json (gitignored; not in repo)
eas submit --platform ios       # prompts for Apple credentials on first run
```

- Production builds auto-increment the Android `versionCode`; bump the
  user-facing `version` in `app.json` manually per release.
- `eas.json` `submit.production` only configures Android today; iOS submit
  has no saved config and will prompt interactively.
- No EAS iOS build has ever been run; no App Store Connect record exists yet.
- Google Play still needs the background-location declaration (with a short
  video of the reminder flow) and the Data Safety form — see
  [README.md](README.md).

## Known state — do not "fix" these without asking

- **RevenueCat paywall runs in demo mode.** No RevenueCat project exists yet,
  so no SDK keys are set and subscriptions cannot sell. The paywall code
  expects products `premium_monthly` / `premium_yearly` and an entitlement
  named `premium` (see `src/utils/SubscriptionContext.tsx`). Creating the
  project and wiring keys is a maintainer task — do not change the paywall
  code to work around demo mode.
- **A Google Places API key is exposed in public git history** (it was in
  `public/index.html`, removed in commit `cf404ff`, but history is still
  public). It must be rotated/restricted by the repo owner in Google Cloud
  Console. Do not touch git history, do not "clean" it, do not commit a
  replacement key.
- `public/index.html` still contains the placeholder
  `YOUR_GOOGLE_MAPS_API_KEY` in the Maps JS script tag. That is intentional —
  never put a real key there.
- Two TODOs in `src/screens/SettingsScreen.tsx` are waiting on the live
  store listing: `IOS_APP_STORE_ID` (empty until the App Store listing
  exists) and the support address `support@forgetmenot.app` (unverified).
- `ThemeContext` has one known flaky test: it timed out once under full-suite
  parallel load and passes when run alone. A future red run in that suite
  should be investigated, not assumed flaky.
- CI (`.github/workflows/ci.yml`) runs typecheck, tests and the web export on
  every PR. It needs no keys.

## Conventions

- TypeScript for `src/` components/screens/services; JS for tests and `App.js`.
- State lives in context providers (`ReminderContext`, `SubscriptionContext`,
  `ThemeContext`); geofencing logic in `src/utils/geofencing.ts`; the Places
  API client in `src/services/placesService.ts`.
- Styling via NativeWind/Tailwind classes, not inline styles, where a
  utility exists.
- Tests: Jest + `@testing-library/react-native`. Add or update a test with
  any behavior change; keep the suite green (`npm test`, 68 tests) and the
  typecheck clean (`npm run typecheck`) before submitting.
- Chain/franchise mode exists (`isChain` on `LocationData`, chain search in
  `placesService.ts`). See [CHAIN_MODE_SETUP.md](CHAIN_MODE_SETUP.md).

## Rules

1. **Change only the files the task needs.** Do not refactor, reformat, or
   "improve" unrelated code.
2. **Never commit secrets.** No API keys, SDK keys, tokens, service-account
   JSON, or populated `.env` files — ever. `.env` and
   `google-service-account.json` are gitignored; keep it that way.
3. **Never push to GitHub** unless the task explicitly says so.
4. Verify with `npm test` and `npm run typecheck` before calling work done.
5. If a change needs a store listing, an account, or a console action only
   the owner can do (key rotation, RevenueCat project, Play declaration),
   write it up as a next step instead of working around it in code.

## Git sync — read before pulling

Local may be ahead/behind `origin/main` with an **empty diff** (a web-flow
duplicate commit: same message, same tree, different hash). A plain
`git pull` would create a junk merge commit. Safe path: commit local work
first, then `git fetch && git rebase origin/main`. Never `git reset --hard`
while uncommitted changes exist.
