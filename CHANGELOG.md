# Changelog

Every change a user or operator could notice is recorded here, newest
first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Add new entries under `[Unreleased]`, in the group they belong to: Added,
Changed, Deprecated, Removed, Fixed or Security.

## [Unreleased]

### Added

- Links to the web app show a title, a description and a picture when shared.
- Places of earlier reminders are offered when choosing a place, also without a search.
- Directions to a reminder's place, in the map app.
- Tests for every screen, component, service and the background task. CI measures
  coverage over all source files and fails when it drops below the set floors.
- The agent system from agentic-scaffold 2.2.0: `SKILLS.md` as the single
  entry point for AI coding assistants, the rules, agents, prompts and
  skills under `.skills/`, the `docs/` tree, adapters for each assistant,
  and a validator that checks the whole system is consistent.

### Changed

- On the website every screen has its own address. It works when opened directly,
  refreshed or shared.
- Shadows are softer and tinted navy on light screens.
- An empty reminder list offers three examples. Tapping one fills in the text box.
- On the website, keyboard focus is always visible.
- Plainer wording in the location and notification warnings, and in the store
  listing text.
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
- When the phone reports several positions at once, the latest decides whether you have
  arrived. The oldest did before, so a reminder could be late or not come at all.
- A notification that fails no longer stops the other reminders for the same place, and
  is tried again.
- Removing a chosen place also removes its name, so the next place you choose is not
  saved under the name of the first.
- Results of an earlier place search no longer replace those of the current one.
- The README and the store listing text say what is sent to Google Places.
- Finding your position can be started again after it was cancelled and then failed. It
  kept saying "Finding you" before.
- A place chosen after switching chain mode off is no longer saved under the name of the
  business.
- Places opens with an old reminder whose place has no name; it crashed before.
- A reminder no longer comes twice when the phone reports two positions at the same time,
  or when something is changed in the app just after it came. Whoever stays at the place
  is still reminded every 15 minutes.
- A reminder saved with an empty list of places comes at its own place; it never did before.

### Security

- Browsers are told what each page may load, and other sites can no longer show it in a frame.
- Updated `parse5`, used only by the test tools, for a published advisory.
