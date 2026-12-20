import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  use: {
    baseURL: "http://127.0.0.1:8081",
    browserName: "chromium",
    viewport: { width: 390, height: 844 },
  },
  webServer: {
    command: "npm run web -- --host localhost --port 8081",
    url: "http://127.0.0.1:8081",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
