import type { Vec3 } from "@/core/performance/types";
import { bendOf, FINGERS, STRAIGHT } from "./fingers";
import {
  CHORD_FORMAT_IDS,
  CHORD_SCALE_IDS,
  type ChordFormatId,
  type ChordScaleId,
} from "./harmony";

// The volume hand steers the harmony: its fingers and the hand as a whole each step through keys,
// scales or types of chord. No drawing, no audio.

/** What the harmony is made in. */
export type Harmonic = { root: number; scale: ChordScaleId; format: ChordFormatId };

/** What the hand can turn like a dial, by being raised and lowered. */
export const HAND_STEERS = ["none", "key", "scale", "format"] as const;
export type HandSteer = (typeof HAND_STEERS)[number];

/** What a finger does when it bends; "melody" leaves it to the melodies. */
export const FINGER_STEERS = [
  "melody",
  "key+",
  "key-",
  "scale+",
  "scale-",
  "format+",
  "format-",
] as const;
export type FingerSteer = (typeof FINGER_STEERS)[number];

const around = <T>(all: readonly T[], from: T, by: number) => {
  const { length } = all;
  return all[(((all.indexOf(from) + by) % length) + length) % length];
};

/** `from` with one part of it this many places further on, round and round. */
export function steer(from: Harmonic, part: HandSteer, by: number): Harmonic {
  if (part === "key") return { ...from, root: (((from.root + by) % 12) + 12) % 12 };
  if (part === "scale") return { ...from, scale: around(CHORD_SCALE_IDS, from.scale, by) };
  if (part === "format") return { ...from, format: around(CHORD_FORMAT_IDS, from.format, by) };
  return from;
}

export function steerByFinger(from: Harmonic, what: FingerSteer): Harmonic {
  if (what === "melody") return from;
  return steer(from, what.slice(0, -1) as HandSteer, what.endsWith("+") ? 1 : -1);
}

/** Fingers that bend within this time bend together, and the one bent the most is meant. */
const TOGETHER = 0.15;

/** Gone for less than this, it is still the same hand. */
const LOST = 0.4;

/** Counts each bend of a finger once. */
export class FingerSteps {
  /** Bent fingers that have had their say. */
  private done: number[] = [];
  private since: number | null = null;
  private seen = -Infinity;
  private touched: number | null = null;

  /** The finger that has just been bent, or null. `held`: all that are bent, none in a fist. */
  read(points: readonly Vec3[], held: readonly number[], fist: boolean, time: number) {
    // A hand that is lost for a moment comes back with the same fingers bent.
    if (time - this.seen > LOST) this.reset();
    this.seen = time;
    // Closing the hand bends them all, and that means none of them.
    if (fist) this.done = Array.from({ length: FINGERS }, (_, i) => i);
    else this.done = this.done.filter((f) => bendOf(points, f) > STRAIGHT);
    const fresh = held.filter((f) => !this.done.includes(f));
    if (fist || fresh.length === 0) {
      this.since = null;
      return null;
    }
    this.since ??= time;
    if (time - this.since < TOGETHER) return null;
    this.since = null;
    this.done.push(...fresh);
    return fresh.reduce((a, b) => (bendOf(points, b) > bendOf(points, a) ? b : a));
  }

  /** The same for a finger on the screen, which stands for this one. */
  touch(finger: number): number | null {
    if (finger === this.touched) return null;
    this.touched = finger;
    return finger;
  }

  /** The finger on the screen is lifted. */
  lift() {
    this.touched = null;
  }

  reset() {
    this.done = [];
    this.since = this.touched = null;
  }
}

/** Metres the hand moves for one step. */
const NOTCH = 0.06;
/** A hand is left at its step until it is this much of a notch past the middle to the next. */
const SLACK = 0.2;
/** It has to rest this long before it turns the dial, and on each new step. */
const REST = 0.3;
/**
 * Turns the height of a hand into steps. The hand counts from wherever it first rests, so putting it
 * up and taking it away change nothing.
 */
export class HandDial {
  /** Where the hand began, or null until it has rested. */
  private from: number | null = null;
  private restsAt: number | null = null;
  private restsSince = 0;
  /** The step it is on, and the one it is on its way to. */
  private at = 0;
  private to = 0;
  private toSince = 0;
  private seen = -Infinity;

  /** Steps up (or down) since the last time. `height` in metres. */
  read(height: number, time: number): number {
    if (time - this.seen > LOST) this.reset();
    this.seen = time;
    if (this.from === null) {
      if (this.restsAt === null || Math.abs(height - this.restsAt) > NOTCH / 2) {
        this.restsAt = height;
        this.restsSince = time;
      } else if (time - this.restsSince >= REST) this.from = height;
      return 0;
    }
    const place = (height - this.from) / NOTCH;
    if (Math.abs(place - this.to) > 0.5 + SLACK) {
      this.to = Math.round(place);
      this.toSince = time;
    }
    if (this.to === this.at || time - this.toSince < REST) return 0;
    const steps = this.to - this.at;
    this.at = this.to;
    return steps;
  }

  /** Lets go of the dial: the next rest is a new beginning. */
  reset() {
    this.from = this.restsAt = null;
    this.at = this.to = 0;
  }
}
