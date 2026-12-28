/**
 * What plays while the Roaming app watches: the body in its camera, the steps and movements it
 * notices (also with the phone in a pocket), or the body when it is seen and movements otherwise.
 */
export const BODYMIN_INPUTS = ["auto", "body", "movement"] as const;
export type BodyminInput = (typeof BODYMIN_INPUTS)[number];

/** What a step does: a note of its own, the next chord (a note while no chords play), or nothing. */
export const BODYMIN_STEPS = ["note", "chord", "off"] as const;
export type BodyminSteps = (typeof BODYMIN_STEPS)[number];

export type BodyminSettings = {
  /** The whole body plays the theremin. The fingers of raised hands still gesture. */
  bodyminOn: boolean;
  bodyminInput: BodyminInput;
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
  bodyminInput: "auto",
  bodyminSensitivity: 50,
  bodyminStill: 20,
  bodyminSteps: "chord",
  bodyminStepLevel: 60,
  bodyminPosture: true,
  bodyminTurn: true,
  bodyminFigure: true,
};
export const BODYMIN_SETTING_KEYS = Object.keys(BODYMIN_DEFAULTS) as (keyof BodyminSettings)[];
