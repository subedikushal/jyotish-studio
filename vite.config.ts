import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// JSX is compiled against the interface's own runtime (src/ui/i18n), which translates text into the language in force before handing it to React.
const i18n = (file: string) => fileURLToPath(new URL(`./src/ui/i18n/${file}`, import.meta.url));

// `vite preview` sends the security headers the deployment sends (vercel.json), so that the UI checks run under the same Content-Security-Policy.
const vercel = JSON.parse(readFileSync(new URL("./vercel.json", import.meta.url), "utf8")) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
const securityHeaders = Object.fromEntries((vercel.headers.find((h) => h.source === "/(.*)")?.headers ?? []).map((h) => [h.key, h.value]));

export default defineConfig({
  plugins: [react({ jsxImportSource: "@i18n" })],
  resolve: { alias: { "@i18n/jsx-runtime": i18n("jsx-runtime.ts"), "@i18n/jsx-dev-runtime": i18n("jsx-dev-runtime.ts") } },
  base: "./",
  build: { target: "es2022", chunkSizeWarningLimit: 1500 },
  preview: { headers: securityHeaders },
  // The invariant tests run every calculation over twelve charts; a shared CI machine can take several times longer than a desktop.
  test: { environment: "node", include: ["tests/**/*.test.ts"], testTimeout: 60_000 },
});
