# todo-voice-app (Forget Me Not) — agent skill

Working playbook for an agent opening the todo-voice-app repo.
There is no `AGENTS.md` or `CONTRIBUTING.md`; the closest equivalents are
`README.md` (overview + release checklist) and `CHAIN_MODE_SETUP.md`
(chain-mode setup). Read `README.md` first.

## What it is

**Forget Me Not** — a location-based reminder mobile app. Users create
reminders tied to places ("Buy milk" at the grocery store); the app
geofences in the background and fires a local notification on arrival.
Extras: voice input, text-to-speech, chain/franchise mode (trigger at ANY
branch of a business, premium), multi-location reminders (premium),
history, location groups, theming, and RevenueCat subscriptions.

Repo: `https://github.com/patron29/forget-me-not.git` (origin `main`),
HEAD `6880c1e` as of the Dec 12, 2026 inspection. Local checkout:
`/Users/npatron/projects/todo-voice-app`. Note the folder name
(`todo-voice-app`) differs from the repo/app name (`forget-me-not` /
"Forget Me Not") — the `forget-me-not/` paths in `README.md`'s project
structure are stale; the real tree is below.

## Stack

- Expo SDK 54 + React Native 0.81.5 + React 19.1.0, new architecture on.
- Language: mostly TypeScript (`.ts`/`.tsx` under `src/`), but the root
  `App.js` entry is still plain JS. Shared types in `src/types.ts`.
- Navigation: React Navigation 7 (bottom tabs nested under a native stack).
- Location/geofencing: `expo-location` + `expo-task-manager` background
  task (`background-location-task`); notifications via `expo-notifications`.
- Places: Google Places API (New, v1) via `src/services/placesService.ts`.
- Billing: RevenueCat (`react-native-purchases`): products
  `premium_monthly` / `premium_yearly`, entitlement `premium`.
- Storage: AsyncStorage only (`reminders` key + subscription status key);
  no backend, no database.
- Styling: NativeWind 4 + Tailwind 3. UI: `expo-speech`,
  `expo-speech-recognition`, voice input, calendars, datetime picker.
- Tests: Jest 29 via `jest-expo` preset + Testing Library; 8 suites in
  `__tests__/`. Typecheck: `tsc --noEmit`.
- Builds: EAS (`eas.json`: development / preview / production profiles;
  production auto-increments Android `versionCode`).

## Exact commands

From `package.json` scripts (verified in the manifest, not run here):

```bash
npm install          # install (README uses this; repo has package-lock.json)
npm start            # Expo dev server
npm run ios          # open iOS simulator
npm run android      # open Android emulator
npm run web          # web build (location/notifications limited)
npm test             # Jest suite (8 files in __tests__/)
npm run test:watch   # Jest watch mode
npm run test:coverage# Jest with coverage
npm run typecheck    # tsc --noEmit
```

Release commands below are documented in `README.md`, not verified here:

```bash
eas env:create --environment production --name <NAME> --value <VALUE>
eas build --profile production --platform all
eas submit --platform android   # uses ./google-service-account.json (gitignored)
eas submit --platform ios
```

There is no lint script. Never invent one.

## Where things live

```text
App.js                    # root: ErrorBoundary > SafeArea > Theme > Subscription > Reminder providers; tab+stack nav
index.js                  # Expo entry (registerRootComponent)
src/types.ts              # Reminder, LocationData, ThemeMode, SubscriptionStatus — read first
src/navigation.ts         # RootStackParamList (Main/Paywall/Terms/Privacy)
src/utils/ReminderContext.tsx      # global reminder state, permissions, geofencing start/stop, proximity checks
src/utils/geofencing.ts            # pure helpers: Haversine, isWithinRadius, canTrigger (15-min throttle), parseStoredReminders
src/utils/SubscriptionContext.tsx  # RevenueCat wiring, FREE_TIER_LIMITS (5 reminders, no chain/multi)
src/utils/ThemeContext.tsx         # light/dark/system theme
src/services/placesService.ts      # Places v1 client: autocomplete, text search, chain proximity, POPULAR_CHAINS fallback
src/screens/              # ReminderList, ReminderHistory, Locations, Settings, Paywall, Terms, Privacy
src/components/           # ReminderItem, LocationPicker, VoiceInput, BusinessSearch, PremiumBadge, ErrorBoundary, ui/
src/test-utils.tsx        # test helpers
__tests__/                # 8 Jest suites (geofencing, placesService, contexts, components)
app.json                  # Expo config: bundle id com.forgetmenot.app, location plugins, Android permissions
eas.json                  # EAS build/submit profiles
.env.example              # EXPO_PUBLIC_GOOGLE_PLACES_API_KEY, EXPO_PUBLIC_REVENUECAT_{IOS,ANDROID}_KEY, EXPO_PUBLIC_ANDROID_CERT_SHA1
README.md                 # overview + Production Release Checklist (human steps)
CHAIN_MODE_SETUP.md       # chain-mode setup notes
PRIVACY_POLICY.md         # must be hosted at a public URL before store submission
STORE_ASSETS_GUIDE.md / QA_TESTING_REPORT.md  # store + QA notes
```

Key behaviors to know: `ReminderContext` serializes geofencing start/stop,
reconciles with the OS on restart, stops tracking when no active reminders
remain, blocks persistence if the initial load fails, and merges background
trigger metadata on foreground. Throttled reminders are skipped BEFORE the
billable chain-Places check. `EXPO_PUBLIC_*` keys ship in the client
bundle — the Places key must be app-restricted in Google Cloud Console.

## Bootstrap (agent run steps)

1. Read `README.md`, then `src/types.ts`, `App.js`, and
   `src/utils/ReminderContext.tsx` — that is the whole mental model.
2. Copy `.env.example` to `.env` for local dev (gitignored; never commit
   real keys). Without keys the app still runs: Places falls back to
   bundled `POPULAR_CHAINS` matching and RevenueCat runs in demo mode.
3. Start with `npm start` and open in Expo Go, a simulator, or a dev
   client. Expect location permission prompts to behave as "denied" in
   Expo Go (generic Info.plist) — the app handles that path deliberately.
4. Before calling a change done: run `npm test` and `npm run typecheck`
   (both exist in `package.json`). There is no lint gate.
5. Do not run `eas build` / `eas submit` unasked — they need human-owned
   accounts, secrets, and store listings (see the README checklist).

## Buff up (concrete agentic improvements from inspection)

- **Finish the JS→TS migration at the root:** `App.js` is still JS while
  `src/` is TS. Convert it to `App.tsx` and type the tab navigator; the
  `RootStackParamList` in `src/navigation.ts` is the starting point.
- **Add a lint gate:** there is no ESLint config or lint script while the
  codebase is large enough to need one. Add `eslint` + `eslint.config.js`
  and an `npm run lint` script (Expo's flat-config preset fits).
- **Fix the stale README project structure:** it shows `forget-me-not/`
  with `src/components/*.js` and `src/screens/*.js`, but the tree is
  `src/{components,screens,services,utils}/*.tsx|ts` plus `__tests__/`.
  Rewrite that block from the real tree.
- **Deduplicate Haversine:** `calculateDistance` exists in both
  `src/utils/geofencing.ts` (NaN-safe) and `src/services/placesService.ts`
  (private copy). Export the geofencing one and reuse it in the service.
- **Cover the merge logic with tests:** `refreshFromStorage`'s merge and
  `checkProximity`'s throttle-then-chain ordering are the riskiest
  untested paths; add Jest cases using the existing `src/test-utils.tsx`.
- **Move `IOS_APP_STORE_ID` and `SUPPORT_EMAIL` to config:** they are
  hard-coded in `src/screens/SettingsScreen.tsx` per the README; hoist
  them to `app.json` `extra` or env so releases don't need code edits.
- **Supply the Android notification icon:** `expo-notifications` still
  uses the full-color icon; add a white-on-transparent ~96x96 PNG and
  point the plugin `icon` at it (README flags this as a launch blocker).

## What NOT to do

- Never commit secrets or real `.env` values. An earlier Places key was
  committed to history (`public/index.html`, removed in `cf404ff`) — treat
  it as public; rotate, don't reuse.
- Do not run `eas build` / `eas submit`, and do not push to GitHub,
  unless explicitly asked.
- Do not weaken the permission/background-location flows; store review
  depends on them (see the README release checklist).
