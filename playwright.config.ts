import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  retries: 0,
  use: {
    baseURL: "http://localhost:3100",
    headless: true,
    launchOptions: {
      executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    },
  },
  webServer: [
    {
      command: "node tests/fixtures/worker.mjs",
      url: "http://127.0.0.1:4199",
      reuseExistingServer: false,
    },
    {
      command: "npm run start -- --port 3100 --hostname 127.0.0.1",
      url: "http://localhost:3100",
      timeout: 60000,
      reuseExistingServer: false,
      env: {
        CONNECTOR_URL: "http://127.0.0.1:4199",
        CONNECTOR_API_KEY: "fixture-only-key-not-for-production-12345",
        APP_ORIGIN: "http://localhost:3100",
      },
    },
  ],
});
