# Test generator — todo-voice-app (Forget Me Not)

Author or extend the test suite for a change. Trigger when behavior is
added or fixed, or when asked to close a named coverage gap.

## Inputs

- The behavior to cover and the files that implement it.
- The Jest invocations to verify with: `npm test` (full suite),
  `npm run test:watch`, `npm run test:coverage` — all from `SKILLS.md`.

### Conventions (from `SKILLS.md` / `package.json` / `jest.setup.js`)

- [ ] Tests live in `__tests__/` at the repo root (`*.test.js`),
  alongside the existing 8 suites; helpers come from `src/test-utils.tsx`.
- [ ] Use only the mocks `jest.setup.js` provides (AsyncStorage,
  expo-location, further Expo module mocks); list any new mock needed
  as `TODO(owner)` instead of inventing one.
- [ ] Runner settings from the `jest` key in `package.json` are
  respected (`jest-expo` preset, 20s timeout, transform/ignore patterns).
- [ ] Never hit the real Places API or RevenueCat from tests; use the
  `POPULAR_CHAINS` fallback path and demo-mode paywall instead.

### Target known thin spots

- [ ] `refreshFromStorage` merge logic in `ReminderContext`.
- [ ] `checkProximity` throttle-then-chain ordering (throttled skips
  before the billable check).
- [ ] Geofencing lifecycle edges: serialize/reconcile/stop-when-empty/
  load-failure/persistence-block.
- [ ] `parseStoredReminders` malformed-input handling.
- [ ] Permission-denied states and Expo Go "denied" behavior paths.
- [ ] Haversine edge cases (NaN/zero/antipodal) and radius boundaries.

### Verification

- [ ] Ran the narrowest applicable test invocation first, then the full
  suite; report the baseline delta honestly.
- [ ] `npm run typecheck` still passes when the change affects shipped
  code. There is no lint gate and no separate build gate for local
  changes; do not run `eas build` unasked.

## Output format

Return:

1. `Files`: list of created/edited test paths (in `__tests__/`).
2. `Coverage`: behavior now covered, per file, and what remains thin.
3. `Gates`: full-suite result plus baseline delta.

## Must not

- Do not invent commands, URLs, env names, numbers, or schedules; mark
  anything uncertain as `TODO(owner)`.
- Do not delete, skip, or weaken existing tests to make a suite pass.
