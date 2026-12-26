import { describe, expect, test } from "bun:test";
import { pointerHand } from "@/apps/hands/handSpace";
import { KeyBus } from "@/core/performance/KeyBus";
import { midiToHz } from "@/core/performance/music";
import { Performance } from "@/core/performance/Performance";
import { BEND_RANGE, takeToMidi, variableLength } from "./midi";
import { parseTakeFile, takeToFile, type TakeData } from "./take";
import { TakePlayer } from "./TakePlayer";
import { TakeRecorder } from "./TakeRecorder";

/** One second: a glide from A3 to A4 with the hand moving, one key, one dial turned and put back. */
function record(): TakeData {
  const p = new Performance();
  const keys = new KeyBus();
  const r = new TakeRecorder(1000, p, { toneLevel: 50, cameraDim: 10 });
  let now = 1000;
  keys.subscribe((e) => r.key(now, e));
  for (; now <= 2000; now += 20) {
    const u = (now - 1000) / 1000;
    if (now % 40 === 0)
      p.setHands([
        { role: "pitch", pinch: 1, points: pointerHand({ x: u, y: 0, z: -0.5 }, 1, false) },
      ]);
    p.hz = midiToHz(57 + 12 * u);
    p.gain = now < 1900 ? 0.5 : 0;
    r.frame(now, p);
    if (now === 1200) keys.on(60, 0.8, "computer");
    if (now === 1600) keys.off(60, "computer");
    if (now === 1300) r.settings(now, { toneLevel: 80, cameraDim: 20 });
    if (now === 1700) r.settings(now, { toneLevel: 50, cameraDim: 20 });
  }
  return r.finish(2000, "test");
}

describe("takes", () => {
  test("survive export and import", async () => {
    const take = record();
    const text = await takeToFile({ ...take, id: "x", audio: new Blob(["sound"]) }).text();
    expect(parseTakeFile(text)).toEqual(take);
    expect(text).not.toContain('"id"');
  });

  test("damaged files are refused", async () => {
    const good = JSON.parse(await takeToFile({ ...record(), id: "x" }).text());
    expect(() => parseTakeFile("{}")).toThrow();
    expect(() => parseTakeFile(JSON.stringify({ ...good, movements: [{ t: "0" }] }))).toThrow();
    expect(() =>
      parseTakeFile(
        JSON.stringify({ ...good, movements: [{ t: 0, hz: 1, gain: 0, hands: [["p", 1]] }] }),
      ),
    ).toThrow();
  });

  test("replay gives back movements, keys and settings", () => {
    const keys = new KeyBus();
    const player = new TakePlayer(record(), 5000, keys, true);
    expect(player.advance(5000)).toBe(true);
    expect(player.settings()).toEqual({ toneLevel: 50 });
    player.advance(5250);
    expect(keys.heldNotes()).toEqual([60]);
    // Every frame and the moments between them.
    for (let t = 260; t < 850; t += 7) {
      player.advance(5000 + t);
      const m = player.now()!;
      expect(Math.abs(1200 * Math.log2(m.hz / midiToHz(57 + (12 * t) / 1000)))).toBeLessThan(2);
      expect(Math.abs(m.hands[0].points[8].x - t / 1000)).toBeLessThan(0.05);
      if (t > 300 && t < 690) expect(player.settings()).toEqual({ toneLevel: 80 });
    }
    expect(keys.heldNotes()).toEqual([]);
    expect(player.settings()).toEqual({ toneLevel: 50 });
    expect(player.advance(6000)).toBe(false);
    expect(new TakePlayer(record(), 0, keys, false).settings()).toBeNull();
  });

  test("stopping lets go of keys", () => {
    const keys = new KeyBus();
    const player = new TakePlayer(record(), 0, keys, true);
    player.advance(300);
    player.stop();
    expect(keys.heldNotes()).toEqual([]);
  });
});

describe("MIDI", () => {
  test("lengths", () => {
    expect(variableLength(0)).toEqual([0]);
    expect(variableLength(127)).toEqual([127]);
    expect(variableLength(480)).toEqual([0x83, 0x60]);
    expect(variableLength(0x0fffffff)).toEqual([0xff, 0xff, 0xff, 0x7f]);
  });

  test("a take reads back as the same glide and key", async () => {
    const b = new Uint8Array(await takeToMidi(record()).arrayBuffer());
    const view = new DataView(b.buffer);
    expect(new TextDecoder().decode(b.slice(0, 4))).toBe("MThd");
    expect(view.getUint32(18)).toBe(b.length - 22);
    let i = 22;
    let tick = 0;
    let bend = 0;
    let glide: number | null = null;
    const log: string[] = [];
    while (i < b.length) {
      let delta = 0;
      do delta = delta * 128 + (b[i] & 127);
      while (b[i++] & 128);
      tick += delta;
      const [status, x, y] = [b[i], b[i + 1], b[i + 2]];
      if (status === 0xff) break;
      i += 3;
      const ms = Math.round(tick / 0.96);
      if (status === 0xe0) bend = (((y << 7) | x) - 8192) / 8191;
      if (status === 0x90) glide = x;
      if (status !== 0xe0 && status !== 0xb0) log.push(`${status.toString(16)} ${x} @${ms}`);
      if (glide !== null && status === 0xe0 && ms < 890)
        expect(glide + bend * BEND_RANGE).toBeCloseTo(57 + (12 * ms) / 1000, 1);
    }
    expect(log).toEqual(["90 57 @0", "91 60 @200", "81 60 @600", "80 57 @900"]);
  });
});
