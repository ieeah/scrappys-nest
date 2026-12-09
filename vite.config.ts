import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { devApplyPlugin } from "./vite-plugins/dev-apply.ts";
import { devMapsPlugin } from "./vite-plugins/dev-maps.ts";
import { devSyncPlugin } from "./vite-plugins/dev-sync.ts";

// La versione mostrata nell'app (Impostazioni) e' quella di package.json: nessun valore da aggiornare a mano.
const { version } = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "package.json"), "utf-8")) as { version: string };

// https://vite.dev/config/
export default defineConfig({
  // Served from https://ieeah.github.io/scrappys-nest/
  base: "/scrappys-nest/",
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  plugins: [tailwindcss(), react(), devApplyPlugin(), devMapsPlugin(), devSyncPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  server: {
    port: process.env.PORT ? parseInt(process.env.PORT) : 5173,
    strictPort: false,
  },
});
