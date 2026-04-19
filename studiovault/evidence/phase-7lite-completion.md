# Phase 7-lite Completion Evidence

**Date**: 2026-04-18
**Branch**: `studio/phase-7lite-unified-client`
**Triple**: `brain/StudioVault/Studio`

## Test Results (P1 gate — round-trip green)

```
▶ UnifiedMemoryClient Phase 7-lite round-trip
  ✔ constructor validates dim-lock triple (P1: triple gate active) (0.31825ms)
  ✔ health() returns ok with triple match (23.985458ms)
  ✔ remember() embeds and upserts a probe memory (346.955208ms)
  ✔ recall() returns probe in top results with triple match (129.52675ms)
  ✔ forget() deletes probe; subsequent recall does not find it (132.907417ms)
  ✔ remember() rejects empty content (0.839542ms)
  ✔ recall() rejects empty query (0.170458ms)
  ✔ forget() rejects invalid id (0.15375ms)
✔ UnifiedMemoryClient Phase 7-lite round-trip (635.739084ms)
tests 8 | pass 8 | fail 0
```

## Artifacts

| File | Purpose |
|---|---|
| `studiovault/unified-client/src/triple-gate.mjs` | Triple enforcement (assertTriple, stampTriple, filterByTriple) |
| `studiovault/unified-client/src/client.mjs` | UnifiedMemoryClient (remember/recall/forget/health) |
| `studiovault/unified-client/mcp-server.mjs` | stdio MCP server exposing 4 tools with inputSchema+outputSchema |
| `studiovault/unified-client/package.json` | @modelcontextprotocol/sdk dep |
| `studiovault/unified-client/test/roundtrip.test.mjs` | 8-test node:test suite |

## Tool surface (Plane B — distinct from Plane A)

| Tool | Description |
|---|---|
| `remember(content, kind?, source?)` | Embed + upsert to Qdrant; returns `{id, triple}` |
| `recall(query, top_k?, kind?)` | Embed query + vector search; returns `{hits:[{id,score,content,kind,source,triple}]}` |
| `forget(id)` | Delete point by id; returns `{deleted, id}` |
| `health()` | Backends status + triple assertion; returns `{status, triple, plane, embedder, qdrant}` |

Plane A tools (create_entities, search_nodes, add_observations, …) remain on the
memory-gateway daemon at 127.0.0.1:8766. No tool-name overlap.

## Phase 8 — Surface wiring status

Config backup committed to `studiovault/evidence/phase-8-surface-backups/`.

Surface wiring requires explicit user authorization per surface (MCP config self-modification
is gated). Desktop Gate 1 checkpoint needed before wiring remaining surfaces.

MCP server entry to add to each surface config:

```json
"studiovault-memory": {
  "command": "node",
  "args": ["/Users/brain/Projects/studiovault-memory/studiovault/unified-client/mcp-server.mjs"],
  "timeout": 30000,
  "description": "Plane B semantic memory (Qdrant) — remember/recall/forget/health. Phase 7-lite."
}
```

Surfaces and their config paths:

| Surface | Config path |
|---|---|
| Claude Code CLI | `~/.claude/mcp-config.json` |
| Claude Desktop | `~/Library/Application Support/Claude/claude_desktop_config.json` |
| VS Code Insiders | `.vscode/mcp.json` (project-local) |

## Qdrant state at completion

- Collection: `studiovault_brain_studio`
- Status: green
- Points: 1 (the _meta point only — probe was store+delete verified clean)
- Health endpoint: `http://localhost:6333/healthz` → `healthz check passed`

## Precondition status

| P# | Requirement | Status |
|---|---|---|
| P1 | Unified Client round-trip test green | ✅ 8/8 pass |
| P2 | Tool-name contract locked at Desktop Gate 1 | ⏳ Awaiting Desktop checkpoint |
| P3 | Per-surface config backup | ✅ mcp-config.json backed up |
| P4 | First surface (Claude Code CLI) wired and round-trip green | ⏳ Awaiting user authorization for config edit |
