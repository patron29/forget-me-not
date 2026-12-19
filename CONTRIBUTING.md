# Contributing to Forget Me Not

Thanks for helping. This project is small and the rules below keep it that
way. Read [AGENTS.md](AGENTS.md) first — it is the working guide for this
codebase — and [docs/SETUP.md](docs/SETUP.md) to get running locally.

## Branch and commit conventions

- Work on a short-lived branch off `main`, named after the change:
  `fix/<thing>`, `feat/<thing>`, `docs/<thing>`, `chore/<thing>`.
- One logical change per commit. Write commit messages in the imperative
  mood ("Add radius picker", not "Added radius picker").
- Do not commit directly to `main` from a local checkout that is ahead or
  behind `origin/main` with an empty diff — see the "Git sync" note in
  [AGENTS.md](AGENTS.md). A plain `git pull` can create a junk merge commit
  in that situation; commit first, then `git fetch && git rebase origin/main`.
- Never force-push.

## Checks to run before submitting

```bash
npm test           # Jest — 10 suites, 68 tests; must be fully green
npm run typecheck  # tsc --noEmit; must be clean
```

There is no lint script (ESLint is blocked upstream while the project uses
TypeScript 7 — see [AGENTS.md](AGENTS.md)). Until lint exists, keep the
diff tidy by hand: no unused imports/exports, no dead code, no
`console.log` left in (production builds strip `console` via Babel, but
don't rely on that).

If you touched geofencing, notifications, or permissions, say so in the
PR description and note how you tested it (emulator/simulator vs real
device — background location behaves differently on each).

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
  `google-service-account.json` are gitignored — do not add them, do not
  paste real values into `.env.example` or `public/index.html` (which keeps
  the `YOUR_GOOGLE_MAPS_API_KEY` placeholder on purpose).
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
  location) affect store review — flag changes to them in the PR.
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
process, update the matching doc in the same PR: [AGENTS.md](AGENTS.md),
[docs/SETUP.md](docs/SETUP.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md),
or [README.md](README.md). Keep links pointing at files that exist.
