import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// `npm run dev` builds the app and runs everything in Cloudflare's local runtime (wrangler dev).
// For hot reload, run `npx wrangler dev` and `npm run dev:ui` side by side: the proxy below sends
// the server's paths to wrangler.
const worker = "http://localhost:8787";

export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": worker, "/mcp": worker, "/oauth": worker, "/.well-known": worker } },
});
