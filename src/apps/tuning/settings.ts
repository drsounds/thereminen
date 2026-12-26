import type { ScaleId } from "@/core/performance/music";

export type TuningSettings = {
  /** Lowest and highest note of the pitch field, MIDI numbers. */
  tuningLow: number;
  tuningHigh: number;
  tuningScale: ScaleId;
  /** 0 = C .. 11 = B */
  tuningRoot: number;
  /** How hard notes are pulled to the scale, %. */
  tuningCorrection: number;
  /** Glide between notes, ms. */
  tuningGlide: number;
};

export const TUNING_DEFAULTS: TuningSettings = {
  tuningLow: 48,
  tuningHigh: 84,
  tuningScale: "chromatic",
  tuningRoot: 0,
  tuningCorrection: 0,
  tuningGlide: 25,
};
export const TUNING_SETTING_KEYS = Object.keys(TUNING_DEFAULTS) as (keyof TuningSettings)[];
