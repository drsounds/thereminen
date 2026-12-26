import type { AppRuntime, FrameContext, SceneAppContext } from "@/core/apps/types";
import type { Hand } from "@/core/performance/types";
import type { GesturesSettings } from "./settings";

/** 0 with the hand upright, 1 with it lying on its side. */
export function tiltOf(hand: Hand): number {
  const wrist = hand.points[0];
  const middle = hand.points[9];
  const angle = Math.atan2(Math.abs(middle.x - wrist.x), Math.abs(middle.y - wrist.y));
  return Math.min(1, angle / (Math.PI / 2));
}

/** Pinching and tilting steer sound parameters while playing. */
export class GesturesRuntime implements AppRuntime<GesturesSettings> {
  constructor(private readonly ctx: SceneAppContext) {}

  frame({ performance: perf }: FrameContext, s: Readonly<GesturesSettings>) {
    perf.clearMods();
    const amount = s.gestureAmount / 100;
    const pitch = perf.hand("pitch");
    const volume = perf.hand("volume");
    if (pitch) {
      perf.setMod(s.tiltPitchHand, tiltOf(pitch) * amount);
      perf.setMod(s.pinchPitchHand, pitch.pinch * amount);
    }
    if (volume) perf.setMod(s.pinchVolumeHand, volume.pinch * amount);
  }

  shutdown() {
    this.ctx.performance.clearMods();
  }

  dispose() {
    this.shutdown();
  }
}
