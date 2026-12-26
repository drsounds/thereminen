/** What a step does: a note of its own, the next chord (while chords play), or nothing. */
export const BODYMIN_STEPS = ["note", "chord", "off"] as const;
export type BodyminSteps = (typeof BODYMIN_STEPS)[number];

export type BodyminSettings = {
  /** The whole body plays the theremin instead of the hands. */
  bodyminOn: boolean;
  /** How small a movement is heard, %. */
  bodyminSensitivity: number;
  /** How loud a still body is, %. */
  bodyminStill: number;
  bodyminSteps: BodyminSteps;
  bodyminStepLevel: number;
  /** Sitting and lying down play an octave lower. */
  bodyminPosture: boolean;
  /** Turning away from the camera softens the sound. */
  bodyminTurn: boolean;
  /** Draw the tracked body. */
  bodyminFigure: boolean;
};

export const BODYMIN_DEFAULTS: BodyminSettings = {
  bodyminOn: false,
  bodyminSensitivity: 50,
  bodyminStill: 20,
  bodyminSteps: "note",
  bodyminStepLevel: 60,
  bodyminPosture: true,
  bodyminTurn: true,
  bodyminFigure: true,
};
export const BODYMIN_SETTING_KEYS = Object.keys(BODYMIN_DEFAULTS) as (keyof BodyminSettings)[];
