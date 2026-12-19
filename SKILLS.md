# Forget Me Not

A reminder app that notifies people when they arrive at the place a reminder
is tied to. Reminders are stored on the phone; there is no backend and no
account. Built with Expo SDK 58, React Native, TypeScript, NativeWind,
RevenueCat and the Google Places API. It is not in the app stores yet. A web
version with fewer features is at https://todo-voice-app-eight.vercel.app;
Vercel builds it from `main`. Open questions go to the repository owner.

This file is the entry point for AI coding assistants: the table of
contents for everything needed to work in this repository. It links; the
detail lives in the files it points to. Read it first, every session.

## At the start of every session

1. Read [agent conduct](.skills/rules/agent-conduct.md), unless it is
   already loaded, and the rule files below that cover your change before
   you make it.
2. Before editing a file, check `protected` in
   [.skills/config.yaml](.skills/config.yaml).
3. If this work was started in an earlier session, find its handoff in
   [docs/runbooks/handoffs/](docs/runbooks/handoffs/README.md) and use the
   [session-resume](.skills/prompts/session-resume.prompt.md) prompt.

## Commands

```bash
# Install dependencies
npm ci

# Run the project locally
npm start

# Gates: every one must pass before a change is called done
npm run typecheck
npm test
npm run build:web
python3 .skills/scripts/validate.py
```

There is no lint command (CS-20). Building for or submitting to the stores
(`eas`) needs the owner's go-ahead (AC-09).

Run and report the gates with the
[verify-change](.skills/prompts/skills/verify-change/SKILL.md) skill. The
same commands are defined under `commands` and `gates` in
[.skills/config.yaml](.skills/config.yaml).

## Rules: always in force

| Rules | Ids | Covers |
|-------|-----|--------|
| [Agent conduct](.skills/rules/agent-conduct.md) | `AC` | How an assistant works here: grounding, scope, approvals, honest reporting |
| [Coding standards](.skills/rules/coding-standards.md) | `CS` | Style, naming, structure, and this project's conventions |
| [Testing guidelines](.skills/rules/testing-guidelines.md) | `TG` | What a change must prove, and how tests are written |
| [Security rules](.skills/rules/security-rules.md) | `SEC` | Secrets, input, access control, and this project's controls |
| [Documentation rules](.skills/rules/documentation.md) | `DOC` | What gets written down, where, and how it stays true |

## Agents: specialist roles

Run one in a fresh session, or as a subagent, and give it the work rather
than your opinion of the work.

| Agent | Use it to |
|-------|-----------|
| [code-reviewer](.skills/agents/code-reviewer.md) | Review a diff before it is submitted |
| [security-auditor](.skills/agents/security-auditor.md) | Look for vulnerabilities, leaked secrets and risky dependencies |

## Prompts: task starters

| Prompt | Use it to |
|--------|-----------|
| [bug-analysis](.skills/prompts/bug-analysis.prompt.md) | Find the cause of a failure and fix it with a test |
| [adr-generator](.skills/prompts/adr-generator.prompt.md) | Record a significant decision |
| [session-handoff](.skills/prompts/session-handoff.prompt.md) | Write down where unfinished work stands |
| [session-resume](.skills/prompts/session-resume.prompt.md) | Continue from a handoff |

## Skills: procedures loaded when needed

| Skill | Use it when |
|-------|-------------|
| [verify-change](.skills/prompts/skills/verify-change/SKILL.md) | Finishing any change |
| [dependency-upgrade](.skills/prompts/skills/dependency-upgrade/SKILL.md) | Updating packages or answering a security advisory |
| [skill-authoring](.skills/prompts/skills/skill-authoring/SKILL.md) | Adding or changing a rule, agent, prompt or skill |

## Documents

| Read | For |
|------|-----|
| [README.md](README.md) | What the project is and how to run it |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to propose and submit a change |
| [CHANGELOG.md](CHANGELOG.md) | What changed, release by release |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the app is built, its services and its release path |
| [docs/SETUP.md](docs/SETUP.md) | Running it locally, the environment variables, problems |
| [CHAIN_MODE_SETUP.md](CHAIN_MODE_SETUP.md) | Reminders for any shop of a chain, and what they cost |
| [STORE_ASSETS_GUIDE.md](STORE_ASSETS_GUIDE.md) | Pictures and text for the store listing |
| [PRIVACY_POLICY.md](PRIVACY_POLICY.md) | What users are told about their data |
| [QA_TESTING_REPORT.md](QA_TESTING_REPORT.md) | A test report from 2025-12-05, kept as history |
| [docs/adr/](docs/adr/README.md) | Why significant decisions were made |
| [docs/runbooks/handoffs/](docs/runbooks/handoffs/README.md) | Where unfinished work stands |

## Keeping this system working

How the pieces fit, how to add to them, and what each validator check means
is in [.skills/README.md](.skills/README.md). After changing anything under
`.skills/`, run `python3 .skills/scripts/sync.py` and then the validator.
