import { defineApp, type AppManifest } from "@/core/apps/types";
import { KeysRuntime } from "./KeysRuntime";
import { KeysPanel } from "./KeysPanel";
import manifest from "./manifest.json";
import { KEYS_DEFAULTS, KEYS_SETTING_KEYS } from "./settings";

export default defineApp({
  manifest: manifest as AppManifest,
  settings: { defaults: KEYS_DEFAULTS, keys: KEYS_SETTING_KEYS },
  Panel: KeysPanel,
  createRuntime: (ctx) => new KeysRuntime(ctx),
});
