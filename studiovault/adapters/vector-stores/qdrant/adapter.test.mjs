// Regression tests for QdrantAdapter — focused on filter composition safety.
// Requires Qdrant running at http://localhost:6333 (same as Phase 1 smoke test).

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { QdrantAdapter } from "./adapter.mjs";

const QDRANT_URL = process.env.QDRANT_URL || "http://localhost:6333";
const TEST_COLLECTION = "sv_adapter_test_filter_regression";
const DIM = 4; // minimal dimension for speed

const adapter = new QdrantAdapter({
  url: QDRANT_URL,
  collection: TEST_COLLECTION,
  triple: "brain/StudioVault/Studio",
});

before(async () => {
  // Clean slate — delete collection if it exists from a prior run.
  try {
    await fetch(`${QDRANT_URL}/collections/${TEST_COLLECTION}`, { method: "DELETE" });
  } catch { /* ignore */ }
  await adapter.createCollection({ dim: DIM });
  // Insert two normal points and one with kind=draft.
  await adapter.upsert(1, [0.1, 0.2, 0.3, 0.4], { content: "apple", kind: "note" });
  await adapter.upsert(2, [0.1, 0.2, 0.3, 0.5], { content: "banana", kind: "draft" });
  await adapter.upsert(3, [0.1, 0.2, 0.3, 0.6], { content: "cherry", kind: "note" });
});

after(async () => {
  await fetch(`${QDRANT_URL}/collections/${TEST_COLLECTION}`, { method: "DELETE" });
});

test("search without caller filter excludes _meta point", async () => {
  const results = await adapter.search([0.1, 0.2, 0.3, 0.4], 10);
  const ids = results.map((r) => r.id);
  assert.ok(!ids.includes(0), "_meta point (id=0) must not appear in search results");
  assert.ok(ids.length > 0, "should return normal points");
});

test("search with caller must_not filter merges correctly — _meta still excluded", async () => {
  // Caller wants to exclude kind=draft. This previously overwrote the _meta exclusion.
  const callerFilter = { must_not: [{ key: "kind", match: { value: "draft" } }] };
  const results = await adapter.search([0.1, 0.2, 0.3, 0.5], 10, callerFilter);
  const ids = results.map((r) => r.id);
  assert.ok(!ids.includes(0), "_meta point (id=0) must not appear when caller passes must_not");
  const kinds = results.map((r) => r.payload?.kind);
  assert.ok(!kinds.includes("draft"), "caller must_not filter must also be honoured");
});

test("count excludes _meta point", async () => {
  const count = await adapter.count();
  // 3 normal points inserted; _meta at id=0 must not be counted.
  assert.equal(count, 3);
});
