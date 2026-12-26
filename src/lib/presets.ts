import { useSyncExternalStore } from "react";
import { dbAll, dbDelete, dbPut, newId, requestPersistence } from "@/core/storage/db";
import type { SettingsSnapshot } from "@/core/apps/settings";

export type Preset = { id: string; name: string; createdAt: number; settings: SettingsSnapshot };

let list: readonly Preset[] = [];
let loaded = false;
const NONE: readonly Preset[] = [];
const listeners = new Set<() => void>();

function publish(next: readonly Preset[]) {
  list = [...next].sort((a, b) => b.createdAt - a.createdAt);
  for (const l of [...listeners]) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!loaded) {
    loaded = true;
    dbAll<Preset>("presets").then(publish, (e) => {
      loaded = false;
      console.error("Could not read the presets", e);
    });
  }
  return () => {
    listeners.delete(listener);
  };
}

export const usePresets = () =>
  useSyncExternalStore(
    subscribe,
    () => list,
    () => NONE,
  );

export async function savePreset(name: string, settings: SettingsSnapshot) {
  const preset: Preset = { id: newId(), name, createdAt: Date.now(), settings: { ...settings } };
  await dbPut("presets", preset);
  requestPersistence();
  publish([...list, preset]);
}

export async function deletePreset(id: string) {
  await dbDelete("presets", id);
  publish(list.filter((p) => p.id !== id));
}

export const presetToFile = (p: Preset) =>
  new Blob(
    [
      JSON.stringify(
        { format: "thereminen-preset", version: 1, name: p.name, settings: p.settings },
        null,
        2,
      ),
    ],
    { type: "application/json" },
  );

export function parsePresetFile(text: string): Pick<Preset, "name" | "settings"> {
  const d: unknown = JSON.parse(text);
  const p = d as { format?: unknown; name?: unknown; settings?: unknown } | null;
  if (p?.format !== "thereminen-preset" || !p.settings || typeof p.settings !== "object")
    throw new Error("Not a Thereminen preset");
  return {
    name: typeof p.name === "string" ? p.name : "Preset",
    settings: p.settings as SettingsSnapshot,
  };
}
