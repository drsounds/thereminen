export type HandsSettings = {
  /** "user" is the selfie camera, "environment" the one on the back. */
  cameraFacing: "user" | "environment";
  /** Field of view along the picture's long side, degrees. Calibrates depth. */
  cameraFov: number;
  /** Brightness of the camera picture, %. */
  cameraDim: number;
  /** 0 = raw tracking, 100 = very smooth (and slower). */
  handSmoothing: number;
  /** Draw the tracked hands. */
  handsVisible: boolean;
};

export const HANDS_DEFAULTS: HandsSettings = {
  cameraFacing: "user",
  cameraFov: 65,
  cameraDim: 80,
  handSmoothing: 35,
  handsVisible: true,
};
export const HANDS_SETTING_KEYS = Object.keys(HANDS_DEFAULTS) as (keyof HandsSettings)[];
