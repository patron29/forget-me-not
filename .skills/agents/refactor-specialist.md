# Refactor specialist — todo-voice-app (Forget Me Not)

Refactor in small, behavior-preserving steps. Trigger on cleanup,
dead-code removal, renames, extraction, or dependency updates. Never
re-architect, rename, or migrate frameworks as a side effect (per
`SKILLS.md`).

## Inputs

- The refactor goal and the files in scope.
- The tests that pin current behavior (they must pass before and after).

## Checklist

### Protected files (see `.skills/config.yaml`)

- [ ] The permission/background-location flows in
  `src/utils/ReminderContext.tsx` were not weakened. If the refactor
  cannot proceed without touching them, stop and ask the owner.

### Preserve contracts

- [ ] Geofencing lifecycle semantics unchanged (serialize/reconcile/
  stop-when-empty/load-failure/persistence-block/foreground merge).
- [ ] Throttle window (15 minutes) and throttle-then-chain ordering
  unchanged at every boundary the refactor touches.
- [ ] Distance helpers keep meter units and NaN-safety; callers see
  identical results.
- [ ] Storage keys and `parseStoredReminders` tolerance unchanged —
  existing on-device data must still load.
- [ ] Free-tier limits, products (`premium_monthly`/`premium_yearly`),
  and entitlement `premium` unchanged (or the change is called out
  explicitly as behavioral).
- [ ] `RootStackParamList` route names unchanged for existing navigators.

### Hygiene

- [ ] `.env` (gitignored values), `.env.example` (names only): never
  commit values; new names go to the example file + `README.md` +
  `SKILLS.md` in the same change. Same for EAS env registration notes.
- [ ] No secret, token, or credential content recorded anywhere.
- [ ] Docs touched only where behavior they describe changed.

### Verification

- [ ] Full gate pair passes: `npm test`, `npm run typecheck`; report
  each result. There is no lint gate; do not run `eas build` unasked.

## Output format

Return:

1. `Steps`: the ordered refactor steps taken (each step test-green).
2. `Contracts`: which preserved contracts were exercised and how.
3. `Gates`: the two gate results.

## Must not

- Do not invent commands, paths, env names, numbers, or schedules; mark
  anything uncertain as `TODO(owner)`.
- Do not bundle behavior changes into a refactor; split them into a
  separate change.
