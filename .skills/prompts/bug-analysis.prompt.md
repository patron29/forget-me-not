# Bug analysis prompt — todo-voice-app (Forget Me Not)

Diagnose a failure from a report, stack trace, or logs. Fill the
variables, then run the steps in order.

## Variables

- `SYMPTOM`: what goes wrong, with the exact error text or trace.
- `REPRO`: steps or input that trigger it (unknown at first is fine).
- `SCOPE`: files, screens, or contexts suspected (narrow as you go).

## Steps

1. **Reproduce.** Get the failure to happen on demand — a failing Jest
   test, an Expo Go / simulator / dev-client session, or a geofence
   trigger sequence. Note: location permission prompts behave as
   "denied" in Expo Go (generic Info.plist) — check whether the report
   is the deliberate denied path before treating it as a bug. No repro,
   no fix.
2. **Isolate.** Narrow `SCOPE` to the smallest unit that still fails:
   bisect inputs, disable layers, read the `__tests__/` suites to learn
   the intended contract.
3. **Contract-check.** Compare actual behavior against the intended
   contract: `__tests__/` expectations, `parseStoredReminders`
   tolerance, the geofencing lifecycle rules, and the documented
   behavior in `SKILLS.md`, `README.md`, and `CHAIN_MODE_SETUP.md`.
   Name the exact contract violated.
4. **Fix.** Change only the files the bug needs. No re-architecting,
   renames, or migrations of unrelated wiring as a side effect. Do not
   weaken permission/background-location flows.
5. **Verify.** Run the gates from `SKILLS.md` — `npm test` and
   `npm run typecheck` — plus a targeted re-run of the reproduction
   from step 1. Report each command's result; both gates must pass
   before the fix is submitted. (There is no lint gate; do not run
   `eas build` unasked.)
6. **Record.** If the bug reveals a missing rule, test, or decision,
   add it: a regression test in `__tests__/`, a rules bullet, or an
   ADR via the adr-generator prompt.
