// @lovable.dev/vite-tanstack-config already includes tanstackStart, viteReact, tailwindcss,
// tsConfigPaths, nitro and the @ path alias. Do NOT add them again or the app breaks with
// duplicate plugins. Same build setup as drsounds/soarfulness.
import { execFileSync } from "node:child_process";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";
import { handTrackerAssets } from "./scripts/vite-plugin-hand-tracker";
import { licenses } from "./scripts/vite-plugin-licenses";
import { liveUpdateManifest } from "./scripts/vite-plugin-live-update-manifest";

const getGitCommit = () => {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "unknown";
  }
};

const buildInfo = {
  buildNumber: process.env.VITE_BUILD_NUMBER || process.env.GITHUB_RUN_NUMBER || "local",
  commit: process.env.VITE_COMMIT_HASH || process.env.GITHUB_SHA || getGitCommit(),
  builtAt: new Date().toISOString(),
};

const baseConfig = defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (the SSR error wrapper).
    server: { entry: "server" },
  },
  vite: {
    define: { __BUILD_INFO__: JSON.stringify(buildInfo) },
    server: { allowedHosts: ["thereminen.app.spacify.se"] },
    plugins: [
      // Copies MediaPipe's WASM into public/mediapipe, so hand tracking works offline.
      handTrackerAssets(),
      // Lists the licenses of all that is in the build, at /licenses.txt.
      licenses(),
      VitePWA({
        registerType: "autoUpdate",
        injectRegister: null,
        devOptions: { enabled: false },
        strategies: "injectManifest",
        srcDir: "src",
        filename: "sw.ts",
        // Nitro's multi-environment build doesn't expose a single `build.outDir` VitePWA can
        // resolve; .output/public is where every preset puts the static files.
        outDir: ".output/public",
        injectManifest: {
          maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
          // The hand tracker and Basic Pitch are cached on first use instead (src/sw.ts).
          globIgnores: [
            "**/node_modules/**/*",
            "mediapipe/**",
            "models/**",
            "**/basicPitchWorker-*.js",
          ],
        },
        manifest: {
          name: "Thereminen",
          short_name: "Thereminen",
          description: "Play a theremin in the air with your hands, in front of your camera.",
          theme_color: "#0b0714",
          background_color: "#0b0714",
          display: "standalone",
          orientation: "any",
          start_url: "/",
          scope: "/",
          icons: [
            { src: "/pwa-192.png", sizes: "192x192", type: "image/png", purpose: "any maskable" },
            { src: "/pwa-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
          ],
        },
      }),
      // Lists every built file (with its hash) at /capacitor-live-update.json, so the Android
      // app can update its bundled web app from the deployed site (CAPACITOR_APP.md).
      liveUpdateManifest(),
    ],
  },
});

// Vite 8 resolves tsconfig paths natively, so swap the base config's vite-tsconfig-paths plugin
// for `resolve.tsconfigPaths` (much faster builds).
const isTsconfigPathsPlugin = (plugin: unknown): boolean =>
  !!plugin &&
  typeof plugin === "object" &&
  (plugin as { name?: string }).name === "vite-tsconfig-paths";

const withoutTsconfigPathsPlugin = (plugins: unknown): unknown =>
  Array.isArray(plugins)
    ? plugins.filter((p) => !isTsconfigPathsPlugin(p)).map(withoutTsconfigPathsPlugin)
    : plugins;

export default async (env: Parameters<typeof baseConfig>[0]) => {
  const config = await baseConfig(env);
  return {
    ...config,
    plugins: withoutTsconfigPathsPlugin(config.plugins) as typeof config.plugins,
    resolve: { ...config.resolve, tsconfigPaths: true },
  };
};
