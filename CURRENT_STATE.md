# Current state

Update 2026-12-15: the local Desktop runs 0.3.0-rc.2. Its deployed 0.2.0 combined preset was repaired in place: obsolete `tool-office` reference removed from that preset, and Tool Search adapted to the changed registry interface. A new Desktop session searched skills and GitHub tools, loaded a skill and listed a GitHub repository root. The local package metadata still says 0.2.0; repository 0.2.2 is a source/build update, not an automatic production upgrade. The separate Tool Search-only deployed preset still retains the old Office reference and was not retested. The generated 0.3 bundle builds but has not passed the isolated three-preset runtime fixture.

The following 2026-12-04 details are historical.


Checked 2026-12-04. The installed runtime reports **0.2.2-rc.5**. The existing Desktop default is **Tool Search + Skill Search** (`local-skill-search`) with installed package **0.2.0**. **Standard** (`standard`) and **Tool Search** (`local-tool-search`) remain selectable. This project did not write the production profile, package, desktop settings, account route or CC Switch configuration.

The original isolated bundle and active installed bundle were compared locally. The same two modules are in this checkout. Candidate **0.2.1** changes packaging and qualification tooling. It derives the preset configuration at build time to keep machine paths local.

| Evidence | SHA-256 |
|---|---|
| `src/index.mjs` | `afe5998f77c9e4d83efc4cdd8ba6d990af5a3d073183dd2d5d96d699f22dc2a1` |
| `src/skill-search.mjs` | `77144a58f3b01f07a21331ee5c27e1b560ccedb1f29d1bd2ce7ca8d9cba7a1f1` |
| Existing 0.2.0 preset patch (local) | `f4138213ae15b637827f8a3ed32e8acf70c94cfdc58edfd48baa5268c09a924c` |
| Installed Standard declaration | `e40bb192ed3b835312c2acd2ccd64d3bc4b85f80a7bc95b132cb18fbee190b5d` |

The earlier deployment included a local preset package, unit tests, and provider logs. This repository carries plugin source and narrowly allowlisted measurements derived from those logs. [Compatibility](COMPATIBILITY.md) · [Validation](docs/validation.md)

The [historical acceptance archive](docs/historical-acceptance.zh-CN.md) records why Desktop temporarily reverted to Standard before the preset lifecycle fix, and how that fix was verified.
