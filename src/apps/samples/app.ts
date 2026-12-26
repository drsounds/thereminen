import { defineApp, type AppManifest } from "@/core/apps/types";
import { SamplesPanel } from "./SamplesPanel";
import manifest from "./manifest.json";

export default defineApp({
  manifest: manifest as AppManifest,
  Panel: SamplesPanel,
});
