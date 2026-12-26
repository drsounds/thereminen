export type RecorderSettings = {
  /** Also film the view (camera picture and instrument). */
  recordVideo: boolean;
  /** Replay a take with the sound it was recorded with, instead of the current settings. */
  replayTakeSound: boolean;
};
export const RECORDER_DEFAULTS: RecorderSettings = { recordVideo: false, replayTakeSound: true };
export const RECORDER_SETTING_KEYS = Object.keys(RECORDER_DEFAULTS) as (keyof RecorderSettings)[];
