import type { NoteLimits } from "./NoteLimiter";

/** Which antenna a hand plays: pitch (the upright rod) or volume (the loop). */
export type HandRole = "pitch" | "volume";

export type Vec3 = { x: number; y: number; z: number };

/** Number of landmarks MediaPipe reports per hand. */
export const HAND_POINTS = 21;

/**
 * One hand, placed in the scene: 21 points (MediaPipe's hand landmark order) in metres, camera at
 * the origin looking down -z, x to the right as seen on screen (already mirrored for the selfie
 * camera).
 */
export type Hand = {
  role: HandRole;
  points: Vec3[];
  /** 0 (thumb and index finger apart) .. 1 (touching). */
  pinch: number;
  /** A finger or the mouse on the screen, not a hand the camera sees. */
  touch?: boolean;
};

/** Notes to pull the pitch to: steps in semitones above the root (0 = C). */
export type NoteSet = { root: number; steps: readonly number[] };

/** How chords change what the theremin plays. */
export type Harmony = {
  /** Null leaves the tuning alone. */
  notes: NoteSet | null;
  /** The note (MIDI) the hand is taken to be at, instead of where it is; null leaves it. */
  handNote: number | null;
  /** The note is moved this many notes of the scale up or down. */
  shift: number;
  /** Then it is moved by octaves to stay within these. */
  limits: NoteLimits;
  /** The step the hand is level with, for the marks on the rod; null hides them. */
  height: number | null;
  leadSilent: boolean;
  /** The volume hand is busy with something else. */
  fullVolume: boolean;
};

/** Where the instrument stands, and how big it is (1 = 0.42 m wide). */
export type InstrumentPose = { x: number; y: number; z: number; scale: number; flipped: boolean };

/** Where a hand of a whole body is in the picture, 0..1 from its top left corner. */
export type HandPlace = {
  wrist: { x: number; y: number };
  /** The middle of a square around the hand, and its side in picture heights. */
  x: number;
  y: number;
  size: number;
};
/** The body's own left and right hand; null for one that isn't raised or seen. */
export type BodyHands = readonly [left: HandPlace | null, right: HandPlace | null];

/** What a whole body in the picture plays, in place of the hands (apps/bodymin). */
export type BodyLead = {
  /** 0 the lowest note .. 1 the highest. */
  height: number;
  /** 0..1 */
  volume: number;
  /** Semitones added to the note. */
  shift: number;
  /** 0 as bright as the tone is set .. 1 dark. */
  muffled: number;
};
/**
 * How the parts of a body vary the chords, each its own note. Steps are 0 at rest; left and right are
 * the body's own.
 */
export type BodyParts = {
  /** Tilted to the right 1, to the left -1. */
  head: number;
  /** Leaning to the right 1 or 2, to the left -1 or -2. */
  lean: number;
  /** Lifted from the side 1, over the shoulder 2: the left one, then the right one. */
  elbows: readonly [number, number];
  /** The knee that is lifted. */
  knee: "left" | "right" | null;
};
/** A sign that changes the scale: to major, to minor, or to the next one like it. */
export type KeySign = "major" | "minor" | "next";

/**
 * Its raised hands don't play the note, but their fingers still gesture and play melodies. `parts` is
 * null when they are to vary nothing.
 */
export type Body = BodyLead & { hands: BodyHands; parts: BodyParts | null; sign: KeySign | null };

/** Size and angle of a camera picture. */
export type PictureFrame = {
  width: number;
  height: number;
  /** Shown like a mirror. */
  mirrored: boolean;
  /** Field of view along the picture's long side, degrees. */
  fov: number;
};

/** The camera picture, for apps that look at it too. */
export type CameraView = PictureFrame & { video: HTMLVideoElement };

/** How the connection to the Roaming app is (apps/hands/RoamingFeed.ts). */
export type RoamingLink =
  | "off"
  | "connecting"
  /** Roaming isn't installed. */
  | "missing"
  /** Roaming is too old to follow hands and bodies. */
  | "outdated"
  /** Roaming isn't tracking. */
  | "stopped"
  /** It is tracking, but has sent nothing yet: nobody is in view, or it doesn't follow hands. */
  | "waiting"
  | "tracking";

/** What Roaming saw in one picture of its camera. Replaced (never mutated) by the next one. */
export type RoamingFrame = {
  /** performance.now() when it came. */
  at: number;
  /** Up to two hands, their points placed like `Hand.points`. */
  hands: Vec3[][];
  body: {
    /** The same measures as BodyReader's in apps/bodymin. */
    height: number;
    speed: number;
    away: number;
    posture: "standing" | "bending" | "sitting" | "lying";
    walking: boolean;
    /** Steps since Roaming started tracking. */
    steps: number;
    /** 33 pose points, 0..1 from the top left corner of the mirrored picture. */
    points: { x: number; y: number; z: number; visibility: number }[];
  } | null;
};

/** A step or a movement that Roaming noticed, with its step sensor or its camera. */
export type RoamingMove = {
  /** Roaming's motion_type: "walking", "jumping"... New ones may come. */
  type: string;
  /** From the player's point of view: "left", "up"... */
  direction: string;
  /** 0..1 */
  intensity: number;
  /** What noticed it. Null when Roaming stopped, so that nothing moves any more. */
  source: string | null;
};

/** Set while Roaming watches instead of the camera here; `frame` is null when nobody is in view. */
export type RoamingView = {
  frame: RoamingFrame | null;
  /** What came since the last frame drawn here, oldest first. */
  moves: readonly RoamingMove[];
  /** Roaming's picture. It is never seen here, but the hands stand where it saw them. */
  picture: PictureFrame;
};

/** One moment of a take's movements. */
export type MovementFrame = {
  /** Milliseconds from the start of the take. */
  t: number;
  hands: Hand[];
  /** What the theremin played: pitch in Hz and loudness 0..1. */
  hz: number;
  gain: number;
};

/** Feeds a recorded performance to the studio in place of the live hands. */
export interface PlaybackSource {
  instrument: InstrumentPose;
  /** Settings to play with, or null to use the user's own. */
  settings(): Record<string, unknown> | null;
  /** The current moment; null when there is none (before the first frame). */
  now(): MovementFrame | null;
}

/** What gestures can steer. */
export const MOD_TARGETS = [
  "none",
  "filter",
  "vibrato",
  "grainPosition",
  "grainSize",
  "grainMix",
  "irMix",
  "reverbMix",
] as const;
export type ModTarget = (typeof MOD_TARGETS)[number];
