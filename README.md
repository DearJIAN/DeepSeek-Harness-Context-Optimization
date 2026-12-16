# DeepSeek Harness Context Optimization

[简体中文](README.zh-CN.md) · [Current state](CURRENT_STATE.md) · [AI maintenance](AGENTS.md)

Two Cordis presets for DeepSeek Harness move MCP and Skill discovery to on-demand search. **Tool Search** delays MCP declarations and retains a shortened Skill catalog. **Tool Search + Skill Search** also discovers Skills on demand. Both use native tool execution and policy checks. The original **Standard** preset remains available.

This repository adds an isolated installer, diagnostics, benchmarks and public-safe evidence. The fully qualified target is Windows Harness Desktop **0.2.2-rc.5**, using Node.js **24.22.3**. Version 0.2.2 adds a registry adapter and build support for **0.3.0-rc.2**; local Desktop recovery was verified, while the generated bundle and three-preset fixture remain unqualified on that version. See [compatibility](COMPATIBILITY.md).

## Greeting comparison in Desktop

These user-provided Desktop screenshots show the same `hi` prompt. The combined preset displays approximately **16K tok**; Standard displays approximately **96.9K tok** and a `skill-catalog` injection. These are rounded UI usage figures from one example. The screenshots do not establish the model, cache state, or all other test conditions, so they do not establish a fixed reduction or general performance.

**Combined preset: Tool Search + Skill Search**

![Combined preset responding to hi with approximately 16K tok shown](docs/images/greeting-combined-preset.jpg)

**Standard mode**

![Standard mode responding to hi with skill-catalog and approximately 96.9K tok shown](docs/images/greeting-standard.jpg)

## Quick start

In PowerShell 7 set `HARNESS_INSTALL` to your own Desktop installation directory and run from a fresh checkout.

```powershell
npm ci --ignore-scripts --offline
npm test
node scripts/build.mjs (Join-Path $env:HARNESS_INSTALL 'resources/app.asar') dist/bundle
node scripts/profile.mjs init .lab --apply
node scripts/profile.mjs install .lab dist/bundle --apply
node scripts/profile.mjs check .lab
pwsh -NoProfile -File benchmarks/run.ps1 -HarnessRoot $env:HARNESS_INSTALL -Lab .lab -Runs 3
```

Run `node scripts/diagnose.mjs $session` with a local session path. Preview repair with `node scripts/profile.mjs repair .lab`, then add `--apply` for a verified missing link. Run `node scripts/profile.mjs rollback .lab --apply` to restore the isolated manifest. See [all lifecycle commands](docs/install.md).

## Results

An archived Desktop composite task produced equivalent outcomes and called a Skill, GitHub, and REA in both modes. Standard used **676,971** input tokens and the combined preset used **70,388**, down **89.60%**. Uncached input fell from **21,355** to **8,564**. The comparable same-text greeting used **129,208** vs **19,743** input tokens under different cache conditions. The new local benchmark ran **3/3** successful synthetic sessions per preset through the real Harness runtime and a local stdio MCP server. [Validation and raw metric records](docs/validation.md)

```powershell
node benchmarks/compare.mjs benchmarks/data/provider-historical.json
node benchmarks/compare.mjs benchmarks/data/fixture-windows.json
```

[Architecture](docs/architecture.md) · [Compatibility](COMPATIBILITY.md) · [Troubleshooting](docs/troubleshooting.md) · [Upgrade and release](docs/release.md) · [Licensing](docs/redistribution.md)

Licensing for this repository's own code is pending maintainer selection. Obtain the Harness runtime from upstream.
