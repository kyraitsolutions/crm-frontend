import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [
    react(
      // React Compiler is a production optimization. Running Babel over every
      // file in dev made the first page load very slow, so build only.
      command === "build"
        ? { babel: { plugins: [["babel-plugin-react-compiler"]] } }
        : {},
    ),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    host: true,
    port: 5173,
    allowedHosts: ["controversy-farms-reel-carried.trycloudflare.com"],
    // Compile the entry and app shell as soon as the server starts, before the
    // browser asks for them.
    warmup: {
      clientFiles: ["./src/main.tsx", "./src/layouts/app.layout.tsx"],
    },
  },
}));
