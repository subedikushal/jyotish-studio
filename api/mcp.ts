import { createHandler } from "../src/mcp/handler.js";
import { loadAtlases } from "../src/mcp/atlas-node.js";

const handler = createHandler({ now: () => Date.now(), loadAtlases });

export default { fetch: (request: Request) => handler.fetch(request) };
