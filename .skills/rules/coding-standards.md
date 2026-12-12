# Coding standards — todo-voice-app (Forget Me Not)

Always-on rules for every change. Each rule traces to a real repo file.

## Language and strictness

- TypeScript under `src/` (`.ts`/`.tsx`); the root `App.js` entry is
  still plain JS. Shared types live in `src/types.ts` — read first.
- Strictness: `tsconfig.json` sets `strict: true`, `allowJs: true`,
  `jsx: react-jsx`, `moduleResolution: bundler`, `noEmit: true`, and
  extends `expo/tsconfig.base`. Keep new code strictly typed; do not
  weaken compiler options.
- Type gate: `npm run typecheck` (`tsc --noEmit`). Must report zero errors.
- There is no lint script and no ESLint config. Never invent one.
- Change only the files the task needs. No re-architecting, renames, or
  migrations as a side effect.

## Imports and module layout

- Import alias `@/*` maps to `./src/*` (file: `tsconfig.json` `paths`).
- Where new modules go:
  - `src/screens/` — ReminderList, ReminderHistory, Locations, Settings,
    Paywall, Terms, Privacy screens.
  - `src/components/` — ReminderItem, LocationPicker, VoiceInput,
    BusinessSearch, PremiumBadge, ErrorBoundary, plus `ui/`.
  - `src/services/` — external clients (`placesService.ts`).
  - `src/utils/` — contexts and pure helpers (`ReminderContext.tsx`,
    `SubscriptionContext.tsx`, `ThemeContext.tsx`, `geofencing.ts`).
  - `src/navigation.ts` — `RootStackParamList` (Main/Paywall/Terms/Privacy).
- Client boundary: this is a client-only app (no backend). Everything in
  the bundle ships to the device — `EXPO_PUBLIC_*` keys included. Keep
  secrets out of the bundle (see security-rules).

## Domain conventions

- **Distance:** Haversine in meters; pure helpers in
  `src/utils/geofencing.ts` (`isWithinRadius`, NaN-safe
  `calculateDistance`). Note `placesService.ts` carries a private
  duplicate — do not add a third copy; reuse the geofencing export.
- **Trigger throttle:** `canTrigger` enforces a 15-minute throttle per
  reminder. Throttled reminders are skipped BEFORE the billable
  chain-Places check in `checkProximity` — keep that ordering.
- **Reminder state:** `src/utils/ReminderContext.tsx` owns global state,
  permissions, and geofencing start/stop. It serializes start/stop,
  reconciles with the OS on restart, stops tracking when no active
  reminders remain, blocks persistence if the initial load fails, and
  merges background trigger metadata on foreground. Preserve all of these.
- **Billing:** RevenueCat via `react-native-purchases`; products
  `premium_monthly` / `premium_yearly`, entitlement `premium`.
  `FREE_TIER_LIMITS` in `src/utils/SubscriptionContext.tsx`: 5 reminders,
  no chain mode, no multi-location. Without keys the paywall runs in demo
  mode. Do not weaken the permission/background-location flows; store
  review depends on them (see the README release checklist).
- **Storage:** AsyncStorage only (`reminders` key + subscription status
  key); parse defensively with `parseStoredReminders`. No backend, no
  database.
- **Logging:** `babel-plugin-transform-remove-console` is a devDependency
  for stripping console calls; never log secrets, tokens, or full PII.
  Crashes are currently only visible in local device logs (README
  suggests adding `@sentry/react-native` before launch).
- **Styling:** NativeWind 4 + Tailwind 3 (`tailwind.config.js`,
  `global.css`). Theme via `src/utils/ThemeContext.tsx`
  (light/dark/system).

## Third-party usage limits

- Google Places API (New, v1) via `src/services/placesService.ts`:
  autocomplete, text search, chain proximity, with a bundled
  `POPULAR_CHAINS` fallback when no key is configured.
- The Places key must be app-restricted in Google Cloud Console (see
  security-rules); the app sends the required identification headers.
- Expo config source of truth: `app.json` (bundle id
  `com.forgetmenot.app`, location plugins, Android permissions,
  EAS projectId `fcef49a9-0d48-46fd-882a-213e95f716fe`, owner `patron29`).
- Builds: EAS (`eas.json`: development / preview / production; production
  auto-increments Android `versionCode`; user-facing `version` in
  `app.json` is bumped manually per release). Do not run `eas build` /
  `eas submit` unasked.
