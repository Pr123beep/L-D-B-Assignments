import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ""); // reads .env (no VITE_ prefix needed here)

  return {
    plugins: [react()],
    server: {
      port: Number(env.CLIENT_PORT) || 5303,
      strictPort: true,
      // The browser calls /api/... on the same origin; Vite forwards it to the
      // MongoDB-backed tutor API (../server), so no CORS setup is needed.
      proxy: {
        "/api": env.API_PROXY_TARGET || "http://localhost:4303",
      },
    },
  };
});
