import { defineApp, type AppManifest } from "@/core/apps/types";
import { GesturesRuntime } from "./GesturesRuntime";
import { GesturesPanel } from "./GesturesPanel";
import manifest from "./manifest.json";
import { GESTURES_DEFAULTS, GESTURES_SETTING_KEYS } from "./settings";

export default defineApp({
  manifest: manifest as AppManifest,
  settings: { defaults: GESTURES_DEFAULTS, keys: GESTURES_SETTING_KEYS },
  Panel: GesturesPanel,
  createRuntime: (ctx) => new GesturesRuntime(ctx),
});
