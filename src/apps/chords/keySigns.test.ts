import { expect, test } from "bun:test";
import type { KeySign } from "@/core/performance/types";
import { closedHand } from "./closedHand.testing";
import { CHORD_SCALE_IDS, type ChordScaleId } from "./harmony";
import { scaleAfter, SignReader, thumbSign } from "./keySigns";

test("a thumb up, down or to the side is a sign, and a plain fist isn't", () => {
  expect(thumbSign(closedHand("up", "pitch"))).toBe("major");
  expect(thumbSign(closedHand("down", "pitch"))).toBe("minor");
  expect(thumbSign(closedHand("side", "pitch"))).toBe("next");
  expect(thumbSign(closedHand(null, "pitch"))).toBeNull();
});

test("next goes round the scales that sound alike, and every scale can be reached", () => {
  const reached = new Set<ChordScaleId>();
  for (const sign of ["major", "minor"] as const) {
    let scale = scaleAfter(sign, "dorian");
    while (!reached.has(scale)) {
      reached.add(scale);
      scale = scaleAfter("next", scale);
    }
    expect(scale).toBe(sign);
  }
  expect([...reached].sort()).toEqual([...CHORD_SCALE_IDS].sort());
});

test("a sign counts once, after it has been held", () => {
  const reader = new SignReader();
  let time = 0;
  const hold = (sign: KeySign | null, seconds: number) => {
    const out: (KeySign | null)[] = [];
    for (const end = time + seconds; time < end; time += 0.02) out.push(reader.read(sign, time));
    return out.filter(Boolean);
  };
  expect(hold("minor", 0.3)).toEqual([]);
  expect(hold(null, 0.4)).toEqual([]);
  expect(hold("minor", 0.3)).toEqual([]);
  expect(hold(null, 0.1)).toEqual([]);
  expect(hold("minor", 2)).toEqual(["minor"]);
  expect(hold(null, 0.1)).toEqual([]);
  expect(hold("minor", 2)).toEqual([]);
  expect(hold("next", 1)).toEqual(["next"]);
  hold(null, 0.4);
  expect(hold("next", 1)).toEqual(["next"]);
});
