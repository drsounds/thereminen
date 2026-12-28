import type { Hand, KeySign } from "@/core/performance/types";
import type { ChordScaleId } from "./harmony";
import { isFist } from "./fingers";

// Signs that change the scale while playing: a thumb on a closed hand, or a pose of the arms
// (apps/bodymin/PartsReader.ts). Pure functions, and a reader that makes sure a sign is meant.

/** The thumb's tip is this far from the folded fingers, in palm lengths. */
const THUMB_OUT = 0.5;
/** Degrees from straight up or down. */
const UPRIGHT = 40;

/** Thumb up is major, down is minor, and out to the side goes on to the next scale like it. */
export function thumbSign({ points: p }: Hand): KeySign | null {
  if (!isFist(p)) return null;
  const length = (a: number, b: number) =>
    Math.hypot(p[a].x - p[b].x, p[a].y - p[b].y, p[a].z - p[b].z);
  const palm = length(0, 9);
  // In a plain fist the thumb lies on the fingers.
  if (Math.min(length(4, 6), length(4, 10)) < THUMB_OUT * palm) return null;
  const up = p[4].y - p[2].y;
  const angle = (Math.atan2(Math.abs(p[4].x - p[2].x), Math.abs(up)) * 180) / Math.PI;
  if (angle > UPRIGHT) return "next";
  return up > 0 ? "major" : "minor";
}

/** Scales that sound alike, in the order "next" goes through them. */
const FAMILIES: readonly (readonly ChordScaleId[])[] = [
  ["major", "lydian", "mixolydian"],
  ["minor", "harmonicMinor", "melodicMinor", "dorian", "phrygian"],
];

export function scaleAfter(sign: KeySign, scale: ChordScaleId): ChordScaleId {
  if (sign !== "next") return sign;
  const family = FAMILIES.find((f) => f.includes(scale))!;
  return family[(family.indexOf(scale) + 1) % family.length];
}

/** A sign has to be held this long, so passing through one changes nothing. */
const HOLD = 0.5;
/** Lost for less than this, it is still the same one. */
const LOST = 0.25;

export class SignReader {
  private sign: KeySign | null = null;
  private since = 0;
  private seen = -Infinity;
  private done = false;

  /** The sign, once, when it has been held long enough. `time` in seconds. */
  read(sign: KeySign | null, time: number): KeySign | null {
    if (sign === null && time - this.seen < LOST) return null;
    if (sign !== null) this.seen = time;
    if (sign !== this.sign) {
      this.sign = sign;
      this.since = time;
      this.done = false;
    }
    if (sign === null || this.done || time - this.since < HOLD) return null;
    this.done = true;
    return sign;
  }

  reset() {
    this.sign = null;
    this.seen = -Infinity;
  }
}
