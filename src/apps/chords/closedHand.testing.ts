import type { Hand, Vec3 } from "@/core/performance/types";

/** A closed hand with its thumb this way; null for a thumb on the fingers. */
export function closedHand(thumb: "up" | "down" | "side" | null, role: Hand["role"]): Hand {
  const points: Vec3[] = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: -2.5 }));
  for (let f = 0; f < 4; f++) {
    const y = 0.03 - f * 0.02;
    [0.09, 0.12, 0.1, 0.08].forEach((x, i) => {
      points[5 + f * 4 + i] = { x, y, z: -2.5 + (i ? 0.03 : 0) };
    });
  }
  const [dx, dy] = { up: [0, 1], down: [0, -1], side: [-1, 0] }[thumb ?? "up"];
  for (let i = 1; i < 5; i++)
    points[i] = thumb
      ? { x: 0.05 + dx * i * 0.03, y: dy * i * 0.03, z: -2.5 }
      : { x: 0.03 * i, y: 0.02, z: -2.46 };
  return { role, points, pinch: 0 };
}
