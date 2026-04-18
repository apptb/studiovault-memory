#!/usr/bin/env node
// Phase 1 health endpoint — returns {triple, dim, count, collection, status}.
// Intended for in-vault surface smoke-checks, not user-facing.

import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import config, { TRIPLE_STRING } from "./config/studio.config.mjs";
import { QdrantAdapter } from "./adapters/vector-stores/qdrant/adapter.mjs";

const adapter = new QdrantAdapter({
  url: config.vector_store.url,
  collection: config.vector_store.collection,
  distance: config.vector_store.distance,
  triple: TRIPLE_STRING,
});

async function healthResponse() {
  const lock = existsSync(config.paths.dim_lock)
    ? JSON.parse(readFileSync(config.paths.dim_lock, "utf8"))
    : null;
  const qdrantUp = await adapter.healthy().catch(() => false);
  let count = null, collectionOk = null, meta = null;
  if (qdrantUp) {
    collectionOk = await adapter.collectionExists().catch(() => false);
    if (collectionOk) {
      count = await adapter.count().catch(() => null);
      meta = await adapter.collectionMeta().catch(() => null);
    }
  }
  const tripleOk = meta?.triple === TRIPLE_STRING;
  return {
    status: qdrantUp && collectionOk && tripleOk ? "ok" : "degraded",
    triple: TRIPLE_STRING,
    dim: lock?.dim ?? null,
    count,
    collection: config.vector_store.collection,
    qdrant: { url: config.vector_store.url, up: qdrantUp, collection_exists: collectionOk, triple_in_meta: tripleOk },
    embedder: { provider: config.embedder.provider, model: config.embedder.model },
    dim_lock: lock,
  };
}

const server = createServer(async (req, res) => {
  if (req.method === "GET" && (req.url === config.health.endpoint || req.url === "/health")) {
    try {
      const body = await healthResponse();
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(body, null, 2));
    } catch (err) {
      res.writeHead(500, { "content-type": "application/json" });
      res.end(JSON.stringify({ status: "error", message: err.message }));
    }
    return;
  }
  res.writeHead(404, { "content-type": "application/json" });
  res.end(JSON.stringify({ error: "not found", hint: `GET ${config.health.endpoint}` }));
});

const PORT = config.health.port;
server.listen(PORT, "127.0.0.1", () => {
  console.log(`[health] listening on http://127.0.0.1:${PORT}${config.health.endpoint}`);
});
