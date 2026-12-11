import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/test/setup.ts",
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    exclude: ["e2e/**", "node_modules/**"],
    // Form tests type character by character; 5 s (default) is too tight on a busy machine.
    testTimeout: 15_000,
    // Speed (Windows): worker threads start much faster than forked processes, and the
    // dependencies (Radix, lucide, date-fns, …) are pre-bundled once instead of being
    // transformed again for every test file. Full run 123s → see README "Tests".
    pool: "threads",
    deps: { optimizer: { web: { enabled: true } } },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
