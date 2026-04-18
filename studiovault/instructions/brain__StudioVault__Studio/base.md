# Base extractor instructions — brain/StudioVault/Studio

Applied to every memory extracted on this host when no domain-specific template matches.

## Marker discipline

When extracting facts from source text, emit structured markers so downstream retrieval can filter and rank on type:

- **`DECISION:`** — strategic or architectural choices with rationale. Include who decided, when, and the alternatives considered if present in source.
- **`POINTER:`** — references to vault notes, external URLs, or canonical sources. Preserve the exact path/URL.
- **`FACT:`** — atomic observations about people, systems, state, or events. Must be falsifiable.
- **`ALIAS:`** — synonyms, codes, or alternate names for an entity, to aid discoverability.

Emit at most one marker per memory. If a source sentence fits multiple types, split into multiple memories.

## Host-identity triple (structural invariant)

Every extracted memory MUST carry `origin_triple: brain/StudioVault/Studio` in its metadata. The Unified Memory Client derives this from host environment at write time and asserts. You do not need to emit it — but the text you extract MUST NOT encode a conflicting triple.

## Vault-scope reminder

- This host's authoritative vault: `/Users/brain/Projects/StudioVault/StudioVault`
- Read-only mirrors of other vaults may be present locally; **do not extract memories from mirror paths**. If the source file lives under a mirror path, emit no memory and return empty.

## Filename convention (for `POINTER:` markers)

StudioVault filenames follow `TYPE__YYYY-MM-DD__Entity__Title.md`. Preserve the full filename in pointers, not just the title.

## Format

Return extracted memories as a JSON array. Each element:

```json
{
  "marker": "DECISION" | "POINTER" | "FACT" | "ALIAS",
  "text": "...",
  "source_span": {"start_line": N, "end_line": N},
  "entities": ["..."],
  "confidence": 0.0-1.0
}
```

Do not include the host-identity triple in the output; the client adds it.
