import { defineConfig, devices } from "@playwright/test";

// Browser journeys against the test stack (`make e2e-up`), which serves the web app and the API from
// one origin. The runner sits in the stack's network namespace (compose.e2e.yaml).
export default defineConfig({
  testDir: "./tests",
  outputDir: "./test-results/playwright",
  // Every test makes its own accounts, so any two may run at once.
  fullyParallel: true,
  // Three: the browsers, not the one-request-at-a-time server, set the pace, and a CI runner has few
  // cores. More is faster on an idle workstation: .claude/docs/testing.md "Browser journeys".
  workers: 3,
  forbidOnly: !!process.env.CI,
  // A retry collects evidence; a flaky journey still fails the run.
  retries: process.env.CI ? 1 : 0,
  failOnFlakyTests: !!process.env.CI,
  reporter: [["list"], ["html", { open: "never" }]],
  timeout: 30_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:8098",
    // The app follows the browser's language; the journeys say when they want another.
    locale: "en-US",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium", testIgnore: "repositories.spec.ts", use: { ...devices["Desktop Chrome"] } },
    // It needs the list of repositories empty and removes every one, so it starts once the specs that
    // add their own have ended. `--no-deps` runs it alone.
    {
      name: "repositories",
      testMatch: "repositories.spec.ts",
      dependencies: ["chromium"],
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
