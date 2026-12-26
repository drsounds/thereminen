import { defineApp, type AppManifest } from "@/core/apps/types";
import { ImpulseRuntime } from "./ImpulseRuntime";
import { ImpulsePanel } from "./ImpulsePanel";
import manifest from "./manifest.json";
import { IMPULSE_DEFAULTS, IMPULSE_SETTING_KEYS } from "./settings";

export default defineApp({
  manifest: manifest as AppManifest,
  settings: { defaults: IMPULSE_DEFAULTS, keys: IMPULSE_SETTING_KEYS },
  Panel: ImpulsePanel,
  createRuntime: (ctx) => new ImpulseRuntime(ctx),
});
