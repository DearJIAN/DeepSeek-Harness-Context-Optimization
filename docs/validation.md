# Validation and benchmark data

## New isolated acceptance · 2026-12-04

Windows, Desktop distribution 0.2.2-rc.5, Node 24.22.3, one isolated workspace, one deterministic adapter and the same prompts and registrations in all modes. Each session includes a greeting, a composite Skill and MCP task, and an ordinary follow-up. Alternating preset order reduces ordering bias. Data at [fixture-windows.json](../benchmarks/data/fixture-windows.json).

| Preset | Sessions completed | Initial tool / MCP names | Native catalog bytes over session | Search calls per task | Median time, 3 turns |
|---|---:|---:|---:|---:|---:|
| Standard | 3/3 | 31 / 1 | 1,165 | 0 | 194 ms |
| Tool Search | 3/3 | 31 / 0 | 1,624 | 1 | 236 ms |
| Tool Search + Skill Search | 3/3 | 32 / 0 | 0 | 2 | 236 ms |

This fixture registers one MCP tool and a synthetic calibration Skill alongside native fixture-accessible registrations. Catalog bytes count emitted messages across a session. Different preset Skill roots can change catalog bytes. Tool Search adds its entry and combined adds a second entry, so totals do not necessarily shrink when the fixture has only one MCP tool. Both search policies expose the MCP tool after search with one deferred definition and an addition. The fixture confirms the native Skill body and MCP return value. No provider tokens are generated.

The Node suite exercises setup and reinstall, missing-link repair, rejected profile drift, rollback/uninstall, ranking, preset rebinding, catalog filtering, redaction and local MCP error responses. The Windows fixture exercises the actual CLI and a distinct stdio MCP process. Live MCP disconnection, restart and resume across Desktop processes, provider error handling, and a fresh real provider A/B are **NOT RUN** for this packaging change.

## Archived Desktop provider usage · rechecked 2026-12-04

[Provider steps and run metrics](../benchmarks/data/provider-historical.json) are scoped counts and observed usage from one session per mode for each comparison. Both routes were `deepseek-account / deepseek-flash / high`. Cache was opportunistic. Each composite run used the same two user inputs and workspace. Both completed the task and continuation, used applicable Skills and made read-only GitHub and REA calls. They could choose different applicable Skills or GitHub methods. One sample per mode gives observed outcomes with no population-level success-rate or latency claim.

| Scope | Standard input / miss | Combined input / miss | Standard / combined cache hit |
|---|---:|---:|---:|
| Same-text greeting, first request | 129,208 / 129,208 | 19,743 / 1,439 | 0.00% / 92.71% |
| Composite, first request | 129,378 / 11,618 | 19,913 / 1,609 | 91.02% / 91.92% |
| Composite, all first-turn steps | 676,971 / 21,355 | 70,388 / 8,564 | 96.85% / 87.83% |
| Composite, ordinary follow-up | 143,195 / 859 | 29,183 / 1,023 | 99.40% / 96.49% |
| Composite and follow-up combined | 820,166 / 22,214 | 99,571 / 9,587 | 97.29% / 90.37% |

The same-text greeting saved **109,465** complete input tokens (84.72%). The **129,223** Standard observation in the execution plan came from a different greeting text and is outside the matched pair. For the first composite turn, the combined preset saved **606,583** complete input tokens and **12,791** uncached tokens (59.90%). On the follow-up it used 164 more uncached tokens, while complete input fell by 114,012. Composite plus follow-up took 45.137 s in Standard and 60.808 s in combined mode. The combined path used 3 search calls and both paths loaded one Skill. Output tokens across both turns were 4,219 and 2,347 respectively.

Initial Harness declarations were **364 total / 309 MCP / 421,422 schema bytes** versus **57 total / 0 MCP / 54,263 schema bytes**. The logged native catalog was **45,134 UTF-8 bytes** versus zero. The collector counts header snapshots at declaration changes. Schema bytes represent serialized definitions at that boundary. Full HTTP payload bytes and provider billing amounts are unavailable. Provider usage rows store `[turn, step, uncachedInput, cacheRead, cacheWrite, output]`. Full input is their three input categories summed. Cache hit rate uses cache-read divided by full input. The archived route reported zero cache writes in these runs.

## Earlier isolated provider A/B/C · archival

These records use the earlier isolated profile, the same two user messages, and the same account route and high reasoning as one another. Keep this separate from the Desktop comparison: the isolated profile exposed a different tool population. The earlier lab instrumentation counted UTF-8 JSON body bytes at the provider adapter's fetch boundary, excluding HTTP headers and framing. Each warm sample has one session. The warmed cache was observed, with no forced cache reset.

| Preset | Initial tools | Catalog entries / bytes | First / follow-up body bytes | First input / miss | Follow-up input / miss |
|---|---:|---:|---:|---:|---:|
| Standard | 340 | 118 / 45,134 | 968,886 / 467,329 | 119,648 / 224 | 119,743 / 191 |
| Tool Search | 32 | 118 / 27,225 | 180,011 / 83,633 | 16,206 / 206 | 16,390 / 134 |
| Tool Search + Skill Search | 33 | 0 / 0 | 97,804 / 57,301 | 10,183 / 199 | 10,375 / 135 |

All completed both turns without search. A separate first-observed combined run used 10,183 input tokens and 8,647 miss tokens. The matched sample's full input was the same, while observed cache hit rose from 15.08% to 98.05% when warmed. The [archived JSON](../benchmarks/data/provider-phase2-historical.json) includes elapsed times, output, and per-request deferred, addition and reference counts.

## Reproduce and interpret

Run the commands in [install.md](install.md). Redirect the benchmark process's JSON output to a local file, then run `node benchmarks/compare.mjs <file>`. The report shows each sample, aggregated input and miss totals when available, success rate and medians. Diagnostics can extract a shareable usage summary by allowlist from a specifically selected log.

An opt-in provider benchmark is available via `benchmarks/run.ps1 -Live` for a separately provisioned lab, with the same synthetic prompts, pinned account route and high reasoning. Treat it as experimental until tested with an authorized provider account. The runner does not copy credentials. On the expected Anthropic-compatible endpoint the live runner also emits numeric JSON body measurements without retaining headers or payload contents. Record cache warmth by observed hit/miss counts. Historical metrics are a reference, and provider behavior may drift.

The locally packed 0.2.1 bundle contained seven project/local-overlay files and had SHA-256 `0a407002263cf611c066b3e25c90541dc31ef45897cf5eb3b763762b76ea7b6e`. Locally generated path-specific archives may differ across installations.

The [historical acceptance archive](historical-acceptance.zh-CN.md) records the earlier Tool Search and Skill Search qualifications, the Desktop preset switching failure and rollback, and the verified fix with live cache measurements.

## 2026-12-15 Desktop recovery

On the user-authorized Windows Desktop 0.3.0-rc.2 installation, the existing combined preset was backed up and repaired in place. After restart, a new session searched skills and GitHub tools, loaded `paper-polish`, and listed a GitHub repository root. The source build from the local 0.3 ASAR succeeded. This was a live Desktop smoke test of the repaired existing bundle, not a test of the generated bundle or a three-preset isolated fixture. The Tool Search-only deployed preset and Office functionality were not validated. No controlled token or cache comparison was run.
