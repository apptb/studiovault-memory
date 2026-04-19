// Triple gate — Phase 3-lite enforcement for Studio host.
// The triple brain/StudioVault/Studio is the only valid triple on this host.
// All writes are stamped; all reads are filtered. Mismatches throw.

export const EXPECTED_TRIPLE = "brain/StudioVault/Studio";

/**
 * Assert that the given triple matches the expected host triple.
 * Throws a descriptive error on mismatch.
 * @param {string} triple
 */
export function assertTriple(triple) {
  if (triple !== EXPECTED_TRIPLE) {
    throw new Error(
      `Triple mismatch: expected "${EXPECTED_TRIPLE}", got "${triple}". ` +
      `Write rejected. Verify host (Studio), vault (StudioVault), username (brain).`
    );
  }
}

/**
 * Stamp a payload with the host triple and timestamp.
 * Returns a new object (immutable).
 * @param {Record<string, unknown>} payload
 * @returns {Record<string, unknown>}
 */
export function stampTriple(payload) {
  return {
    ...payload,
    triple: EXPECTED_TRIPLE,
    stamped_at: new Date().toISOString(),
  };
}

/**
 * Filter search hits to only those matching the expected triple.
 * Silently drops mismatches (logs to stderr in debug mode).
 * @param {Array<{payload?: Record<string, unknown>}>} hits
 * @returns {Array<{payload?: Record<string, unknown>}>}
 */
export function filterByTriple(hits) {
  return hits.filter(h => {
    const match = h.payload?.triple === EXPECTED_TRIPLE;
    if (!match && process.env.DEBUG_TRIPLE) {
      process.stderr.write(
        `[triple-gate] dropped hit id=${h.id} triple=${h.payload?.triple ?? "missing"}\n`
      );
    }
    return match;
  });
}
