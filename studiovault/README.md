# StudioVault Memory Stack

StudioVault-specific extensions to the forked CaviraOSS/OpenMemory base. All code here is isolated from upstream to keep sync clean (see `../UPSTREAM.md`).

## POC scope (now)

1. **Qdrant** as vector store (replaces upstream SQLite default)
2. **Host-identity triple gate** (`brain/StudioVault/Studio`) enforced on every write
3. **Unified Memory Client MCP** with `remember` / `recall` / `forget` / `health` / `list_scopes`
4. **Basic surface wiring** on this host: Claude Code CLI, Cowork, claude-code-local, VS Code Insiders
5. **Minimal eval gate**: triple-validity + basic recall sanity

**Explicitly out of scope for POC** (removed per 2026-04-18 user directive): custom fact extractor (LM Studio), per-domain custom instruction templates, reranker, multimodal ingest, OpenAI-compat shim. All deferred to post-POC phases.

## Layout

```
studiovault/
├── config/
│   └── studio.yaml                      # this host's config (POC-scope)
├── adapters/
│   ├── vector-stores/qdrant/            # Phase 1 (POC) — primary vector store
│   ├── rerankers/cross-encoder/         # Phase 4 (post-POC) — stub
│   └── multimodal/                      # Phase 5 (post-POC) — stub; Glasses voice-first hook preserved
├── instructions/                        # Phase 3-full (post-POC) — templates deferred
│   ├── brain__StudioVault__Studio/      # base.md kept as reference; domain-*.md deferred
│   └── app__Vault__MBP/                 # peer-host stub (MBP track deferred)
├── unified-client/                      # Phase 7 (POC) — MCP with triple gate
└── evals/                               # Phase 9-lite (POC) — triple-validity + recall sanity
```

## Host environment discovered (2026-04-18)

VS Code Insiders on this host has extensive Azure/Foundry tooling already installed:

- **`ms-azuretools.vscode-azure-mcp-server`** — Azure management as MCP tools (useful for provisioning and ops)
- **`teamsdevapp.vscode-ai-foundry`** — AI Foundry agent dev in-IDE
- **`ms-azuretools.vscode-azure-github-copilot`** + Azure Copilot model routing (gpt-5-pro, gpt-5.2-codex, claude-opus-4.5, etc. on `dev-vault.openai.azure.com`)
- **`ms-windows-ai-studio.windows-ai-studio`** — AI Toolkit for local + Azure model serving
- **`ms-azuretools.vscode-containers`** — container management (Qdrant Docker ops)

These capabilities mean POC can optionally run the embedder against Azure's `dev-vault` deployment as a switchable alternative to LM Studio. Default stays local (capability-preservation). See `config/studio.yaml#embedder` for the switch.

## Host-identity triple

Every memory written on this host must carry the triple `brain/StudioVault/Studio`. The Unified Memory Client (Phase 7) rejects mismatched writes. See `/Users/brain/Projects/StudioVault/StudioVault/00_System/Documentation/SPINE__System__Memory-Stack-v2.md` for the architectural spec.

## Not in scope (do not touch during this build)

- MBP peer host (`app/Vault/MBP`) and its Foundry-backed track.
- Other vault at `/Users/app/projects/obsidianvault/Vault`.
- Voice-first Glasses config — audio adapter stays modular for later, but Glasses logic is not built here.
