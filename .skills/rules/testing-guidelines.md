# Testing guidelines

What a change must prove before it is submitted, and how tests are written
here so that a green run means something.

## What every change needs

- **TG-01** — A change in behaviour ships with a test, in the same change,
  that fails without it.
- **TG-02** — A bug fix starts with a test that reproduces the bug. Watch it
  fail, then fix the code, then watch it pass.
- **TG-03** — Prove that a new test can fail. Run it against the old code,
  or break the new code on purpose, and confirm the test notices. A test
  that cannot fail is worse than no test.
- **TG-04** — Never delete, skip or weaken a test to get a green run (see
  AC-12). A skipped test carries, on the line beside it, the reason, who
  approved it and where it is tracked.

## What to test

- **TG-05** — Test behaviour through the interface callers use. Do not
  assert on private functions, internal call order or log lines.
- **TG-06** — Cover the ways it goes wrong, not only the way it goes right:
  invalid input, missing permission, not found, conflict, timeout, partial
  failure, and the same request arriving twice.
- **TG-07** — Test the edges of every range: empty, one, the maximum, one
  past the maximum; the first and last day; zero and negative amounts.
- **TG-08** — A change to anything that moves money, deletes data or grants
  access needs a test for the failure in the middle: what state is left when
  step two of three fails?

## How to write them

- **TG-09** — Tests are deterministic. No real network, no real clock, no
  randomness without a seed, no dependence on the order tests run in or on
  what another test left behind.
- **TG-10** — Replace only what you do not own: the network, time, payment
  and email providers. Prefer a small fake that behaves like the real thing
  over a mock that records calls. Whatever a fake returns must match what
  the real service returns, including its error shape.
- **TG-11** — Name a test for the behaviour and the condition: "declines the
  booking when the card hold has lapsed", not "test capture 3".
- **TG-12** — One reason to fail per test. Arrange, act, assert, in that
  order, with the assertion on the outcome that matters.
- **TG-13** — Test data is invented. Never real customer data, never a real
  credential, never production identifiers.

## Kinds of tests

- **TG-14** — A unit test exercises one module with its neighbours faked.
  An integration test runs real modules together across a whole flow.
  Critical flows have at least one integration test, because unit tests with
  canned answers cannot see how modules disagree.
- **TG-15** — Extend the existing test harness. Do not add a second
  framework, runner or style of fake without a decision record.

## Running and reporting

- **TG-16** — Run the whole suite before submitting, not only the tests you
  touched.
- **TG-17** — Report the real numbers: how many ran, passed, failed and were
  skipped. A failure that predates your change is named, not hidden (see
  AC-13).
- **TG-18** — Coverage is a floor, not a goal. Do not write tests that
  execute code without asserting anything in order to raise a number.

## This project's test setup

- **TG-19** — Jest with the `jest-expo` preset, configured in `package.json`.
  Suites are in `__tests__/`, named `*.test.js`. Render components with
  `renderWithProviders` from `src/test-utils.tsx`.
- **TG-20** — `jest.setup.js` replaces storage, location, notifications,
  speech and RevenueCat with fakes. Extend those. It also silences
  `console.warn` and `console.error`, so a test that expects a logged error
  has to look for it.
- **TG-21** — Never call Google: each request is paid. Replace `fetch` and use
  an invented key, as `__tests__/chainCache.test.js` does. A change to lookups
  needs a test that counts the requests.
- **TG-22** — The test "exposes design tokens" in
  `__tests__/ThemeContext.test.js` timed out once in a full run. Look into a
  second failure; do not assume it is flaky.
- **TG-23** — There is no test on a device. Say in the pull request how a
  change to location, notifications or permissions was tried, and on what.
  The app does not run fully in Expo Go; see `docs/SETUP.md`.
- **TG-24**: `npm run test:coverage` counts every source file. CI runs it and
  fails below the floors under `coverageThreshold` in `package.json`. Raise a
  floor when you can; never lower one to get a green run.
- **TG-25**: `__tests__/app.test.js` drives the whole app on a phone and
  `__tests__/browser.test.js` the website. Without a fake of its own, a test
  that uses the network fails.
