import * as T from 'three';
import { Batch, stone } from './ParisGeometry';
import { seineBoatTransform } from './ParisSeine';

// Low-profile two-deck Parisian Bateau-Mouche tour boat (38 m × 7.9 m):
//   - Lower Deck (y = +0.55 m): aft open promenade, walkable panoramic glass-window salon
//     with sightseeing seats & warm interior lighting, and open bow deck.
//   - Upper Deck (y = +2.75 m): unobstructed 360° open-air viewing deck with classic yellow
//     sightseeing benches, railings, festive night string lights, and low-slung forward cockpit
//     sized so the entire boat + standing guests clear every historic Seine bridge arch cleanly.
//   - Four wide walkable exterior staircases (aft port/starboard + fore port/starboard) connecting
//     lower & upper decks smoothly with zero dead-zones or invisible walls.
//   - Interactive seat registry covering every bench on 2F, 1F salon, bow, and stern.
//
// Boat local axes (rotated by pose.yaw around Y):
//   +u (local X) = bow forward, -u = stern
//   +w (local Z) = starboard,   -w = port

export const BOAT_LOWER_Y = 0.55;
export const BOAT_UPPER_Y = 2.75;

export type BoatDeck = 'lower' | 'upper';
export type BoatViewSpot = 'upper' | 'lower' | 'bow' | 'stern';
export type BoatStairId = 'aft-port' | 'aft-stbd' | 'fore-port' | 'fore-stbd';

export interface BoatWalkState {
  u: number;
  w: number;
  y: number;
  deck: BoatDeck;
  stair: BoatStairId | null;
  zone: string;
}

export interface BoatSeat {
  id: string;
  deck: BoatDeck;
  u: number;
  w: number;
  deckY: number;
  seatHeight: number;
  /** Avatar facing angle in boat-local coords (worldHeading = localHeading + boat.yaw). */
  localHeading: number;
  standU: number;
  standW: number;
  label: string;
}

// Staircase bounds (local u, w) — matched 1:1 with visual treads & handrails.
// Aft stairs: walk forward (u: -14.2 -> -10.4) to climb lower -> upper; walk aft to descend.
const AFT_STAIR_U0 = -14.2;
const AFT_STAIR_U1 = -10.4;
// Fore stairs: walk aft (u: +14.0 -> +10.2) to climb lower -> upper; walk forward to descend.
const FORE_STAIR_U0 = 10.2;
const FORE_STAIR_U1 = 14.0;

// Visual stair centerline |w| = 2.68, tread width = 1.32 -> |w| ∈ [2.02, 3.34]
const STAIR_W_CENTER = 2.68;
const STAIR_TREAD_WIDTH = 1.32;
const STAIR_WALK_W_MIN = 2.12;
const STAIR_WALK_W_MAX = 3.24;
// Generous entry funnel widths so walking toward any stair opening smoothly glides onto the steps
const STAIR_UPPER_GATE_MIN = 1.48;
const STAIR_LOWER_GATE_MIN = 1.72;
const STAIR_LOWER_GATE_MAX = 3.55;

// Upper deck walkable rectangle
const UPPER_U_MIN = -10.4;
const UPPER_U_MAX = 10.2;
const UPPER_W_MAX = 3.35;

// Bench row coordinates (shared between 3D geometry & interactive seat registry)
const UPPER_BENCH_US = [-8.2, -5.7, -3.2, -0.7, 1.8, 4.3, 6.8];
const UPPER_BENCH_W = 1.75;
const LOWER_BENCH_US = [-8.8, -5.8, -2.8, 0.2, 3.2, 6.2, 9.2];

function buildBoatSeats(): BoatSeat[] {
  const seats: BoatSeat[] = [];
  // 2F open-air yellow sightseeing benches (facing bow +u -> localHeading = +PI/2)
  UPPER_BENCH_US.forEach((u, ri) => {
    for (const s of [-1, 1] as const) {
      const sideTag = s < 0 ? 'p' : 's';
      for (const [si, wOff] of ([[-0.33], [0.33]] as const).entries()) {
        const w = s * (UPPER_BENCH_W + wOff[0]);
        seats.push({
          id: `boat-upper-${ri}-${sideTag}-${si}`,
          deck: 'upper',
          u: u + 0.04,
          w,
          deckY: BOAT_UPPER_Y,
          seatHeight: 0.46,
          localHeading: Math.PI / 2,
          standU: Math.min(UPPER_U_MAX - 0.35, u + 0.72),
          standW: w,
          label: '2F 露台观景椅',
        });
      }
    }
  });
  // 1F panoramic glass salon benches along port & starboard windows (facing inward toward salon & opposite bank)
  LOWER_BENCH_US.forEach((u, ri) => {
    for (const s of [-1, 1] as const) {
      const sideTag = s < 0 ? 'p' : 's';
      for (const [si, uOff] of ([[-0.55], [0.55]] as const).entries()) {
        seats.push({
          id: `boat-lower-${ri}-${sideTag}-${si}`,
          deck: 'lower',
          u: u + uOff[0],
          w: s * 2.98,
          deckY: BOAT_LOWER_Y,
          seatHeight: 0.46,
          localHeading: s > 0 ? Math.PI : 0,
          standU: u + uOff[0],
          standW: s * 2.25,
          label: '1F 玻璃舱观景座',
        });
      }
    }
  });
  // 1F bow open deck bench (facing bow +u -> localHeading = +PI/2)
  for (const [si, w] of ([-0.75, 0, 0.75] as const).entries()) {
    seats.push({
      id: `boat-bow-${si}`,
      deck: 'lower',
      u: 15.26,
      w,
      deckY: BOAT_LOWER_Y,
      seatHeight: 0.45,
      localHeading: Math.PI / 2,
      standU: 16.05,
      standW: w,
      label: '船头观景长椅',
    });
  }
  // 1F stern open deck bench (facing stern -u -> localHeading = -PI/2, watching the trailing wake!)
  for (const [si, w] of ([-1.05, 0, 1.05] as const).entries()) {
    seats.push({
      id: `boat-stern-${si}`,
      deck: 'lower',
      u: -15.52,
      w,
      deckY: BOAT_LOWER_Y,
      seatHeight: 0.45,
      localHeading: -Math.PI / 2,
      standU: -14.72,
      standW: w,
      label: '船尾观景长椅',
    });
  }
  return seats;
}

export const BOAT_SEATS: BoatSeat[] = buildBoatSeats();

export function findNearestBoatSeat(state: BoatWalkState, maxDist = 2.6): BoatSeat | null {
  if (state.stair) return null;
  let best: BoatSeat | null = null;
  let bestD = maxDist;
  for (const seat of BOAT_SEATS) {
    if (seat.deck !== state.deck) continue;
    const d = Math.hypot(seat.u - state.u, seat.w - state.w);
    if (d < bestD) {
      bestD = d;
      best = seat;
    }
  }
  return best;
}

function hullHalfWidth(u: number): number {
  if (u <= 12.0) return 3.55;
  // Smooth bow taper from u=12 (w=3.55) to prow u=19.6 (w=0.6)
  const t = Math.max(0, Math.min(1, (u - 12.0) / 7.8));
  return Math.max(0.55, 3.55 * (1 - t * t * 0.85));
}

export function boatZoneLabel(state: BoatWalkState): string {
  if (state.stair) return '游船楼梯';
  if (state.deck === 'upper') return '游船 2F 露台';
  if (state.u > 11.4) return '游船 · 船头甲板';
  if (state.u < -10.4) return '游船 · 船尾甲板';
  return '游船 1F 玻璃舱';
}

export function initialBoatState(spot: BoatViewSpot = 'upper'): BoatWalkState {
  if (spot === 'lower') {
    const s: BoatWalkState = { u: 1.5, w: 0, y: BOAT_LOWER_Y, deck: 'lower', stair: null, zone: '' };
    s.zone = boatZoneLabel(s);
    return s;
  }
  if (spot === 'bow') {
    const s: BoatWalkState = { u: 16.4, w: 0, y: BOAT_LOWER_Y, deck: 'lower', stair: null, zone: '' };
    s.zone = boatZoneLabel(s);
    return s;
  }
  if (spot === 'stern') {
    const s: BoatWalkState = { u: -13.6, w: 0, y: BOAT_LOWER_Y, deck: 'lower', stair: null, zone: '' };
    s.zone = boatZoneLabel(s);
    return s;
  }
  const s: BoatWalkState = { u: 2.5, w: 0, y: BOAT_UPPER_Y, deck: 'upper', stair: null, zone: '' };
  s.zone = boatZoneLabel(s);
  return s;
}

/**
 * Step player movement in boat-local coordinates with explicit 2-deck + 4-staircase state machine.
 * Smoothly climbs & descends all 4 exterior staircases with gentle funneling and zero dead-zones.
 */
export function stepOnBoat(prev: BoatWalkState, du: number, dw: number): BoatWalkState {
  let u = prev.u + du;
  let w = prev.w + dw;
  let deck: BoatDeck = prev.deck;
  let stair: BoatStairId | null = prev.stair;
  let y = prev.y;

  const clampStairW = (side: -1 | 1, rawW: number) =>
    side * Math.max(STAIR_WALK_W_MIN, Math.min(STAIR_WALK_W_MAX, Math.abs(rawW)));

  if (stair !== null) {
    const isAft = stair === 'aft-port' || stair === 'aft-stbd';
    const side: -1 | 1 = stair.endsWith('port') ? -1 : 1;
    if (isAft) {
      const t = (u - AFT_STAIR_U0) / (AFT_STAIR_U1 - AFT_STAIR_U0);
      if (t >= 1) {
        deck = 'upper';
        stair = null;
        y = BOAT_UPPER_Y;
        u = Math.max(UPPER_U_MIN, Math.min(UPPER_U_MAX, u));
        w = Math.max(-UPPER_W_MAX, Math.min(UPPER_W_MAX, w));
      } else if (t <= 0) {
        deck = 'lower';
        stair = null;
        y = BOAT_LOWER_Y;
        u = Math.max(-16.1, u);
        w = Math.max(-hullHalfWidth(u), Math.min(hullHalfWidth(u), w));
      } else {
        w = clampStairW(side, w);
        y = BOAT_LOWER_Y + t * (BOAT_UPPER_Y - BOAT_LOWER_Y);
        deck = t >= 0.5 ? 'upper' : 'lower';
      }
    } else {
      const t = (FORE_STAIR_U1 - u) / (FORE_STAIR_U1 - FORE_STAIR_U0);
      if (t >= 1) {
        deck = 'upper';
        stair = null;
        y = BOAT_UPPER_Y;
        u = Math.max(UPPER_U_MIN, Math.min(UPPER_U_MAX, u));
        w = Math.max(-UPPER_W_MAX, Math.min(UPPER_W_MAX, w));
      } else if (t <= 0) {
        deck = 'lower';
        stair = null;
        y = BOAT_LOWER_Y;
        u = Math.min(19.2, u);
        w = Math.max(-hullHalfWidth(u), Math.min(hullHalfWidth(u), w));
      } else {
        w = clampStairW(side, w);
        y = BOAT_LOWER_Y + t * (BOAT_UPPER_Y - BOAT_LOWER_Y);
        deck = t >= 0.5 ? 'upper' : 'lower';
      }
    }
  } else if (deck === 'upper') {
    w = Math.max(-UPPER_W_MAX, Math.min(UPPER_W_MAX, w));
    // Stepping past the aft or fore deck edge near either side stairway smoothly descends!
    if (u < UPPER_U_MIN && Math.abs(w) >= STAIR_UPPER_GATE_MIN) {
      const side: -1 | 1 = w < 0 ? -1 : 1;
      stair = side < 0 ? 'aft-port' : 'aft-stbd';
      w = clampStairW(side, w);
      const t = Math.max(0, Math.min(1, (u - AFT_STAIR_U0) / (AFT_STAIR_U1 - AFT_STAIR_U0)));
      y = BOAT_LOWER_Y + t * (BOAT_UPPER_Y - BOAT_LOWER_Y);
    } else if (u > UPPER_U_MAX && Math.abs(w) >= STAIR_UPPER_GATE_MIN) {
      const side: -1 | 1 = w < 0 ? -1 : 1;
      stair = side < 0 ? 'fore-port' : 'fore-stbd';
      w = clampStairW(side, w);
      const t = Math.max(0, Math.min(1, (FORE_STAIR_U1 - u) / (FORE_STAIR_U1 - FORE_STAIR_U0)));
      y = BOAT_LOWER_Y + t * (BOAT_UPPER_Y - BOAT_LOWER_Y);
    } else {
      u = Math.max(UPPER_U_MIN, Math.min(UPPER_U_MAX, u));
      y = BOAT_UPPER_Y;
    }
  } else {
    // Lower deck movement (aft promenade + panoramic glass salon + open bow deck)
    u = Math.max(-16.1, Math.min(19.2, u));
    const maxW = hullHalfWidth(u);
    w = Math.max(-maxW, Math.min(maxW, w));
    const aw = Math.abs(w);

    const enteringAftBottom =
      prev.u <= AFT_STAIR_U0 + 0.55 &&
      u >= AFT_STAIR_U0 &&
      u <= AFT_STAIR_U1 &&
      du > 0 &&
      aw >= STAIR_LOWER_GATE_MIN &&
      aw <= STAIR_LOWER_GATE_MAX;
    const enteringForeBottom =
      prev.u >= FORE_STAIR_U1 - 0.55 &&
      u <= FORE_STAIR_U1 &&
      u >= FORE_STAIR_U0 &&
      du < 0 &&
      aw >= STAIR_LOWER_GATE_MIN &&
      aw <= STAIR_LOWER_GATE_MAX;

    if (enteringAftBottom) {
      const side: -1 | 1 = w < 0 ? -1 : 1;
      stair = side < 0 ? 'aft-port' : 'aft-stbd';
      w = clampStairW(side, w);
      const t = Math.max(0, Math.min(1, (u - AFT_STAIR_U0) / (AFT_STAIR_U1 - AFT_STAIR_U0)));
      y = BOAT_LOWER_Y + t * (BOAT_UPPER_Y - BOAT_LOWER_Y);
    } else if (enteringForeBottom) {
      const side: -1 | 1 = w < 0 ? -1 : 1;
      stair = side < 0 ? 'fore-port' : 'fore-stbd';
      w = clampStairW(side, w);
      const t = Math.max(0, Math.min(1, (FORE_STAIR_U1 - u) / (FORE_STAIR_U1 - FORE_STAIR_U0)));
      y = BOAT_LOWER_Y + t * (BOAT_UPPER_Y - BOAT_LOWER_Y);
    } else {
      // Prevent walking laterally underneath the raised upper flights of the exterior stairs
      if (u > AFT_STAIR_U0 + 0.9 && u < AFT_STAIR_U1 && aw > 1.92) {
        w = Math.sign(w || 1) * 1.92;
      }
      if (u > FORE_STAIR_U0 && u < FORE_STAIR_U1 - 0.9 && aw > 1.92) {
        w = Math.sign(w || 1) * 1.92;
      }
      // Keep inside glass salon benches (|w| <= 2.65) and clear of fore/aft salon bulkhead pillars (|w| <= 2.1)
      if (u > -10.35 && u < 10.15) {
        w = Math.max(-2.65, Math.min(2.65, w));
      }
      if ((Math.abs(u - -10.35) < 0.35 || Math.abs(u - 10.15) < 0.35) && Math.abs(w) > 2.1) {
        w = Math.sign(w || 1) * 2.1;
      }
      y = BOAT_LOWER_Y;
    }
  }

  const next: BoatWalkState = { u, w, y, deck, stair, zone: '' };
  next.zone = boatZoneLabel(next);
  return next;
}

export interface BuiltSeineBoat {
  group: T.Group;
  update(elapsed: number): void;
  setNight(night: number): void;
}

function makeTeakTexture(): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#a4784d';
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    g.fillStyle = y % 32 === 0 ? '#9c7147' : '#ab7f54';
    g.fillRect(0, y, 256, 14);
    g.fillStyle = '#4e3722';
    g.fillRect(0, y + 14, 256, 2);
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(8, 3);
  return tex;
}

function makeWakeTexture(): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 256, 128);
  const drawFoam = (yBase: number, dir: number) => {
    const grad = g.createLinearGradient(256, 64, 0, 64);
    grad.addColorStop(0, 'rgba(255,255,255,0.68)');
    grad.addColorStop(0.35, 'rgba(240,248,250,0.42)');
    grad.addColorStop(1, 'rgba(235,245,248,0)');
    g.strokeStyle = grad;
    g.lineWidth = 14;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(246, 64 + dir * 16);
    g.quadraticCurveTo(130, yBase, 8, yBase + dir * 24);
    g.stroke();
  };
  drawFoam(34, -1);
  drawFoam(94, 1);
  const propGrad = g.createLinearGradient(230, 64, 10, 64);
  propGrad.addColorStop(0, 'rgba(255,255,255,0.58)');
  propGrad.addColorStop(0.6, 'rgba(230,245,248,0.22)');
  propGrad.addColorStop(1, 'rgba(230,245,248,0)');
  g.fillStyle = propGrad;
  g.fillRect(20, 48, 210, 32);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function buildSeineBoat(
  city: T.Group,
  poseFn: (elapsed: number) => { x: number; y: number; z: number; yaw: number } = seineBoatTransform
): BuiltSeineBoat {
  const boat = new T.Group();
  boat.name = 'seine-tour-boat';
  const b = new Batch();

  const enamel = stone('#f7f3ea', 0.34, 0.08);
  const navy = stone('#192f4a', 0.42, 0.15);
  const goldTrim = stone('#d1a84f', 0.32, 0.72);
  const teakTex = makeTeakTexture();
  const teak = new T.MeshStandardMaterial({ map: teakTex, roughness: 0.68, metalness: 0.04 });
  const benchYellow = stone('#e0b342', 0.55, 0.05);
  const benchWood = stone('#7b5230', 0.65);
  const railSteel = stone('#d9dee2', 0.3, 0.75);
  const redBuoy = stone('#c9342b', 0.5);
  const warmLamp = new T.MeshStandardMaterial({
    color: '#fff4d6',
    emissive: '#ffcf7a',
    emissiveIntensity: 0.25,
    roughness: 0.25,
  });
  const navRed = new T.MeshStandardMaterial({ color: '#ff3030', emissive: '#ff2020', emissiveIntensity: 1.0 });
  const navGreen = new T.MeshStandardMaterial({ color: '#28d868', emissive: '#18cc58', emissiveIntensity: 1.0 });

  // ------------------------------------------------------------------
  // 1. Sleek Low-Profile 38 m Hull & Teak Lower Deck Floor (y = 0 .. 0.55 m)
  // ------------------------------------------------------------------
  const hull = new T.Shape();
  hull.moveTo(-16.8, -3.95);
  hull.lineTo(12.2, -3.95);
  hull.quadraticCurveTo(17.5, -3.6, 21.2, 0);
  hull.quadraticCurveTo(17.5, 3.6, 12.2, 3.95);
  hull.lineTo(-16.8, 3.95);
  hull.closePath();

  const hullGeo = new T.ExtrudeGeometry(hull, {
    depth: 0.48,
    bevelThickness: 0.04,
    bevelSize: 0.12,
    bevelSegments: 2,
  });
  hullGeo.rotateX(-Math.PI / 2);
  hullGeo.translate(0, 0.02, 0);
  const hullMesh = new T.Mesh(hullGeo, enamel);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  boat.add(hullMesh);

  // Teak lower deck surface (y = 0.56 m, cleanly above hull top 0.54 m) matching hull interior
  const deckShape = new T.Shape();
  deckShape.moveTo(-16.5, -3.72);
  deckShape.lineTo(12.0, -3.72);
  deckShape.quadraticCurveTo(17.0, -3.35, 20.3, 0);
  deckShape.quadraticCurveTo(17.0, 3.35, 12.0, 3.72);
  deckShape.lineTo(-16.5, 3.72);
  deckShape.closePath();
  const deckGeo = new T.ShapeGeometry(deckShape);
  deckGeo.rotateX(-Math.PI / 2);
  const uvAttr = deckGeo.attributes.uv;
  for (let i = 0; i < uvAttr.count; i++) {
    uvAttr.setXY(i, uvAttr.getX(i) * 0.05, uvAttr.getY(i) * 0.14);
  }
  uvAttr.needsUpdate = true;
  const lowerDeckMesh = new T.Mesh(deckGeo, teak);
  lowerDeckMesh.position.y = BOAT_LOWER_Y + 0.01;
  lowerDeckMesh.receiveShadow = true;
  boat.add(lowerDeckMesh);

  // Navy waterline rub-rail & gold sheer stripe along hull sides
  for (const s of [-1, 1]) {
    b.box(navy, -2.0, 0.22, s * 4.02, 29.4, 0.22, 0.16);
    b.box(goldTrim, -2.0, 0.46, s * 4.02, 29.4, 0.07, 0.12);
    // Lifebuoys mounted on the lower promenade rails
    b.place(new T.TorusGeometry(0.3, 0.085, 8, 16), redBuoy, -14.8, BOAT_LOWER_Y + 0.68, s * 3.72, 1, 1, 1);
  }

  // ------------------------------------------------------------------
  // 2. Lower Panoramic Glass Salon (u = -10.35 .. +10.15, floor 0.55 m, ceiling 2.57 m)
  // ------------------------------------------------------------------
  const salonHeight = BOAT_UPPER_Y - BOAT_LOWER_Y; // 2.20 m
  for (const s of [-1, 1]) {
    // Lower window sill wall (0.64 m so seated & standing guests see right over the river)
    b.box(enamel, -0.1, BOAT_LOWER_Y + 0.32, s * 3.58, 20.6, 0.64, 0.14);
    // Upper cornice beam supporting the upper deck
    b.box(enamel, -0.1, BOAT_UPPER_Y - 0.1, s * 3.58, 20.8, 0.2, 0.22);
    for (let u = -10.35; u <= 10.16; u += 2.05) {
      b.box(enamel, u, BOAT_LOWER_Y + salonHeight * 0.5, s * 3.58, 0.13, salonHeight, 0.15);
    }
    // Interior panoramic benches along port & starboard windows
    for (const u of LOWER_BENCH_US) {
      b.box(benchWood, u, BOAT_LOWER_Y + 0.42, s * 3.05, 2.2, 0.08, 0.56);
      b.box(benchWood, u, BOAT_LOWER_Y + 0.7, s * 3.3, 2.2, 0.48, 0.08);
      b.box(navy, u - 0.85, BOAT_LOWER_Y + 0.21, s * 3.05, 0.1, 0.42, 0.48);
      b.box(navy, u + 0.85, BOAT_LOWER_Y + 0.21, s * 3.05, 0.1, 0.42, 0.48);
    }
  }
  // Aft & fore cabin bulkhead pillars tucked flush beneath 2F edges (wide 4.2 m open doorways, zero overlap with exterior stairs!)
  for (const u of [-10.35, 10.15]) {
    for (const s of [-1, 1]) {
      b.box(enamel, u, BOAT_LOWER_Y + salonHeight * 0.5, s * 2.86, 0.16, salonHeight, 1.42);
    }
  }
  // Warm interior ceiling lamps down the salon centerline
  for (let u = -8.0; u <= 8.5; u += 3.3) {
    b.box(warmLamp, u, BOAT_UPPER_Y - 0.19, 0, 0.9, 0.06, 0.34);
  }

  // Real transparent panoramic glass windows on port & starboard salon walls
  const salonGlass = new T.MeshStandardMaterial({
    color: '#9ec8d8',
    roughness: 0.08,
    metalness: 0.25,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const glassPaneGeo = new T.PlaneGeometry(20.5, salonHeight - 0.82);
  for (const s of [-1, 1]) {
    const pane = new T.Mesh(glassPaneGeo, salonGlass);
    pane.position.set(-0.1, BOAT_LOWER_Y + 0.64 + (salonHeight - 0.82) * 0.5, s * 3.58);
    boat.add(pane);
  }

  // ------------------------------------------------------------------
  // 3. Upper Open-Air Viewing Deck (y = +2.75 m, u = -10.4 .. +10.2, flush with stairs!)
  // ------------------------------------------------------------------
  const upperLen = UPPER_U_MAX - UPPER_U_MIN; // 20.6 m
  const upperMidU = (UPPER_U_MIN + UPPER_U_MAX) * 0.5; // -0.1 m
  b.box(enamel, upperMidU, BOAT_UPPER_Y - 0.09, 0, upperLen, 0.18, 7.28);
  const upperDeckFloor = new T.Mesh(new T.PlaneGeometry(upperLen - 0.08, 7.05), teak);
  upperDeckFloor.rotation.x = -Math.PI / 2;
  upperDeckFloor.position.set(upperMidU, BOAT_UPPER_Y + 0.01, 0);
  upperDeckFloor.receiveShadow = true;
  boat.add(upperDeckFloor);

  // Upper deck perimeter tubular railings + warm string lights along sides
  for (const s of [-1, 1]) {
    b.box(railSteel, upperMidU, BOAT_UPPER_Y + 0.9, s * 3.52, upperLen, 0.065, 0.065);
    b.box(railSteel, upperMidU, BOAT_UPPER_Y + 0.48, s * 3.52, upperLen, 0.045, 0.045);
    for (let u = UPPER_U_MIN; u <= UPPER_U_MAX + 0.01; u += 1.716) {
      b.box(railSteel, u, BOAT_UPPER_Y + 0.45, s * 3.52, 0.055, 0.9, 0.055);
      b.place(new T.SphereGeometry(0.075, 6, 5), warmLamp, u, BOAT_UPPER_Y + 0.98, s * 3.52, 1, 1, 1);
    }
  }
  // Aft upper railing ONLY across center (|w| <= 1.85), leaving wide open gateways to both aft staircases!
  b.box(railSteel, UPPER_U_MIN, BOAT_UPPER_Y + 0.9, 0, 0.065, 0.065, 3.7);
  b.box(railSteel, UPPER_U_MIN, BOAT_UPPER_Y + 0.48, 0, 0.045, 0.045, 3.7);
  for (let w = -1.8; w <= 1.81; w += 0.9) {
    b.box(railSteel, UPPER_U_MIN, BOAT_UPPER_Y + 0.45, w, 0.055, 0.9, 0.055);
  }

  // Iconic Bateaux-Mouches open-air yellow sightseeing benches (proper seat width along w, facing bow +u!)
  for (const u of UPPER_BENCH_US) {
    for (const s of [-1, 1]) {
      const bw = s * UPPER_BENCH_W;
      // Seat plank (0.48 m deep along u, 1.34 m wide along w, top at +0.46 m)
      b.box(benchYellow, u, BOAT_UPPER_Y + 0.425, bw, 0.48, 0.07, 1.34);
      // Backrest on aft edge (u - 0.22), facing bow +u
      b.box(benchYellow, u - 0.22, BOAT_UPPER_Y + 0.69, bw, 0.07, 0.46, 1.34);
      // Tubular steel support legs
      b.box(railSteel, u, BOAT_UPPER_Y + 0.21, bw - 0.54, 0.42, 0.42, 0.055);
      b.box(railSteel, u, BOAT_UPPER_Y + 0.21, bw + 0.54, 0.42, 0.42, 0.055);
    }
  }

  // Low-slung Parisian Bateau-Mouche glass captain's cockpit (u = +10.2 .. +12.3, w = -1.35 .. +1.35)
  // Sized authentically low so it glides cleanly beneath every Seine bridge arch!
  b.box(enamel, 11.25, BOAT_UPPER_Y + 0.24, 0, 2.1, 0.48, 2.7);
  b.box(enamel, 11.25, BOAT_UPPER_Y + 1.18, 0, 2.35, 0.12, 2.95);
  for (const sx of [-0.98, 0.98]) {
    for (const sz of [-1.28, 1.28]) {
      b.box(enamel, 11.25 + sx, BOAT_UPPER_Y + 0.82, sz, 0.1, 0.72, 0.1);
    }
  }
  const helmGlass = new T.Mesh(new T.BoxGeometry(2.02, 0.68, 2.58), salonGlass);
  helmGlass.position.set(11.25, BOAT_UPPER_Y + 0.82, 0);
  boat.add(helmGlass);
  // Compact bridge-clearing navigation light bar (top at BOAT_UPPER_Y + 1.44 = 4.19 m -> world -1.91 m)
  b.column(railSteel, 11.35, BOAT_UPPER_Y + 1.32, 0, 0.06, 0.24);
  b.box(railSteel, 11.35, BOAT_UPPER_Y + 1.42, 0, 0.12, 0.05, 0.85);
  b.place(new T.SphereGeometry(0.1, 6, 5), navRed, 11.25, BOAT_UPPER_Y + 1.28, -1.42, 1, 1, 1);
  b.place(new T.SphereGeometry(0.1, 6, 5), navGreen, 11.25, BOAT_UPPER_Y + 1.28, 1.42, 1, 1, 1);

  // ------------------------------------------------------------------
  // 4. Four Wide Walkable Exterior Staircases (11 treads + brass nosing + handrails)
  // ------------------------------------------------------------------
  const buildStair = (uBot: number, uTop: number, wCenter: number, wWidth: number) => {
    const steps = 11;
    const rise = BOAT_UPPER_Y - BOAT_LOWER_Y;
    const treadDepth = Math.abs(uTop - uBot) / steps + 0.06;
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const su = uBot + (uTop - uBot) * t;
      const sy = BOAT_LOWER_Y + rise * t;
      b.box(teak, su, sy, wCenter, treadDepth, 0.07, wWidth);
      // Warm brass step nosing makes staircases instantly recognizable from 2F & 1F
      b.box(goldTrim, su, sy + 0.038, wCenter, 0.05, 0.015, wWidth - 0.08);
    }
    // Highlight brass entry threshold strip at top of stairs on 2F
    b.box(goldTrim, uTop, BOAT_UPPER_Y + 0.02, wCenter, 0.14, 0.02, wWidth);
    // Side stringers & handrails
    for (const s of [-wWidth / 2, wWidth / 2]) {
      const wz = wCenter + s;
      b.beam(enamel, new T.Vector3(uBot, BOAT_LOWER_Y + 0.04, wz), new T.Vector3(uTop, BOAT_UPPER_Y - 0.04, wz), 0.1);
      b.beam(railSteel, new T.Vector3(uBot, BOAT_LOWER_Y + 0.9, wz), new T.Vector3(uTop, BOAT_UPPER_Y + 0.9, wz), 0.055);
      for (const frac of [0.05, 0.5, 0.95]) {
        const pu = uBot + (uTop - uBot) * frac;
        const py = BOAT_LOWER_Y + rise * frac;
        b.box(railSteel, pu, py + 0.45, wz, 0.05, 0.9, 0.05);
      }
    }
  };
  for (const s of [-1, 1]) {
    buildStair(AFT_STAIR_U0, AFT_STAIR_U1, s * STAIR_W_CENTER, STAIR_TREAD_WIDTH);
    buildStair(FORE_STAIR_U1, FORE_STAIR_U0, s * STAIR_W_CENTER, STAIR_TREAD_WIDTH);
  }

  // ------------------------------------------------------------------
  // 5. Lower Aft Promenade & Open Bow Deck Railings + French Flag + Benches
  // ------------------------------------------------------------------
  // Stern railing
  b.box(railSteel, -16.45, BOAT_LOWER_Y + 0.92, 0, 0.065, 0.065, 7.3);
  b.box(railSteel, -16.45, BOAT_LOWER_Y + 0.48, 0, 0.045, 0.045, 7.3);
  for (let w = -3.6; w <= 3.6; w += 1.2) {
    b.box(railSteel, -16.45, BOAT_LOWER_Y + 0.46, w, 0.055, 0.92, 0.055);
  }
  for (const s of [-1, 1]) {
    b.box(railSteel, -13.45, BOAT_LOWER_Y + 0.92, s * 3.65, 6.0, 0.065, 0.065);
    b.box(railSteel, -13.45, BOAT_LOWER_Y + 0.48, s * 3.65, 6.0, 0.045, 0.045);
  }
  // Stern bench with backrest (facing stern -u)
  b.box(benchWood, -15.55, BOAT_LOWER_Y + 0.42, 0, 0.52, 0.07, 3.4);
  b.box(benchWood, -15.32, BOAT_LOWER_Y + 0.68, 0, 0.07, 0.44, 3.4);
  b.box(navy, -15.55, BOAT_LOWER_Y + 0.21, -1.35, 0.44, 0.42, 0.08);
  b.box(navy, -15.55, BOAT_LOWER_Y + 0.21, 1.35, 0.44, 0.42, 0.08);

  // French Tricolor flagstaff at stern (low rake so it also clears every bridge!)
  b.beam(railSteel, new T.Vector3(-16.5, BOAT_LOWER_Y + 0.85, 0), new T.Vector3(-17.4, BOAT_LOWER_Y + 2.4, 0), 0.055);
  b.box(stone('#1d3f8a', 0.7), -17.5, BOAT_LOWER_Y + 2.1, 0, 0.38, 0.54, 0.05);
  b.box(stone('#f5f5f2', 0.7), -17.88, BOAT_LOWER_Y + 2.1, 0, 0.38, 0.54, 0.05);
  b.box(stone('#c92d2d', 0.7), -18.26, BOAT_LOWER_Y + 2.1, 0, 0.38, 0.54, 0.05);

  // Curved bow railings following the prow contour (u = 11.2 -> 20.1)
  const bowPts: [number, number][] = [
    [11.2, 3.62], [13.5, 3.35], [16.0, 2.62], [18.2, 1.55], [20.1, 0.0],
    [18.2, -1.55], [16.0, -2.62], [13.5, -3.35], [11.2, -3.62],
  ];
  for (let i = 0; i < bowPts.length - 1; i++) {
    const [u0, w0] = bowPts[i], [u1, w1] = bowPts[i + 1];
    b.beam(railSteel, new T.Vector3(u0, BOAT_LOWER_Y + 0.92, w0), new T.Vector3(u1, BOAT_LOWER_Y + 0.92, w1), 0.06);
    b.beam(railSteel, new T.Vector3(u0, BOAT_LOWER_Y + 0.48, w0), new T.Vector3(u1, BOAT_LOWER_Y + 0.48, w1), 0.045);
    b.box(railSteel, u0, BOAT_LOWER_Y + 0.46, w0, 0.055, 0.92, 0.055);
  }
  // Bow brass bollard & forward deck bench with backrest (facing bow +u)
  b.column(goldTrim, 18.4, BOAT_LOWER_Y + 0.32, 0, 0.16, 0.52);
  b.box(benchWood, 15.22, BOAT_LOWER_Y + 0.42, 0, 0.52, 0.07, 2.4);
  b.box(benchWood, 14.98, BOAT_LOWER_Y + 0.68, 0, 0.07, 0.44, 2.4);
  b.box(navy, 15.22, BOAT_LOWER_Y + 0.21, -0.95, 0.44, 0.42, 0.08);
  b.box(navy, 15.22, BOAT_LOWER_Y + 0.21, 0.95, 0.44, 0.42, 0.08);

  b.finish(boat, false);

  // ------------------------------------------------------------------
  // 6. Animated White Stern Wake & Bow Spray on the Seine Water
  // ------------------------------------------------------------------
  const wakeMat = new T.MeshBasicMaterial({
    map: makeWakeTexture(),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const wakeMesh = new T.Mesh(new T.PlaneGeometry(34, 15), wakeMat);
  wakeMesh.rotation.x = -Math.PI / 2;
  wakeMesh.position.set(-28.5, 0.05, 0);
  boat.add(wakeMesh);

  const bowFoamMat = new T.MeshBasicMaterial({
    color: '#eef8fa',
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const bowFoam = new T.Mesh(new T.RingGeometry(1.4, 3.6, 16, 1, -Math.PI * 0.45, Math.PI * 0.9), bowFoamMat);
  bowFoam.rotation.x = -Math.PI / 2;
  bowFoam.position.set(19.6, 0.06, 0);
  boat.add(bowFoam);

  // Soft volumetric night searchlight cones sweeping the Seine quays & bridges (authentic Bateau-Mouche!)
  const searchBeamMat = new T.MeshBasicMaterial({
    color: '#ffe8b5',
    transparent: true,
    opacity: 0,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const beamGeo = new T.ConeGeometry(4.8, 36, 14, 1, true);
  beamGeo.translate(0, -18, 0);
  beamGeo.rotateX(Math.PI / 2);
  const portBeam = new T.Mesh(beamGeo, searchBeamMat);
  portBeam.position.set(8.5, BOAT_UPPER_Y + 0.85, -3.1);
  portBeam.rotation.y = 0.65;
  portBeam.rotation.x = 0.08;
  portBeam.visible = false;
  const stbdBeam = new T.Mesh(beamGeo, searchBeamMat);
  stbdBeam.position.set(8.5, BOAT_UPPER_Y + 0.85, 3.1);
  stbdBeam.rotation.y = -0.65;
  stbdBeam.rotation.x = 0.08;
  stbdBeam.visible = false;
  boat.add(portBeam, stbdBeam);

  city.add(boat);

  return {
    group: boat,
    update(elapsed: number) {
      const pose = poseFn(elapsed);
      boat.position.set(pose.x, pose.y, pose.z);
      boat.rotation.y = pose.yaw;
      // Subtle gentle pitch/roll on the Seine swell + pulsing wake
      boat.rotation.z = Math.sin(elapsed * 1.15) * 0.006;
      boat.rotation.x = Math.cos(elapsed * 1.5) * 0.008;
      wakeMesh.scale.set(0.95 + 0.08 * Math.sin(elapsed * 3.8), 1, 0.96 + 0.06 * Math.cos(elapsed * 2.9));
      wakeMat.opacity = 0.62 + 0.14 * Math.sin(elapsed * 4.4);
      bowFoam.scale.setScalar(0.92 + 0.12 * Math.sin(elapsed * 5.2));
      if (portBeam.visible) {
        const sweep = Math.sin(elapsed * 0.42) * 0.24;
        portBeam.rotation.y = 0.72 + sweep;
        stbdBeam.rotation.y = -0.72 - sweep;
      }
    },
    setNight(n: number) {
      warmLamp.emissiveIntensity = 0.25 + n * 2.2;
      navRed.emissiveIntensity = 0.7 + n * 1.6;
      navGreen.emissiveIntensity = 0.7 + n * 1.6;
      searchBeamMat.opacity = n * 0.095;
      const showBeams = n > 0.12;
      portBeam.visible = showBeams;
      stbdBeam.visible = showBeams;
    },
  };
}
