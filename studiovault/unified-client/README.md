# Unified Memory Client MCP server — Phase 7

Single MCP server every surface on this host talks to. Fans writes to both the existing `mcp/memory` KG (Plane A) and the OpenMemory semantic plane (Plane B).

## Tool surface

- `remember(content, scope)` → write to both planes; reject on triple mismatch
- `recall(query, scope, mode)` → route exact to A, semantic to B, hybrid merges
- `recall_semantic(query, scope, top_k)` — B only
- `recall_exact(query, scope)` — A only
- `forget(id)` → tombstone on both planes
- `reconcile_status()` → last-reconcile timestamp + divergence counts
- `list_scopes()` → known `agent_id` / `run_id` under local triple
- `health()` → expected triple, upstream versions, backend statuses

## Triple enforcement

On startup: derive triple from host env (`whoami`, hostname, vault path). Assert. Any `remember()` whose `origin_triple` ≠ derived triple → reject with clear error, log to `_system/logs/memory-triple-rejects-YYYY-MM-DD.jsonl`.
