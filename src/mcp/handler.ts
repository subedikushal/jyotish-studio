import { createMcpHandler } from "@modelcontextprotocol/server";
import { buildServer, type Deps } from "./server.js";

const BROWSER_TEXT =
  "Jyotish Studio MCP server.\nConnect an MCP client (such as Claude or ChatGPT) to this URL.\n";

export function createHandler(deps: Deps) {
  const mcp = createMcpHandler(() => buildServer(deps), { maxRequestBodySize: 64 * 1024 });
  return {
    ...mcp,
    fetch: (request: Request, options?: Parameters<typeof mcp.fetch>[1]) => {
      if (request.method === "GET") {
        const accept = request.headers.get("accept") ?? "";
        if (!accept.includes("text/event-stream")) {
          return Promise.resolve(
            new Response(BROWSER_TEXT, {
              status: 200,
              headers: { "content-type": "text/plain; charset=utf-8" },
            }),
          );
        }
      }
      return mcp.fetch(request, options);
    },
  };
}
