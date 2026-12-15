import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unit tests for src/lib (plain functions, no browser). The full app flow is in e2e/ (Playwright).
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["src/**/*.test.ts"], environment: "node" },
});
