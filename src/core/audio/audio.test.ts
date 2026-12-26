import { describe, expect, test } from "bun:test";
import { GRAINS_DEFAULTS } from "@/apps/grains/settings";
import { GRAIN_WINDOW, planGrain } from "@/apps/grains/grain";
import { noise, normalizeImpulse, shapeImpulse } from "@/apps/impulse-response/impulse";
import { IMPULSE_DEFAULTS } from "@/apps/impulse-response/settings";
import { combFeedback } from "@/apps/reverb/RoomReverb";
import { detectPitch } from "./detectPitch";
import { seededRandom } from "./util";
import { encodeWav, interleave16 } from "./wav";

const RATE = 48000;
const rms = (d: Float32Array) => Math.sqrt(d.reduce((s, x) => s + x * x, 0) / d.length);

describe("pitch detection", () => {
  const tone = (hz: number, harmonics: number[]) =>
    Float32Array.from({ length: RATE / 2 }, (_, i) =>
      harmonics.reduce((s, a, h) => s + a * Math.sin((2 * Math.PI * hz * (h + 1) * i) / RATE), 0),
    );
  for (const hz of [82, 220, 440, 987])
    test(`${hz} Hz`, () => {
      const cents = (found: number | null) => Math.abs(1200 * Math.log2(found! / hz));
      expect(cents(detectPitch(tone(hz, [1]), RATE))).toBeLessThan(15);
      expect(cents(detectPitch(tone(hz, [0.3, 0.6, 0.5, 0.2]), RATE))).toBeLessThan(15);
    });
  test("noise and silence have none", () => {
    expect(detectPitch(noise("white", RATE / 2, 1), RATE)).toBeNull();
    expect(detectPitch(new Float32Array(RATE), RATE)).toBeNull();
  });
});

describe("grains", () => {
  test("never read outside the sample, whatever the settings", () => {
    const random = seededRandom(7);
    for (let i = 0; i < 2000; i++) {
      const s = {
        ...GRAINS_DEFAULTS,
        grainSize: 5 + random() * 995,
        grainSpray: random() * 100,
        grainScatter: random() * 1200,
        grainReverse: random() * 100,
      };
      const seconds = 0.02 + random() * 5;
      const g = planGrain(s, seconds, random(), 0.1 + random() * 8, random);
      expect(g.offset).toBeGreaterThanOrEqual(-1e-9);
      expect(g.offset + g.length).toBeLessThanOrEqual(seconds + 1e-9);
      expect(g.duration).toBeGreaterThan(0);
      expect(Math.abs(g.pan)).toBeLessThanOrEqual(1);
    }
  });
  test("start and end in silence", () => {
    expect(GRAIN_WINDOW[0]).toBeCloseTo(0);
    expect(GRAIN_WINDOW[32]).toBeCloseTo(1);
    expect(GRAIN_WINDOW[64]).toBeCloseTo(0);
  });
});

describe("impulse response", () => {
  for (const color of ["white", "pink", "brown"] as const)
    test(`${color} noise dies away, and normalizes to equal energy`, () => {
      const out = shapeImpulse(noise(color, RATE * 2, 3), IMPULSE_DEFAULTS, RATE);
      expect(out.length).toBe(Math.floor(IMPULSE_DEFAULTS.irLength * RATE));
      const part = out.length / 6;
      expect(rms(out.slice(0, part))).toBeGreaterThan(10 * rms(out.slice(-part)));
      normalizeImpulse([out]);
      expect(rms(out) * Math.sqrt(out.length)).toBeCloseTo(1);
    });
  test("reversed swells, and a short sample is used whole", () => {
    const out = shapeImpulse(
      noise("white", 4800, 3),
      { ...IMPULSE_DEFAULTS, irReverse: true },
      RATE,
    );
    expect(out.length).toBe(4800);
    expect(rms(out.slice(-1000))).toBeGreaterThan(rms(out.slice(0, 1000)));
  });
  test("silence stays silence", () => {
    const silent = new Float32Array(10);
    normalizeImpulse([silent]);
    expect(silent.every((x) => x === 0)).toBe(true);
  });
});

test("reverb decays 60 dB in the time asked for, and never feeds back forever", () => {
  expect(combFeedback(0.05, 2) ** (2 / 0.05)).toBeCloseTo(0.001);
  expect(combFeedback(0.05, 1000)).toBeLessThan(1);
});

test("WAV file", async () => {
  const pcm = interleave16([new Float32Array([0, 1, -2]), new Float32Array([0.5, 0, 0])]);
  expect([...pcm]).toEqual([0, 16384, 32767, 0, -32767, 0]);
  const v = new DataView(await encodeWav([pcm, pcm], RATE, 2).arrayBuffer());
  expect(v.byteLength).toBe(44 + 24);
  expect(v.getUint32(4, true)).toBe(v.byteLength - 8);
  expect(v.getUint32(24, true)).toBe(RATE);
  expect(v.getUint32(40, true)).toBe(24);
});
