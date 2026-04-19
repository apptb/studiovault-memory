#!/usr/bin/env node
// Phase 7-lite Unified Memory Client — stdio MCP server.
// Plane B (Qdrant semantic layer). One process per MCP client; all share
// the same Qdrant collection under the host triple brain/StudioVault/Studio.
//
// Tool surface (distinct from Plane A memory-gateway tools):
//   remember(content, kind?, source?)   → embed + upsert → {id, triple}
//   recall(query, top_k?, kind?)        → embed + search → [{id, score, content, …}]
//   forget(id)                          → delete → {deleted, id}
//   health()                            → backends + triple status → {status, …}
//
// Plane A tools (create_entities, search_nodes, add_observations, …) remain
// on the memory-gateway daemon at 127.0.0.1:8766 via mcp-memory-bridge.mjs.

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

import { UnifiedMemoryClient } from "./src/client.mjs";

// ── Tool definitions ──────────────────────────────────────────────────────────

const TOOLS = [
  {
    name: "remember",
    description:
      "Store a piece of text as a semantic memory in Plane B (Qdrant vector store). " +
      "Returns the assigned id. Distinct from Plane A (create_entities/add_observations) " +
      "— use this for unstructured prose memories, not entity-graph data.",
    inputSchema: {
      type: "object",
      properties: {
        content: {
          type: "string",
          description: "Text to store as a semantic memory. Required, non-empty.",
        },
        kind: {
          type: "string",
          description: "Optional category tag (e.g. 'note', 'fact', 'decision'). Defaults to 'note'.",
        },
        source: {
          type: "string",
          description: "Optional provenance label (e.g. 'claude-code-cli'). Defaults to 'unified-client'.",
        },
      },
      required: ["content"],
    },
    outputSchema: {
      type: "object",
      properties: {
        id:     { type: "number",  description: "Assigned memory id (timestamp-based integer)." },
        triple: { type: "string",  description: "Host triple that owns this memory." },
      },
      required: ["id", "triple"],
    },
  },
  {
    name: "recall",
    description:
      "Retrieve semantically similar memories from Plane B (Qdrant). " +
      "Embeds the query and returns the top-k nearest matches filtered to this host's triple. " +
      "Distinct from Plane A (search_nodes) — searches unstructured prose, not entity-graph data.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Natural-language query to search for. Required, non-empty.",
        },
        top_k: {
          type: "number",
          description: "Max results to return (1–50, default 5).",
        },
        kind: {
          type: "string",
          description: "Optional filter by kind tag (e.g. 'note', 'fact'). Omit for all kinds.",
        },
      },
      required: ["query"],
    },
    outputSchema: {
      type: "object",
      properties: {
        hits: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id:      { type: "number" },
              score:   { type: "number" },
              content: { type: "string" },
              kind:    { type: "string" },
              source:  { type: "string" },
              triple:  { type: "string" },
            },
          },
        },
      },
      required: ["hits"],
    },
  },
  {
    name: "forget",
    description:
      "Delete a memory from Plane B by its id (returned by remember). " +
      "Operates on point ids only — does not affect Qdrant collection structure.",
    inputSchema: {
      type: "object",
      properties: {
        id: {
          type: "number",
          description: "Memory id to delete (the integer returned by remember).",
        },
      },
      required: ["id"],
    },
    outputSchema: {
      type: "object",
      properties: {
        deleted: { type: "boolean" },
        id:      { type: "number" },
      },
      required: ["deleted", "id"],
    },
  },
  {
    name: "health",
    description:
      "Health check for the Unified Memory Client and its backends (Qdrant + LM Studio embedder). " +
      "Returns status, triple, dim, point count, and backend reachability.",
    inputSchema: {
      type: "object",
      properties: {},
      required: [],
    },
    outputSchema: {
      type: "object",
      properties: {
        status:   { type: "string", enum: ["ok", "degraded"] },
        triple:   { type: "string" },
        plane:    { type: "string" },
        embedder: { type: "object" },
        qdrant:   { type: "object" },
      },
      required: ["status", "triple"],
    },
  },
];

// ── Server setup ──────────────────────────────────────────────────────────────

let client; // lazily initialized after transport connect

const server = new Server(
  {
    name: "studiovault-unified-client",
    version: "0.1.0-phase7lite",
  },
  {
    capabilities: { tools: {} },
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: args } = req.params;

  // Lazy-init: first tool call triggers client construction (validates dim-lock, triple, etc.)
  if (!client) {
    try {
      client = new UnifiedMemoryClient();
    } catch (err) {
      return errorResult(`Unified Client init failed: ${err.message}`);
    }
  }

  try {
    switch (name) {
      case "remember": {
        const result = await client.remember(args.content, {
          kind: args.kind,
          source: args.source,
        });
        return textResult(JSON.stringify(result));
      }
      case "recall": {
        const hits = await client.recall(args.query, {
          top_k: args.top_k,
          kind: args.kind,
        });
        return textResult(JSON.stringify({ hits }));
      }
      case "forget": {
        const result = await client.forget(args.id);
        return textResult(JSON.stringify(result));
      }
      case "health": {
        const result = await client.health();
        return textResult(JSON.stringify(result));
      }
      default:
        return errorResult(`Unknown tool: ${name}`);
    }
  } catch (err) {
    return errorResult(err.message);
  }
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function textResult(text) {
  return { content: [{ type: "text", text }] };
}

function errorResult(message) {
  return { content: [{ type: "text", text: message }], isError: true };
}

// ── Start ─────────────────────────────────────────────────────────────────────

const transport = new StdioServerTransport();
await server.connect(transport);
process.stderr.write("[studiovault-unified-client] MCP server ready (Phase 7-lite, Plane B)\n");
