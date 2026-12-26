import { hzToMidi } from "@/core/performance/music";
import type { TakeData } from "./take";

// A take as a Standard MIDI File: the theremin on channel 1 (notes with pitch bend and
// expression, so glides and swells survive), the keys on channel 2.

const TICKS_PER_BEAT = 480;
/** 120 bpm, the MIDI default: a beat is 500 ms. */
const TICKS_PER_MS = TICKS_PER_BEAT / 500;
/** Semitones each way. Announced in the file, so a synth that follows the standard adapts. */
export const BEND_RANGE = 24;
const GATE = 0.01;

type Event = { tick: number; bytes: number[] };

export function takeToMidi(take: TakeData): Blob {
  const events: Event[] = [];
  const add = (ms: number, ...bytes: number[]) =>
    events.push({ tick: Math.max(0, Math.round(ms * TICKS_PER_MS)), bytes });

  // Registered parameter 0: pitch bend range.
  add(0, 0xb0, 101, 0);
  add(0, 0xb0, 100, 0);
  add(0, 0xb0, 6, BEND_RANGE);
  add(0, 0xb0, 38, 0);

  let playing: number | null = null;
  let lastBend = -1;
  let lastLevel = -1;
  for (const f of take.movements) {
    const pitch = hzToMidi(f.hz);
    const tooFar = playing !== null && Math.abs(pitch - playing) > BEND_RANGE;
    if (playing !== null && (f.gain < GATE || tooFar)) {
      add(f.t, 0x80, playing, 0);
      playing = null;
    }
    if (f.gain < GATE) continue;
    const start = playing === null;
    const note: number = playing ?? Math.max(0, Math.min(127, Math.round(pitch)));
    const bend = Math.round(8192 + ((pitch - note) / BEND_RANGE) * 8191);
    const clamped = Math.max(0, Math.min(16383, bend));
    const level = Math.max(1, Math.min(127, Math.round(Math.sqrt(f.gain) * 127)));
    if (clamped !== lastBend) add(f.t, 0xe0, clamped & 0x7f, clamped >> 7);
    if (level !== lastLevel) add(f.t, 0xb0, 11, level);
    lastBend = clamped;
    lastLevel = level;
    if (start) add(f.t, 0x90, note, 100);
    playing = note;
  }
  if (playing !== null) add(take.duration, 0x80, playing, 0);

  const held = new Set<number>();
  for (const k of take.keys) {
    if (k.note < 0 || k.note > 127) continue;
    if (k.type === "on") {
      held.add(k.note);
      add(k.t, 0x91, k.note, Math.max(1, Math.min(127, Math.round(k.velocity * 127))));
    } else if (held.delete(k.note)) add(k.t, 0x81, k.note, 0);
  }
  for (const note of held) add(take.duration, 0x81, note, 0);

  // Array.sort is stable, so events at the same tick keep the order they were added in.
  events.sort((a, b) => a.tick - b.tick);
  const track: number[] = [];
  let at = 0;
  for (const e of events) {
    track.push(...variableLength(e.tick - at), ...e.bytes);
    at = e.tick;
  }
  track.push(0, 0xff, 0x2f, 0);

  const u16 = (n: number) => [(n >> 8) & 255, n & 255];
  const u32 = (n: number) => [...u16(n >>> 16), ...u16(n & 0xffff)];
  const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
  const header = [...ascii("MThd"), ...u32(6), ...u16(0), ...u16(1), ...u16(TICKS_PER_BEAT)];
  return new Blob(
    [new Uint8Array([...header, ...ascii("MTrk"), ...u32(track.length)]), new Uint8Array(track)],
    { type: "audio/midi" },
  );
}

export function variableLength(value: number): number[] {
  const out = [value & 0x7f];
  for (let v = value >> 7; v > 0; v >>= 7) out.unshift((v & 0x7f) | 0x80);
  return out;
}
