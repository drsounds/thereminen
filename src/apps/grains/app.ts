import { defineApp, type AppManifest } from "@/core/apps/types";
import { GrainsRuntime } from "./GrainsRuntime";
import { GrainsPanel } from "./GrainsPanel";
import manifest from "./manifest.json";
import { GRAINS_DEFAULTS, GRAINS_SETTING_KEYS } from "./settings";

export default defineApp({
  manifest: manifest as AppManifest,
  settings: { defaults: GRAINS_DEFAULTS, keys: GRAINS_SETTING_KEYS },
  Panel: GrainsPanel,
  createRuntime: (ctx) => new GrainsRuntime(ctx),
});
