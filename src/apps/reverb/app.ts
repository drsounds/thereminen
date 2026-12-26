import { defineApp, type AppManifest } from "@/core/apps/types";
import { ReverbRuntime } from "./ReverbRuntime";
import { ReverbPanel } from "./ReverbPanel";
import manifest from "./manifest.json";
import { REVERB_DEFAULTS, REVERB_SETTING_KEYS } from "./settings";

export default defineApp({
  manifest: manifest as AppManifest,
  settings: { defaults: REVERB_DEFAULTS, keys: REVERB_SETTING_KEYS },
  Panel: ReverbPanel,
  createRuntime: (ctx) => new ReverbRuntime(ctx),
});
