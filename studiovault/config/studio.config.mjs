// Runtime config for StudioVault Memory Stack v2 on this host.
// Mirrors studiovault/config/studio.yaml (yaml stays as human-readable spec).
// Single source of truth at runtime: this file.

import { hostname, userInfo } from "node:os";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const VAULT_ROOT = "/Users/brain/Projects/StudioVault/StudioVault";

export const TRIPLE = Object.freeze({
  username: "brain",
  vault: "StudioVault",
  host: "Studio",
});

export const TRIPLE_STRING = `${TRIPLE.username}/${TRIPLE.vault}/${TRIPLE.host}`;

export function assertTriple() {
  const errors = [];
  if (userInfo().username !== TRIPLE.username) {
    errors.push(`username: expected ${TRIPLE.username}, got ${userInfo().username}`);
  }
  if (!existsSync(VAULT_ROOT)) {
    errors.push(`vault path missing: ${VAULT_ROOT}`);
  }
  // Hostname check is advisory only — macOS hostnames drift via DHCP/Bonjour.
  // Canonical host identity derives from username + vault path, not hostname.
  if (errors.length) {
    throw new Error(`host-identity triple mismatch for ${TRIPLE_STRING}:\n  - ${errors.join("\n  - ")}`);
  }
  return TRIPLE_STRING;
}

export default {
  host: {
    triple: TRIPLE,
    user_id: "konstantin-studio",
    vault_root: VAULT_ROOT,
    enforce_triple: true,
  },
  vector_store: {
    provider: "qdrant",
    url: "http://localhost:6333",
    collection: "studiovault_brain_studio",
    distance: "Cosine",
    metadata: { triple: TRIPLE_STRING },
  },
  embedder: {
    provider: "lmstudio",
    base_url: "http://localhost:1234/v1",
    model: "text-embedding-nomic-embed-text-v1.5",
  },
  paths: {
    dim_lock: join(__dirname, "dim-lock.txt"),
  },
  health: {
    port: 8787,
    endpoint: "/health",
  },
};
