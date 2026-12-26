import { patchSettings, pickSlice } from "@/core/apps/settings";
import type { AppRuntime, SceneAppContext } from "@/core/apps/types";
import { KEYS_DEFAULTS, type KeysSettings } from "./settings";

/**
 * Physical positions, so it is the same piano on every keyboard layout: the home row is the white
 * keys, the row above it the black ones.
 */
export const KEY_CODES: Record<string, number> = {
  KeyA: 0,
  KeyW: 1,
  KeyS: 2,
  KeyE: 3,
  KeyD: 4,
  KeyF: 5,
  KeyT: 6,
  KeyG: 7,
  KeyY: 8,
  KeyH: 9,
  KeyU: 10,
  KeyJ: 11,
  KeyK: 12,
  KeyO: 13,
  KeyL: 14,
  KeyP: 15,
  Semicolon: 16,
};

/** Lowest and highest base note Z and X (octave down/up) can reach. */
export const KEYS_BASE_RANGE = [24, 96] as const;

/** Plays the computer keyboard as a piano: A to ; for notes, Z and X for the octave. */
export class KeysRuntime implements AppRuntime<KeysSettings> {
  /** Which note each held key started, so an octave change can't leave one hanging. */
  private readonly down = new Map<string, number>();
  private listening = false;

  constructor(private readonly ctx: SceneAppContext) {}

  startup() {
    if (this.listening) return;
    this.listening = true;
    window.addEventListener("keydown", this.onDown);
    window.addEventListener("keyup", this.onUp);
    window.addEventListener("blur", this.releaseAll);
  }

  shutdown() {
    this.listening = false;
    window.removeEventListener("keydown", this.onDown);
    window.removeEventListener("keyup", this.onUp);
    window.removeEventListener("blur", this.releaseAll);
    this.releaseAll();
    this.ctx.keys.releaseAll("screen");
  }

  dispose() {
    this.shutdown();
  }

  private readonly onDown = (e: KeyboardEvent) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select")) return;
    const { keysBase } = pickSlice(KEYS_DEFAULTS, this.ctx.currentSettings());
    if (e.code === "KeyZ" || e.code === "KeyX") {
      const next = keysBase + (e.code === "KeyX" ? 12 : -12);
      if (next >= KEYS_BASE_RANGE[0] && next <= KEYS_BASE_RANGE[1])
        patchSettings({ keysBase: next });
      return;
    }
    const step = KEY_CODES[e.code];
    if (step === undefined || this.down.has(e.code)) return;
    this.down.set(e.code, keysBase + step);
    this.ctx.keys.on(keysBase + step, 0.8, "computer");
  };

  private readonly onUp = (e: KeyboardEvent) => {
    const note = this.down.get(e.code);
    if (note === undefined) return;
    this.down.delete(e.code);
    this.ctx.keys.off(note, "computer");
  };

  private readonly releaseAll = () => {
    this.down.clear();
    this.ctx.keys.releaseAll("computer");
  };
}
