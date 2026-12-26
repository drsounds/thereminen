export const WAVES = ["theremin", "sine", "triangle", "sawtooth", "square"] as const;
export type Wave = (typeof WAVES)[number];

export type ToneSettings = {
  toneLevel: number;
  toneWave: Wave;
  /** Second oscillator's detune, cents. */
  toneDetune: number;
  /** Level of the oscillator an octave down, %. */
  toneSub: number;
  toneBrightness: number;
  toneResonance: number;
  toneDrive: number;
  vibratoRate: number;
  /** Cents. */
  vibratoDepth: number;
};
export const TONE_DEFAULTS: ToneSettings = {
  toneLevel: 70,
  toneWave: "theremin",
  toneDetune: 4,
  toneSub: 10,
  toneBrightness: 60,
  toneResonance: 5,
  toneDrive: 10,
  vibratoRate: 5.5,
  vibratoDepth: 8,
};
export const TONE_SETTING_KEYS = Object.keys(TONE_DEFAULTS) as (keyof ToneSettings)[];
