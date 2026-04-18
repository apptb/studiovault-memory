// LM Studio (OpenAI-compat) embedding client.
// Zero dependencies; uses global fetch (Node 18+).

/**
 * Embed one or more inputs.
 * @param {{base_url: string, model: string}} cfg
 * @param {string | string[]} input
 * @returns {Promise<{model: string, dim: number, vectors: number[][]}>}
 */
export async function embed(cfg, input) {
  const inputs = Array.isArray(input) ? input : [input];
  const res = await fetch(`${cfg.base_url}/embeddings`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: cfg.model, input: inputs }),
  });
  if (!res.ok) {
    throw new Error(`embed failed: ${res.status} ${res.statusText} — ${await res.text()}`);
  }
  const json = await res.json();
  const vectors = (json.data ?? []).map((d) => d.embedding);
  if (!vectors.length || !vectors[0]?.length) {
    throw new Error(`embed returned no vectors: ${JSON.stringify(json).slice(0, 300)}`);
  }
  return { model: json.model ?? cfg.model, dim: vectors[0].length, vectors };
}
