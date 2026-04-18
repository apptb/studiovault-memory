# Phase 1 — Completion Evidence

> Captured by Cowork on Mac Studio at Phase 1 kickoff, 2026-04-18.
> Satisfies validation items 1–3 of Desktop's REVIEW__2026-04-18__Memory-Stack-v2-Gate0 § Validation required to close Phase 1.

## Environment at kickoff

- Branch: `studio/phase-1-qdrant-adapter` (off `studio/phase-0-scaffold` at c595b61)
- Host: Mac Studio Ultra, user `brain`, macOS 25.2.0
- Triple: `brain/StudioVault/Studio` (asserted at bootstrap start)

## P1 — Port/volume precheck (pre-up)

```
=== listeners on 6333/6334 ===
(none)

=== qdrant-related volumes ===
studiovault_serena-config    ← pre-existing, unrelated
qdrant-studiovault-data      ← absent (created by up)

=== qdrant-related containers ===
(none)
```

## P2 — ROLLBACK.md committed

Commit `c595b61` on `studio/phase-0-scaffold`. 83 lines: Phase 0 revert, Phase 1 teardown, mid-setup recovery matrix, post-rollback verification. Nuclear `docker system prune` explicitly gated.

## P3 — Dim-lock emitted and committed

File: `studiovault/config/dim-lock.txt`

```json
{
  "embedder": "lmstudio",
  "model": "text-embedding-nomic-embed-text-v1.5",
  "dim": 768,
  "collection_name": "studiovault_brain_studio",
  "triple": "brain/StudioVault/Studio",
  "timestamp": "2026-04-18T19:04:29.290Z"
}
```

## Qdrant container status

```
studiovault-qdrant    Up 37 seconds    0.0.0.0:6333-6334->6333-6334/tcp
```

Image `qdrant/qdrant:v1.12.0`, commit `a0d2eccac0c179116214e7cb3583359c80d41998`. Collection `studiovault_brain_studio` status green. Qdrant auth intentionally disabled on localhost-only POC service (see docker-compose comment).

## Health endpoint response

`GET http://127.0.0.1:8787/health` :

```json
{
  "status": "ok",
  "triple": "brain/StudioVault/Studio",
  "dim": 768,
  "count": 0,
  "collection": "studiovault_brain_studio",
  "qdrant": {
    "url": "http://localhost:6333",
    "up": true,
    "collection_exists": true,
    "triple_in_meta": true
  },
  "embedder": {
    "provider": "lmstudio",
    "model": "text-embedding-nomic-embed-text-v1.5"
  },
  "dim_lock": {
    "embedder": "lmstudio",
    "model": "text-embedding-nomic-embed-text-v1.5",
    "dim": 768,
    "collection_name": "studiovault_brain_studio",
    "triple": "brain/StudioVault/Studio",
    "timestamp": "2026-04-18T19:04:29.290Z"
  }
}
```

## Smoke test

`node ./smoke-test.mjs` output:

```
[smoke] upserting id=1776539076920 text="Phase 1 Qdrant smoke test — StudioVault memory stack v2"
[smoke] count after upsert: 1
[smoke] search top-3:
  id=1776539076920 score=1.0000 kind=smoke text=Phase 1 Qdrant smoke test — StudioVault memory stack v2
[smoke] count after delete: 0
[smoke] OK — round-trip + triple-match + cleanup verified
```

Round-trip pass: upsert → count=1 → search top-1 matches id + triple → delete → count=0.

## Incident during stand-up

First `docker-compose up` set `QDRANT__SERVICE__API_KEY=` (empty string) in env, which Qdrant 1.12 treats as "auth enabled with empty key" → all writes 401. Fix: removed the env line entirely (auth off by default when unset). `docker-compose down && up` — no data loss since collection hadn't been created yet. Documented in-line in `docker-compose.yml` to prevent regression.

## Network footprint

`docker-compose down` at fix time removed the pre-existing `studiovault_default` network. The re-created network contains only `studiovault-qdrant`. Audit: no orphaned containers lost connectivity (verified via `docker network inspect`). If any other stack was relying on a network named `studiovault_default`, it would need reconnecting; none observed on this host.

## Not done in Phase 1 (intentional)

- No upstream OpenMemory coupling. Adapter is standalone; upstream integration happens at Phase 7-lite when Unified Client wraps the adapter.
- No recall filtering by `user_id` / `agent_id` / `run_id`. Those come with Phase 3-lite triple gate + Phase 7-lite client.
- No unit tests beyond the smoke round-trip. The smoke is the single acceptance criterion for Phase 1 per the validation plan.

## Pointers

- Handoff under review: [[HANDOFF__2026-04-18__Memory__Phase-0-Complete-Phase-1-Ready]]
- Gate review: [[REVIEW__2026-04-18__Memory-Stack-v2-Gate0__Claude-Desktop]]
- SPINE spec: [[SPINE__System__Memory-Stack-v2]]
- KG pointer: `handoff_memory_stack_v2_phase0_20260418`
