import { belts, beltSpeed, railOffset, type Flight } from '../data/escalators';
import type { Vector3 } from 'three';

type Visitor = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  queue?: number;
  ride?: Flight;
  direction?: number;
  offset?: number;
};
export function gatherings() {
  const court: Visitor[] = [],
    foyer: Visitor[] = [];
  const group = (x: number, z: number, n: number, y = 0, toward = 0) => {
    for (let i = 0; i < n; i++) {
      const a = i * 2.399 + x * 0.47,
        r = i === 0 ? 0 : 0.88 + 0.17 * (i % 3);
      const dx = Math.sin(a) * r,
        dz = Math.cos(a) * r;
      (y === 0 ? court : foyer).push({
        x: x + dx,
        z: z + dz,
        y,
        yaw: toward || Math.atan2(-dx, -dz) + 0.2,
      });
    }
  };
  // Keep the doors, pools, guide centreline and the full arcade pavement clear.
  // Entry queue along one side of the door. Keep the guide path at z=0 open.
  for(let i=0;i<10;i++) court.push({
    x:-19.1-i*1.04, y:0, z:2.02+.29*Math.sin(i*4.8), yaw:Math.PI*.52, queue:i
  });
  group(-30, -5, 4);
  group(-23, 7, 3);
  group(-27, 12, 3);
  group(-38, -15, 3);
  group(-43, 8, 2);
  group(-47, 17, 4);
  group(-41, -28, 2);
  group(-56, -7, 3);
  for (const sign of [-1, 1]) {
    group(-27, sign * 44, 3);
    group(-8, sign * 51, 2);
    group(11, sign * 45, 4);
    group(32, sign * 49, 4);
    group(45, sign * 37, 3);
    group(48, sign * 15, 3);
  }
  group(-48,-38,4);
  group(-55,13,3);
  group(-42,33,4);
  group(54, -5, 3);
  group(63, 25, 3);
  for (const sign of [-1, 1]) {
    group(sign * 6, 37, 5, -10);
    group(sign * 10, 40, 3, -10, Math.PI);
    group(sign * 3.4, 34, 3, -10);
    group(sign * 6, 23, 4, -10);
    group(sign * 7.2, 55.1, 4, -5);
    group(sign * 3.8, 55.7, 3, -5);
  }
  group(16, -3, 3, -10);
  group(17, 7, 3, -10);
  for (const s of belts) {
    const n = s.dx ? 2 : 3;
    for (const direction of [-1, 1])
      for (let i = 0; i < n; i++)
        foyer.push({
          x: 0,
          y: 0,
          z: 0,
          yaw: Math.atan2(s.dx * direction, s.dz * direction),
          ride: s,
          direction,
          offset: (i + (direction < 0 ? 0.14 : 0.62)) / n,
        });
  }
  return { court, foyer };
}
export function area(p: Vector3) {
  if (
    Math.abs(p.x) < 30 &&
    p.z > -25 &&
    p.z < 70 &&
    (p.y < -0.15 || (p.z >= 64 && p.z < 70 && Math.abs(p.x) < 3.5))
  )
    return 'foyer';
  if (p.y >= -0.15 && p.y < 2.5 && p.x >= -96 && p.x < 104 && Math.abs(p.z) < 63) return 'court';
}
export function position(v: Visitor, time: number, p: Vector3) {
  const s = v.ride;
  if (s) {
    const dir = v.direction!;
    const phase = ((time * beltSpeed) / (s.dx || s.dz) + v.offset!) % 1;
    const t = dir > 0 ? phase : 1 - phase;
    const offset = (railOffset(s) + 0.74) * dir;
    v.x = s.x + s.dx * t - (s.dz ? offset : 0);
    v.z = s.z + s.dz * t + (s.dx ? offset : 0);
    // Match the upper edge of the same moving step on both belts.
    const run = 1 / 3;
    const travel = (s.dx || s.dz) * t;
    const stepPhase = dir * ((time * beltSpeed) % run);
    const back = Math.floor((travel - stepPhase) / run) * run + stepPhase;
    v.y =
      s.from +
      (s.to - s.from) * Math.max(0, Math.min(1, (back + (s.to > s.from ? run : 0)) / (s.dx || s.dz)));
    if ((s.dx && p.z > 22) || (s.dz && p.z < 14)) return;
  } else if (Math.abs(v.y - p.y) > 6.6) return;
  return v;
}
