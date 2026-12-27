import { roamingAvailable } from "./RoamingFeed";

/**
 * Who watches the hands: the Roaming app (Android only), or the camera and models in here. The
 * latter is the legacy mode: it works everywhere, but is slow on phones.
 */
export const HAND_SOURCES = ["roaming", "camera"] as const;
export type HandSource = (typeof HAND_SOURCES)[number];

export type HandsSettings = {
  handSource: HandSource;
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
  handSource: "roaming",
  cameraFacing: "user",
  cameraFov: 65,
  cameraDim: 80,
  handSmoothing: 35,
  handsVisible: true,
};
/** Who watches the hands on this device: without Roaming's plugin, always the camera in here. */
export const sourceOf = (s: Pick<HandsSettings, "handSource">): HandSource =>
  s.handSource === "roaming" && roamingAvailable() ? "roaming" : "camera";

export const HANDS_SETTING_KEYS = Object.keys(HANDS_DEFAULTS) as (keyof HandsSettings)[];
