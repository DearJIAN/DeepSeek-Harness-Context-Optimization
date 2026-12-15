# Architecture and request flow

```mermaid
flowchart TD
  A["Harness discovers workspace instructions, Skills and MCP"] --> P{"Session preset"}
  P --> S["Standard: original visible tools and native Skill catalog"]
  P --> T["Tool Search: per-Agent tool restriction and 160-character Skill descriptions"]
  P --> C["Tool Search + Skill Search: same restriction and native catalog proposal filtered"]
  T --> M["Search MCP by service and action"]
  C --> M
  C --> K["Search full model-invocable metadata via skills.snapshot"]
  M --> B["Unlock matching original tools in Agent scope"]
  K --> N["Load selected full body with native skill(name)"]
  S --> R["Harness request and native execution policy"]
  B --> R
  N --> R
  T -. "Select Standard in a new session" .-> S
  C -. "Select Standard in a new session" .-> S
```

- **Standard**. Its Cordis `standard.patch.yml` composes the native skills and agent bundle. MCP servers register tools with the runtime. The Agent sees the tools allowed by Harness and publishes their schemas. The native `agent/pre-step` pipeline can emit a `skill-catalog` context message. Runtime, time, global and workspace instruction handling remain native in all three modes.
- **Tool Search**. [src/index.mjs](../src/index.mjs) installs a preset-scoped restriction over the visible `mcp__` tool names, then registers `tool_search`. It searches tools already known to Harness. Up to four matches receive a brief description plus the original callable name. Explicit service filters and bilingual lexical scoring guide retrieval. The plugin replaces only its own allow mask and checks the final visible definition. Only the original runtime executor handles the actual MCP call, preserving any independent restrictions, approvals and logging. The preset also caps each injected native Skill description at 160 characters.
- **Skill Search**. [src/skill-search.mjs](../src/skill-search.mjs) prepends a listener that awaits the native `agent/pre-step` listeners, then filters proposals whose source is `skill-catalog`. Explicit `/skill-name`, other messages and reject decisions survive. `ctx.skills.snapshot` reads full metadata in current Agent/workspace scope for ranking. A query returns at most three summaries, and a request accepts up to four independent queries. CCFA preflights are returned in the required order when applicable. The model uses native `skill(name)` for the actual body. Previously recorded session catalog messages are not retroactively rewritten.
- **Restoration**. The Tool Search plugin initializes its allow set from compatible MCP names in the current session's request header. The allowed names remain in the session while the native history maintains its projected additions. Switching preset disposes the search binding on the Agent. A new session avoids carrying history from an old Standard run.

```mermaid
sequenceDiagram
  participant H as Harness Agent
  participant P as Preset plugin
  participant R as Tool registry and Skill service
  participant W as Provider adapter
  H->>P: Compose selected preset
  H->>R: Collect tools and context
  P-->>H: Apply MCP mask, filter catalog in combined mode
  H->>W: Initial declarations, history and user message
  W-->>H: tool_search or skill_search
  H->>P: Execute discovery
  P->>R: Look up metadata and activate selected original tools
  P-->>H: Names and short descriptions
  H->>W: Next step with additions and deferred tool metadata
  W-->>H: Original MCP tool call or native skill(name)
  H->>R: Native policy and execution
  R-->>H: MCP result or full Skill body
  H->>W: Continue with normal history
```

The addition-only route uses upstream request handling, including `projectToolUpdates` and deferred definitions (`defer_loading` in the Anthropic-compatible serialization). Native tool references and tool additions are part of the adapter's protocol handling. The project does not provide a separate vendor-native search endpoint. The fixture inspects the internal projected declaration and `tool-addition` block. A Harness `request/header` is a ledger of initial or changed declarations. It may be absent for individual steps and its schema bytes are not HTTP request bytes.

Cache hit rate is measured by the provider. Adding tool definitions, search results and Skill contents changes the request. A smaller total may have a smaller cache hit percentage while still using fewer absolute uncached tokens. Check absolute miss tokens, input, output, task completion, and elapsed time together.
