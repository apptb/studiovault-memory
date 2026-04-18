# Adapters

Pluggable adapters registered into the upstream OpenMemory core. Each adapter is self-contained so upstream rewrites don't cascade into our code.

| Subdir | Phase | Provides |
|---|---|---|
| `vector-stores/qdrant` | Phase 1 (POC) | Primary vector store on Studio (Docker, port 6333) |
| `rerankers/cross-encoder` | Phase 4 (post-POC) | Local sentence-transformers rerank — stub for now |
| `multimodal` | Phase 5 (post-POC) | Image + audio ingest; Glasses voice-first forward hook — stub for now |

## Deferred adapters (post-POC)

- **Extractor (LM Studio / Foundry)** — Phase 2 was removed from POC per 2026-04-18 user directive. For POC we store raw observation text and rely on embedding-based recall. Revisit after POC pipeline is validated end-to-end.
- **Azure MCP Server integration** — leverage the installed VS Code extension (`ms-azuretools.vscode-azure-mcp-server`) for Azure management operations (provisioning, monitoring).
- **AI Foundry embedder** — optional cloud path via `dev-vault/dev-project` already configured on this host.

## Registration contract

Each adapter exports a default factory returning an object conforming to the upstream interface shape. Verify current interfaces before implementing — upstream is mid-rewrite.
