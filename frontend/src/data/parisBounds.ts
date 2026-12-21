import { metres, paris } from './paris';

// Lightweight pure-math collision, height, and spatial helpers for Paris exterior monuments.
// Zero Three.js imports — allows LouvreAuthenticReplica.ts & OpenWorldScene.ts to check
// boundaries synchronously while all heavy 3D monument meshes lazy-load in ParisSkylineBundle.ts!

// ---- Arc de Triomphe de l'Étoile ----
const ARC_HX = 22.21 / 2;
const ARC_HZ = 44.82 / 2;
const ARC_MAIN_HALF = 7.31;
const ARC_SIDE_HALF = 4.22;
const ARC_DX = paris.concorde[0] - paris.etoile[0];
const ARC_DZ = paris.concorde[1] - paris.etoile[1];
const ARC_YAW = -Math.atan2(ARC_DZ, ARC_DX);
const ARC_COS = Math.cos(ARC_YAW);
const ARC_SIN = Math.sin(ARC_YAW);

export function arcBlocked(x: number, z: number, r = 0.46): boolean {
  const px = x - paris.etoile[0];
  const pz = z - paris.etoile[1];
  const lx = px * ARC_COS - pz * ARC_SIN;
  const lz = px * ARC_SIN + pz * ARC_COS;
  if (Math.abs(lx) > ARC_HX + 0.3 + r || Math.abs(lz) > ARC_HZ + 0.3 + r) return false;
  if (Math.abs(lz) < ARC_MAIN_HALF - r) return false;
  if (Math.abs(lx) < ARC_SIDE_HALF - r) return false;
  return true;
}

// ---- Eiffel Tower & Walkable Observation Decks ----
const [EX, EZ] = paris.eiffel;
const EIFFEL_YAW = 0.372;
const EIFFEL_COS = Math.cos(EIFFEL_YAW);
const EIFFEL_SIN = Math.sin(EIFFEL_YAW);
const PIER_CENTER = 48.0;
const PIER_HALF = 12.6;

export type EiffelDeckId = '1F' | '2F' | 'summit';

export interface EiffelDeckSpec {
  id: EiffelDeckId;
  label: string;
  altitudeLabel: string;
  y: number;
  outerHalf: number;
  innerHalf: number;
  spawnLocal: [number, number];
  spawnHeading: number;
}

export const EIFFEL_DECKS: Record<EiffelDeckId, EiffelDeckSpec> = {
  '1F': {
    id: '1F',
    label: '1F 玻璃观景层',
    altitudeLabel: '57.6 m',
    y: 57.62,
    outerHalf: 34.4,
    innerHalf: 18.0,
    spawnLocal: [0, -29.5],
    spawnHeading: Math.PI + EIFFEL_YAW,
  },
  '2F': {
    id: '2F',
    label: '2F 露天全景廊',
    altitudeLabel: '121.8 m',
    y: 121.85,
    outerHalf: 16.9,
    innerHalf: 5.2,
    spawnLocal: [0, -15.4],
    spawnHeading: Math.PI + EIFFEL_YAW,
  },
  summit: {
    id: 'summit',
    label: '塔顶香槟观景台',
    altitudeLabel: '282 m',
    y: 282.05,
    outerHalf: 8.1,
    innerHalf: 2.9,
    spawnLocal: [0, -6.2],
    spawnHeading: Math.PI + EIFFEL_YAW,
  },
};

function toEiffelLocal(x: number, z: number): [number, number] {
  const dx = x - EX;
  const dz = z - EZ;
  return [dx * EIFFEL_COS - dz * EIFFEL_SIN, dx * EIFFEL_SIN + dz * EIFFEL_COS];
}

export function eiffelDeckWorldSpawn(deck: EiffelDeckId): { x: number; y: number; z: number; heading: number } {
  const spec = EIFFEL_DECKS[deck];
  const [lx, lz] = spec.spawnLocal;
  return {
    x: EX + lx * EIFFEL_COS + lz * EIFFEL_SIN,
    y: spec.y,
    z: EZ - lx * EIFFEL_SIN + lz * EIFFEL_COS,
    heading: spec.spawnHeading,
  };
}

export function eiffelDeckGround(x: number, z: number, y: number): number | undefined {
  if (y < 45) return undefined;
  const [lx, lz] = toEiffelLocal(x, z);
  const m = Math.max(Math.abs(lx), Math.abs(lz));
  if (y > 240 && m <= EIFFEL_DECKS.summit.outerHalf + 1.2) return EIFFEL_DECKS.summit.y;
  if (y > 95 && y <= 240 && m <= EIFFEL_DECKS['2F'].outerHalf + 1.2) return EIFFEL_DECKS['2F'].y;
  if (y >= 45 && y <= 95 && m <= EIFFEL_DECKS['1F'].outerHalf + 1.2) return EIFFEL_DECKS['1F'].y;
  return undefined;
}

export function eiffelDeckBlocked(x: number, z: number, y: number, r = 0.46): boolean {
  if (y < 45) return false;
  const [lx, lz] = toEiffelLocal(x, z);
  const m = Math.max(Math.abs(lx), Math.abs(lz));
  const spec = y > 240 ? EIFFEL_DECKS.summit : y > 95 ? EIFFEL_DECKS['2F'] : EIFFEL_DECKS['1F'];
  return m > spec.outerHalf - r || m < spec.innerHalf + r;
}

export function eiffelBlocked(x: number, z: number, r = 0.46): boolean {
  const dx = x - EX;
  const dz = z - EZ;
  if (Math.abs(dx) > 78 + r || Math.abs(dz) > 78 + r) return false;
  const [lx, lz] = toEiffelLocal(x, z);
  return Math.abs(Math.abs(lx) - PIER_CENTER) < PIER_HALF + r &&
    Math.abs(Math.abs(lz) - PIER_CENTER) < PIER_HALF + r;
}

// ---- Place de la Concorde & Tuileries ----
const [CX, CZ] = paris.concorde;
const CONCORDE_FOUNTAINS: [number, number][] = [
  [-1179.8, -150.3],
  [-1191.3, -23.4],
];

export function squaresBlocked(x: number, z: number, r = 0.46): boolean {
  if (Math.hypot(x - CX, z - CZ) < 7.1 + r) return true;
  for (const [fx, fz] of CONCORDE_FOUNTAINS) {
    if (Math.hypot(x - fx, z - fz) < 8.1 + r) return true;
  }
  return false;
}

// ---- Left Bank Iconic Landmarks (Invalides, Orsay, Bourbon) ----
const INVALIDES_POS = metres(48.8551, 2.31256);
const ORSAY_POS = metres(48.86, 2.32656);
const BOURBON_POS = metres(48.86186, 2.31863);
const LANDMARK_BOXES: [number, number, number, number, number][] = [
  [INVALIDES_POS[0], INVALIDES_POS[1], 0.0, 34, 34],
  [ORSAY_POS[0], ORSAY_POS[1], -0.06, 73, 27],
  [BOURBON_POS[0], BOURBON_POS[1], 0.04, 46, 36],
];

export function parisLandmarksBlocked(x: number, z: number, r = 0.46): boolean {
  for (const [cx, cz, yaw, hx, hz] of LANDMARK_BOXES) {
    const dx = x - cx;
    const dz = z - cz;
    if (Math.abs(dx) > hx + hz + r || Math.abs(dz) > hx + hz + r) continue;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    if (Math.abs(lx) < hx + r && Math.abs(lz) < hz + r) return true;
  }
  return false;
}

// ---- Paris East (Île de la Cité & Notre-Dame) ----
const NOTRE_DAME_POS = metres(48.85297, 2.3499);
const NOTRE_DAME_YAW = -0.14;

const NORTH_ARM_RING: number[] = [
  442, 133, 610, 145, 830, 198, 1070, 268, 1250, 326, 1460, 412,
  1740, 540, 1740, 665, 1490, 560, 1320, 405, 1150, 355, 920, 292,
  710, 242, 535, 224, 442, 241,
];
const SOUTH_ARM_RING: number[] = [
  442, 281, 550, 314, 740, 388, 930, 456, 1140, 514, 1355, 558,
  1500, 580, 1495, 650, 1320, 622, 1110, 578, 895, 514, 700, 444,
  525, 368, 442, 333,
];
export const EAST_SEINE_HOLES: number[][] = [NORTH_ARM_RING, SOUTH_ARM_RING];

const EAST_BRIDGES: { cx: number; cz: number; yaw: number; length: number; width: number }[] = [
  { cx: 534, cz: 184, yaw: 1.46, length: 112, width: 21 },
  { cx: 518, cz: 332, yaw: 1.42, length: 82, width: 21 },
  { cx: 835, cz: 236, yaw: 1.32, length: 108, width: 22 },
  { cx: 895, cz: 478, yaw: 1.3, length: 78, width: 20 },
  { cx: 1085, cz: 312, yaw: 1.28, length: 112, width: 19 },
  { cx: 1142, cz: 544, yaw: 1.32, length: 74, width: 16 },
  { cx: 1272, cz: 576, yaw: 1.36, length: 72, width: 15 },
];

function pointInRing(ring: number[], x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const xi = ring[i], zi = ring[i + 1];
    const xj = ring[j], zj = ring[j + 1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function onEastBridge(x: number, z: number): boolean {
  for (const b of EAST_BRIDGES) {
    const dx = x - b.cx;
    const dz = z - b.cz;
    if (Math.abs(dx) > b.length + b.width || Math.abs(dz) > b.length + b.width) continue;
    const c = Math.cos(b.yaw);
    const s = Math.sin(b.yaw);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    if (Math.abs(lx) <= b.length * 0.52 && Math.abs(lz) <= b.width * 0.5) return true;
  }
  return false;
}

/** Underside clearance Y when beneath (or approaching) an eastern Seine bridge, else null. */
export function eastBridgeCeiling(x: number, z: number, marginZ = 3.2): number | null {
  if (x < 430 || x > 1420) return null;
  let best: number | null = null;
  for (const b of EAST_BRIDGES) {
    const dx = x - b.cx;
    const dz = z - b.cz;
    if (Math.abs(dx) > b.length + b.width || Math.abs(dz) > b.length + b.width) continue;
    const c = Math.cos(b.yaw);
    const s = Math.sin(b.yaw);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    if (Math.abs(lx) <= b.length * 0.52 && Math.abs(lz) <= b.width * 0.5 + marginZ) {
      const ceil = -0.56;
      best = best === null ? ceil : Math.min(best, ceil);
    }
  }
  return best;
}

export function inEastSeine(x: number, z: number): boolean {
  if (x < 438 || x > 1750) return false;
  return pointInRing(NORTH_ARM_RING, x, z) || pointInRing(SOUTH_ARM_RING, x, z);
}

export function eastGroundAt(x: number, z: number): number {
  if (x < 430) return 0;
  if (onEastBridge(x, z)) return 0.1;
  if (x >= 1060 && x <= 1228 && z >= 395 && z <= 530) return 0.08;
  if (x >= 440 && x <= 1495 && z >= 230 && z <= 565 && !inEastSeine(x, z)) return 0.06;
  return 0;
}

export function parisEastBlocked(x: number, z: number, r = 0.46): boolean {
  if (x < 435) return false;
  if (inEastSeine(x, z) && !onEastBridge(x, z)) return true;
  const dx = x - NOTRE_DAME_POS[0];
  const dz = z - NOTRE_DAME_POS[1];
  if (Math.abs(dx) < 82 && Math.abs(dz) < 60) {
    const c = Math.cos(NOTRE_DAME_YAW);
    const s = Math.sin(NOTRE_DAME_YAW);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    if (Math.abs(lx) < 62 + r && Math.abs(lz) < 23 + r) return true;
  }
  if (x > 640 - r && x < 985 + r && z > 282 - r && z < 415 + r) return true;
  return false;
}
