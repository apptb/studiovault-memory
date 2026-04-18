# Rollback runbook — StudioVault Memory Stack

> Per-phase teardown procedures. Run only what the current phase requires. All steps are reversible.

## Phase 0 (scaffold) — revert

Safe to run any time. Removes this fork's local StudioVault-specific work without touching upstream paths.

```bash
cd /Users/brain/Projects/StudioVault/tools/studiovault-memory
git checkout main                        # or wherever you want to end up
git branch -D studio/phase-0-scaffold    # drop the scaffold branch locally
# If pushed to origin and you want to abandon remotely:
#   git push origin --delete studio/phase-0-scaffold
```

No services started, no volumes created, no ports bound — nothing else to undo.

## Phase 1 (Qdrant) — teardown

Run in order. Each step is independent and idempotent.

```bash
# 1. Stop the Qdrant service
cd /Users/brain/Projects/StudioVault/tools/studiovault-memory
docker-compose -f studiovault/docker-compose.yml down

# 2. Destroy the data volume (IRREVERSIBLE — drops all embeddings)
docker volume rm qdrant-studiovault-data

# 3. Confirm no container / volume remain
docker ps -a --format '{{.Names}}' | grep qdrant-studiovault
docker volume ls --format '{{.Name}}' | grep qdrant-studiovault
# Both greps should return nothing.

# 4. Unpin ports
lsof -iTCP:6333 -sTCP:LISTEN    # should be empty
lsof -iTCP:6334 -sTCP:LISTEN    # should be empty

# 5. Revert code
git checkout main
git branch -D studio/phase-1-qdrant-adapter
# If pushed:
#   git push origin --delete studio/phase-1-qdrant-adapter
```

### If the volume was already written to and you don't want to lose it

Skip step 2. Stop the container (`down` without `-v`), preserve `qdrant-studiovault-data`, and either keep it for forensics or manually inspect via a throwaway Qdrant pointed at the same volume.

## Phase 1 — mid-setup recovery

| Symptom | Cause | Fix |
|---|---|---|
| `docker-compose up` exits with port-bind error | Something else took 6333/6334 between precheck and up | Rerun port precheck; edit `studiovault/docker-compose.yml` to `6335:6333` / `6336:6334`; update `studiovault/config/studio.yaml#vector_store.url`; retry |
| Qdrant healthy but bootstrap can't connect | DNS/network — Qdrant on default network, bootstrap on another | Attach bootstrap to same compose network or use `host.docker.internal` |
| Qdrant healthy, bootstrap connects, first embedding write errors on dim mismatch | Embedder dim ≠ collection dim | Check embedder model; drop collection (`curl -XDELETE ...`) + recreate with correct dim; update `studiovault/config/dim-lock.txt` |
| dim-lock file already exists with a different dim | Prior run locked a different embedder | Human decision: keep the existing lock (use that embedder) or destroy the volume and re-lock |

## Phase 1 — verification after rollback

```bash
docker ps -a | grep -v CONTAINER | awk '{print $NF}' | sort | diff /dev/stdin <(docker ps -a | grep -v CONTAINER | awk '{print $NF}' | sort)
# Containers should match pre-Phase-1 state.

docker volume ls --format '{{.Name}}' | grep -E 'qdrant-studiovault|studiovault-memory'
# Should return nothing.

git branch | grep phase-1
# Should return nothing (local). Remote check: gh repo view apptb/studiovault-memory --json refs or visit the repo.
```

## Contact-of-last-resort

If rollback itself misbehaves (e.g., volume stuck, network can't be removed), check:
1. `docker system df` for orphaned resources.
2. `docker system prune -f --volumes` is the nuclear option — **destroys all unused volumes across the entire Docker daemon**. Do not use unless you've confirmed no other stack (stremio-hub, mcp/memory, studiovault_serena-config, etc.) would lose data.

## Version

- Phase 0: authored 2026-04-18.
- Phase 1: placeholder above; confirmed applicable when Phase 1 branch lands.
- Post-POC phases will append sections as they ship.
