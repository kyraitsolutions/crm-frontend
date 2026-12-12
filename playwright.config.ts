import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  retries: 0,
  use: {
    baseURL: "http://127.0.0.1:5173",
    trace: "off",
  },
  // PW_ALL_BROWSERS=1 also runs Firefox and WebKit (Safari's engine): `npx playwright install firefox webkit` once.
  projects: [
    // PW_CHANNEL=msedge uses the installed Edge for Chromium.
    { name: "chromium", use: { ...devices["Desktop Chrome"], ...(process.env.PW_CHANNEL && { channel: process.env.PW_CHANNEL }) } },
    ...(process.env.PW_ALL_BROWSERS
      ? [
          { name: "firefox", use: { ...devices["Desktop Firefox"] } },
          { name: "webkit", use: { ...devices["Desktop Safari"] } },
        ]
      : []),
  ],
  webServer: {
    command: "npx vite --host 127.0.0.1 --port 5173 --strictPort",
    url: "http://127.0.0.1:5173",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
