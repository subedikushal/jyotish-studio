import { defineConfig } from "vitest/config";

// Comparison of the engine with text captured from the reference program (see README in this directory). Not part of `npm test`.
export default defineConfig({ test: { environment: "node", include: ["tools/refcheck/*.check.ts"], testTimeout: 600000 } });
