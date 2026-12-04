---
name: harness-maintenance
description: Diagnose, reproduce, repair, and verify this pinned DeepSeek Harness context optimization when a preset, Tool Search, Skill Search, request construction, cache measurement, isolated installation, or upgrade behaves unexpectedly.
---

# Harness maintenance

Start at the repository root. Read `AGENTS.md`, `CURRENT_STATE.md`, `COMPATIBILITY.md` and `docs/troubleshooting.md`. Record observed runtime version, preset, route and whether the session is new or resumed.

1. **Diagnose locally.** Run `node scripts/profile.mjs check .lab` for a marked lab. Run `node scripts/diagnose.mjs <local-session-path>` for counts and route. Keep the raw log, provider credentials and backup receipt private.
2. **Reproduce.** Use `docs/install.md` to build in a fresh isolated home. Run `pwsh -NoProfile -File benchmarks/run.ps1 -HarnessRoot $env:HARNESS_INSTALL -Lab .lab -Runs 3`. Compare Standard, Tool Search and Tool Search + Skill Search under the same runtime and workspace.
3. **Locate the cause.** Start in `src/index.mjs` for scope restrictions, bindings and tool search. Use `src/skill-search.mjs` for catalog projection and retrieval. Read `docs/architecture.md` to distinguish logged headers from provider declarations. Check upstream tag source before changing APIs.
4. **Repair.** Preview lifecycle changes before applying them. A missing link can use `node scripts/profile.mjs repair .lab`. Source fixes should preserve original tool execution and authorization. Stop on unrecognized production behavior and report what evidence is missing.
5. **Verify.** Run `npm test`, repeat the isolated fixture, and compare token metrics with `node benchmarks/compare.mjs <data.json>`. Check the actual task outcome. Record unavailable provider tests explicitly. Only run live tests with an independently authorized lab account.
6. **Document and submit.** Update relevant documentation and add an allowlisted evidence record. Inspect staged content with `npm run check`. Keep production changes and formal release behind their own authorizations.
