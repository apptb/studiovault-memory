#!/usr/bin/env node
// Phase 1 smoke test — upsert + search + delete round-trip.
// Writes one synthetic memory, queries it back, cleans up.

import config, { TRIPLE_STRING } from "./config/studio.config.mjs";
import { embed } from "./lib/embed.mjs";
import { QdrantAdapter } from "./adapters/vector-stores/qdrant/adapter.mjs";

async function main() {
  const adapter = new QdrantAdapter({
    url: config.vector_store.url,
    collection: config.vector_store.collection,
    distance: config.vector_store.distance,
    triple: TRIPLE_STRING,
  });

  const testId = Date.now();                           // uint64, unique-enough for POC
  const text = "Phase 1 Qdrant smoke test — StudioVault memory stack v2";
  console.log(`[smoke] upserting id=${testId} text="${text}"`);

  const probe = await embed(config.embedder, text);
  await adapter.upsert(testId, probe.vectors[0], {
    text,
    triple: TRIPLE_STRING,
    kind: "smoke",
    created: new Date().toISOString(),
  });

  const countAfter = await adapter.count();
  console.log(`[smoke] count after upsert: ${countAfter}`);

  const results = await adapter.search(probe.vectors[0], 3);
  console.log(`[smoke] search top-3:`);
  for (const r of results) {
    console.log(`  id=${r.id} score=${r.score.toFixed(4)} kind=${r.payload?.kind} text=${(r.payload?.text ?? "").slice(0, 60)}`);
  }

  const topHit = results[0];
  if (!topHit || topHit.id !== testId) {
    throw new Error(`smoke fail: top hit id=${topHit?.id} expected=${testId}`);
  }
  if (topHit.payload?.triple !== TRIPLE_STRING) {
    throw new Error(`smoke fail: payload triple=${topHit.payload?.triple} expected=${TRIPLE_STRING}`);
  }

  await adapter.delete(testId);
  const countFinal = await adapter.count();
  console.log(`[smoke] count after delete: ${countFinal}`);

  if (countFinal !== 0) {
    throw new Error(`smoke fail: final count=${countFinal} expected=0`);
  }

  console.log(`[smoke] OK — round-trip + triple-match + cleanup verified`);
}

main().catch((err) => {
  console.error(`[smoke] FAIL: ${err.message}`);
  process.exit(1);
});
