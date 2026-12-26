export const NOISE_COLORS = ["white", "pink", "brown"] as const;
export type NoiseColor = (typeof NOISE_COLORS)[number];

export type ImpulseSettings = {
  irMix: number;
  /** "noise" builds the impulse from noise, "sample" uses one from the library. */
  irSource: "noise" | "sample";
  irSample: string;
  irNoise: NoiseColor;
  /** Seconds (a sample is cut to this). */
  irLength: number;
  /** How fast it dies away: 0 = not at all, 100 = a short burst. */
  irDecay: number;
  /** How much duller the tail gets, %. */
  irDamping: number;
  irPreDelay: number;
  irReverse: boolean;
};
export const IMPULSE_DEFAULTS: ImpulseSettings = {
  irMix: 20,
  irSource: "noise",
  irSample: "builtin:choir",
  irNoise: "pink",
  irLength: 1.8,
  irDecay: 55,
  irDamping: 45,
  irPreDelay: 12,
  irReverse: false,
};
export const IMPULSE_SETTING_KEYS = Object.keys(IMPULSE_DEFAULTS) as (keyof ImpulseSettings)[];
