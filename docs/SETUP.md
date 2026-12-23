# Setup — Forget Me Not

Get the app running locally. For the architecture and the release
checklist, see [ARCHITECTURE.md](ARCHITECTURE.md) and
[README.md](../README.md).

## Prerequisites

- **Node.js v20.19 or higher** (Expo SDK 58 requirement)
- **npm** (comes with Node; `package-lock.json` is committed)
- **Expo CLI** — used via `npx expo`, no global install needed
- For a real run: an Android emulator/device or iOS simulator/device, and
  an Expo account (`patron29` owns the EAS project)

The app uses a **dev client** (`expo-dev-client`) and background location,
so it does **not** run fully in Expo Go. Use a development build (below).

## Install

```bash
git clone https://github.com/patron29/forget-me-not.git
cd forget-me-not
npm install
```

## Environment setup

```bash
cp .env.example .env
```

Then fill in `.env` with real values. The variable names (never put real
values in a doc, a commit, or `.env.example`):

| Variable | What it is |
| --- | --- |
| `EXPO_PUBLIC_GOOGLE_PLACES_API_KEY` | Google Places API (New, v1) key |
| `EXPO_PUBLIC_GOOGLE_PLACES_WEB_API_KEY` | Optional, website only — a second Places key restricted by web address. Without it, place search is off on the web |
| `EXPO_PUBLIC_REVENUECAT_IOS_KEY` | RevenueCat iOS SDK key (`appl_…`) |
| `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` | RevenueCat Android SDK key (`goog_…`) |
| `EXPO_PUBLIC_ANDROID_CERT_SHA1` | Optional — only if the Places key uses an Android app restriction |

Notes:

- `.env` is gitignored. Never commit it, and never paste a real key into
  `.env.example` or `public/index.html` (which holds no key: location
  search reads its key from the environment).
- **Without the Places key**, location search does not work; the rest of
  the app (creating reminders with a manually picked location, history,
  settings) still runs.
- **Without the RevenueCat keys**, the paywall runs in demo mode and
  subscriptions cannot be purchased. That is the current expected state —
  no RevenueCat project exists yet.
- For EAS builds, set the same variables as EAS environment variables
  instead of relying on `.env`:

  ```bash
  eas env:create --environment production --name <NAME> --value <VALUE>
  ```

- The Google Places key must be restricted in Google Cloud Console: API
  restriction to "Places API (New)", application restriction to the iOS
  bundle id `com.forgetmenot.app` and the Android package name + release
  signing SHA-1, plus a daily quota cap. An earlier key is exposed in the
  repo's public git history — rotate it in the console before launch (an
  owner task; see [README.md](../README.md)).

## First run

```bash
npm start            # start the Metro dev server
```

Then build and install a development build (required for background
location and the native modules):

```bash
eas build --profile development --platform android   # or ios
```

or, with native toolchains installed locally:

```bash
npx expo run:android
npx expo run:ios
```

Other run targets:

```bash
npm run android      # expo start --android
npm run ios          # expo start --ios
npm run web          # web — limited: no geofencing or notifications
```

When the first reminder is saved the app explains why, then asks for location
(including background/"Always") and notifications. It asks for the microphone
when voice input is first used. Background location is the core
feature: on iOS choose "Always Allow"; on Android grant "Allow all the
time". If reminders never fire, check those permissions first (see
[README.md](../README.md) "Troubleshooting").

## Verify the setup

```bash
npm test             # Jest — 10 suites, 68 tests, must be fully green
npm run typecheck    # tsc --noEmit, must be clean
npx expo export      # static web export into dist/ (gitignored)
```

There is no lint script. ESLint is blocked upstream while the project
uses TypeScript 7.0.2 — see rule CS-20 in
[coding-standards.md](../.skills/rules/coding-standards.md).

## Troubleshooting

- **"Cannot run in Expo Go" / native module missing:** you need a
  development build, not Expo Go. See "First run" above.
- **Places search returns nothing:** check `EXPO_PUBLIC_GOOGLE_PLACES_API_KEY`
  is set in `.env` and the dev server was restarted after editing `.env`
  (`EXPO_PUBLIC_` vars are read at startup).
- **Reminders never trigger:** background location permission ("Always" /
  "Allow all the time") is the usual cause; also check battery
  optimization is not killing the app on Android.
- **Tests fail only in the full run, pass alone:** the `ThemeContext`
  suite has timed out once under parallel load. Re-run it alone
  (`npx jest __tests__/ThemeContext.test.js`) before assuming a real
  failure — but do not dismiss a repeat without looking.
- **Port already in use:** `npx expo start --port <port>`.
