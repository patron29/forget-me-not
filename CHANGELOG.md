# Changelog

Every change a user or operator could notice is recorded here, newest
first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Add new entries under `[Unreleased]`, in the group they belong to: Added,
Changed, Deprecated, Removed, Fixed or Security.

## [Unreleased]

### Added

- The agent system from agentic-scaffold 2.2.0: `SKILLS.md` as the single
  entry point for AI coding assistants, the rules, agents, prompts and
  skills under `.skills/`, the `docs/` tree, adapters for each assistant,
  and a validator that checks the whole system is consistent.

### Changed

- `.env.example` has empty values. The made-up RevenueCat keys it had would
  have switched demo mode off when copied into `.env`.
