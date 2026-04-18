# Cross-encoder reranker adapter — Phase 4

Local sentence-transformers cross-encoder for reranking vector-retrieved candidates.

## Default model

`sentence-transformers/ms-marco-MiniLM-L-6-v2` — strong baseline, small, fast on Apple Silicon.

## Interface

```
rerank(query: str, candidates: List[{id, text, score}], top_k: int) -> List[{id, text, score, rerank_score}]
```

## Pluggability

Interface matches a future Cohere Rerank v4 Pro adapter (MBP-track concern). No core changes should be needed to swap.
