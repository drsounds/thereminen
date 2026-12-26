export type GrainsSettings = {
  grainLevel: number;
  /** Sample id (built in, or one from the user's library). */
  grainSample: string;
  /** Length of a grain, ms. */
  grainSize: number;
  /** Grains per second. */
  grainDensity: number;
  /** Where in the sample grains are taken, %. */
  grainPosition: number;
  /** Travel through the sample by itself, % of the sample per second (negative = backwards). */
  grainDrift: number;
  /** Random spread of the position, %. */
  grainSpray: number;
  /** Random detune, cents. */
  grainScatter: number;
  /** Stereo width, %. */
  grainSpread: number;
  /** Share of grains played backwards, %. */
  grainReverse: number;
  /** Follow the pitch being played (off = the sample's own pitch). */
  grainFollow: boolean;
};
export const GRAINS_DEFAULTS: GrainsSettings = {
  grainLevel: 45,
  grainSample: "builtin:choir",
  grainSize: 120,
  grainDensity: 24,
  grainPosition: 25,
  grainDrift: 4,
  grainSpray: 8,
  grainScatter: 8,
  grainSpread: 60,
  grainReverse: 0,
  grainFollow: true,
};
export const GRAINS_SETTING_KEYS = Object.keys(GRAINS_DEFAULTS) as (keyof GrainsSettings)[];
