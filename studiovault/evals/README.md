# Evals — Phase 9

Canonical query suite + triple-validity regression gate. Runs at end of each phase, not just Phase 9.

## Files (to be populated)

- `canonical.yaml` — 30–50 seed queries across StudioVault domains (medical, legal, governance, consulting, pkm).
- `triple_validity.yaml` — injection tests for the triple write-gate.
- `multimodal.yaml` — image + audio recall samples.

## Metrics

- `recall@5`, `recall@10`
- `mrr`
- `rerank_stability` (rank-correlation of vector-only vs post-rerank)
- `latency_p50`, `latency_p95` (Studio-local)
- `marker_extraction_fidelity` (did the extractor emit the right marker type?)
- `triple_rejection_rate` (should be 0% on real writes, 100% on injected-mismatched writes)

## Relationship to Gemma bakeoff

Gate pattern borrowed (Gate 1A preflight → Gate 2A raw → Gate 3A DECISION) but the eval is continuous, not a one-shot rollout ceremony.
