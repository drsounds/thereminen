export type ThereminSettings = {
  masterVolume: number;
  /** Placement in the view, % of half the view from the middle. */
  instrumentX: number;
  instrumentY: number;
  /** Distance from the camera, cm. */
  instrumentDistance: number;
  /** % of what fits the view. */
  instrumentSize: number;
  /** Pitch antenna on the left. */
  leftHanded: boolean;
  instrumentVisible: boolean;
  /** Marks where the notes are, in front of the pitch antenna. */
  noteGuide: boolean;
  /** How far the pitch field reaches from the antenna, cm (at full size). */
  pitchReach: number;
  /** Height over the loop where the volume is full, cm (at full size). */
  volumeReach: number;
  /** How much moving towards and away from the camera counts, %. */
  depthInfluence: number;
  /** Volume when only the pitch hand is seen. */
  noVolumeHand: "full" | "hold" | "silent";
  /** Only sound while thumb and index finger of the pitch hand touch. */
  pinchToPlay: boolean;
};

export const THEREMIN_DEFAULTS: ThereminSettings = {
  masterVolume: 80,
  instrumentX: 0,
  instrumentY: -55,
  instrumentDistance: 50,
  instrumentSize: 100,
  leftHanded: false,
  instrumentVisible: true,
  noteGuide: true,
  pitchReach: 30,
  volumeReach: 16,
  depthInfluence: 35,
  noVolumeHand: "full",
  pinchToPlay: false,
};
export const THEREMIN_SETTING_KEYS = Object.keys(THEREMIN_DEFAULTS) as (keyof ThereminSettings)[];
