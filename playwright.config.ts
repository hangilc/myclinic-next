import { defineConfig, devices } from "@playwright/test";

if (process.env.NODE_ENV === "production") {
  throw new Error("E2E tests must not run in production. Use npm run dev.");
}

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "html",
  use: {
    baseURL: "http://localhost:3200",
    trace: "on-first-retry",
    // The onshi appliance (wss://192.168.10.26) serves a cert signed by the
    // private "Myclinic CA". Real clinic PCs and the WSL host trust that CA,
    // but Playwright's bundled Chromium ignores the system CA store and would
    // reject the wss handshake, making reception's face-watch error. Accept it
    // so the test browser behaves like a trusting clinic PC.
    ignoreHTTPSErrors: true,
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3200",
    reuseExistingServer: true,
  },
});
