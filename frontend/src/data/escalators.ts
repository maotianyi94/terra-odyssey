import { stairs } from './palace';

export type Flight = (typeof stairs)[number];
export const powered = (s: Flight) =>
  (s.x === -14 && s.from === 0) || (s.x === 0 && (s.z === 42 || s.z === 60));
export const belts = stairs.filter(powered);
export const railOffset = (s: Flight) => s.width / 2 - 1.52;
export const beltSpeed = 0.54;

// Right-hand belt follows increasing distance along the flight. The centre
// remains ordinary stairs; all three lanes meet the original level thresholds.
export function lane(s: Flight, x: number, z: number) {
  const cross = s.dx ? z : -x;
  return Math.abs(cross) - railOffset(s);
}
export function conveyor(x: number, y: number, z: number) {
  for (const s of belts) {
    const p = s.dx ? (x - s.x) / s.dx : (z - s.z) / s.dz;
    if (p < 0 || p > 1 || Math.abs(y - s.from - p * (s.to - s.from)) > 0.18) continue;
    const d = lane(s, x, z);
    if (d < 0.15 || d > 1.46) continue;
    const direction = Math.sign(s.dx ? z : -x);
    if ((p === 0 && direction < 0) || (p === 1 && direction > 0)) continue;
    return { s, direction };
  }
}
