# Upgrade and release

1. Read the new upstream tag, commit, license and release notes. Obtain the official distribution in a separate evaluation environment.
2. Compare the original Standard preset, `tools.view`, `restrict`, `requestHeader`, `projectToolUpdates`, `skills.snapshot`, pre-step listener ordering, and the provider adapter's addition-only behavior with the pinned baseline.
3. Update the compatibility pin only after deciding how each observed change is handled. Build into a new directory. Reproduce the three-preset fixture, verify diagnostics and isolated repair/rollback, then run separately authorized live experiments for the affected route. Test old versus new sessions independently.
4. Record hashes, acquisition URL, Node version, commands, test samples and known limits in current state, compatibility, changelog and validation. Preserve the old bundle and Standard fallback.
5. Stage only reviewed project files and run `npm run check`, review staged content for credentials and private context, and check CI. Keep upstream archives, generated presets with local paths, logs, receipts and real configs local.
6. The proposed first tag is `v0.2.1`. Choose and add the project license before tagging or publishing formal assets. Request approval for the tag, Release and production installation separately. Validate package contents and checksums before sharing any release.

CC Switch and Desktop defaults are production integration surfaces. The isolated profile scripts avoid them by design. A future test of a Desktop sync or migration needs a separate evaluation profile and explicit scope.
