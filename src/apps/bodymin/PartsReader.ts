import type { BodyParts, KeySign } from "@/core/performance/types";
import type { Landmark, Posture } from "./BodyReader";

// Which notes the parts of a body vary, and the poses that change the scale. It only takes the
// points in the picture, so it reads Roaming's bodies too. No drawing, no audio, no camera.

const NOSE = 0;
/** MediaPipe's pose landmark order, the body's own left one first. */
const EARS = [7, 8] as const;
const SHOULDERS = [11, 12] as const;
const ELBOWS = [13, 14] as const;
const WRISTS = [15, 16] as const;
const HIPS = [23, 24] as const;
const KNEES = [25, 26] as const;

const SEEN = 0.5;
/** Shoulders narrower than this, in torso lengths, are seen from the side: left and right can't be told. */
const SIDE_ON = 0.35;
/** The same for a head in profile. */
const PROFILE = 0.12;
/** A torso is about this many shoulder widths long, for one whose hips are out of the picture. */
const TORSO = 1.35;

/** Degrees to a step. */
const HEAD_STEP = 22;
const LEAN_STEP = 12;
/** Heights of an elbow over its shoulder, in torso lengths: hanging, and from there to each step. */
const ELBOW_REST = -0.45;
const ELBOW_STEP = 0.35;
/** How far below its hip a lifted knee is, and one that is put down again. */
const KNEE_UP = 0.5;
const KNEE_DOWN = 0.6;

export const NO_PARTS: BodyParts = { head: 0, lean: 0, elbows: [0, 0], knee: null };

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
const sees = (p: Landmark) => (p.visibility ?? 1) >= SEEN;
const degrees = (y: number, x: number) => (Math.atan2(y, x) * 180) / Math.PI;

/** The step `at` is nearest to. `before`, the one it was at, is left a little late. */
function stepOf(at: number, before: number, low: number, high: number): number {
  return Math.abs(at - before) < 0.65 ? before : clamp(Math.round(at), low, high) + 0;
}

/** Reads one body, picture by picture. */
export class PartsReader {
  private parts = NO_PARTS;

  reset() {
    this.parts = NO_PARTS;
  }

  /** `aspect`: the picture's width / its height. */
  read(
    points: readonly Landmark[],
    aspect: number,
    posture: Posture,
  ): { parts: BodyParts; sign: KeySign | null } {
    const at = (i: number) => ({ x: points[i].x * aspect, y: points[i].y });
    const all = (pair: readonly number[]) => pair.every((i) => sees(points[i]));
    const middle = ([a, b]: readonly [number, number]) => ({
      x: (at(a).x + at(b).x) / 2,
      y: (at(a).y + at(b).y) / 2,
    });
    if (!all(SHOULDERS)) return { parts: this.parts, sign: null };
    const [left, right] = SHOULDERS.map(at);
    const chest = middle(SHOULDERS);
    const hips = middle(HIPS);
    const width = Math.hypot(left.x - right.x, left.y - right.y);
    const whole = all(HIPS);
    const torso = Math.max(
      0.02,
      whole ? Math.hypot(chest.x - hips.x, chest.y - hips.y) : width * TORSO,
    );
    // Somebody who lies down leans all the way, and it means nothing.
    const upright = posture !== "lying";
    const facing = upright && Math.abs(left.x - right.x) > SIDE_ON * torso;
    /** Towards the body's own left in the picture, mirrored or not, front or back. */
    const side = Math.sign(left.x - right.x) || 1;
    /** Degrees that the line between two points sinks towards the body's right. */
    const sinks = (l: { x: number; y: number }, r: { x: number; y: number }) =>
      degrees(r.y - l.y, Math.abs(l.x - r.x));

    const before = this.parts;
    const [leftEar, rightEar] = EARS.map(at);
    const head =
      facing && all(EARS) && Math.abs(leftEar.x - rightEar.x) > PROFILE * torso
        ? (sinks(leftEar, rightEar) - sinks(left, right)) / HEAD_STEP
        : 0;
    const lean = facing && whole ? degrees((hips.x - chest.x) * side, hips.y - chest.y) : 0;
    const elbow = (n: 0 | 1) => {
      if (!upright || !sees(points[ELBOWS[n]])) return 0;
      const height = (at(SHOULDERS[n]).y - at(ELBOWS[n]).y) / torso;
      return stepOf((height - ELBOW_REST) / ELBOW_STEP, before.elbows[n], 0, 2);
    };
    // One at a time, over a leg that stands: both are up when somebody sits or crouches.
    const drops = KNEES.map((knee, n) =>
      whole && upright && sees(points[knee]) ? (at(knee).y - at(HIPS[n]).y) / torso : Infinity,
    );
    const lifted = (n: 0 | 1) => {
      const was = before.knee === (n ? "right" : "left");
      return drops[n] < (was ? KNEE_DOWN : KNEE_UP) && drops[1 - n] > KNEE_DOWN;
    };
    this.parts = {
      head: stepOf(head, before.head, -1, 1),
      lean: stepOf(lean / LEAN_STEP, before.lean, -2, 2),
      elbows: [elbow(0), elbow(1)],
      knee: lifted(0) ? "left" : lifted(1) ? "right" : null,
    };

    const arms = facing && all(ELBOWS) && all(WRISTS);
    return { parts: this.parts, sign: arms ? signOf() : null };

    function signOf(): KeySign | null {
      const wrists = WRISTS.map(at);
      const elbows = ELBOWS.map(at);
      const top = sees(points[NOSE]) ? at(NOSE).y : chest.y - torso * 0.4;
      if (wrists.every((w) => w.y < top - torso * 0.25) && elbows.every((e) => e.y < chest.y))
        return "major";
      const inFront = wrists.every((w) => w.y > chest.y && w.y < chest.y + torso * 0.95);
      if (inFront && (wrists[1].x - wrists[0].x) * side > torso * 0.15) return "minor";
      const akimbo = wrists.every((w, n) => {
        const out = n ? -side : side;
        const beside = (w.x - chest.x) * out;
        return (
          Math.abs(w.y - (chest.y + torso)) < torso * 0.3 &&
          beside > 0 &&
          (elbows[n].x - w.x) * out > torso * 0.15 &&
          elbows[n].y < w.y - torso * 0.1
        );
      });
      return whole && akimbo ? "next" : null;
    }
  }
}
