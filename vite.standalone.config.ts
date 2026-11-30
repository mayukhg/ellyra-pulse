// Builds standalone/ellyra-pulse-standalone.html: the whole dashboard in one HTML file,
// with JS and CSS inlined (see scripts/inline-standalone.mjs). Run: npm run build:standalone
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const stub = (f: string) => fileURLToPath(new URL(`./standalone/stubs/${f}`, import.meta.url));

export default defineConfig({
  root: fileURLToPath(new URL("./standalone", import.meta.url)),
  base: "./",
  plugins: [react(), tailwindcss()],
  resolve: {
    // Analytics are never initialised here, so swap in no-op stubs to keep the Mixpanel
    // (incl. session recording) and Hotjar SDKs out of the bundle. Exact matches go first.
    alias: [
      { find: /^@\/lib\/mixpanel$/, replacement: stub("mixpanel.ts") },
      { find: /^@\/lib\/hotjar$/, replacement: stub("hotjar.ts") },
      { find: "@", replacement: fileURLToPath(new URL("./src", import.meta.url)) },
    ],
  },
  build: {
    outDir: fileURLToPath(new URL("./dist-standalone", import.meta.url)),
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
