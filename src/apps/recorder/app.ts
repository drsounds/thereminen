import { defineApp, type AppManifest } from "@/core/apps/types";
import { RecorderRuntime } from "./RecorderRuntime";
import { RecorderPanel } from "./RecorderPanel";
import manifest from "./manifest.json";
import { RECORDER_DEFAULTS, RECORDER_SETTING_KEYS } from "./settings";

export default defineApp({
  manifest: manifest as AppManifest,
  settings: { defaults: RECORDER_DEFAULTS, keys: RECORDER_SETTING_KEYS },
  Panel: RecorderPanel,
  createRuntime: (ctx) => new RecorderRuntime(ctx),
});
