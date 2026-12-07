/// <reference types="vitest" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "./",
  server: { port: 5173, host: "127.0.0.1" },
  build: {
    rollupOptions: {
      // big libraries in their own files: cached across releases and fetched in parallel
      output: { manualChunks: { three: ["three"], react: ["react", "react-dom"] } },
    },
    // three.js and the optional, lazy-loaded transformers.js are the only chunks this large
    chunkSizeWarningLimit: 1000,
  },
  test: { include: ["src/**/*.test.ts"] },
});
