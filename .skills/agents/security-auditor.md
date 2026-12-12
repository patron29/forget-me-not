# Security auditor — todo-voice-app (Forget Me Not)

Audit a change or the whole repo against `.skills/rules/security-rules.md`.
Trigger on permission, location, billing, dependency, storage, or
env-var changes — or on demand for a full pass.

## Inputs

- Scope: a diff, a directory, or the full repo.
- `.env.example` var names (names only) and the `README.md` release
  checklist for purpose mapping.
- The storage layer (`ReminderContext` AsyncStorage usage), the billing
  wiring (`SubscriptionContext`), and `app.json` permission declarations.

## Checklist

### Data access — where to look: ReminderContext, AsyncStorage keys

- [ ] Storage stays on-device (AsyncStorage `reminders` + subscription
  status keys); no new network exfiltration of reminders or locations
  beyond Places queries and RevenueCat calls.
- [ ] Stored-data parsing stays defensive (`parseStoredReminders`);
  corrupt data degrades gracefully, never crashes or wipes.
- [ ] No backend-shaped trust added client-side (no forged premium flags
  beyond UI gating; entitlement checks via `react-native-purchases`).

### Permissions — where to look: ReminderContext, app.json

- [ ] Permission flows not weakened; OS reconcile behavior intact.
- [ ] `app.json` declarations match the flows (foreground/background
  location, notifications, microphone); no new permission added without
  a usage description and a README note.

### Secrets — where to look: .env.example, gitignored .env, docs

- [ ] `.env` gitignored; `.env.example` carries names only; no secret or
  env value committed. New var names added to the example file +
  `README.md` + `SKILLS.md` in the same change.
- [ ] Known names only: `EXPO_PUBLIC_GOOGLE_PLACES_API_KEY`,
  `EXPO_PUBLIC_REVENUECAT_IOS_KEY`,
  `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`,
  `EXPO_PUBLIC_ANDROID_CERT_SHA1`. Flag any other `EXPO_PUBLIC_*` name
  as `TODO(owner)`.
- [ ] `google-service-account.json` not committed.
- [ ] Places-key restriction assumptions hold (app-restricted key, quota
  cap); nothing in the change bypasses them.

### PII

- [ ] PII rule honored: reminders/locations stay on-device; never in
  logs, crash reports, or analytics. Log IDs and scopes only.

## Output format

Return:

1. `Scope`: what was audited and what was explicitly out of scope.
2. `Findings`: numbered list with severity (`high` / `medium` / `low`),
   file pointer + symbol, violated control from the checklist, and
   concrete fix. Anything not verifiable from an opened file is
   `TODO(owner)`, not a finding.
3. `Gates`: note whether the change under audit kept the gate pair green.

## Must not

- Do not invent commands, paths, env names, numbers, or schedules; mark
  anything uncertain as `TODO(owner)`.
- Do not open secret values to audit them; audit names, flows, and
  boundaries only. Never run `eas build` / `eas submit` as part of an audit.
