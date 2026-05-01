// Qdrant adapter — thin wrapper over Qdrant's HTTP API.
// Self-contained; no upstream OpenMemory coupling. Upstream integration
// happens later (Phase 7-lite Unified Client) by wrapping this adapter.

// id=0 is reserved for collection-level metadata; excluded from all search/count results.
const META_POINT_ID = 0;

export class QdrantAdapter {
  /**
   * @param {{url: string, collection: string, distance?: string, triple?: string}} cfg
   */
  constructor(cfg) {
    this.url = cfg.url.replace(/\/$/, "");
    this.collection = cfg.collection;
    this.distance = cfg.distance ?? "Cosine";
    this.triple = cfg.triple ?? null;
  }

  async #req(method, path, body) {
    const res = await fetch(`${this.url}${path}`, {
      method,
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok && res.status !== 404) {
      throw new Error(`qdrant ${method} ${path}: ${res.status} ${res.statusText} — ${await res.text()}`);
    }
    return res.status === 404 ? null : res.json();
  }

  async healthy() {
    const r = await fetch(`${this.url}/healthz`);
    return r.ok;
  }

  async collectionExists() {
    const r = await this.#req("GET", `/collections/${this.collection}`);
    return !!r;
  }

  async createCollection({ dim }) {
    if (!this.triple) throw new Error("QdrantAdapter: triple required before createCollection");
    await this.#req("PUT", `/collections/${this.collection}`, {
      vectors: { size: dim, distance: this.distance },
    });
    // Stamp triple + provenance into collection-level payload index so any
    // snapshot carries its origin. Qdrant has no collection metadata field;
    // we store it as a special _meta point at id=0.
    await this.upsert(META_POINT_ID, new Array(dim).fill(0), {
      _meta: true,
      triple: this.triple,
      created: new Date().toISOString(),
      dim,
      distance: this.distance,
      note: "Collection-level metadata. Do not read as a memory.",
    });
  }

  async upsert(id, vector, payload) {
    return this.#req("PUT", `/collections/${this.collection}/points?wait=true`, {
      points: [{ id, vector, payload }],
    });
  }

  async search(vector, topK = 5, filter) {
    const body = { vector, limit: topK, with_payload: true };
    // Merge caller filter with the mandatory _meta exclusion so the metadata point
    // (id=0) never appears in results regardless of what filter the caller passes.
    const callerFilter = filter ?? {};
    body.filter = {
      ...callerFilter,
      must_not: [
        { key: "_meta", match: { value: true } },
        ...(callerFilter.must_not ?? []),
      ],
    };
    const r = await this.#req("POST", `/collections/${this.collection}/points/search`, body);
    return r?.result ?? [];
  }

  async delete(id) {
    return this.#req("POST", `/collections/${this.collection}/points/delete?wait=true`, {
      points: [id],
    });
  }

  async count() {
    const r = await this.#req("POST", `/collections/${this.collection}/points/count`, {
      exact: true,
      filter: { must_not: [{ key: "_meta", match: { value: true } }] },
    });
    return r?.result?.count ?? 0;
  }

  async collectionMeta() {
    const r = await this.#req("POST", `/collections/${this.collection}/points/scroll`, {
      limit: 1,
      filter: { must: [{ key: "_meta", match: { value: true } }] },
      with_payload: true,
    });
    return r?.result?.points?.[0]?.payload ?? null;
  }
}
