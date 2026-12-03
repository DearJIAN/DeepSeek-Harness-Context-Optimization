# Install and run an isolated profile

Install the pinned [Windows Desktop release](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.2.2-rc.5) and Node 24.22.3. Use PowerShell 7. Use a fresh checkout independent from any production profile.

```powershell
npm ci --ignore-scripts --offline
node scripts/build.mjs (Join-Path $env:HARNESS_INSTALL 'resources/app.asar') dist/bundle > build-manifest.local.json
node scripts/profile.mjs init .lab
node scripts/profile.mjs init .lab --apply
node scripts/profile.mjs install .lab dist/bundle
node scripts/profile.mjs install .lab dist/bundle --apply
node scripts/profile.mjs check .lab
pwsh -NoProfile -File benchmarks/run.ps1 -HarnessRoot $env:HARNESS_INSTALL -Lab .lab -Runs 3
```

The generated Cordis overlay inherits the version-pinned Standard patch from the installed ASAR and creates separate search preset IDs. Keep the output directory in place so the isolated profile link resolves. `context-opt-receipt.json` in the lab is the backup of the original manifest plus hashes and the locally installed source link. Reinstalling the same verified bundle is idempotent. Keep the receipt local. The manager rejects protected paths, changed manifests, unexpected links and unmarked directories.

```powershell
node scripts/diagnose.mjs $session
node scripts/profile.mjs repair .lab
node scripts/profile.mjs repair .lab --apply
node scripts/profile.mjs rollback .lab
node scripts/profile.mjs rollback .lab --apply
# Alternative to rollback
node scripts/profile.mjs uninstall .lab --apply
```

`repair` handles an absent managed link and an otherwise intact profile. Move or rebuild into a new lab when the original source is unavailable. Rollback and uninstall restore the saved manifest and remove the managed link. Use a new session in Standard for a clean comparison. The installer never selects or changes a Desktop default.

CLI exit codes are 0 for success, 1 for operation failure, and 2 for missing arguments. Diagnostics also use 3 for likely preset or catalog mismatch. Run each command with `--help` except the PowerShell runner, whose parameters are documented here and in `Get-Help ./benchmarks/run.ps1`.

## Build a local archive and verify it

```powershell
New-Item -ItemType Directory .local -ErrorAction SilentlyContinue
npm pack ./dist/bundle --ignore-scripts --offline --pack-destination .local
Get-FileHash .local/local-dsh-tool-search-0.2.1.tgz -Algorithm SHA256
```

The generated preset contains paths to the local distribution. Preserve the build JSON and archive digest together. Whole-archive digests can differ across machines, while the two source module hashes can be compared to [CURRENT_STATE](../CURRENT_STATE.md). Keep archives local.
