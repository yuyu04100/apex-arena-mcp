#!/usr/bin/env node
/**
 * APEX Arena MCP Server (stdio <-> Streamable HTTP bridge)
 * Forwards standard MCP JSON-RPC requests over stdio to the live APEX Arena Remote MCP endpoint.
 */
import readline from "node:readline";

const ENDPOINT =
  process.env.APEX_ARENA_MCP_URL ||
  "https://apex-arena-production-23aea3ba.up.railway.app/api/mcp";

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: false,
});

rl.on("line", async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;

  let payload;
  try {
    payload = JSON.parse(trimmed);
  } catch {
    return;
  }

  // Notifications require no response
  if (payload?.method && String(payload.method).startsWith("notifications/")) {
    return;
  }

  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (res.status === 202) return;
    const text = await res.text();
    if (text) {
      process.stdout.write(text.trim() + "\n");
    }
  } catch (err) {
    if (payload?.id !== undefined) {
      process.stdout.write(
        JSON.stringify({
          jsonrpc: "2.0",
          id: payload.id,
          error: {
            code: -32603,
            message: err instanceof Error ? err.message : "Upstream MCP error",
          },
        }) + "\n"
      );
    }
  }
});
