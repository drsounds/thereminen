import type { SettingsSnapshot } from "@/core/apps/settings";
import { HAND_POINTS, type Hand, type InstrumentPose } from "@/core/performance/types";

// What a take holds. The JSON file is the same thing without the audio and video.

export const TAKE_FORMAT = "thereminen-take";
export const TAKE_VERSION = 1;

/** role ("p" pitch, "v" volume), pinch, then x, y, z of the 21 points in metres. */
export type PackedHand = ["p" | "v", ...number[]];
export type PackedFrame = {
  /** Milliseconds from the start. */
  t: number;
  hz: number;
  gain: number;
  /** Left out when the hands haven't changed since the frame before. */
  hands?: PackedHand[];
};
export type TakeKey = { t: number; type: "on" | "off"; note: number; velocity: number };
export type TakeSettingsChange = { t: number; patch: SettingsSnapshot };

export type TakeData = {
  name: string;
  createdAt: number;
  /** Milliseconds. */
  duration: number;
  instrument: InstrumentPose;
  /** Every setting as the take began, and what was turned while it ran. */
  settings: SettingsSnapshot;
  settingsChanges: TakeSettingsChange[];
  movements: PackedFrame[];
  keys: TakeKey[];
};
export type Take = TakeData & { id: string; audio?: Blob; video?: Blob };

const round = (x: number, digits: number) => Number(x.toFixed(digits));

export function packHand(hand: Hand): PackedHand {
  const out: PackedHand = [hand.role === "pitch" ? "p" : "v", round(hand.pinch, 2)];
  for (const p of hand.points) out.push(round(p.x, 4), round(p.y, 4), round(p.z, 4));
  return out;
}

export function unpackHand([role, pinch, ...xyz]: PackedHand): Hand {
  return {
    role: role === "p" ? "pitch" : "volume",
    pinch,
    points: Array.from({ length: HAND_POINTS }, (_, i) => ({
      x: xyz[i * 3],
      y: xyz[i * 3 + 1],
      z: xyz[i * 3 + 2],
    })),
  };
}

export function takeToFile(take: Take): Blob {
  const { id: _id, audio: _audio, video: _video, ...data } = take;
  return new Blob([JSON.stringify({ format: TAKE_FORMAT, version: TAKE_VERSION, ...data })], {
    type: "application/json",
  });
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function isHand(v: unknown): v is PackedHand {
  return (
    Array.isArray(v) &&
    v.length === 2 + HAND_POINTS * 3 &&
    (v[0] === "p" || v[0] === "v") &&
    v.slice(1).every(isNumber)
  );
}

/** Reads a take file. Throws if it isn't one, so a damaged file can't get into the library. */
export function parseTakeFile(text: string): TakeData {
  const d: unknown = JSON.parse(text);
  if (!isObject(d) || d.format !== TAKE_FORMAT) throw new Error("Not a Thereminen take");
  if (d.version !== TAKE_VERSION) throw new Error(`Unknown take version ${String(d.version)}`);
  const pose = d.instrument;
  const { movements, keys, settingsChanges } = d;
  const valid =
    isNumber(d.duration) &&
    isObject(pose) &&
    [pose.x, pose.y, pose.z, pose.scale].every(isNumber) &&
    isObject(d.settings) &&
    Array.isArray(movements) &&
    movements.every(
      (f) =>
        isObject(f) &&
        [f.t, f.hz, f.gain].every(isNumber) &&
        (f.hands === undefined || (Array.isArray(f.hands) && f.hands.every(isHand))),
    ) &&
    Array.isArray(keys) &&
    keys.every((k) => isObject(k) && [k.t, k.note, k.velocity].every(isNumber)) &&
    Array.isArray(settingsChanges) &&
    settingsChanges.every((c) => isObject(c) && isNumber(c.t) && isObject(c.patch));
  if (!valid) throw new Error("The take file is damaged");
  return {
    name: typeof d.name === "string" ? d.name : "Take",
    createdAt: isNumber(d.createdAt) ? d.createdAt : Date.now(),
    duration: d.duration as number,
    instrument: { ...(pose as InstrumentPose), flipped: (pose as InstrumentPose).flipped === true },
    settings: d.settings as SettingsSnapshot,
    settingsChanges: settingsChanges as TakeSettingsChange[],
    movements: movements as PackedFrame[],
    keys: keys as TakeKey[],
  };
}
