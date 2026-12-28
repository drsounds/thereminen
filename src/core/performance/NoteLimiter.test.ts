import { expect, test } from "bun:test";
import { NoteLimiter } from "./NoteLimiter";

test("a note that leaps too far is played in a closer octave", () => {
  const limiter = new NoteLimiter();
  const limits = { top: 91, leap: 1 };
  expect([48, 84, 83, 50, 62].map((n) => limiter.place(n, limits))).toEqual([48, 60, 71, 62, 62]);
  limiter.reset();
  expect(limiter.place(84, limits)).toBe(84);
});

test("a hand that keeps still stays in its octave", () => {
  const limiter = new NoteLimiter();
  limiter.place(48, { top: 91, leap: 1 });
  for (let i = 0; i < 5; i++) expect(limiter.place(84, { top: 91, leap: 1 })).toBe(60);
});

test("without a widest leap only the ceiling counts, also when it is lowered on the way", () => {
  const limiter = new NoteLimiter();
  expect([40, 88, 99].map((n) => limiter.place(n, { top: 91, leap: 0 }))).toEqual([40, 88, 87]);
  expect(limiter.place(99, { top: 80, leap: 0 })).toBe(75);
  expect(limiter.place(98, { top: 74, leap: 1 })).toBe(74);
});
