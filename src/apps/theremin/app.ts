import { defineApp, type AppManifest } from "@/core/apps/types";
import { ThereminRuntime } from "./ThereminRuntime";
import { ThereminPanel } from "./ThereminPanel";
import manifest from "./manifest.json";
import { THEREMIN_DEFAULTS, THEREMIN_SETTING_KEYS } from "./settings";

export default defineApp({
  manifest: manifest as AppManifest,
  settings: { defaults: THEREMIN_DEFAULTS, keys: THEREMIN_SETTING_KEYS },
  Panel: ThereminPanel,
  createRuntime: (ctx) => new ThereminRuntime(ctx),
});
