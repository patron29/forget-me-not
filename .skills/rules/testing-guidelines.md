# Testing guidelines — todo-voice-app (Forget Me Not)

## Test placement (required)

- All suites live in `__tests__/` at the repo root (8 files):
  `ErrorBoundary`, `geofencing`, `placesService`, `ReminderItem`,
  `SubscriptionContext`, `ThemeContext`, `ui`, `VoiceInput`
  (each `*.test.js`). New tests go in `__tests__/` alongside them.
- Shared helpers: `src/test-utils.tsx`. Reuse it; do not add a second
  harness.
- New or changed logic ships its test in the same change.

## Runner setup and available mocks

- Runner: Jest 29 via the `jest-expo` preset; config is inline in
  `package.json` (`jest` key): `setupFilesAfterEach` is
  `<rootDir>/jest.setup.js`, `testTimeout` 20000,
  `transformIgnorePatterns` covers react-native/expo/navigation packages,
  `modulePathIgnorePatterns` ignores `node_modules/` and `.expo/`.
- `jest.setup.js` mocks: AsyncStorage (jest mock), `expo-location`
  (granted permissions, fixed SF coordinates), plus further Expo module
  mocks — read it before adding new mocks.
- Testing Library: `@testing-library/react-native` + `react-test-renderer`.
- Coverage: `npm run test:coverage` (`jest --coverage`). No
  collectCoverage/exclusion overrides exist in the config, so coverage
  spans the default Jest collection set.
- Commands: `npm test` (full suite), `npm run test:watch` (watch mode),
  `npm run test:coverage` (coverage). All from `package.json`.

## What to cover per area

- Pure helpers (`src/utils/geofencing.ts`): Haversine edge cases
  (NaN/zero/antipodal), `isWithinRadius` boundaries, `canTrigger`
  throttle windows, `parseStoredReminders` malformed input.
- Services (`src/services/placesService.ts`): autocomplete/text-search
  parsing, chain proximity, `POPULAR_CHAINS` fallback without a key.
  Never hit the real Places API from tests.
- Contexts: `ReminderContext` serialize/reconcile/stop-when-empty/load-
  failure/persistence-block paths; `refreshFromStorage` merge and
  `checkProximity` throttle-then-chain ordering are the riskiest paths.
- Components/screens: rendered output, key interactions, permission-
  denied states, demo-mode paywall without RevenueCat keys.

## Baseline

- Baseline (verified Dec 12, 2026 by inspection, not by running):
  **8 suites in `__tests__/`; last full-run result TODO(owner).**
  Run the full gate before submitting: `npm test` and
  `npm run typecheck` — both must pass.
- Keep the baseline green — do not delete or skip tests to make a suite
  pass.

## Integration tests

- There is no separate integration/e2e harness. Flow-level coverage
  (reminder create → geofence → trigger → complete) lives as Jest suites
  in `__tests__/` and runs with `npm test`. Extend that harness; do not
  add a second one. Device-level verification follows
  `QA_TESTING_REPORT.md` manually.

## Skipped-test policy

- Skips are exceptional: each needs an owner-confirmed reason recorded
  next to it. No intentional skips are currently recorded —
  TODO(owner) to confirm.
