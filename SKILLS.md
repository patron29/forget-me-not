# SKILLS.md — todo-voice-app skills system index

Forget Me Not — a location-based reminder mobile app (Expo SDK 54 + React Native 0.81.5 + React 19.1.0). Pre-release: no store listing yet, see the Production Release Checklist in `README.md`.
Start here, then read the rules in `.skills/rules/` before editing.
Think of this file as the table of contents: the entry point to
everything an agent needs for this repo.

## What `.skills/` holds

- [`.skills/config.yaml`](.skills/config.yaml) — system config: project and
  version, inventory of rules/agents/prompts paths, pre-submit gates,
  schedules, and protected paths.
- [`.skills/rules/`](.skills/rules) — always-on working rules (see below).
- [`.skills/agents/`](.skills/agents) — task agents:
  - [code-reviewer](.skills/agents/code-reviewer.md) — review gate
  - [test-generator](.skills/agents/test-generator.md) — test author
  - [refactor-specialist](.skills/agents/refactor-specialist.md) — safe refactors
  - [security-auditor](.skills/agents/security-auditor.md) — security checklist audit
- [`.skills/prompts/`](.skills/prompts) — reusable prompts:
  - [adr-generator](.skills/prompts/adr-generator.prompt.md) — draft a new ADR
  - [bug-analysis](.skills/prompts/bug-analysis.prompt.md) — diagnose a bug
  - [todo-voice-app](.skills/prompts/skills/todo-voice-app.md) — project-level skill playbook

## How rules, agents, and prompts are used

- **Rules** apply to every change: follow
  [coding-standards](.skills/rules/coding-standards.md),
  [testing-guidelines](.skills/rules/testing-guidelines.md), and
  [security-rules](.skills/rules/security-rules.md) before editing, and
  re-check the protected paths in `.skills/config.yaml` before submitting.
- **Agents** are picked per task: a geofencing/permissions/billing change
  gets code-reviewer plus security-auditor; new behavior gets
  test-generator; cleanup gets refactor-specialist. Open the agent file,
  follow its checklist, and report in its output format.
- **Prompts** are copy-in starters for recurring jobs: fill the variables
  at the top of the prompt file, then run its steps in order.

## Exact commands

From `package.json` scripts (verified in the manifest, not run here):

```bash
npm install          # install dependencies (repo has package-lock.json)
npm start            # Expo dev server
npm run ios          # open iOS simulator
npm run android      # open Android emulator
npm run web          # web build (location/notifications limited)
npm test             # Jest suite (8 files in __tests__/)
npm run test:watch   # Jest watch mode
npm run test:coverage# Jest with coverage
npm run typecheck    # tsc --noEmit
```

There is no lint script and no ESLint config. Never invent a lint command.

Release commands below are documented in `README.md`, not verified here;
do not run them unasked (they need human-owned accounts and secrets):

```bash
eas build --profile production --platform all
eas submit --platform android   # uses ./google-service-account.json (gitignored)
eas submit --platform ios
```

Before submitting any change, run `npm test` and `npm run typecheck` —
both must pass.

## Links

Rules:

- [coding-standards](.skills/rules/coding-standards.md)
- [testing-guidelines](.skills/rules/testing-guidelines.md)
- [security-rules](.skills/rules/security-rules.md)

Agents and prompts:

- [code-reviewer](.skills/agents/code-reviewer.md)
- [test-generator](.skills/agents/test-generator.md)
- [refactor-specialist](.skills/agents/refactor-specialist.md)
- [security-auditor](.skills/agents/security-auditor.md)
- [adr-generator](.skills/prompts/adr-generator.prompt.md)
- [bug-analysis](.skills/prompts/bug-analysis.prompt.md)
- [todo-voice-app project skill](.skills/prompts/skills/todo-voice-app.md)

Repo docs (all that exist — there is no CONTRIBUTING.md, CHANGELOG.md, or docs/):

- [SKILLS.md](SKILLS.md) — this index, read first
- [README.md](README.md) — project overview + Production Release Checklist
- [CHAIN_MODE_SETUP.md](CHAIN_MODE_SETUP.md) — chain-mode setup
- [PRIVACY_POLICY.md](PRIVACY_POLICY.md) — must be hosted at a public URL before store submission
- [STORE_ASSETS_GUIDE.md](STORE_ASSETS_GUIDE.md) — store assets notes
- [QA_TESTING_REPORT.md](QA_TESTING_REPORT.md) — QA notes
