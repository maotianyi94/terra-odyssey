import { walls, daruWall, monaPartition } from '../data/palace';

// Use only full-height partitions, with the same door gaps as collision.
// Test the wall centre plane, keeping a margin for the edges of the exhibit.
const planes = [...walls, daruWall, monaPartition]
  .filter((w) => w.h > 4 && w.y % 1 === 0)
  .map(({ box: [a, b, c, d], y, h }) => {
    const vertical = b - a < d - c;
    return {
      vertical,
      line: vertical ? (a + b) / 2 : (c + d) / 2,
      lo: vertical ? c : a,
      hi: vertical ? d : b,
      y,
      top: y + h,
    };
  });
const levels = new Map<number, typeof planes>();
export function beyondWall(x: number, y: number, z: number, tx: number, tz: number, halfWidth: number) {
  let list = levels.get(y);
  if (!list) {
    if (!Number.isInteger(y)) return false;
    list = planes.filter((p) => p.y <= y && p.top > y + 2);
    levels.set(y, list);
  }
  for (const p of list) {
    const a = p.vertical ? x : z;
    const b = p.vertical ? tx : tz;
    if ((a - p.line) * (b - p.line) >= 0) continue;
    const t = (p.line - a) / (b - a);
    const hit = p.vertical ? z + (tz - z) * t : x + (tx - x) * t;
    const margin = 0.5 + halfWidth * t;
    if (hit > p.lo + margin && hit < p.hi - margin) return true;
  }
  return false;
}
