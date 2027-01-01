# Contributing to Forget Me Not

Thanks for helping. This project is small and the rules below keep it that
way. Read [docs/SETUP.md](docs/SETUP.md) to get running locally and
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how it is built. The numbered
rules are in [.skills/rules/](.skills/rules); AI assistants start at
[SKILLS.md](SKILLS.md). Some files may only be changed under a condition: see
`protected` in [.skills/config.yaml](.skills/config.yaml).

## Branch and commit conventions

- Work on a short-lived branch off `main`, named after the change:
  `fix/<thing>`, `feat/<thing>`, `docs/<thing>`, `chore/<thing>`.
- One logical change per commit. Write commit messages in the imperative
  mood ("Add radius picker", not "Added radius picker").
- Do not commit directly to `main`. An AI assistant may push its branch, and
  merge it once the checks pass.
- Local `main` can be ahead of and behind `origin/main` with an **empty diff**
  (the same commit made again on the website). A plain `git pull` would then
  create a junk merge commit. Commit local work first, then
  `git fetch && git rebase origin/main`. Never run `git reset --hard` while
  there are uncommitted changes.
- Never force-push.

## Checks to run before submitting

```bash
npm run typecheck
npm test
npm run build:web
python3 .skills/scripts/validate.py
```

There is no lint script (ESLint is blocked upstream while the project uses
TypeScript 7; rule CS-20). Until lint exists, keep the
diff tidy by hand: no unused imports/exports, no dead code, no
`console.log` left in (production builds strip it via Babel, but keep
`console.warn` and `console.error`).

If you touched geofencing, notifications, or permissions, say so in the
PR description and note how you tested it (emulator/simulator vs real
device. Background location behaves differently on each).

## What to include in a PR

- A short description of the change and why.
- Test output (`npm test` / `npm run typecheck`) or a note that they pass.
- Screenshots for UI changes.
- If the change needs a store listing, account, or console action only the
  owner can do (API key rotation, RevenueCat project, Play background-location
  declaration), call it out as a follow-up instead of working around it in
  code.

## What not to change

- **Secrets and credentials.** Never commit an API key, SDK key, token,
  service-account JSON, or a populated `.env`. `.env` and
  `google-service-account.json` are gitignored. Do not add them, do not
  paste real values into `.env.example` or `public/index.html` (which holds
  no key: location search reads its key from the environment).
- **The RevenueCat paywall's demo-mode behavior.** No RevenueCat project
  exists yet, so the paywall runs in demo mode. Do not rework it to fake
  subscriptions; creating the project is an owner task.
- **Git history.** A Google Places API key is exposed in public history.
  It is rotated by the owner in Google Cloud Console, not by rewriting
  history.
- **Unrelated code.** Change only the files the task needs. No drive-by
  refactors, reformatting, or renames.
- **Release config without asking.** `app.json` version/bundle ids,
  `eas.json` profiles, and Android permissions (especially background
  location) affect store review. Flag changes to them in the PR.
- **The store checklist in [README.md](README.md).** Only tick a checkbox
  when the underlying step is actually done (key rotated, project created,
  listing submitted).

## Code style

- TypeScript for `src/` (`.tsx`/`.ts`); JavaScript for tests and `App.js`.
- State in context providers (`ReminderContext`, `SubscriptionContext`,
  `ThemeContext`); Places API calls in `src/services/placesService.ts`;
  geofencing helpers in `src/utils/geofencing.ts`.
- NativeWind/Tailwind classes for styling where a utility exists.
- Add or update a Jest test with any behavior change.

## Docs

If your change alters setup, commands, architecture, or the release
process, update the matching doc in the same PR:
[docs/SETUP.md](docs/SETUP.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md),
or [README.md](README.md). Keep links pointing at files that exist. Add a line
under `## [Unreleased]` in [CHANGELOG.md](CHANGELOG.md) for anything a user
could notice, and record a decision that is hard to reverse in
[docs/adr/](docs/adr/README.md).

## Reporting a security problem

Do not open a public issue, and never include a secret value.
TODO(owner): say where to send reports. GitHub's private reporting is off for
this repository, and the support address in the app has not been verified.
