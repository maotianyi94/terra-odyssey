import { spiralHeight } from './pyramidStair';
import {displayBases, egyptCases} from './louvreDisplays';
import { sculptures } from './sculptures';
import { Floor, levels } from './paris';
// Layout interpretation of the December 2026 Louvre visitor map. Rectangles
// follow the projected wings. Heights, internal partitions and stairs estimated.
export type Rect = [number, number, number, number]; // left, right, top, bottom
export type Room = { floor: Floor; box: Rect; name: string; height: number };
const room = (floor: Floor, box: Rect, name: string, height = 7.5): Room => ({
  floor,
  box,
  name,
  height,
});
export const rooms = [
  room('B2', [-28, 30, -42, 42], 'Hall Napoléon', 9.5),
  room('B2', [30, 58, -9, 9], 'Sully', 9.5),
  room('B1', [-11, 11, 52, 60], 'Denon', 4.7),
  room('B1', [-10, 10, -88, -52], 'Richelieu', 4.7),
  room('B1', [-67, 12, -125, -88], '102', 22),
  room('B1', [68, 224, -12, 13], '133', 4.7),
  room('0F', [-88, 50, 64, 85], '403'),
  room('0F', [50, 89, 64, 85], 'Daru'),
  room('0F', [89, 129, 64, 85], '408', 7.5),
  room('0F', [129, 149, 23, 58], '348'),
  room('0F', [129, 149, 58, 85], '345'),
  room('0F', [101, 119, 85, 106], '410'),
  room('0F', [149, 294, 61, 82], 'Égypte'),
  room('0F', [12, 67, -123, -85], 'Orient', 16),
  room('0F', [-67, 67, -85, -64], 'Richelieu', 18),
  room('1F', [-88, -13, 64, 85], '700', 10.6),
  room('1F', [-13, 13, 64, 85], '701', 10.6),
  room('1F', [13, 66, 64, 85], '702', 10.6),
  room('1F', [66, 89, 64, 85], '703', 13.65),
  room('1F', [89, 98, 64, 125], '709', 10.6),
  // The former 77 m rectangle included both vestibules. Keep the exits,
  // with the painted gallery itself 61.34 m long and 15 m high.
  room('1F', [98, 116, 64, 78], 'Rotonde', 10.6),
  room('1F', [101.25, 112.75, 78, 139.34], '705', 15),
  room('1F', [98, 101.25, 125, 139.34], 'Passage', 10.6),
  room('1F', [116, 294, 61, 82], 'Sully', 10.6),
  room('1F', [272, 294, -67, 61], '635', 10.6),
  room('1F', [-13, 13, 85, 125], '711', 10.6),
  room('1F', [-88, 98, 125, 141], '710', 10.6),
  room('1F', [56, 64, -73, -65], 'Palier', 10.5),
  room('2F', [-67, 67, -85, -64], '837', 6),
];
export const stairs = [
  { x: -14, z: 0, dx: 20, dz: 0, from: 0, to: -10, width: 6 },
  { x: 0, z: 42, dx: 0, dz: 10, from: -10, to: -5, width: 7 },
  { x: 0, z: 60, dx: 0, dz: 10, from: -5, to: 0, width: 7 },
  { x: 0, z: -42, dx: 0, dz: -10, from: -10, to: -5, width: 7 },
  { x: 12, z: -104, dx: 10, dz: 0, from: -5, to: 0, width: 6 },
  { x: 60, z: -85, dx: 0, dz: 12, from: 0, to: 8, width: 5 },
  { x: 56, z: -69, dx: -20, dz: 0, from: 8, to: 19, width: 5 },
  { x: 58, z: 0, dx: 10, dz: 0, from: -10, to: -5, width: 7 },
  { x: 139, z: 13, dx: 0, dz: 10, from: -5, to: 0, width: 6 },
  { x: 276, z: 71, dx: 0, dz: -16, from: 0, to: 8, width: 6 },
  { x: 50, z: 75, dx: 16, dz: 0, from: 0, to: 8, width: 8 },
];
export const inside = ([a, b, c, d]: Rect, x: number, z: number, r = 0) =>
  x >= a - r && x <= b + r && z >= c - r && z <= d + r;
export function rampAt(x: number, z: number, y: number) {
  const spiral=spiralHeight(x,z,y);
  if(spiral!==undefined)return spiral;
  for (const t of stairs) {
    const along = t.dx ? (x - t.x) / t.dx : (z - t.z) / t.dz;
    if (along < 0 || along > 1 || Math.abs(t.dx ? z - t.z : x - t.x) > t.width / 2) continue;
    const h = t.from + along * (t.to - t.from);
    if (Math.abs(y - h) < 1.95) return h;
  }
}
export function roomAt(x: number, z: number, y: number) {
  return rooms.find((r) => Math.abs(levels[r.floor] - y) < 2 && inside(r.box, x, z));
}

// Shared door cuts for wall meshes and collision. Each record is an opening
// on a constant X or Z line, with centre and full clear width in metres.
type Door = [Floor, 'x' | 'z', number, number, number];
const doors: Door[] = [
  ['B2', 'z', 42, 0, 7],
  ['B2', 'z', -42, 0, 7],
  ['B2', 'x', 30, 0, 15],
  ['B2', 'x', 58, 0, 7],
  ['B1', 'z', 52, 0, 7],
  ['B1', 'z', 60, 0, 7],
  ['B1', 'z', -52, 0, 7],
  ['B1', 'z', -88, 0, 8],
  ['B1', 'x', 12, -104, 6],
  ['B1', 'x', 68, 0, 7],
  ['B1', 'z', 13, 139, 6],
  ['0F', 'z', 64, 0, 7],
  ['0F', 'x', 50, 75, 8],
  ['0F', 'x', 50, 69, 3],
  ['0F', 'x', 89, 75, 6],
  ['0F', 'x', 129, 75, 6],
  ['0F', 'x', 149, 71, 6],
  ['0F', 'z', 23, 139, 6],
  ['0F', 'z', 58, 139, 10],
  ['0F', 'z', 85, 110, 5],
  ['1F', 'z', 78, 107, 5],
  ['1F', 'x', 101.25, 133, 5],
  ['0F', 'x', 12, -104, 6],
  ['0F', 'z', -85, 40, 8],
  ['0F', 'z', -85, 60, 5],
  ['0F', 'z', 61, 276, 6],
  ['1F', 'z', -73, 60, 5],
  ['1F', 'x', 56, -69, 5],
  ['1F', 'x', -13, 75, 5],
  ['1F', 'x', 13, 75, 5],
  ['1F', 'x', 66, 75, 8],
  ['1F', 'x', 66, 69, 3],
  ['1F', 'x', 89, 75, 5],
  ['1F', 'x', 98, 75, 5],
  ['1F', 'x', 98, 133, 5],
  ['1F', 'x', 116, 75, 5],
  ['1F', 'z', 85, 0, 6],
  ['1F', 'z', 125, 93, 6],
  ['1F', 'z', 125, -9, 5],
  ['1F', 'z', 125, 9, 5],
  ['1F', 'z', 61, 279, 14],
];
export type Wall = { box: Rect; y: number; h: number };
export const walls: Wall[] = [];
{
  type RawSpan = { lo: number; hi: number; h: number };
  const grouped = new Map<string, { axis: 'x' | 'z'; v: number; y: number; spans: RawSpan[] }>();
  for (const {
    box: [a, b, c, d],
    floor,
    height,
    name,
  } of rooms) {
    const side = (axis: 'x' | 'z', v: number, start: number, end: number) => {
      // Offset 0F Orient's west wall by +2.5 cm from B1 Cour Marly's 22 m double-height east wall at x = 12
      const vAdj = floor === '0F' && name === 'Orient' && axis === 'x' && v === 12 ? 12.025 : v;
      function segment(lo: number, hi: number, lift = 0) {
        if (hi <= lo || height <= lift) return;
        const y = levels[floor] + lift;
        const key = `${floor}:${axis}:${vAdj}:${lift}`;
        let bucket = grouped.get(key);
        if (!bucket) {
          bucket = { axis, v: vAdj, y, spans: [] };
          grouped.set(key, bucket);
        }
        bucket.spans.push({ lo, hi, h: height - lift });
      }
      let prev = start;
      for (const [, , , center, width] of doors
        .filter(([f, k, p]) => f === floor && k === axis && p === v)
        .sort((l, r) => l[3] - r[3])) {
        if (center <= start || center >= end) continue;
        segment(prev, center - width / 2);
        // Leave stair heads open where they pass through multiple levels.
        if (floor === '1F' && v !== 61 && v !== 66) segment(center - width / 2, center + width / 2, 5.5);
        prev = center + width / 2;
      }
      segment(prev, end);
    };
    side('x', a, c, d);
    side('x', b, c, d);
    side('z', c, a, b);
    side('z', d, a, b);
  }

  // Atomically deduplicate & merge collinear wall spans shared by adjacent rooms so no two walls ever overlap coplanarly.
  for (const { axis, v, y, spans } of grouped.values()) {
    const pts = Array.from(new Set(spans.flatMap((s) => [s.lo, s.hi]))).sort((p, q) => p - q);
    const merged: RawSpan[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const lo = pts[i],
        hi = pts[i + 1];
      if (hi - lo < 1e-4) continue;
      const mid = (lo + hi) * 0.5;
      let maxH = 0;
      for (const s of spans) {
        if (s.lo <= mid && s.hi >= mid && s.h > maxH) maxH = s.h;
      }
      if (maxH <= 0) continue;
      const prev = merged[merged.length - 1];
      if (prev && Math.abs(prev.hi - lo) < 1e-4 && Math.abs(prev.h - maxH) < 1e-4) {
        prev.hi = hi;
      } else {
        merged.push({ lo, hi, h: maxH });
      }
    }
    for (const { lo, hi, h } of merged) {
      const box: Rect = axis === 'x' ? [v - 0.16, v + 0.16, lo, hi] : [lo, hi, v - 0.16, v + 0.16];
      walls.push({ box, y, h });
    }
  }
}
export const monaPartition: Wall = { box: [-7, 7, 92.5, 93], y: 8, h: 6.4 };
export const objects: Wall[] = [
  monaPartition,
  ...displayBases.map(([,x,y,z,w,d])=>({box:[x-w/2,x+w/2,z-d/2,z+d/2] as Rect,y,h:4})),
  ...egyptCases.map(([x,z])=>({box:[x-.45,x+.45,z-1.38,z+1.38] as Rect,y:8,h:1.94})),
  { box: [137.44, 140.56, 71.59, 74.41], y: 0, h: .712 },
  { box: [131.68,132.32,68.83,70.17], y: 0, h: 1.76 },
  { box: [-3.6, 3.6, 93, 96], y: 8, h: 1 },
  ...Object.values(sculptures).map(({ x, y, z, base, height, width, depth }) => ({
    box: [x - width / 2, x + width / 2, z - depth / 2, z + depth / 2] as Rect,
    y,
    h: base + height,
  })),
  { box: [208, 218, -2.45, -2.15], y: -5, h: 4.65 },
  { box: [208, 218, 4.15, 4.45], y: -5, h: 4.65 },
  { box: [217.7, 218, -2.45, 4.45], y: -5, h: 4.65 },
  { box: [180, 199, -11, -3], y: -5, h: 4 },
  { box: [105.18, 108.82, 106.21, 107.79], y: 8, h: 2.2 },
  { box: [102.2, 117.8, 102.7, 106], y: 0, h: 3.45 },
  ...[104,116].map(x=>({box:[x-.65,x+.65,93.35,94.65] as Rect,y:0,h:2.35})),
  ...[137.58,140.42].map(x=>({box:[x-.03,x+.03,23.1,25.92] as Rect,y:0,h:.94})),
  ...[133.75,136.85,141.15,144.25].map(x=>({box:[x-.72,x+.72,25,26.45] as Rect,y:0,h:4.6})),
];

for (const x of [-11, 11])
  for (const z of [102, 114]) {
    objects.push({ box: [x - 0.5, x + 0.5, z - 1.7, z + 1.7], y: 8, h: 0.53 });
  }

// Keep visitors and the shoulder camera clear of the new stone arcade.
// Blend from the approach to the skylight without affecting the room underneath.
export function daruLight(x:number,y:number,z:number){
  const t=Math.min(1,Math.max(0,Math.min(y*.42,(x-49)/9,(89-x)/5,(z-64)/4,(85-z)/4)));
  return t*t*(3-2*t);
}
export const daruWall: Wall = {box:[81.80,82.2,70.15,79.85],y:8,h:13.35};
objects.push(daruWall);
for(const x of [66,82]) for(const z of [70.14,79.86])
  objects.push({box:[x-.5,x+.5,z-.5,z+.5],y:8,h:5.2});
objects.push({box:[129,149,83.88,85],y:0,h:7});

// Match the paired piers, with clear gaps in front of both 711 doors.
for (let j=0;j<=12;j++) {
  const x=-87.5+j*15.4;
  for(const side of [-1,1]){
    if(side<0 && (Math.abs(x)<=13 || x>=89))continue;
    const z=133+7.24*side;
    objects.push({box:[x-.72,x+.72,z-.36,z+.36],y:8,h:6.6});
  }
}
