export type KeysSettings = {
  keysLevel: number;
  /** Lowest C of the on-screen keyboard (MIDI number); the computer keyboard follows it. */
  keysBase: number;
  keysAttack: number;
  keysRelease: number;
};
export const KEYS_DEFAULTS: KeysSettings = {
  keysLevel: 60,
  keysBase: 60,
  keysAttack: 15,
  keysRelease: 350,
};
export const KEYS_SETTING_KEYS = Object.keys(KEYS_DEFAULTS) as (keyof KeysSettings)[];
