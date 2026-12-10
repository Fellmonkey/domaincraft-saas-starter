import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Dev convenience: same-origin /api calls reach the generated backend
      // (docker compose on :8080). Production builds set VITE_API_URL.
      "/api": "http://localhost:8080",
    },
  },
});
