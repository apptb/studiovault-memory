# Qdrant vector-store adapter — Phase 1

Replaces upstream's SQLite default as the primary vector store on Studio. SQLite remains usable for dev/fallback.

## Config

See `../../../config/studio.yaml#vector_store`.

## Collection metadata

The adapter writes the host-identity triple into collection metadata at create time so snapshots carry their origin:

```
triple: brain/StudioVault/Studio
```

## To build

- Docker-compose entry for Qdrant on port 6333, separate volume from `mcp/memory`.
- Implement `VectorStore` interface from upstream `packages/openmemory-js` (verify current interface — upstream mid-rewrite).
- Ensure embedder dimension matches collection config; fail loudly on mismatch.
- Add health check that exposes triple + dim + count.
