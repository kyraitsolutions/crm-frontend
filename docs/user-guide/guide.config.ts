import { defineConfig, devices } from "@playwright/test";

// Screenshots don't wait for web fonts that never settle (they are loaded well before each shot).
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = "1";

/**
 * Captures the screenshots for the client user guide (docs/user-guide) against demo data.
 * No backend is needed: every API call is answered by the stubs in ./capture.
 *
 *   npx playwright test -c docs/user-guide/guide.config.ts      # builds the app, then screenshots → docs/user-guide/shots
 *   node docs/user-guide/build-pdf.mjs                           # guide.html → Kyra-CRM-User-Guide.pdf
 */
export default defineConfig({
  testDir: "./capture",
  outputDir: "./.capture-output",
  fullyParallel: true,
  workers: 3,
  retries: 2, // the dev server reloads the page once when it first optimises a new dependency
  timeout: 90_000,
  reporter: "line",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://127.0.0.1:4173",
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    timezoneId: "Asia/Kolkata",
    locale: "en-IN",
    trace: "off",
  },
  // A production build: the dev server reloads pages while it optimises dependencies.
  webServer: {
    command: "npx vite build --outDir docs/user-guide/.app-build --emptyOutDir && npx vite preview --outDir docs/user-guide/.app-build --host 127.0.0.1 --port 4173 --strictPort",
    cwd: "../..",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: true,
    timeout: 300_000,
  },
});
