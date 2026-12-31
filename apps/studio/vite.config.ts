import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const studioRoot = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  root: studioRoot,
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true,
  },
});
