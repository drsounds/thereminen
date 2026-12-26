import type { SettingsSnapshot } from "@/core/apps/settings";
import type { KeyEvent } from "@/core/performance/KeyBus";
import type { Performance } from "@/core/performance/Performance";
import { packHand, type TakeData } from "./take";

/** Hand tracking runs at the camera's 30 pictures a second or so; 60 keeps the glide smooth. */
const FRAME_MS = 1000 / 62;

/** Writes down everything played: movements, keys and turned dials, on one clock. */
export class TakeRecorder {
  private readonly take: TakeData;
  private handsVersion = -1;
  private lastFrame = -Infinity;
  private lastSettings: SettingsSnapshot;

  constructor(
    private readonly startedAt: number,
    performance: Performance,
    settings: SettingsSnapshot,
  ) {
    this.lastSettings = settings;
    this.take = {
      name: "",
      createdAt: Date.now(),
      duration: 0,
      instrument: { ...performance.instrument },
      settings: { ...settings },
      settingsChanges: [],
      movements: [],
      keys: [],
    };
  }

  elapsed(now: number): number {
    return Math.max(0, now - this.startedAt);
  }

  frame(now: number, p: Performance) {
    const t = this.elapsed(now);
    if (t - this.lastFrame < FRAME_MS) return;
    this.lastFrame = t;
    const changed = p.handsVersion !== this.handsVersion;
    this.handsVersion = p.handsVersion;
    this.take.movements.push({
      t: Math.round(t),
      hz: Number(p.hz.toFixed(2)),
      gain: Number(p.gain.toFixed(3)),
      ...(changed ? { hands: p.hands.map(packHand) } : {}),
    });
  }

  key(now: number, e: KeyEvent) {
    const t = Math.round(this.elapsed(now));
    this.take.keys.push({ t, type: e.type, note: e.note, velocity: e.velocity });
  }

  /** Compares with the settings so far, so loading a preset or a reset is caught too. */
  settings(now: number, all: SettingsSnapshot) {
    const patch: SettingsSnapshot = {};
    for (const [k, v] of Object.entries(all)) if (v !== this.lastSettings[k]) patch[k] = v;
    this.lastSettings = all;
    if (Object.keys(patch).length)
      this.take.settingsChanges.push({ t: Math.round(this.elapsed(now)), patch });
  }

  finish(now: number, name: string): TakeData {
    return { ...this.take, name, duration: Math.round(this.elapsed(now)) };
  }
}
