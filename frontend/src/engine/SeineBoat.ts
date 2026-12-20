import * as T from 'three';
import { Batch, stone } from './ParisGeometry';
import { seineBoatTransform } from './ParisSeine';

// Two-deck Parisian Bateau-Mouche tour boat (38 m × 8.2 m):
//   - Lower Deck (y = +1.05 m): aft open promenade, walkable panoramic glass-window salon
//     with sightseeing seats & interior lighting, and dramatic open bow deck.
//   - Upper Deck (y = +3.65 m): unobstructed 360° open-air viewing deck with classic yellow/white
//     benches, railings, festive night string lights, and forward glass wheelhouse.
//   - Four walkable exterior staircases (aft port/starboard + fore port/starboard) connecting
//     lower & upper decks smoothly as the player walks up or down.
//   - Animated white bow spray & trailing stern wake on the Seine water.
//
// Boat local axes (rotated by pose.yaw around Y):
//   +u (local X) = bow forward, -u = stern
//   +w (local Z) = starboard,   -w = port

export const BOAT_LOWER_Y = 1.05;
export const BOAT_UPPER_Y = 3.65;

export type BoatDeck = 'lower' | 'upper';
export type BoatViewSpot = 'upper' | 'lower' | 'bow' | 'stern';

export interface BoatWalkState {
  u: number;
  w: number;
  y: number;
  deck: BoatDeck;
  zone: string;
}

// Staircase bounds (local u, w).
// Aft stairs: walk forward (u: -14.2 -> -10.4) to climb lower -> upper.
const AFT_STAIR_U0 = -14.2;
const AFT_STAIR_U1 = -10.4;
const AFT_STAIR_W_MIN = 2.05;
const AFT_STAIR_W_MAX = 3.45;

// Fore stairs: walk aft (u: +14.0 -> +10.2) to climb lower -> upper.
const FORE_STAIR_U0 = 10.2;
const FORE_STAIR_U1 = 14.0;
const FORE_STAIR_W_MIN = 1.95;
const FORE_STAIR_W_MAX = 3.25;

// Upper deck walkable rectangle
const UPPER_U_MIN = -10.4;
const UPPER_U_MAX = 10.2;
const UPPER_W_MAX = 3.32;

function hullHalfWidth(u: number): number {
  if (u <= 12.0) return 3.55;
  // Smooth bow taper from u=12 (w=3.55) to prow u=19.6 (w=0.6)
  const t = Math.max(0, Math.min(1, (u - 12.0) / 7.8));
  return Math.max(0.55, 3.55 * (1 - t * t * 0.85));
}

function inAftStair(u: number, w: number) {
  const aw = Math.abs(w);
  return u >= AFT_STAIR_U0 && u <= AFT_STAIR_U1 && aw >= AFT_STAIR_W_MIN && aw <= AFT_STAIR_W_MAX;
}

function inForeStair(u: number, w: number) {
  const aw = Math.abs(w);
  return u >= FORE_STAIR_U0 && u <= FORE_STAIR_U1 && aw >= FORE_STAIR_W_MIN && aw <= FORE_STAIR_W_MAX;
}

export function boatZoneLabel(state: BoatWalkState): string {
  if (state.y > BOAT_LOWER_Y + 0.35 && state.y < BOAT_UPPER_Y - 0.35) return '游船楼梯';
  if (state.deck === 'upper') return '游船 2F 露台';
  if (state.u > 11.4) return '游船 · 船头甲板';
  if (state.u < -10.4) return '游船 · 船尾甲板';
  return '游船 1F 玻璃舱';
}

export function initialBoatState(spot: BoatViewSpot = 'upper'): BoatWalkState {
  if (spot === 'lower') {
    const s: BoatWalkState = { u: 1.5, w: 0, y: BOAT_LOWER_Y, deck: 'lower', zone: '' };
    s.zone = boatZoneLabel(s);
    return s;
  }
  if (spot === 'bow') {
    const s: BoatWalkState = { u: 16.2, w: 0, y: BOAT_LOWER_Y, deck: 'lower', zone: '' };
    s.zone = boatZoneLabel(s);
    return s;
  }
  if (spot === 'stern') {
    const s: BoatWalkState = { u: -13.5, w: 0, y: BOAT_LOWER_Y, deck: 'lower', zone: '' };
    s.zone = boatZoneLabel(s);
    return s;
  }
  const s: BoatWalkState = { u: 2.5, w: 0, y: BOAT_UPPER_Y, deck: 'upper', zone: '' };
  s.zone = boatZoneLabel(s);
  return s;
}

/**
 * Step player movement in boat-local coordinates with full 2-deck + 4-staircase support.
 * Smoothly climbs/descends staircases and keeps player safely inside deck railings.
 */
export function stepOnBoat(prev: BoatWalkState, du: number, dw: number): BoatWalkState {
  let u = prev.u + du;
  let w = prev.w + dw;
  let deck: BoatDeck = prev.deck;
  let y = prev.y;

  const onStairNow = prev.y > BOAT_LOWER_Y + 0.12 && prev.y < BOAT_UPPER_Y - 0.12;

  if (deck === 'upper' || onStairNow) {
    // Check if entering or currently on aft / fore stairs
    const aft = inAftStair(u, w);
    const fore = inForeStair(u, w);

    if (aft) {
      const t = Math.max(0, Math.min(1, (u - AFT_STAIR_U0) / (AFT_STAIR_U1 - AFT_STAIR_U0)));
      y = BOAT_LOWER_Y + t * (BOAT_UPPER_Y - BOAT_LOWER_Y);
      if (t <= 0.05) { deck = 'lower'; y = BOAT_LOWER_Y; }
      else if (t >= 0.95) { deck = 'upper'; y = BOAT_UPPER_Y; }
    } else if (fore) {
      const t = Math.max(0, Math.min(1, (FORE_STAIR_U1 - u) / (FORE_STAIR_U1 - FORE_STAIR_U0)));
      y = BOAT_LOWER_Y + t * (BOAT_UPPER_Y - BOAT_LOWER_Y);
      if (t <= 0.05) { deck = 'lower'; y = BOAT_LOWER_Y; }
      else if (t >= 0.95) { deck = 'upper'; y = BOAT_UPPER_Y; }
    } else if (onStairNow) {
      // Exiting a staircase at top or bottom landing
      if (prev.u < 0) {
        if (u > AFT_STAIR_U1) {
          deck = 'upper';
          y = BOAT_UPPER_Y;
          u = Math.max(UPPER_U_MIN, Math.min(UPPER_U_MAX, u));
          w = Math.max(-UPPER_W_MAX, Math.min(UPPER_W_MAX, w));
        } else if (u < AFT_STAIR_U0) {
          deck = 'lower';
          y = BOAT_LOWER_Y;
          u = Math.max(-16.1, u);
          w = Math.max(-hullHalfWidth(u), Math.min(hullHalfWidth(u), w));
        } else {
          // Stay laterally inside the stair handrails while mid-flight
          const sign = prev.w >= 0 ? 1 : -1;
          w = sign * Math.max(AFT_STAIR_W_MIN, Math.min(AFT_STAIR_W_MAX, Math.abs(w)));
          const t = Math.max(0, Math.min(1, (u - AFT_STAIR_U0) / (AFT_STAIR_U1 - AFT_STAIR_U0)));
          y = BOAT_LOWER_Y + t * (BOAT_UPPER_Y - BOAT_LOWER_Y);
        }
      } else {
        if (u < FORE_STAIR_U0) {
          deck = 'upper';
          y = BOAT_UPPER_Y;
          u = Math.max(UPPER_U_MIN, Math.min(UPPER_U_MAX, u));
          w = Math.max(-UPPER_W_MAX, Math.min(UPPER_W_MAX, w));
        } else if (u > FORE_STAIR_U1) {
          deck = 'lower';
          y = BOAT_LOWER_Y;
          u = Math.min(19.2, u);
          w = Math.max(-hullHalfWidth(u), Math.min(hullHalfWidth(u), w));
        } else {
          const sign = prev.w >= 0 ? 1 : -1;
          w = sign * Math.max(FORE_STAIR_W_MIN, Math.min(FORE_STAIR_W_MAX, Math.abs(w)));
          const t = Math.max(0, Math.min(1, (FORE_STAIR_U1 - u) / (FORE_STAIR_U1 - FORE_STAIR_U0)));
          y = BOAT_LOWER_Y + t * (BOAT_UPPER_Y - BOAT_LOWER_Y);
        }
      }
    } else {
      // Plain upper deck movement: allow stepping onto stairs at aft/fore edges, otherwise rail-clamp
      const atAftGate = Math.abs(w) >= AFT_STAIR_W_MIN && Math.abs(w) <= AFT_STAIR_W_MAX;
      const atForeGate = Math.abs(w) >= FORE_STAIR_W_MIN && Math.abs(w) <= FORE_STAIR_W_MAX;
      if (u < UPPER_U_MIN && !atAftGate) u = UPPER_U_MIN;
      if (u > UPPER_U_MAX && !atForeGate) u = UPPER_U_MAX;
      w = Math.max(-UPPER_W_MAX, Math.min(UPPER_W_MAX, w));
      y = BOAT_UPPER_Y;
    }
  } else {
    // Lower deck movement (aft promenade + panoramic glass salon + open bow deck)
    u = Math.max(-16.1, Math.min(19.2, u));
    const maxW = hullHalfWidth(u);
    w = Math.max(-maxW, Math.min(maxW, w));

    // Only engage stairs when entering from the bottom end (stern side for aft stairs, bow side for fore stairs)
    const enteredAftFromBottom =
      inAftStair(u, w) && (prev.u <= AFT_STAIR_U0 + 0.6 || (inAftStair(prev.u, prev.w) && prev.y > BOAT_LOWER_Y));
    const enteredForeFromBottom =
      inForeStair(u, w) && (prev.u >= FORE_STAIR_U1 - 0.6 || (inForeStair(prev.u, prev.w) && prev.y > BOAT_LOWER_Y));

    if (enteredAftFromBottom) {
      const t = Math.max(0, Math.min(1, (u - AFT_STAIR_U0) / (AFT_STAIR_U1 - AFT_STAIR_U0)));
      y = BOAT_LOWER_Y + t * (BOAT_UPPER_Y - BOAT_LOWER_Y);
      if (t >= 0.95) { deck = 'upper'; y = BOAT_UPPER_Y; }
    } else if (enteredForeFromBottom) {
      const t = Math.max(0, Math.min(1, (FORE_STAIR_U1 - u) / (FORE_STAIR_U1 - FORE_STAIR_U0)));
      y = BOAT_LOWER_Y + t * (BOAT_UPPER_Y - BOAT_LOWER_Y);
      if (t >= 0.95) { deck = 'upper'; y = BOAT_UPPER_Y; }
    } else {
      // Prevent walking laterally underneath the solid upper half of the exterior stairs
      if (inAftStair(u, w) && u > AFT_STAIR_U0 + 1.1) {
        w = Math.sign(w || 1) * (AFT_STAIR_W_MIN - 0.08);
      }
      if (inForeStair(u, w) && u < FORE_STAIR_U1 - 1.1) {
        w = Math.sign(w || 1) * (FORE_STAIR_W_MIN - 0.08);
      }
      // Keep clear of the side glass salon walls when transitioning between bow/stern decks
      if (u > -10.4 && u < 11.2) {
        w = Math.max(-2.6, Math.min(2.6, w));
      }
      y = BOAT_LOWER_Y;
    }
  }

  const next: BoatWalkState = { u, w, y, deck, zone: '' };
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
  // Twin V-shaped foam streaks trailing astern (from x=240 bow-side to x=0 stern-fade)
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
  // Central propeller churn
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
  // 1. Sleek 38 m Hull & Teak Lower Deck Floor (y = 0 .. 1.05 m)
  // ------------------------------------------------------------------
  const hull = new T.Shape();
  hull.moveTo(-16.8, -3.95);
  hull.lineTo(12.2, -3.95);
  hull.quadraticCurveTo(17.5, -3.6, 21.2, 0);
  hull.quadraticCurveTo(17.5, 3.6, 12.2, 3.95);
  hull.lineTo(-16.8, 3.95);
  hull.closePath();

  const hullGeo = new T.ExtrudeGeometry(hull, {
    depth: 0.9,
    bevelThickness: 0.1,
    bevelSize: 0.14,
    bevelSegments: 2,
  });
  hullGeo.rotateX(-Math.PI / 2);
  hullGeo.translate(0, 0.04, 0);
  const hullMesh = new T.Mesh(hullGeo, enamel);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  boat.add(hullMesh);

  // Teak lower deck surface (y = 1.05 m, cleanly above hull top 1.04 m) matching hull interior
  const deckShape = new T.Shape();
  deckShape.moveTo(-16.5, -3.72);
  deckShape.lineTo(12.0, -3.72);
  deckShape.quadraticCurveTo(17.0, -3.35, 20.3, 0);
  deckShape.quadraticCurveTo(17.0, 3.35, 12.0, 3.72);
  deckShape.lineTo(-16.5, 3.72);
  deckShape.closePath();
  const deckGeo = new T.ShapeGeometry(deckShape);
  deckGeo.rotateX(-Math.PI / 2);
  // Normalize ShapeGeometry UVs (which are in raw metres) so teak plank spacing matches upper deck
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
    b.box(navy, -2.0, 0.34, s * 4.02, 29.4, 0.28, 0.16);
    b.box(goldTrim, -2.0, 0.88, s * 4.02, 29.4, 0.08, 0.12);
    // Lifebuoys mounted on the lower promenade rails
    b.place(new T.TorusGeometry(0.32, 0.09, 8, 16), redBuoy, -14.5, BOAT_LOWER_Y + 0.72, s * 3.8, 1, 1, 1);
  }

  // ------------------------------------------------------------------
  // 2. Lower Panoramic Glass Salon (u = -10.5 .. +11.2, ceiling y = 3.55 m)
  // ------------------------------------------------------------------
  // Structural white cabin ribs & mullions along both sides
  for (const s of [-1, 1]) {
    // Lower window sill wall (waist-high 0.78 m so seated & standing guests see right over the river)
    b.box(enamel, 0.35, BOAT_LOWER_Y + 0.38, s * 3.58, 21.8, 0.76, 0.14);
    // Upper cornice beam supporting the upper deck
    b.box(enamel, 0.35, BOAT_UPPER_Y - 0.14, s * 3.58, 22.0, 0.28, 0.24);
    for (let u = -10.4; u <= 11.2; u += 2.15) {
      b.box(enamel, u, BOAT_LOWER_Y + 1.32, s * 3.58, 0.14, 2.52, 0.16);
    }
    // Interior panoramic benches facing outward along port & starboard windows
    for (let u = -8.8; u <= 9.2; u += 3.0) {
      b.box(benchWood, u, BOAT_LOWER_Y + 0.44, s * 3.05, 2.2, 0.08, 0.56);
      b.box(benchWood, u, BOAT_LOWER_Y + 0.72, s * 3.3, 2.2, 0.48, 0.08);
      b.box(navy, u - 0.85, BOAT_LOWER_Y + 0.22, s * 3.05, 0.1, 0.44, 0.48);
      b.box(navy, u + 0.85, BOAT_LOWER_Y + 0.22, s * 3.05, 0.1, 0.44, 0.48);
    }
  }
  // Aft & fore cabin bulkhead pillars (leaving wide 3.6 m open walk-through doorways!)
  for (const u of [-10.5, 11.1]) {
    for (const s of [-1, 1]) {
      b.box(enamel, u, BOAT_LOWER_Y + 1.3, s * 2.65, 0.18, 2.55, 1.85);
    }
  }
  // Warm interior ceiling lamps down the salon centerline
  for (let u = -8.0; u <= 8.5; u += 3.3) {
    b.box(warmLamp, u, BOAT_UPPER_Y - 0.24, 0, 0.9, 0.08, 0.36);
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
  const glassPaneGeo = new T.PlaneGeometry(21.6, 1.72);
  for (const s of [-1, 1]) {
    const pane = new T.Mesh(glassPaneGeo, salonGlass);
    pane.position.set(0.35, BOAT_LOWER_Y + 1.62, s * 3.58);
    boat.add(pane);
  }

  // ------------------------------------------------------------------
  // 3. Upper Open-Air Viewing Deck (y = +3.65 m, u = -10.5 .. +10.3)
  // ------------------------------------------------------------------
  b.box(enamel, -0.1, BOAT_UPPER_Y - 0.12, 0, 21.0, 0.24, 7.3);
  const upperDeckFloor = new T.Mesh(new T.PlaneGeometry(20.6, 7.05), teak);
  upperDeckFloor.rotation.x = -Math.PI / 2;
  upperDeckFloor.position.set(-0.1, BOAT_UPPER_Y + 0.01, 0);
  upperDeckFloor.receiveShadow = true;
  boat.add(upperDeckFloor);

  // Upper deck perimeter tubular railings + warm string lights along sides
  for (const s of [-1, 1]) {
    b.box(railSteel, -0.1, BOAT_UPPER_Y + 1.02, s * 3.52, 20.9, 0.07, 0.07);
    b.box(railSteel, -0.1, BOAT_UPPER_Y + 0.56, s * 3.52, 20.9, 0.05, 0.05);
    for (let u = -10.4; u <= 10.2; u += 1.72) {
      b.box(railSteel, u, BOAT_UPPER_Y + 0.52, s * 3.52, 0.06, 1.04, 0.06);
      // Festive glowing bulb every other stanchion
      b.place(new T.SphereGeometry(0.08, 6, 5), warmLamp, u, BOAT_UPPER_Y + 1.12, s * 3.52, 1, 1, 1);
    }
  }
  // Aft & fore upper railings ONLY across the center (leaving open stair gateways at sides!)
  b.box(railSteel, UPPER_U_MIN, BOAT_UPPER_Y + 1.02, 0, 0.07, 0.07, 4.0);
  b.box(railSteel, UPPER_U_MIN, BOAT_UPPER_Y + 0.56, 0, 0.07, 0.05, 4.0);
  for (let w = -1.9; w <= 1.9; w += 0.95) {
    b.box(railSteel, UPPER_U_MIN, BOAT_UPPER_Y + 0.52, w, 0.06, 1.04, 0.06);
  }

  // Iconic Bateaux-Mouches open-air yellow sightseeing benches (two rows with wide walkways)
  for (let u = -8.4; u <= 6.8; u += 2.55) {
    for (const s of [-1, 1]) {
      b.box(benchYellow, u, BOAT_UPPER_Y + 0.44, s * 1.95, 1.35, 0.07, 0.52);
      b.box(benchYellow, u - 0.55, BOAT_UPPER_Y + 0.72, s * 1.95, 0.07, 0.46, 0.52);
      b.box(railSteel, u, BOAT_UPPER_Y + 0.22, s * 1.78, 1.1, 0.44, 0.06);
      b.box(railSteel, u, BOAT_UPPER_Y + 0.22, s * 2.12, 1.1, 0.44, 0.06);
    }
  }

  // Compact glass captain's wheelhouse perched just forward of upper deck (u = +10.2 .. +12.6, w = -1.5 .. +1.5)
  b.box(enamel, 11.4, BOAT_UPPER_Y + 0.42, 0, 2.4, 0.84, 3.0);
  b.box(enamel, 11.4, BOAT_UPPER_Y + 1.85, 0, 2.7, 0.16, 3.3);
  for (const sx of [-1.1, 1.1]) {
    for (const sz of [-1.42, 1.42]) {
      b.box(enamel, 11.4 + sx, BOAT_UPPER_Y + 1.32, sz, 0.12, 1.05, 0.12);
    }
  }
  const helmGlass = new T.Mesh(new T.BoxGeometry(2.28, 0.92, 2.88), salonGlass);
  helmGlass.position.set(11.4, BOAT_UPPER_Y + 1.32, 0);
  boat.add(helmGlass);
  // Radar mast + port/starboard navigation lights on wheelhouse roof
  b.column(railSteel, 11.5, BOAT_UPPER_Y + 2.65, 0, 0.08, 1.5);
  b.box(railSteel, 11.5, BOAT_UPPER_Y + 3.25, 0, 0.9, 0.08, 0.18);
  b.place(new T.SphereGeometry(0.12, 6, 5), navRed, 11.4, BOAT_UPPER_Y + 1.96, -1.62, 1, 1, 1);
  b.place(new T.SphereGeometry(0.12, 6, 5), navGreen, 11.4, BOAT_UPPER_Y + 1.96, 1.62, 1, 1, 1);

  // ------------------------------------------------------------------
  // 4. Four Walkable Exterior Staircases (12 treads each + side stringers + handrails)
  // ------------------------------------------------------------------
  const buildStair = (uBot: number, uTop: number, wCenter: number, wWidth: number) => {
    const steps = 12;
    const rise = BOAT_UPPER_Y - BOAT_LOWER_Y;
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const su = uBot + (uTop - uBot) * t;
      const sy = BOAT_LOWER_Y + rise * t;
      b.box(teak, su, sy, wCenter, Math.abs(uTop - uBot) / steps + 0.06, 0.07, wWidth);
    }
    // Side stringers & handrails
    for (const s of [-wWidth / 2, wWidth / 2]) {
      const wz = wCenter + s;
      b.beam(enamel, new T.Vector3(uBot, BOAT_LOWER_Y + 0.05, wz), new T.Vector3(uTop, BOAT_UPPER_Y - 0.05, wz), 0.1);
      b.beam(railSteel, new T.Vector3(uBot, BOAT_LOWER_Y + 1.02, wz), new T.Vector3(uTop, BOAT_UPPER_Y + 1.02, wz), 0.055);
      for (const frac of [0.1, 0.5, 0.9]) {
        const pu = uBot + (uTop - uBot) * frac;
        const py = BOAT_LOWER_Y + rise * frac;
        b.box(railSteel, pu, py + 0.52, wz, 0.05, 1.02, 0.05);
      }
    }
  };
  for (const s of [-1, 1]) {
    buildStair(AFT_STAIR_U0, AFT_STAIR_U1, s * 2.75, 1.12);
    buildStair(FORE_STAIR_U1, FORE_STAIR_U0, s * 2.6, 1.05);
  }

  // ------------------------------------------------------------------
  // 5. Lower Aft Promenade & Dramatic Open Bow Deck Railings + French Flag
  // ------------------------------------------------------------------
  // Stern railing
  b.box(railSteel, -16.45, BOAT_LOWER_Y + 1.0, 0, 0.07, 0.07, 7.3);
  b.box(railSteel, -16.45, BOAT_LOWER_Y + 0.52, 0, 0.05, 0.05, 7.3);
  for (let w = -3.6; w <= 3.6; w += 1.2) {
    b.box(railSteel, -16.45, BOAT_LOWER_Y + 0.5, w, 0.06, 1.0, 0.06);
  }
  for (const s of [-1, 1]) {
    b.box(railSteel, -13.45, BOAT_LOWER_Y + 1.0, s * 3.65, 6.0, 0.07, 0.07);
    b.box(railSteel, -13.45, BOAT_LOWER_Y + 0.52, s * 3.65, 6.0, 0.05, 0.05);
  }
  // Stern bench
  b.box(benchWood, -15.65, BOAT_LOWER_Y + 0.44, 0, 0.52, 0.08, 3.6);
  // French Tricolor flagstaff at stern
  b.beam(railSteel, new T.Vector3(-16.5, BOAT_LOWER_Y + 0.9, 0), new T.Vector3(-17.3, BOAT_LOWER_Y + 3.0, 0), 0.06);
  b.box(stone('#1d3f8a', 0.7), -17.4, BOAT_LOWER_Y + 2.65, 0, 0.42, 0.62, 0.05);
  b.box(stone('#f5f5f2', 0.7), -17.82, BOAT_LOWER_Y + 2.65, 0, 0.42, 0.62, 0.05);
  b.box(stone('#c92d2d', 0.7), -18.24, BOAT_LOWER_Y + 2.65, 0, 0.42, 0.62, 0.05);

  // Curved bow railings following the prow contour (u = 11.2 -> 20.1)
  const bowPts: [number, number][] = [
    [11.2, 3.62], [13.5, 3.35], [16.0, 2.62], [18.2, 1.55], [20.1, 0.0],
    [18.2, -1.55], [16.0, -2.62], [13.5, -3.35], [11.2, -3.62],
  ];
  for (let i = 0; i < bowPts.length - 1; i++) {
    const [u0, w0] = bowPts[i], [u1, w1] = bowPts[i + 1];
    b.beam(railSteel, new T.Vector3(u0, BOAT_LOWER_Y + 1.0, w0), new T.Vector3(u1, BOAT_LOWER_Y + 1.0, w1), 0.065);
    b.beam(railSteel, new T.Vector3(u0, BOAT_LOWER_Y + 0.52, w0), new T.Vector3(u1, BOAT_LOWER_Y + 0.52, w1), 0.045);
    b.box(railSteel, u0, BOAT_LOWER_Y + 0.5, w0, 0.06, 1.0, 0.06);
  }
  // Bow brass bollard & forward deck bench
  b.column(goldTrim, 18.4, BOAT_LOWER_Y + 0.35, 0, 0.16, 0.55);
  b.box(benchWood, 15.2, BOAT_LOWER_Y + 0.42, 0, 0.55, 0.08, 2.4);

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

  city.add(boat);

  return {
    group: boat,
    update(elapsed: number) {
      const pose = poseFn(elapsed);
      boat.position.set(pose.x, pose.y, pose.z);
      boat.rotation.y = pose.yaw;
      // Subtle gentle pitch/roll on the Seine swell + pulsing wake
      boat.rotation.z = Math.sin(elapsed * 1.15) * 0.008;
      boat.rotation.x = Math.cos(elapsed * 1.5) * 0.01;
      wakeMesh.scale.set(0.95 + 0.08 * Math.sin(elapsed * 3.8), 1, 0.96 + 0.06 * Math.cos(elapsed * 2.9));
      wakeMat.opacity = 0.62 + 0.14 * Math.sin(elapsed * 4.4);
      bowFoam.scale.setScalar(0.92 + 0.12 * Math.sin(elapsed * 5.2));
    },
    setNight(n: number) {
      warmLamp.emissiveIntensity = 0.25 + n * 2.2;
      navRed.emissiveIntensity = 0.7 + n * 1.6;
      navGreen.emissiveIntensity = 0.7 + n * 1.6;
    },
  };
}
