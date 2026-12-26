export type EqualizerSettings = {
  /** Removes everything below, Hz (20 = off). */
  eqLowCut: number;
  /** Gain of each band, dB. */
  eqLow: number;
  eqLowMid: number;
  eqMid: number;
  eqHighMid: number;
  eqHigh: number;
};
export const EQUALIZER_DEFAULTS: EqualizerSettings = {
  eqLowCut: 30,
  eqLow: 0,
  eqLowMid: 0,
  eqMid: 0,
  eqHighMid: 0,
  eqHigh: 0,
};
export const EQUALIZER_SETTING_KEYS = Object.keys(
  EQUALIZER_DEFAULTS,
) as (keyof EqualizerSettings)[];

export const EQ_BANDS = [
  { key: "eqLow", hz: 100, type: "lowshelf" },
  { key: "eqLowMid", hz: 350, type: "peaking" },
  { key: "eqMid", hz: 1000, type: "peaking" },
  { key: "eqHighMid", hz: 3500, type: "peaking" },
  { key: "eqHigh", hz: 9000, type: "highshelf" },
] as const;
