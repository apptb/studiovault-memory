#!/usr/bin/env node
// Phase 1 bootstrap — one-shot init for the Qdrant + LM Studio combo.
// Probes the embedder for its dim, creates the collection, emits dim-lock.txt.
// Idempotent: reruns are safe if dim-lock and collection agree.

import { writeFileSync, existsSync, readFileSync } from "node:fs";
import config, { TRIPLE_STRING, assertTriple } from "./config/studio.config.mjs";
import { embed } from "./lib/embed.mjs";
import { QdrantAdapter } from "./adapters/vector-stores/qdrant/adapter.mjs";

async function main() {
  const triple = assertTriple();
  console.log(`[bootstrap] triple: ${triple}`);

  // 1. Probe embedder
  console.log(`[bootstrap] probing embedder ${config.embedder.base_url} model=${config.embedder.model}`);
  const probe = await embed(config.embedder, "dim probe");
  const dim = probe.dim;
  console.log(`[bootstrap] embedder dim=${dim} model=${probe.model}`);

  // 2. Dim-lock check / emit
  const lockPath = config.paths.dim_lock;
  let existingLock = null;
  if (existsSync(lockPath)) {
    existingLock = JSON.parse(readFileSync(lockPath, "utf8"));
    if (existingLock.dim !== dim) {
      throw new Error(
        `dim-lock mismatch: lock=${existingLock.dim} probe=${dim}. ` +
        `Either restore the previous embedder or destroy the Qdrant volume and re-lock.`
      );
    }
    if (existingLock.collection_name !== config.vector_store.collection) {
      throw new Error(
        `dim-lock collection mismatch: lock=${existingLock.collection_name} config=${config.vector_store.collection}`
      );
    }
    console.log(`[bootstrap] dim-lock ok (existing): ${JSON.stringify(existingLock)}`);
  }

  // 3. Qdrant health + collection
  const adapter = new QdrantAdapter({
    url: config.vector_store.url,
    collection: config.vector_store.collection,
    distance: config.vector_store.distance,
    triple,
  });
  if (!(await adapter.healthy())) {
    throw new Error(`qdrant unhealthy at ${config.vector_store.url}`);
  }
  const exists = await adapter.collectionExists();
  if (exists) {
    console.log(`[bootstrap] collection ${config.vector_store.collection} already exists`);
  } else {
    console.log(`[bootstrap] creating collection ${config.vector_store.collection} dim=${dim}`);
    await adapter.createCollection({ dim });
  }
  const meta = await adapter.collectionMeta();
  console.log(`[bootstrap] collection meta: ${JSON.stringify(meta)}`);

  // 4. Emit (or re-emit) dim-lock.txt as canonical record
  const lock = {
    embedder: config.embedder.provider,
    model: probe.model,
    dim,
    collection_name: config.vector_store.collection,
    triple,
    timestamp: new Date().toISOString(),
  };
  writeFileSync(lockPath, JSON.stringify(lock, null, 2) + "\n");
  console.log(`[bootstrap] wrote ${lockPath}`);
  console.log(`[bootstrap] OK: ${JSON.stringify(lock)}`);
}

main().catch((err) => {
  console.error(`[bootstrap] FAIL: ${err.message}`);
  process.exit(1);
});
