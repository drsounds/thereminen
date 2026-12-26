import { defineApp, type AppManifest } from "@/core/apps/types";
import { TuningPanel } from "./TuningPanel";
import manifest from "./manifest.json";
import { TUNING_DEFAULTS, TUNING_SETTING_KEYS } from "./settings";

export default defineApp({
  manifest: manifest as AppManifest,
  settings: { defaults: TUNING_DEFAULTS, keys: TUNING_SETTING_KEYS },
  Panel: TuningPanel,
});
