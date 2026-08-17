import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Proxying /api to the backend during dev means the frontend can call
// fetch("/api/...") without worrying about CORS or hardcoding a port —
// same pattern you'd see in most real full-stack setups.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:4000",
        changeOrigin: true,
      },
    },
  },
});
