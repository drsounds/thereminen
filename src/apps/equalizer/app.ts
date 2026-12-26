import { defineApp, type AppManifest } from "@/core/apps/types";
import { EqualizerRuntime } from "./EqualizerRuntime";
import { EqualizerPanel } from "./EqualizerPanel";
import manifest from "./manifest.json";
import { EQUALIZER_DEFAULTS, EQUALIZER_SETTING_KEYS } from "./settings";

export default defineApp({
  manifest: manifest as AppManifest,
  settings: { defaults: EQUALIZER_DEFAULTS, keys: EQUALIZER_SETTING_KEYS },
  Panel: EqualizerPanel,
  createRuntime: (ctx) => new EqualizerRuntime(ctx),
});
