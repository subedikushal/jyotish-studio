/** Local HTTP runner for the compiled MCP function (for curl and local MCP client testing). */
import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { runLikeVercel } from "./node-like-vercel.mjs";

runLikeVercel(import.meta.url);

const root = process.cwd();
const outDir = resolve(root, ".mcp-check");
const port = Number(process.env.PORT ?? 4174);
const host = process.env.HOST ?? "127.0.0.1";

rmSync(outDir, { recursive: true, force: true });
execFileSync(
  resolve(root, "node_modules/.bin/tsc"),
  ["-p", "tsconfig.mcp.json", "--noEmit", "false", "--outDir", outDir],
  { stdio: "inherit" },
);

const mod = await import(pathToFileURL(resolve(outDir, "api/mcp.js")).href);
const handler = mod.default;

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? `${host}:${port}`}`);
  if (url.pathname !== "/mcp" && url.pathname !== "/api/mcp") {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Not found. Connect MCP clients to /mcp\n");
    return;
  }

  const headers = new Headers();
  for (const [key, val] of Object.entries(req.headers)) {
    if (Array.isArray(val)) for (const v of val) headers.append(key, v);
    else if (val !== undefined) headers.set(key, val);
  }

  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = chunks.length && req.method !== "GET" && req.method !== "HEAD" ? Buffer.concat(chunks) : undefined;

  const webReq = new Request(url, { method: req.method, headers, body });
  const webRes = await handler.fetch(webReq);

  res.writeHead(webRes.status, Object.fromEntries(webRes.headers.entries()));
  if (webRes.body) {
    for await (const part of webRes.body) res.write(part);
  }
  res.end();
});

server.listen(port, host, () => {
  console.log(`Jyotish Studio MCP server listening at http://${host}:${port}/mcp`);
});
