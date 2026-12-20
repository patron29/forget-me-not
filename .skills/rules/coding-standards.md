# Coding standards

Style, naming and the habits that keep this codebase easy to change. The
first section holds for any language. The last section is where this
project records its own conventions.

## Style and naming

- **CS-01** — The formatter and linter configuration in the repository is
  the authority on style. Run them; do not argue with them, and do not
  hand-format against them.
- **CS-02** — Match the file you are in: its naming, its layout, its error
  handling, its test style. Consistency with neighbours beats personal
  preference.
- **CS-03** — Name things for what they mean in the problem, not for their
  type or their history. Spell words out. Use the unit in the name when a
  number has one (`timeoutMs`, `price_cents`).
- **CS-04** — Never weaken a compiler, type-checker or linter setting. A
  suppression is a last resort, covers one line, and carries a comment
  saying why it is safe.

## Structure

- **CS-05** — A function does one thing. Keep decisions (pure code) apart
  from actions (network, disk, clock, database) so the decisions can be
  tested without the actions.
- **CS-06** — Check data where it enters the system: requests, files,
  environment, third-party responses. Check its type, its size and its
  range. Past that boundary, trust the types.
- **CS-07** — Handle an error where something useful can be done about it.
  Never swallow one. An empty `catch` or a bare `except` needs a comment
  that says why ignoring it is correct.
- **CS-08** — Anything that can be retried or delivered twice must be safe
  to run twice. A check followed by a write on shared state needs a guard:
  a unique constraint, a transaction or a conditional update.
- **CS-09** — Set a timeout on every call that leaves the process.
- **CS-10** — Configuration comes from the environment or a config file,
  never from constants scattered through the code. No value that differs
  between environments is hard-coded.

## Values that are easy to get wrong

- **CS-11** — Money that is charged or stored is an integer count of the
  smallest unit (cents), with its currency. Never floating point. Formatting
  happens at display time only.
- **CS-12** — Store instants in UTC and convert at the edge. Name the time
  zone whenever a calendar date depends on one. Ranges are half-open: start
  included, end excluded.
- **CS-13** — Build SQL, shell commands, HTML and file paths with the
  library's safe interface (parameters, argument lists, escaping, path
  joins), never by gluing strings together (see SEC-04).

## Hygiene

- **CS-14** — No dead code, commented-out code, debug output or stray
  `TODO` without an owner in a commit.
- **CS-15** — A comment says why, not what. When you change code, fix or
  delete the comments it makes untrue.
- **CS-16** — Add a dependency only when the standard library and existing
  dependencies cannot reasonably do the job. Say why in the commit message.
  Commit the lockfile, or pin exact versions where there is none.
- **CS-17** — Logs carry a scope and an identifier, never a secret and never
  personal data (see SEC-12).
- **CS-18** — Do not change a public interface (an API route, a command, a
  file format, a database column other code reads) without updating every
  caller and recording it in `CHANGELOG.md`.

## This project's conventions

- **CS-19** — `src/` is TypeScript with `strict` on (`tsconfig.json`); tests
  and `App.js` are JavaScript. Import with the `@/` alias or a relative path,
  as the file you are in does. Shared types are in `src/types.ts`.
- **CS-20** — There is no linter. ESLint's TypeScript support crashes on
  TypeScript 7, which this project uses. Do not add one, or pin TypeScript
  back to make one work, unless the owner asks. Keep the diff tidy by hand.
- **CS-21** — State lives in the providers in `src/utils/`
  (`ReminderContext.tsx`, `SubscriptionContext.tsx`, `ThemeContext.tsx`).
  Every Google request goes through `src/services/placesService.ts`. Distance,
  radius, throttle and parsing helpers go in `src/utils/geofencing.ts`; do not
  write another distance function (`placesService.ts` still has its own copy).
- **CS-22** — Places requests cost money. Check `canTrigger` before
  `checkChainProximity`, and keep the one-day lookup cache, the wait before a
  typed search and the limit on results. One typed search can make one
  suggestion request plus one for each result, up to 15. Say in the pull
  request how a change affects the number of requests.
- **CS-23** — The background task in `ReminderContext.tsx` runs without React
  and shares the `reminders` storage key with the open app. Keep what protects
  saved reminders: no saving after a failed load, reading storage again before
  the task writes, and merging only trigger times on return to the app. Reminders already
  saved on a phone must still load (`parseStoredReminders`).
- **CS-24** — Starting and stopping location tracking goes through
  `enqueueGeofencingOp`, asks the system whether it is already running, and
  stops when no active reminder is left.
- **CS-25** — Style with NativeWind classes where one exists, and the tokens
  in `ThemeContext.tsx` for colours that follow the theme.
