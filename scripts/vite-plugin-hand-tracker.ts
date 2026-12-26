// Puts MediaPipe's WebAssembly next to the app (public/mediapipe, git-ignored) instead of loading
// it from a CDN: the Android app and the installed PWA must track hands offline, and the files
// then travel in the live-update bundle like everything else. The model itself is committed at
// public/models/hand_landmarker.task.
import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";

const FILES = ["vision_wasm_internal.js", "vision_wasm_internal.wasm"];

export function handTrackerAssets(): Plugin {
  return {
    name: "thereminen:hand-tracker-assets",
    configResolved(config) {
      const from = join(config.root, "node_modules/@mediapipe/tasks-vision/wasm");
      const to = join(config.root, "public/mediapipe");
      mkdirSync(to, { recursive: true });
      for (const file of FILES) {
        const src = join(from, file);
        const dest = join(to, file);
        if (existsSync(dest) && statSync(dest).size === statSync(src).size) continue;
        copyFileSync(src, dest);
      }
    },
  };
}
