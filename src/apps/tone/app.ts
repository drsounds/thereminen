import { defineApp, type AppManifest } from "@/core/apps/types";
import { ToneRuntime } from "./ToneRuntime";
import { TonePanel } from "./TonePanel";
import manifest from "./manifest.json";
import { TONE_DEFAULTS, TONE_SETTING_KEYS } from "./settings";

export default defineApp({
  manifest: manifest as AppManifest,
  settings: { defaults: TONE_DEFAULTS, keys: TONE_SETTING_KEYS },
  Panel: TonePanel,
  createRuntime: (ctx) => new ToneRuntime(ctx),
});
