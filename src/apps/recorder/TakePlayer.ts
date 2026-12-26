import type { KeyBus } from "@/core/performance/KeyBus";
import type { Hand, MovementFrame, PlaybackSource } from "@/core/performance/types";
import type { SettingsSnapshot } from "@/core/apps/settings";
import { HANDS_SETTING_KEYS } from "@/apps/hands/settings";
import { RECORDER_SETTING_KEYS } from "./settings";
import { unpackHand, type TakeData } from "./take";

/** The camera and the recorder itself stay as the user has them now. */
const NOT_REPLAYED = new Set<string>([...HANDS_SETTING_KEYS, ...RECORDER_SETTING_KEYS]);
const replayed = (s: SettingsSnapshot): SettingsSnapshot =>
  Object.fromEntries(Object.entries(s).filter(([k]) => !NOT_REPLAYED.has(k)));

/** Plays a take's movements and keys back through the instrument. */
export class TakePlayer implements PlaybackSource {
  readonly instrument;
  private frameAt = 0;
  private handsAt = -1;
  private keyAt = 0;
  private changeAt = 0;
  private hands: Hand[] = [];
  private merged: SettingsSnapshot;
  private current: MovementFrame | null = null;

  constructor(
    private readonly take: TakeData,
    private readonly startedAt: number,
    private readonly keys: KeyBus,
    /** False plays the movements with whatever sound is set now. */
    private readonly withSound: boolean,
  ) {
    this.instrument = take.instrument;
    this.merged = replayed(take.settings);
  }

  settings() {
    return this.withSound ? this.merged : null;
  }

  now() {
    return this.current;
  }

  elapsed(now: number): number {
    return Math.min(this.take.duration, Math.max(0, now - this.startedAt));
  }

  /** Moves on to `now`; false once the take is over. */
  advance(now: number): boolean {
    const t = now - this.startedAt;
    const { movements, keys, settingsChanges } = this.take;
    while (this.changeAt < settingsChanges.length && settingsChanges[this.changeAt].t <= t)
      // A new object each time, so whoever caches the settings notices.
      this.merged = { ...this.merged, ...replayed(settingsChanges[this.changeAt++].patch) };
    while (this.keyAt < keys.length && keys[this.keyAt].t <= t) {
      const k = keys[this.keyAt++];
      if (k.type === "on") this.keys.on(k.note, k.velocity, "take");
      else this.keys.off(k.note, "take");
    }
    while (this.frameAt + 1 < movements.length && movements[this.frameAt + 1].t <= t)
      this.frameAt++;
    // Hands are only stored when they changed: apply every change passed since last time.
    for (let i = this.frameAt; i > this.handsAt; i--) {
      const packed = movements[i]?.hands;
      if (!packed) continue;
      this.hands = packed.map(unpackHand);
      break;
    }
    this.handsAt = this.frameAt;
    const a = movements[this.frameAt];
    const b = movements[this.frameAt + 1] ?? a;
    if (a) {
      const u = b.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))) : 0;
      this.current = {
        t,
        hands: this.hands,
        // In pitch, not in Hz, so a glide sounds even.
        hz: a.hz * (b.hz / a.hz) ** u,
        gain: a.gain + (b.gain - a.gain) * u,
      };
    }
    return t < this.take.duration;
  }

  stop() {
    this.keys.releaseAll("take");
  }
}
