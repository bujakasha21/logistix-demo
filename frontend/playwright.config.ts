import { defineConfig } from "@playwright/test";

// The main flow through the real app (npm run dev must be running: web :3000, API :8000, DB :5434).
// Uses the Chrome already installed on this machine, so no browser download.
export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  fullyParallel: false,
  workers: 1,
  // The dev server compiles each page on its first visit, which after a code change takes a while
  timeout: 180_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    channel: "chrome",
    locale: "bs-BA",
    timezoneId: "Europe/Sarajevo",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  outputDir: "e2e/.results",
});
