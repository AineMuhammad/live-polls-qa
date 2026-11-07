import { defineConfig, devices } from "@playwright/test";
import { HOST_STORAGE_STATE } from "./e2e/helpers/paths.ts";
import { testDatabaseUrl } from "./tests/test-database.ts";

const PORT = Number(process.env.E2E_PORT ?? 3100);
const baseURL = `http://localhost:${PORT}`;
const isCI = Boolean(process.env.CI);

/** The app under test always talks to the guarded test database and the local Mailpit inbox. */
const serverEnv = {
  DATABASE_URL: testDatabaseUrl(),
  DATABASE_URL_UNPOOLED: "",
  AUTH_SECRET: "e2e-secret-not-used-in-production",
  AUTH_URL: baseURL,
  AUTH_GOOGLE_ID: "",
  AUTH_GOOGLE_SECRET: "",
  APP_URL: baseURL,
  EMAIL_SERVER: process.env.E2E_EMAIL_SERVER ?? "smtp://localhost:1025",
  EMAIL_FROM: "Live Polls <e2e@example.com>",
};

export default defineConfig({
  testDir: "e2e",
  // Specs share one database and one server, so run them in order.
  workers: 1,
  fullyParallel: false,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  globalSetup: "./e2e/global-setup.ts",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], storageState: HOST_STORAGE_STATE },
      dependencies: ["setup"],
    },
  ],
  webServer: {
    // CI builds in an earlier step; locally we build first so tests run against fresh code.
    command: isCI ? `npm run start -- --port ${PORT}` : `npm run build && npm run start -- --port ${PORT}`,
    url: baseURL,
    reuseExistingServer: !isCI,
    timeout: 300_000,
    env: serverEnv,
    stdout: "pipe",
  },
});
