import { defineApp, type AppManifest } from "@/core/apps/types";
import { LiveUpdatePanel } from "./LiveUpdatePanel";
import manifest from "./manifest.json";

// UPPDATERING: the settings page for the Android app's live updates. Its
// preferences live on the device (native SharedPreferences, read by
// LiveUpdatePlugin.java before any web code runs), so it has no
// settings slice and no runtime. UI: LiveUpdatePanel.tsx in the "app"
// settings group.
export default defineApp({
  manifest: manifest as AppManifest,
  Panel: LiveUpdatePanel,
});
