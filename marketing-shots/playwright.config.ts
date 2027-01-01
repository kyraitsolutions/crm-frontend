import { defineConfig, devices } from "@playwright/test";

/**
 * Marketing screenshots for the product website (not a test suite).
 * Runs the local dashboard with fake demo data (no backend, no real customers) and writes
 * framed .webp images into ../product-website/public/images/.
 * Run: npx playwright test --config marketing-shots/playwright.config.ts
 */
export default defineConfig({
  testDir: ".",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  use: {
    baseURL: "http://127.0.0.1:5173",
    trace: "off",
    colorScheme: "light",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], deviceScaleFactor: 2 } }],
  webServer: {
    command: "npx vite --host 127.0.0.1 --port 5173 --strictPort",
    url: "http://127.0.0.1:5173",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
