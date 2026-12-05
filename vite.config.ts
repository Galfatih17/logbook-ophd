// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, cloudflare (build-only),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... } }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";

// CAPACITOR=1 builds a static SPA shell in .output/public for the offline Android APK.
const isApk = process.env.CAPACITOR === "1";
const pwaOutputDir = ".output/public";

export default defineConfig({
  tanstackStart: {
    server: { entry: "server" },
    ...(isApk ? { spa: { enabled: true } } : {}),
  },
  vite: {
    plugins: [
      VitePWA({
        registerType: "autoUpdate",
        injectRegister: null,
        manifest: false,
        filename: "sw.js",
        outDir: pwaOutputDir,
        devOptions: { enabled: false },
        workbox: {
          globDirectory: pwaOutputDir,
          globPatterns: ["**/*.{js,css,png,ico,svg,woff2,json}"],
          navigateFallback: null,
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          runtimeCaching: [
            {
              urlPattern: ({ request, url }) =>
                request.mode === "navigate" && !url.pathname.startsWith("/~oauth"),
              handler: "NetworkFirst",
              options: {
                networkTimeoutSeconds: 4,
              },
            },
            {
              urlPattern: ({ url, sameOrigin }) =>
                sameOrigin &&
                url.pathname.startsWith("/assets/") &&
                /-[A-Za-z0-9_-]{8,}\.[^/]+$/.test(url.pathname),
              handler: "CacheFirst",
              options: { cacheName: "assets", expiration: { maxEntries: 200 } },
            },
          ],
        },
      }),
    ],
  },
});
