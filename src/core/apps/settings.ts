import { useMemo, useSyncExternalStore } from "react";

// Every app's settings live in one flat object, saved to localStorage, stored in presets and in
// recorded takes. Key names are therefore a saved format: never rename one without a migration.
//
// The store only holds what the user has changed; an app's own defaults fill in the rest.

export type SettingsSnapshot = Record<string, unknown>;

const STORAGE_KEY = "thereminen:settings:v1";

function load(): SettingsSnapshot {
  if (typeof window === "undefined") return {};
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}");
    return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as SettingsSnapshot) : {};
  } catch {
    return {};
  }
}

let state: SettingsSnapshot = load();
const listeners = new Set<(patch: SettingsSnapshot) => void>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function commit(next: SettingsSnapshot, patch: SettingsSnapshot) {
  state = next;
  clearTimeout(saveTimer);
  // Sliders fire many times a second; save once they settle.
  saveTimer = setTimeout(flushSettings, 200);
  for (const l of [...listeners]) l(patch);
}

export function flushSettings() {
  clearTimeout(saveTimer);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Private mode or quota: the settings last for this session only.
  }
}

export function getSettings(): SettingsSnapshot {
  return state;
}

export function patchSettings(patch: SettingsSnapshot) {
  commit({ ...state, ...patch }, patch);
}

/** Replaces everything (loading a preset, or reset with {}). */
export function replaceSettings(next: SettingsSnapshot) {
  commit({ ...next }, next);
}

/** Calls `listener` with what changed; returns the unsubscribe. */
export function subscribeSettings(listener: (patch: SettingsSnapshot) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * An app's slice out of a snapshot. Values of the wrong type (a hand-edited or damaged file) fall
 * back to the default, so audio code never sees NaN or a string where it expects a number.
 */
export function pickSlice<S extends object>(defaults: S, from: SettingsSnapshot): S {
  const out = { ...defaults };
  for (const k of Object.keys(defaults) as (keyof S & string)[]) {
    const v = from[k];
    if (typeof v !== typeof defaults[k]) continue;
    if (typeof v === "number" && !Number.isFinite(v)) continue;
    out[k] = v as S[typeof k];
  }
  return out;
}

export type SetSlice<S> = <K extends keyof S>(key: K, value: S[K]) => void;

function setKey(key: PropertyKey, value: unknown) {
  patchSettings({ [String(key)]: value });
}

const EMPTY: SettingsSnapshot = {};

/** React access to one app's slice: `const [s, set] = useSettings(TONE_DEFAULTS)`. */
export function useSettings<S extends object>(defaults: S): [S, SetSlice<S>] {
  const snapshot = useSyncExternalStore(subscribeSettings, getSettings, () => EMPTY);
  const values = useMemo(() => pickSlice(defaults, snapshot), [defaults, snapshot]);
  return [values, setKey as SetSlice<S>];
}
