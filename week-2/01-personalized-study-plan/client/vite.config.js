import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The dev server proxies /api to the Express server, so no CORS setup is needed in the browser.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5121,
    strictPort: true,
    proxy: { "/api": "http://localhost:8021" },
  },
});
