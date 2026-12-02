import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const FLAG = "--no-experimental-detect-module";

/**
 * Re-runs the calling script in Node with ESM syntax detection switched off, as Vercel's
 * function runtime effectively has it.
 *
 * Plain Node 22.12+ loads a `.js` file that its package.json types as CommonJS as an ES module
 * when the file contains `import` or `export`. Vercel's runtime compiles CommonJS through its own
 * bytecode cache, which skips that fallback, so a dependency that relies on it loads here and
 * crashes the deployed function with FUNCTION_INVOCATION_FAILED (astronomy-engine 2.1.19 did:
 * see tools/mark-astronomy-esm.mjs). Call this before loading the compiled function.
 */
export function runLikeVercel(scriptUrl) {
  if (process.execArgv.includes(FLAG)) return;
  const { status, signal } = spawnSync(
    process.execPath,
    [FLAG, ...process.execArgv, fileURLToPath(scriptUrl), ...process.argv.slice(2)],
    { stdio: "inherit" },
  );
  process.exit(status ?? (signal ? 1 : 0));
}
