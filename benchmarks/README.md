# Benchmark data and tools

- [fixture-windows.json](data/fixture-windows.json) records three independent runs per preset on native Harness with a deterministic adapter and real stdio MCP. Its usage arrays are empty.
- [provider-historical.json](data/provider-historical.json) records the historical Desktop matched greeting and composite tasks. Its request counts come from local Harness header events.
- [provider-phase2-historical.json](data/provider-phase2-historical.json) records the earlier isolated three-preset provider greetings and a first-observed combined sample. Its requests carry JSON body bytes and counts from the account route's fetch boundary. This environment had a different set of visible tools than Desktop.

Each usage row is `[turn, step, miss, cacheRead, cacheWrite, output]`. Times are milliseconds. Raw events and provider responses stay local. Replay aggregate statistics with `node benchmarks/compare.mjs <file>`.

Run `run.ps1` as a separate PowerShell process using the instructions in [installation](../docs/install.md). The optional live run requires a lab-specific authorized account and the pinned route. It records only numeric wire measurements under `wire` when the adapter uses the expected official endpoint. An empty wire array means body metrics were unavailable. The fetch wrapper forwards original requests unchanged and deliberately avoids logging headers or content.

See [validation](../docs/validation.md) for numeric results and limitations.
