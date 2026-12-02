import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { runLikeVercel } from "./node-like-vercel.mjs";

runLikeVercel(import.meta.url);

const root = process.cwd();
const outDir = resolve(root, ".mcp-check");

function fail(msg) {
  console.error(`mcp-check failed: ${msg}`);
  process.exit(1);
}

async function parsePayload(res) {
  const ct = res.headers.get("content-type") ?? "";
  const body = await res.text();
  if (ct.includes("application/json")) return JSON.parse(body);
  if (ct.includes("text/event-stream")) {
    const dataLine = body.split(/\r?\n/).find((l) => l.startsWith("data: "));
    if (!dataLine) fail(`SSE response had no data line:\n${body}`);
    return JSON.parse(dataLine.slice(6));
  }
  fail(`Unexpected content-type ${ct}:\n${body}`);
}

async function post(handler, payload, headers = {}) {
  return handler.fetch(
    new Request("https://example.invalid/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        ...headers,
      },
      body: JSON.stringify(payload),
    }),
  );
}

rmSync(outDir, { recursive: true, force: true });

try {
  execFileSync(
    resolve(root, "node_modules/.bin/tsc"),
    ["-p", "tsconfig.mcp.json", "--noEmit", "false", "--outDir", outDir],
    { stdio: "inherit" },
  );
} catch {
  fail("tsc compilation of MCP server failed");
}

let mod;
try {
  mod = await import(pathToFileURL(resolve(outDir, "api/mcp.js")).href);
} catch (err) {
  fail(`could not load compiled api/mcp.js: ${err instanceof Error ? err.message : String(err)}`);
}

const handler = mod.default;
if (!handler || typeof handler.fetch !== "function") {
  fail("api/mcp.js default export does not expose fetch()");
}

// 1. 2025-era initialize handshake
const initRes = await post(handler, {
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "mcp-check", version: "1.0.0" },
  },
});
if (initRes.status !== 200) fail(`initialize returned HTTP ${initRes.status}`);
const initJson = await parsePayload(initRes);
if (!initJson.result?.serverInfo?.name) fail(`initialize missing serverInfo: ${JSON.stringify(initJson)}`);

// 2. tools/list
const listRes = await post(handler, {
  jsonrpc: "2.0",
  id: 2,
  method: "tools/list",
  params: {},
});
if (listRes.status !== 200) fail(`tools/list returned HTTP ${listRes.status}`);
const listJson = await parsePayload(listRes);
const tools = listJson.result?.tools;
if (!Array.isArray(tools) || tools.length === 0) fail(`tools/list returned no tools: ${JSON.stringify(listJson)}`);

// 3. tools/call on get_kundali
const hasBirthSchema = tools.find((t) => t.name === "get_kundali")?.inputSchema?.properties?.birth;
const callArgs = hasBirthSchema
  ? {
      birth: {
        date: "2026-03-27",
        time: "12:34",
        time_zone: "Asia/Kathmandu",
        latitude: 27.7172,
        longitude: 85.324,
      },
    }
  : {
      date: "2026-03-27",
      time: "12:34",
      utc_offset: 5.75,
      latitude: 27.7172,
      longitude: 85.324,
    };

const callRes = await post(handler, {
  jsonrpc: "2.0",
  id: 3,
  method: "tools/call",
  params: { name: "get_kundali", arguments: callArgs },
});
if (callRes.status !== 200) fail(`tools/call returned HTTP ${callRes.status}`);
const callJson = await parsePayload(callRes);
if (callJson.error) fail(`tools/call JSON-RPC error: ${JSON.stringify(callJson.error)}`);
if (callJson.result?.isError) fail(`tools/call returned isError: ${JSON.stringify(callJson.result)}`);
if (!callJson.result?.structuredContent) fail(`tools/call missing structuredContent: ${JSON.stringify(callJson.result)}`);

// 4. tools/call on search_place (verifies the packaged atlases load and answer)
const placeRes = await post(handler, {
  jsonrpc: "2.0",
  id: 4,
  method: "tools/call",
  params: { name: "search_place", arguments: { query: "kathmandu" } },
});
if (placeRes.status !== 200) fail(`search_place returned HTTP ${placeRes.status}`);
const placeJson = await parsePayload(placeRes);
if (placeJson.error) fail(`search_place JSON-RPC error: ${JSON.stringify(placeJson.error)}`);
if (placeJson.result?.isError) fail(`search_place returned isError: ${JSON.stringify(placeJson.result)}`);
const matches = placeJson.result?.structuredContent?.matches;
if (!Array.isArray(matches) || matches.length === 0) {
  fail(`search_place returned no matches for kathmandu: ${JSON.stringify(placeJson.result)}`);
}

console.log(`mcp-check ok (${tools.length} tool${tools.length === 1 ? "" : "s"})`);
