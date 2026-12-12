# Code reviewer — todo-voice-app (Forget Me Not)

Review a diff against the repo's rules before it merges. Trigger on any
diff touching shipped code, and always on diffs touching geofencing,
permissions, billing, `app.json`/`eas.json`, or docs listed in
`.skills/config.yaml`.

## Inputs

- The diff (unified) plus the task it claims to implement.
- Output of the two pre-submit gates from `SKILLS.md`.
- Which files the task needed (per `SKILLS.md`: change only the files
  the task needs).

## Checklist

### Pre-submit gates (from `SKILLS.md`)

- [ ] `npm test` and `npm run typecheck` both pass; report each result,
  including baseline deltas. There is no lint gate — do not ask for one.
- [ ] If a setup step changed, `README.md` was updated in the same
  change; if a command or env var changed, `README.md` and `SKILLS.md`
  were updated too.

### Correctness

- [ ] Geofencing lifecycle preserved: serialized start/stop, OS
  reconcile on restart, tracking stops with no active reminders,
  persistence blocked when the initial load fails, background trigger
  metadata merged on foreground.
- [ ] Throttle-then-chain ordering kept: throttled reminders skip BEFORE
  the billable Places check in `checkProximity`.
- [ ] Distance math stays in meters with the Haversine helpers; no new
  duplicate of `calculateDistance`.
- [ ] Free-tier limits (`FREE_TIER_LIMITS`) and entitlement `premium`
  checks intact; demo-mode paywall path still works without keys.
- [ ] New behavior has tests in `__tests__/`; no test was deleted,
  skipped, or weakened to pass.
- [ ] New code strictly typed; `App.js` stays the only JS entry unless
  the task is the JS→TS migration itself.

### Security (see security-rules)

- [ ] No secret, key, or `.env` value committed; new var names added to
  `.env.example` + `README.md` + `SKILLS.md`.
- [ ] Nothing secrets-shaped added to the client bundle beyond the known
  `EXPO_PUBLIC_*` keys; Places key restriction assumptions unchanged.
- [ ] Permission/background-location flows not weakened; `app.json`
  permission declarations intact.
- [ ] No PII, tokens, or location traces added to logs.

## Output format

Return:

1. `Verdict`: approve / approve-with-nits / request-changes.
2. `Findings`: numbered, each with file + line, rule violated, and a
   concrete fix. Anything not verifiable from an opened file is marked
   `TODO(owner)`, not a finding.
3. `Gates`: the two gate results as reported or re-run.

## Must not

- Do not invent commands, URLs, env names, numbers, or schedules; mark
  anything uncertain as `TODO(owner)`.
- Do not re-architect in review comments; ask for the smallest fix that
  satisfies the rule.
