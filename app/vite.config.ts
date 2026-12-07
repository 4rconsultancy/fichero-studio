import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { VitePWA } from "vite-plugin-pwa";

// BASE is set by the GitHub Pages workflow (e.g. /fichero-studio/)
// Mode "desktop" (npm run build:local) builds the UI for the Python program in ../python:
// it prints through that program instead of Web Bluetooth, and needs no service worker.
export default defineConfig(({ mode }) => {
  const LOCAL = mode === "desktop";
  return {
  base: process.env.BASE ?? "./",
  define: { "import.meta.env.VITE_LOCAL_AGENT": JSON.stringify(LOCAL ? "1" : "") },
  build: LOCAL ? { outDir: "../python/static/app", emptyOutDir: true } : {},
  plugins: [
    svelte(),
    !LOCAL && VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon.svg"],
      manifest: {
        name: "Fichero Studio",
        short_name: "Fichero",
        description: "Easy label printing for the Fichero / D11s Bluetooth label printer",
        theme_color: "#2563eb",
        background_color: "#f5f6f8",
        display: "standalone",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: { globPatterns: ["**/*.{js,css,html,svg,png,woff2}"] },
    }),
  ],
};
});
