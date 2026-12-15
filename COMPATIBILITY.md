# Compatibility

| Target | Status | Evidence |
|---|---|---|
| Windows Desktop 0.3.0-rc.2 | PARTIAL | Local deployed combined preset: new session, Skill Search and Tool Search, skill load and GitHub root listing passed on 2026-12-15; generated bundle and three-preset fixture not runtime-qualified |
| Windows Desktop distribution, Harness CLI 0.2.2-rc.5, Node 24.22.3 and PowerShell 7 | PASS | Isolated build and native three-preset fixture on 2026-12-04 |
| Desktop UI with installed bundle 0.2.0 and `deepseek-account/deepseek-flash/high` | Historical PASS | Archived Desktop usage and tool calls for the noted tasks |
| Addition-only projection | PASS at the fixture adapter boundary | Native projection emitted a deferred declaration and corresponding addition |
| New live HTTP trace, controlled cold/warm A/B, production GUI changes | NOT RUN | See [validation](docs/validation.md) |
| Other Harness versions, provider routes and OSes for runtime installation | NOT RUN | Build rejects unknown versions. Portable JS checks run separately |

Upstream release [`dsh-v0.2.2-rc.5`](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.2.2-rc.5) resolves to [`9c2670d3bce5275e0d1610272958121af87787bb`](https://github.com/deepseek-ai/deepseek-harness/tree/9c2670d3bce5275e0d1610272958121af87787bb). The build checks both release manifests and the Standard patch shape. Node 24.9 through 24.x is declared. The runner and CI were set up with 24.22.3. No npm runtime dependencies are required.

Use the [upgrade procedure](docs/release.md) on new versions.

The 0.3.0-rc.2 compatibility path uses the runtime registry `names` implementation as well as `getAll`. Its internal API may change; do not assume compatibility with later versions. The existing three-preset benchmark runner remains pinned to 0.2.2-rc.5. Build acceptance alone is not full runtime qualification.
