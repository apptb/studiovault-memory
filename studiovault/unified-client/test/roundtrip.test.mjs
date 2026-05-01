// Phase 7-lite round-trip test suite.
// Uses Node.js built-in test runner (no extra deps).
// Tests: remember → recall → triple enforcement → forget → count restored.
// Prerequisites: Qdrant running (localhost:6333), LM Studio embedding model loaded.

import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { UnifiedMemoryClient } from "../src/client.mjs";

const client = new UnifiedMemoryClient();

// ── Suite ─────────────────────────────────────────────────────────────────────

describe("UnifiedMemoryClient Phase 7-lite round-trip", () => {
  let probeId;
  const PROBE_CONTENT = `Phase 7-lite eval probe ${Date.now()} — brain/StudioVault/Studio`;
  const PROBE_KIND = "eval-probe";

  // P1 — Triple enforcement: constructor asserts host triple on startup
  test("constructor validates dim-lock triple (P1: triple gate active)", () => {
    // If the constructor doesn't throw, the triple in dim-lock matches EXPECTED_TRIPLE.
    // We already instantiated above; just verify the client is healthy enough to
    // read its own lock.
    const h = client._lock;
    assert.equal(h.triple, "brain/StudioVault/Studio", "dim-lock triple must match host");
    assert.ok(h.dim > 0, "dim must be a positive integer");
    assert.ok(h.collection_name, "collection_name must be non-empty");
  });

  // T1 — health
  test("health() returns ok with triple match", async () => {
    const h = await client.health();
    assert.equal(h.status, "ok", `health status should be ok, got: ${JSON.stringify(h)}`);
    assert.equal(h.triple, "brain/StudioVault/Studio");
    assert.equal(h.qdrant.triple_match, true, "collection triple must match host triple");
    assert.equal(h.plane, "B");
    assert.ok(h.qdrant.healthy, "Qdrant must be reachable");
    assert.ok(h.embedder.dim > 0);
  });

  // T2 — remember
  test("remember() embeds and upserts a probe memory", async () => {
    const result = await client.remember(PROBE_CONTENT, {
      kind: PROBE_KIND,
      source: "phase7lite-test",
    });
    assert.ok(result.id > 0, `id must be a positive integer, got ${result.id}`);
    assert.equal(result.triple, "brain/StudioVault/Studio");
    probeId = result.id;
  });

  // T3 — recall finds the probe
  test("recall() returns probe in top results with triple match", async () => {
    // small delay to avoid any eventual-consistency edge (Qdrant is synchronous with wait=true, so this is belt-and-suspenders)
    await new Promise(r => setTimeout(r, 100));
    const hits = await client.recall(PROBE_CONTENT, { top_k: 5, kind: PROBE_KIND });
    assert.ok(hits.length > 0, "recall must return at least one hit");
    const match = hits.find(h => h.id === probeId);
    assert.ok(match, `probe id ${probeId} must appear in recall results`);
    assert.equal(match.triple, "brain/StudioVault/Studio", "recalled hit must have correct triple");
    assert.ok(match.score > 0.5, `score should be high for near-identical query, got ${match.score}`);
  });

  // T4 — forget removes the probe
  test("forget() deletes probe; subsequent recall does not find it", async () => {
    assert.ok(probeId, "probeId must be set from T2");
    const del = await client.forget(probeId);
    assert.equal(del.deleted, true);
    assert.equal(del.id, probeId);

    await new Promise(r => setTimeout(r, 100));
    const hits = await client.recall(PROBE_CONTENT, { top_k: 5, kind: PROBE_KIND });
    const match = hits.find(h => h.id === probeId);
    assert.equal(match, undefined, `probe id ${probeId} must not appear after forget()`);
  });

  // T5 — input validation
  test("remember() rejects empty content", async () => {
    await assert.rejects(
      () => client.remember(""),
      /non-empty/,
      "should throw on empty content"
    );
  });

  test("recall() rejects empty query", async () => {
    await assert.rejects(
      () => client.recall(""),
      /non-empty/,
      "should throw on empty query"
    );
  });

  test("forget() rejects invalid id", async () => {
    await assert.rejects(
      () => client.forget(-1),
      /invalid id/,
      "should throw on negative id"
    );
  });

  // T6 — listScopes (C3 amendment: memory_list_scopes)
  test("listScopes() returns this host's triple", async () => {
    const scopes = await client.listScopes();
    assert.ok(Array.isArray(scopes.triples), "triples must be an array");
    assert.ok(scopes.triples.includes("brain/StudioVault/Studio"), "must include host triple");
    assert.ok(Array.isArray(scopes.agent_ids), "agent_ids must be an array");
    assert.ok(Array.isArray(scopes.run_ids), "run_ids must be an array");
  });
});
