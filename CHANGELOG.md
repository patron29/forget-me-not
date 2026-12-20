# Changelog

Every change a user or operator could notice is recorded here, newest
first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Add new entries under `[Unreleased]`, in the group they belong to: Added,
Changed, Deprecated, Removed, Fixed or Security.

## [Unreleased]

### Added

- Places of earlier reminders are offered when choosing a place, also without a search.
- Directions to a reminder's place, in the map app.
- The agent system from agentic-scaffold 2.2.0: `SKILLS.md` as the single
  entry point for AI coding assistants, the rules, agents, prompts and
  skills under `.skills/`, the `docs/` tree, adapters for each assistant,
  and a validator that checks the whole system is consistent.

### Changed

- New look on every screen, in the colours of the app icon, for light and dark.
  The tabs are now Reminders, Places, Done and Settings, with a side bar on
  tablets and wide windows.
- Tapping a reminder opens its actions in place. They replace the hidden swipe
  buttons and the menus in pop-ups. Ticking one off can be undone.
- Places lists only what is still to do there.
- The paywall says Premium is not on sale yet when no store keys are set, and
  works out the yearly saving from the store's own prices.
- `.env.example` has empty values. The made-up RevenueCat keys it had would
  have switched demo mode off when copied into `.env`.

### Fixed

- "Use where I am now" did nothing when no address could be found, so nobody could
  add a reminder on the website.
- The website no longer promises reminders on arrival, which a browser cannot do,
  and no longer asks for permissions it cannot use.
- Questions and messages appear on the web version. Deleting, editing and the
  free-limit message did nothing in a browser before.
- Changing the place of a reminder keeps every place that was chosen, not only
  the first, and no longer replaces text being typed for a new reminder.
- The "Notifications are off" warning no longer offers to allow location.
