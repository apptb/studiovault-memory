#!/usr/bin/env node
// Phase 7-lite Unified Memory Client — stdio MCP server.
// Plane B (Qdrant semantic layer). One process per MCP client; all share
// the same Qdrant collection under the host triple brain/StudioVault/Studio.
//
// Tool surface (memory_* prefix, distinct from Plane A memory-gateway tools):
//   memory_store(content, kind?, source?)     → embed + upsert → {id, triple}
//   memory_search(query, top_k?, kind?)       → embed + search → {hits:[…]}
//   memory_delete(id)                         → delete → {deleted, id}
//   memory_health()                           → backends + triple status → {status, …}
//   memory_list_scopes()                      → known triples/agent_ids/run_ids
//
// Plane A tools (create_entities, search_nodes, add_observations, …) remain
// on the memory-gateway daemon at 127.0.0.1:8766 via mcp-memory-bridge.mjs.
//
// outputSchema is intentionally omitted — clients like LM Studio and Claude Desktop
// reject tools that declare outputSchema but return unstructured text content (-32600).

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
    name: "memory_store",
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
  },
  {
    name: "memory_search",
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
  },
  {
    name: "memory_delete",
    description:
      "Delete a memory from Plane B by its id (returned by memory_store). " +
      "Operates on point ids only — does not affect Qdrant collection structure.",
    inputSchema: {
      type: "object",
      properties: {
        id: {
          type: "number",
          description: "Memory id to delete (the integer returned by memory_store).",
        },
      },
      required: ["id"],
    },
  },
  {
    name: "memory_health",
    description:
      "Health check for the Unified Memory Client and its backends (Qdrant + LM Studio embedder). " +
      "Returns status, triple, dim, point count, and backend reachability.",
    inputSchema: {
      type: "object",
      properties: {},
      required: [],
    },
  },
  {
    name: "memory_list_scopes",
    description:
      "List known scopes (triples, agent_ids, run_ids) visible to this Plane B instance. " +
      "POC returns only this host's triple. Useful for surface-wiring health probes.",
    inputSchema: {
      type: "object",
      properties: {},
      required: [],
    },
  },
];

// ── Server setup ──────────────────────────────────────────────────────────────

let client; // lazily initialized on first tool call

const server = new Server(
  {
    name: "studiovault-unified-client",
    version: "0.2.0-phase7lite",
  },
  {
    capabilities: { tools: {} },
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: args } = req.params;

  if (!client) {
    try {
      client = new UnifiedMemoryClient();
    } catch (err) {
      return errorResult(`Unified Client init failed: ${err.message}`);
    }
  }

  try {
    switch (name) {
      case "memory_store": {
        const result = await client.remember(args.content, {
          kind: args.kind,
          source: args.source,
        });
        return textResult(JSON.stringify(result));
      }
      case "memory_search": {
        const hits = await client.recall(args.query, {
          top_k: args.top_k,
          kind: args.kind,
        });
        return textResult(JSON.stringify({ hits }));
      }
      case "memory_delete": {
        const result = await client.forget(args.id);
        return textResult(JSON.stringify(result));
      }
      case "memory_health": {
        const result = await client.health();
        return textResult(JSON.stringify(result));
      }
      case "memory_list_scopes": {
        const result = await client.listScopes();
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
process.stderr.write("[studiovault-unified-client] MCP server ready (Phase 7-lite v0.2, Plane B)\n");
