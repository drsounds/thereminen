import { defineApp, type AppManifest } from "@/core/apps/types";
import { HandsRuntime } from "./HandsRuntime";
import { HandsPanel } from "./HandsPanel";
import manifest from "./manifest.json";
import { HANDS_DEFAULTS, HANDS_SETTING_KEYS } from "./settings";

export default defineApp({
  manifest: manifest as AppManifest,
  settings: { defaults: HANDS_DEFAULTS, keys: HANDS_SETTING_KEYS },
  Panel: HandsPanel,
  createRuntime: (ctx) => new HandsRuntime(ctx),
});
