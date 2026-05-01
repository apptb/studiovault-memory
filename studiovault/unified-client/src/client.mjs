// UnifiedMemoryClient — Phase 7-lite (Plane B only).
// Wraps QdrantAdapter + embed() to provide remember/recall/forget/health.
// Does NOT write to Plane A (memory-gateway KG). Plane A handles structured
// entity-graph operations via its own MCP surface (create_entities, search_nodes…).
// Plane B handles unstructured semantic text via this client (remember/recall).

import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { QdrantAdapter } from "../../adapters/vector-stores/qdrant/adapter.mjs";
import { embed } from "../../lib/embed.mjs";
import {
  EXPECTED_TRIPLE,
  assertTriple,
  stampTriple,
  filterByTriple,
} from "./triple-gate.mjs";

const __dir = dirname(fileURLToPath(import.meta.url));

function loadDimLock() {
  const p = resolve(__dir, "../../config/dim-lock.txt");
  try {
    return JSON.parse(readFileSync(p, "utf8"));
  } catch (err) {
    throw new Error(
      `dim-lock.txt not found at ${p}. Run bootstrap.mjs first. (${err.message})`
    );
  }
}

export class UnifiedMemoryClient {
  constructor() {
    const lock = loadDimLock();
    assertTriple(lock.triple); // fail fast if dim-lock was written by wrong host

    this._lock = lock;
    this._dim = lock.dim;
    this._adapter = new QdrantAdapter({
      url: "http://localhost:6333",
      collection: lock.collection_name,
      triple: EXPECTED_TRIPLE,
    });
    this._embedCfg = {
      base_url: "http://localhost:1234/v1",
      model: lock.model,
    };
  }

  /**
   * Store text as a semantic memory in Plane B (Qdrant).
   * @param {string} content  - The text to store.
   * @param {{kind?: string, source?: string}} [opts]
   * @returns {Promise<{id: number, triple: string}>}
   */
  async remember(content, opts = {}) {
    if (!content?.trim()) {
      throw new Error("remember: content must be non-empty");
    }

    const { vectors } = await embed(this._embedCfg, content);
    const vec = vectors[0];
    if (vec.length !== this._dim) {
      throw new Error(
        `Embedder dim mismatch: expected ${this._dim}, got ${vec.length}. ` +
        `Has the embedding model changed? Re-run bootstrap.mjs to re-lock.`
      );
    }

    const id = Date.now(); // monotonic int id — sufficient for POC; collision-safe in practice
    const payload = stampTriple({
      content,
      kind: opts.kind ?? "note",
      source: opts.source ?? "unified-client",
    });

    await this._adapter.upsert(id, vec, payload);
    return { id, triple: EXPECTED_TRIPLE };
  }

  /**
   * Recall semantically similar memories from Plane B (Qdrant).
   * @param {string} query
   * @param {{top_k?: number, kind?: string}} [opts]
   * @returns {Promise<Array<{id: number, score: number, content: string, kind: string, source: string, triple: string}>>}
   */
  async recall(query, opts = {}) {
    if (!query?.trim()) {
      throw new Error("recall: query must be non-empty");
    }

    const topK = Math.max(1, Math.min(opts.top_k ?? 5, 50)); // clamp 1–50
    const { vectors } = await embed(this._embedCfg, query);

    const qdrantFilter = opts.kind
      ? { must: [{ key: "kind", match: { value: opts.kind } }] }
      : undefined;

    const hits = await this._adapter.search(vectors[0], topK, qdrantFilter);
    const valid = filterByTriple(hits);

    return valid.map(h => ({
      id: h.id,
      score: h.score,
      content: h.payload?.content ?? "",
      kind: h.payload?.kind ?? "note",
      source: h.payload?.source ?? "",
      triple: h.payload?.triple ?? "",
    }));
  }

  /**
   * Delete a memory from Plane B by id.
   * @param {number|string} id
   * @returns {Promise<{deleted: boolean, id: number}>}
   */
  async forget(id) {
    const numId = Number(id);
    if (!Number.isFinite(numId) || numId <= 0) {
      throw new Error(`forget: invalid id "${id}" — must be a positive integer`);
    }
    await this._adapter.delete(numId);
    return { deleted: true, id: numId };
  }

  /**
   * List known scopes (triples) visible to this client instance.
   * POC: returns only this host's triple derived from dim-lock.
   * @returns {Promise<{triples: string[], agent_ids: string[], run_ids: string[]}>}
   */
  async listScopes() {
    return {
      triples: [EXPECTED_TRIPLE],
      agent_ids: [this._lock.agent_id ?? "claude-code-local"],
      run_ids: [this._lock.run_id ?? "studiovault-v1"],
    };
  }

  /**
   * Health check for the Unified Client and its backends.
   * @returns {Promise<object>}
   */
  async health() {
    const [qdrantOk, count, collectionMeta] = await Promise.all([
      this._adapter.healthy().catch(() => false),
      this._adapter.count().catch(() => -1),
      this._adapter.collectionMeta().catch(() => null),
    ]);

    const collectionTriple = collectionMeta?.triple ?? null;
    const tripleMatch = collectionTriple === EXPECTED_TRIPLE;

    return {
      status: qdrantOk && tripleMatch ? "ok" : "degraded",
      triple: EXPECTED_TRIPLE,
      plane: "B",
      embedder: {
        provider: "lmstudio",
        model: this._embedCfg.model,
        dim: this._dim,
        url: this._embedCfg.base_url,
      },
      qdrant: {
        healthy: qdrantOk,
        collection: this._lock.collection_name,
        count,
        collection_triple: collectionTriple,
        triple_match: tripleMatch,
      },
    };
  }
}
