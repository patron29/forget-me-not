# Architecture: Forget Me Not

## What it is

A location-based reminder app (React Native + Expo). A user creates a
reminder tied to a place ("Buy milk" at the grocery store); the app watches
the device location in the background and fires a local notification when
the user enters the reminder's radius. All data is stored locally on the
device. There is no backend, no sync, and no user account.

## Stack

| Layer | Choice |
| --- | --- |
| Language | TypeScript 7.0.2 (`src/`, `.tsx`/`.ts`); JavaScript for tests and `App.js` |
| Framework | React Native 0.88.1 + Expo SDK 58 (`expo` 58.1.1), React 19.3.1, new architecture enabled |
| Navigation | React Navigation 7: bottom tabs + native stack |
| Styling | NativeWind 4.2.7 + Tailwind CSS 3.4.19 (`global.css`) |
| Storage | AsyncStorage 3.1.1 (local only) |
| Location | `expo-location` 58 + `expo-task-manager` (background updates) |
| Notifications | `expo-notifications` 58 |
| Voice | `expo-speech` (text-to-speech) + `expo-speech-recognition` (voice input) |
| Payments | RevenueCat via `react-native-purchases` 12.1.0, **demo mode, no project/keys yet** |
| Places search | Google Places API (New, v1), direct HTTPS calls |
| Tests | Jest 30 + jest-expo preset, `@testing-library/react-native` 12.9 |
| Build/submit | EAS Build / EAS Submit (`eas.json`) |

## Folder layout

```
index.js                  registerRootComponent(App)
App.js                    NavigationContainer: tabs + stack, web addresses
src/
  screens/                ReminderList, ReminderHistory, Locations, Settings,
                          Paywall, Terms, Privacy (one file per screen)
  components/             ReminderItem, LocationPicker, DialogHost,
                          VoiceInput, PremiumBadge, ErrorBoundary,
                          ui/ (shared themed primitives)
  services/
    placesService.ts      Google Places API (New, v1) client
  utils/
    ReminderContext.tsx   global reminder state + geofencing lifecycle
    SubscriptionContext.tsx  RevenueCat subscription state
    ThemeContext.tsx      light/dark theme + design tokens
    geofencing.ts         pure helpers: distance, radius, throttle, parsing
  types.ts                shared domain types (Reminder, LocationData, …)
  navigation.ts           root stack param list
  test-utils.tsx          test render helpers
__tests__/                10 Jest suites, 68 tests
assets/                   icons, splash, notification icon
app.json                  Expo config (bundle ids, permissions, EAS project)
eas.json                  EAS build/submit profiles
```

## Data flow

### Reminders

1. The user creates a reminder in `ReminderListScreen` (text or voice via
   `VoiceInput`) and picks a place with `LocationPicker`, which searches
   places through `placesService.ts`.
2. `ReminderContext` holds all reminders in React state and persists them
   to AsyncStorage on every change. On launch it loads the stored reminders.
3. Each reminder has a location (latitude/longitude), a radius (fixed
   at 100 m), and a trigger count.

### Geofencing (the core loop)

1. `ReminderContext` starts background location updates once, for all
   active reminders, via
   `Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, …)`. Start/stop
   operations are serialized through a promise queue so rapid state changes
   cannot interleave. Tracking stops once nothing needs geofencing.
2. `TaskManager.defineTask` receives location updates in the background
   (even when the app is closed) and hands them to the reminder check.
3. `src/utils/geofencing.ts` does the pure math: `calculateDistance`
   (Haversine, metres), `isWithinRadius`, and `canTrigger`, which enforces
   a 15-minute re-trigger throttle (`TRIGGER_THROTTLE_MS`) so a reminder
   does not fire repeatedly while the user stays inside the radius.
4. When a reminder triggers, `expo-notifications` fires a local
   notification and the reminder's trigger count increments. Completing a
   reminder moves it to history (`ReminderHistoryScreen`).

Permissions required: foreground location, background location
(`ACCESS_BACKGROUND_LOCATION`), notifications, microphone (voice input).
Android also declares `FOREGROUND_SERVICE_LOCATION` and
`RECEIVE_BOOT_COMPLETED`; iOS declares the `location` background mode.
Background location is the hardest store-review risk. See
[README.md](../README.md) ("Production Release Checklist").

### Places search

`src/services/placesService.ts` calls the Google Places API (New, v1)
directly over HTTPS:

- `autocompleteSearch` → `POST https://places.googleapis.com/v1/places:autocomplete`
- `getPlaceDetailsNew` → `GET https://places.googleapis.com/v1/places/{id}`
- Text search (`places:searchText`) powers chain/franchise search. See
  [CHAIN_MODE_SETUP.md](../CHAIN_MODE_SETUP.md). A location can be marked
  `isChain` (`LocationData.isChain` in `src/types.ts`).

The API key comes from `EXPO_PUBLIC_GOOGLE_PLACES_API_KEY`. `EXPO_PUBLIC_`
vars are embedded in the client bundle, so the key must be restricted in
Google Cloud Console (Places API only + app identifiers). See
[SETUP.md](SETUP.md).

### Subscriptions (demo mode)

`SubscriptionContext` wraps `react-native-purchases`:

- Product ids: `premium_monthly`, `premium_yearly` (exported as
  `PRODUCT_IDS`); entitlement id: `premium` (`ENTITLEMENT_ID`).
- SDK keys come from `EXPO_PUBLIC_REVENUECAT_IOS_KEY` /
  `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`.
- **No RevenueCat project exists yet, so both keys are empty and the
  paywall runs in demo mode. No purchases are possible.** The paywall UI
  (`PaywallScreen`) is built; creating the project and setting the keys
  (local `.env` + EAS env vars) is an owner task. Do not rework the paywall
  to fake subscriptions.

### Theming

`ThemeContext` provides light/dark tokens and a `useTheme` hook. Shared
primitives in `src/components/ui/` (Card, buttons, …) consume the tokens;
screens and components style with NativeWind/Tailwind classes, and take every
colour from the tokens. `Animated.View` ignores `className`.

`DialogHost` shows `Alert.alert` in the browser, where react-native-web does
nothing with it. Phones keep the system dialogs.

## External services

| Service | Used for | State |
| --- | --- | --- |
| Google Places API (New, v1) | Business/location search | Live, but the key in git history is exposed and must be rotated by the owner |
| RevenueCat | Premium subscriptions | Demo mode, no project yet |
| Expo / EAS | Dev client, builds, submit | Project id `fcef49a9-0d48-46fd-882a-213e95f716fe` (`app.json`) |
| Apple App Store / Google Play | Distribution | Not listed yet; no EAS iOS build run, no App Store Connect record |

## Deployment target

The phone app uses EAS Build/Submit only. No local native builds in CI, no
backend to deploy. The web version (no geofencing or notifications) is at
https://todo-voice-app-eight.vercel.app: Vercel builds it with `vercel.json`
from `main`, and makes a preview for each pull request.

- `eas.json` profiles: `development` (dev client, internal),
  `preview` (internal APK), `production` (app-bundle, auto-increment
  Android `versionCode`).
- Submit: `eas submit --platform android` uses
  `./google-service-account.json` (gitignored, not in the repo);
  `eas submit --platform ios` prompts for Apple credentials on first run
  and has no saved submit config in `eas.json`.
- The user-facing `version` in `app.json` is bumped manually per release.

## Testing

- Jest (jest-expo preset), 10 suites / 68 tests in `__tests__/`, one suite
  per major module. `npm test`, `npm run test:watch`,
  `npm run test:coverage`.
- `npm run typecheck` (`tsc --noEmit`): keep clean.
- There is **no lint setup**: ESLint + `eslint-config-expo` cannot run
  while the project uses TypeScript 7.0.2 (`@typescript-eslint` has no TS 7
  support yet, and crashes at startup).
- Known flake: the `ThemeContext > exposes design tokens` test timed out
  once under full-suite parallel load and passes alone. Investigate a
  future red run there rather than assuming it is flaky.
- CI runs typecheck, tests and the web export. No EAS build or real-device run has been done from this checkout
  in the current pass. Verify on a device/emulator before release.
