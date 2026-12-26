import type { ModTarget } from "@/core/performance/types";

export type GesturesSettings = {
  /** What closing thumb and index finger of each hand steers. */
  pinchPitchHand: ModTarget;
  pinchVolumeHand: ModTarget;
  /** What tilting the pitch hand sideways steers. */
  tiltPitchHand: ModTarget;
  /** How far gestures push, %. */
  gestureAmount: number;
};

export const GESTURES_DEFAULTS: GesturesSettings = {
  pinchPitchHand: "none",
  pinchVolumeHand: "filter",
  tiltPitchHand: "none",
  gestureAmount: 100,
};
export const GESTURES_SETTING_KEYS = Object.keys(GESTURES_DEFAULTS) as (keyof GesturesSettings)[];
