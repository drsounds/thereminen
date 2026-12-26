export type ReverbSettings = {
  reverbMix: number;
  /** Room size, %. */
  reverbSize: number;
  /** Time to fall silent (-60 dB), seconds. */
  reverbTime: number;
  reverbDamping: number;
  reverbPreDelay: number;
};
export const REVERB_DEFAULTS: ReverbSettings = {
  reverbMix: 28,
  reverbSize: 60,
  reverbTime: 2.8,
  reverbDamping: 40,
  reverbPreDelay: 20,
};
export const REVERB_SETTING_KEYS = Object.keys(REVERB_DEFAULTS) as (keyof ReverbSettings)[];
