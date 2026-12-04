# Maintainer entry point

1. Read [CURRENT_STATE.md](CURRENT_STATE.md) and [COMPATIBILITY.md](COMPATIBILITY.md). Match runtime, model protocol and preset before interpreting logs.
2. Open the [maintenance Skill](.agents/skills/harness-maintenance/SKILL.md) directly when your client has not discovered it.
3. Follow [troubleshooting](docs/troubleshooting.md) and reproduce in the [isolated lab](docs/install.md). Start with diagnostics and dry runs. Keep the production profile, default preset, credentials and other clients outside the change.
4. Trace the [architecture](docs/architecture.md), make the smallest verified change, then run `npm test`, the three-preset fixture, and any separately authorized provider test.
5. Keep synthetic and historical provider evidence separate. Update state, compatibility, changelog and validation with behavior changes. Inspect the Git index with `npm run check`. Exclude raw requests, local profiles, logs, and generated bundles containing machine paths.

[Release checklist](docs/release.md) · [Original scope](EXECUTION_PLAN.md)

Use the [historical acceptance archive](docs/historical-acceptance.zh-CN.md) for earlier failure evidence, the Desktop rollback and fix, and cache observations. Read current state before treating any historical default as active.
