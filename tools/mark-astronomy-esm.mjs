/**
 * The postinstall script: marks astronomy-engine's ES module build as ES modules.
 *
 * astronomy-engine 2.1.19 (the latest release) publishes that build as esm/astronomy.js with no
 * package.json saying "type": "module", so Node types the file as CommonJS. Plain Node 22.12+ sees
 * the `export` statements and loads it as an ES module anyway; Vercel's function runtime does not,
 * and the MCP function crashed on load with "SyntaxError: Unexpected token 'export'". Writing
 * {"type":"module"} beside the file makes it an ES module in every runtime, and Vercel's file
 * tracer ships the nearest package.json of each traced file with the function.
 *
 * Nothing is written when the folder already has a package.json (a later release may add one).
 */
import { existsSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const esmBuild = fileURLToPath(import.meta.resolve("astronomy-engine"));
const marker = join(dirname(esmBuild), "package.json");

if (!existsSync(marker)) {
  writeFileSync(marker, '{ "type": "module" }\n');
  console.log(`mark-astronomy-esm: wrote ${marker}`);
}
