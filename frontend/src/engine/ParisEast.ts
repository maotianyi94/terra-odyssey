import * as T from 'three';
import { metres } from '../data/paris';
import { limestoneGLSL } from './PalaceStone';
import { Batch, paving, polygon, stone } from './ParisGeometry';
import { SEINE_WATER_Y } from './ParisSeine';

// Paris East Expansion: Île de la Cité, Pont Neuf, Sainte-Chapelle & Cathédrale Notre-Dame de Paris
// Stitches seamlessly onto the eastern edge of parisSeine.json (x = 440, north arm z = 132.8..242.1,
// south arm z = 279.5..333.5) and extends the sunken Seine (y = -6.2 m) around Île de la Cité
// past Notre-Dame de Paris (48.8530°N, 2.3499°E -> [1278.8, 476.4]) to x = 1750.

export const PONT_NEUF_POS = metres(48.85716, 2.34144); // [534.1, 257.4]
export const VERT_GALANT_POS = metres(48.85755, 2.3401); // [426.8, 251.2]
export const SAINTE_CHAPELLE_POS = metres(48.8554, 2.345); // [825, 362]
export const PARVIS_ND_POS = metres(48.8534, 2.3485); // [1165.8, 467.6]
export const NOTRE_DAME_POS = metres(48.85297, 2.3499); // [1278.8, 476.4]
export const NOTRE_DAME_YAW = -0.14; // West facade faces Parvis Notre-Dame & historic axis

// Sunken river polygons (start at x=442 so holes in base gravel plane never touch existing seineRing at x=440)
const NORTH_ARM_RING: number[] = [
  442, 133,
  610, 145,
  830, 198,
  1070, 268,
  1250, 326,
  1460, 412,
  1740, 540,
  1740, 665,
  1490, 560,
  1320, 405,
  1150, 355,
  920, 292,
  710, 242,
  535, 224,
  442, 241,
];

const SOUTH_ARM_RING: number[] = [
  442, 281,
  550, 314,
  740, 388,
  930, 456,
  1140, 514,
  1355, 558,
  1500, 580,
  1495, 650,
  1320, 622,
  1110, 578,
  895, 514,
  700, 444,
  525, 368,
  442, 333,
];

/** Holes to punch out of the base Paris gravel plane (y = -0.035) in LouvreAuthenticReplica.ts. */
export const EAST_SEINE_HOLES: number[][] = [NORTH_ARM_RING, SOUTH_ARM_RING];

/** Boat cruise waypoints extending east from Pont des Arts along the North Arm to Notre-Dame! */
export const EAST_BOAT_WAYPOINTS: number[] = [
  1410, 446,
  1260, 376,
  1085, 312,
  960, 274,
  835, 236,
  680, 204,
  534, 184,
  410, 186,
  305, 202,
];

// Bridge decks spanning the eastern sunken Seine arms (walkable at street level y = 0.08 m)
interface EastBridge {
  name: string;
  cx: number;
  cz: number;
  yaw: number;
  length: number;
  width: number;
  arches: number;
  pontNeuf?: boolean;
}

const EAST_BRIDGES: EastBridge[] = [
  // Pont Neuf North Arm (7 iconic semicircular stone arches + pier bastions)
  { name: 'Pont Neuf N', cx: 534, cz: 184, yaw: 1.46, length: 112, width: 21, arches: 7, pontNeuf: true },
  // Pont Neuf South Arm (5 stone arches)
  { name: 'Pont Neuf S', cx: 518, cz: 332, yaw: 1.42, length: 82, width: 21, arches: 5, pontNeuf: true },
  // Pont au Change (Right Bank -> Palais de Justice)
  { name: 'Pont au Change', cx: 835, cz: 236, yaw: 1.32, length: 108, width: 22, arches: 3 },
  // Pont Saint-Michel (Île de la Cité -> Left Bank)
  { name: 'Pont Saint-Michel', cx: 895, cz: 478, yaw: 1.3, length: 78, width: 20, arches: 3 },
  // Pont Notre-Dame (Right Bank -> Parvis)
  { name: 'Pont Notre-Dame', cx: 1085, cz: 312, yaw: 1.28, length: 112, width: 19, arches: 5 },
  // Petit Pont (Parvis Notre-Dame -> Left Bank / Shakespeare & Co)
  { name: 'Petit Pont', cx: 1142, cz: 544, yaw: 1.32, length: 74, width: 16, arches: 1 },
  // Pont au Double (South side of Notre-Dame -> Left Bank)
  { name: 'Pont au Double', cx: 1272, cz: 576, yaw: 1.36, length: 72, width: 15, arches: 1 },
];

const northArmTest = polygon([NORTH_ARM_RING]);
const southArmTest = polygon([SOUTH_ARM_RING]);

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

/** True when inside the sunken eastern Seine water arms (excluding walkable bridge decks). */
export function inEastSeine(x: number, z: number): boolean {
  if (x < 438 || x > 1750) return false;
  return northArmTest(x, z) || southArmTest(x, z);
}

/** Walkable ground elevation in the East Expansion (Parvis Notre-Dame, bridges, Île de la Cité). */
export function eastGroundAt(x: number, z: number): number {
  if (x < 430) return 0;
  if (onEastBridge(x, z)) return 0.1;
  // Parvis Notre-Dame stone plaza
  if (x >= 1060 && x <= 1228 && z >= 395 && z <= 530) return 0.08;
  // Île de la Cité terrace
  if (x >= 440 && x <= 1495 && z >= 230 && z <= 565 && !northArmTest(x, z) && !southArmTest(x, z)) {
    return 0.06;
  }
  return 0;
}

// Solid collision footprints in East Paris (Notre-Dame masonry, Sainte-Chapelle/Palais de Justice, river water if walking at street level)
export function parisEastBlocked(x: number, z: number, r = 0.46): boolean {
  if (x < 435) return false;
  // Prevent walking off quay walls into the sunken river (bridges stay open!)
  if (inEastSeine(x, z) && !onEastBridge(x, z)) return true;

  // Cathédrale Notre-Dame masonry body
  {
    const dx = x - NOTRE_DAME_POS[0];
    const dz = z - NOTRE_DAME_POS[1];
    if (Math.abs(dx) < 82 && Math.abs(dz) < 60) {
      const c = Math.cos(NOTRE_DAME_YAW);
      const s = Math.sin(NOTRE_DAME_YAW);
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      if (Math.abs(lx) < 62 + r && Math.abs(lz) < 23 + r) return true;
    }
  }
  // Palais de Justice / Sainte-Chapelle courtyard block on center of Île de la Cité
  if (x > 640 - r && x < 985 + r && z > 282 - r && z < 415 + r) return true;

  return false;
}

function makeRoseWindowTexture(): T.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const g = cv.getContext('2d')!;
  g.clearRect(0, 0, 256, 256);

  // Dark Gothic stone circular surround
  g.beginPath();
  g.arc(128, 128, 124, 0, Math.PI * 2);
  g.fillStyle = '#24201c';
  g.fill();

  // Jewel-toned concentric stained-glass rings (cobalt, ruby, gold, amethyst)
  const palette = ['#2449b8', '#c82b3a', '#e9b738', '#4085d6', '#7b35a8', '#e55c28'];
  const rings = [
    { r0: 14, r1: 42, petals: 12 },
    { r0: 46, r1: 82, petals: 24 },
    { r0: 86, r1: 116, petals: 24 },
  ];
  for (let ri = 0; ri < rings.length; ri++) {
    const { r0, r1, petals } = rings[ri];
    for (let i = 0; i < petals; i++) {
      const a0 = (i / petals) * Math.PI * 2;
      const a1 = ((i + 0.82) / petals) * Math.PI * 2;
      g.beginPath();
      g.arc(128, 128, r1, a0, a1);
      g.arc(128, 128, r0, a1, a0, true);
      g.closePath();
      g.fillStyle = palette[(i + ri * 2) % palette.length];
      g.fill();
    }
  }
  // Center golden Christ-in-Majesty medallion
  g.beginPath();
  g.arc(128, 128, 13, 0, Math.PI * 2);
  g.fillStyle = '#ffe388';
  g.fill();

  // Stone tracery mullions overlay
  g.strokeStyle = '#1f1b18';
  g.lineWidth = 3.5;
  for (const r of [14, 44, 84, 118]) {
    g.beginPath();
    g.arc(128, 128, r, 0, Math.PI * 2);
    g.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.beginPath();
    g.moveTo(128 + Math.cos(a) * 14, 128 + Math.sin(a) * 14);
    g.lineTo(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118);
    g.stroke();
  }

  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makePointZeroTexture(): T.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#c8bfb0';
  g.fillRect(0, 0, 256, 256);
  g.beginPath();
  g.arc(128, 128, 112, 0, Math.PI * 2);
  g.fillStyle = '#8b7346';
  g.fill();
  g.beginPath();
  g.arc(128, 128, 96, 0, Math.PI * 2);
  g.fillStyle = '#d3b05e';
  g.fill();
  // 8-point compass star
  g.fillStyle = '#5c4620';
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 78 : 26;
    const x = 128 + Math.cos(a) * r;
    const y = 128 + Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.fill();
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function gothicStoneMat(mineral: T.Texture, baseColor = '#dfd6c4') {
  const m = new T.MeshStandardMaterial({ color: baseColor, roughness: 0.87, metalness: 0.02 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: mineral };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vND; varying vec3 vNDN;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvND = (modelMatrix * vec4(position, 1.)).xyz;\nvNDN = normalize(mat3(modelMatrix) * objectNormal);'
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vND; varying vec3 vNDN;\n${limestoneGLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 an = abs(vNDN);
        vec2 uvSt = an.y > 0.5 ? vND.xz * 0.42 : (an.x > 0.5 ? vND.zy : vND.xy) * 0.72;
        vec3 st = limestone(uvSt, an.y > 0.5 ? 2.0 : vND.y, an.y > 0.5 ? 0.35 : 0.75);
        if (an.y > 0.5) {
          vec2 tile = smoothstep(0.03, 0.07, abs(fract(vND.xz * 0.32) - 0.5));
          st *= 0.92 + 0.08 * tile.x * tile.y;
        }
        float age = smoothstep(0.0, 28.0, vND.y) * 0.07;
        diffuseColor.rgb *= st * (1.0 - age);`
      );
  };
  m.customProgramCacheKey = () => 'nd-gothic-v2-' + baseColor;
  return m;
}

function wallRibbon(pts: number[], y0: number, y1: number, mat: T.Material): T.Mesh {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let run = 0;
  for (let i = 0; i < pts.length; i += 2) {
    const j = (i + 2) % pts.length;
    const ax = pts[i], az = pts[i + 1];
    const bx = pts[j], bz = pts[j + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.2) continue;
    const base = pos.length / 3;
    pos.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az);
    uv.push(run, y0, run + len, y0, run + len, y1, run, y1);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    run += len;
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new T.Mesh(g, mat);
  m.receiveShadow = true;
  return m;
}

export interface BuiltParisEast {
  group: T.Group;
  tick(elapsed: number): void;
  setNight(night: number): void;
}

export function buildParisEast(parent: T.Group, mineral: T.Texture): BuiltParisEast {
  const group = new T.Group();
  group.name = 'paris_east_notre_dame';

  const clock = { value: 0 };
  const nightU = { value: 0 };

  const gothic = gothicStoneMat(mineral, '#e0d7c5');
  const gothicWarm = gothicStoneMat(mineral, '#d4c8b2');
  const quayWallMat = gothicStoneMat(mineral, '#9c9584');
  quayWallMat.side = T.DoubleSide;
  const leadRoof = stone('#54606b', 0.56, 0.34);
  const copperSpire = stone('#4d7f70', 0.42, 0.54);
  const portalDark = stone('#4b4137', 0.88, 0.06);
  const oakDoor = stone('#68462c', 0.78, 0.08);
  const bronze = stone('#3b3a2e', 0.44, 0.68);
  const gold = new T.MeshStandardMaterial({
    color: '#e8c156',
    roughness: 0.24,
    metalness: 0.88,
    emissive: '#9a6d18',
    emissiveIntensity: 0.1,
  });
  const roseTex = makeRoseWindowTexture();
  const roseMat = new T.MeshStandardMaterial({
    map: roseTex,
    emissiveMap: roseTex,
    emissive: '#ffcf78',
    emissiveIntensity: 0.35,
    roughness: 0.28,
    metalness: 0.15,
    transparent: true,
    side: T.DoubleSide,
  });
  const warmGlass = new T.MeshStandardMaterial({
    color: '#343e4c',
    roughness: 0.26,
    metalness: 0.28,
    emissive: '#ffcb7a',
    emissiveIntensity: 0.08,
  });
  const lampGlobe = new T.MeshStandardMaterial({
    color: '#fff2d2',
    emissive: '#ffcf86',
    emissiveIntensity: 0.12,
    roughness: 0.3,
  });
  const iron = stone('#1f2822', 0.48, 0.55);

  // Flowing eastern Seine water (matches ParisSeine shader flow & tone, starts at x=434 to overlap cleanly)
  const eastWaterMat = new T.MeshStandardMaterial({ color: '#3b5853', roughness: 0.14, metalness: 0.18 });
  eastWaterMat.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: mineral };
    s.uniforms.uClock = clock;
    s.uniforms.uNight = nightU;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vER;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvER = (modelMatrix * vec4(position, 1.)).xz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vER; uniform float uClock; uniform float uNight;\n${limestoneGLSL}`)
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec2 flow = vec2(-0.94, 0.34);
        vec2 q = vER * .28 - flow * (uClock * 1.15);
        vec2 r = vER * 1.15 - flow * (uClock * 2.15);
        vec2 slope = vec2(mineral(q) - mineral(q + vec2(.55, 0.)), mineral(q) - mineral(q + vec2(0., .55))) * 1.1
                   + vec2(mineral(r) - mineral(r + vec2(.35, 0.)), mineral(r) - mineral(r + vec2(0., .35))) * .6;
        normal = normalize(normal + vec3(slope.x, 0., slope.y));`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float shimmer = smoothstep(0.25, 0.65, mineral(vER * 0.45 - vec2(-0.94, 0.34) * uClock * 1.6));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45, 0.58, 0.56), shimmer * 0.28);
        diffuseColor.rgb += vec3(0.24, 0.17, 0.07) * uNight * shimmer * 0.5;`
      );
  };
  eastWaterMat.customProgramCacheKey = () => 'seine-east-water-v1';

  // 1. Sunken Eastern Seine Channels & Ashlar Quay Walls
  const northWaterOverlap = [...NORTH_ARM_RING];
  northWaterOverlap[0] = 432;
  northWaterOverlap[northWaterOverlap.length - 2] = 432;
  const southWaterOverlap = [...SOUTH_ARM_RING];
  southWaterOverlap[0] = 432;
  southWaterOverlap[southWaterOverlap.length - 2] = 432;
  paving(group, [[northWaterOverlap], [southWaterOverlap]], eastWaterMat, SEINE_WATER_Y);

  // Ashlar stone quay walls lining both arms from river bed (-6.6 m) up to street level (+0.08 m)
  group.add(wallRibbon(NORTH_ARM_RING, SEINE_WATER_Y - 0.5, 0.08, quayWallMat));
  group.add(wallRibbon(SOUTH_ARM_RING, SEINE_WATER_Y - 0.5, 0.08, quayWallMat));

  // Stone parapet curbs along the eastern quays & Île de la Cité perimeter
  const parapetMat = gothicStoneMat(mineral, '#cec5b2');
  const buildParapet = (pts: number[]) => {
    const b = new Batch();
    for (let i = 0; i < pts.length; i += 2) {
      const j = (i + 2) % pts.length;
      const ax = pts[i], az = pts[i + 1];
      const bx = pts[j], bz = pts[j + 1];
      // Skip the west/east open water ends (x ≈ 442 or x ≈ 1740)
      if ((ax < 445 && bx < 445) || (ax > 1730 && bx > 1730)) continue;
      const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
      if (onEastBridge(mx, mz)) continue;
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 6) continue;
      const yaw = -Math.atan2(bz - az, bx - ax);
      b.box(parapetMat, mx, 0.52, mz, len, 0.92, 0.65, yaw);
    }
    b.finish(group, false);
  };
  buildParapet(NORTH_ARM_RING);
  buildParapet(SOUTH_ARM_RING);

  // 2. Eastern Bridges (Pont Neuf + 5 Île de la Cité bridges)
  {
    const b = new Batch();
    const deckMat = stone('#948c7e', 0.85);
    for (const br of EAST_BRIDGES) {
      const c = Math.cos(br.yaw);
      const s = Math.sin(br.yaw);
      // Slim road deck at y = +0.08 m (underside at -0.48 m for generous boat & standing-head clearance)
      b.box(deckMat, br.cx, -0.2, br.cz, br.length, 0.56, br.width, br.yaw);
      // Stone parapets flanking both sides of the bridge (Three.js Ry(yaw): local (lx,lz) -> (cx+lx*c+lz*s, cz-lx*s+lz*c))
      for (const side of [-1, 1]) {
        const lzOff = side * (br.width * 0.5 - 0.45);
        const px = br.cx + s * lzOff;
        const pz = br.cz + c * lzOff;
        b.box(gothicWarm, px, 0.62, pz, br.length, 1.05, 0.72, br.yaw);
      }
      // Masonry piers descending into the Seine (-6.6..-0.35 m) + semicircular Pont Neuf balcony bastions!
      const span = br.length / br.arches;
      for (let i = 1; i < br.arches; i++) {
        const u = -br.length * 0.5 + i * span;
        const px = br.cx + c * u;
        const pz = br.cz - s * u;
        b.box(quayWallMat, px, (SEINE_WATER_Y - 0.4) * 0.5, pz, 2.4, Math.abs(SEINE_WATER_Y) + 0.6, br.width + 1.4, br.yaw);
        if (br.pontNeuf) {
          // Iconic Pont Neuf semicircular turret bastions + classic twin globe streetlamps!
          for (const side of [-1, 1]) {
            const lzOff = side * (br.width * 0.5 + 1.05);
            const bx = px + s * lzOff;
            const bz = pz + c * lzOff;
            b.place(new T.CylinderGeometry(1.9, 2.0, Math.abs(SEINE_WATER_Y) + 1.5, 10), gothicWarm, bx, (SEINE_WATER_Y + 1.1) * 0.5, bz, 1, 1, 1);
            b.column(iron, bx, 2.5, bz, 0.14, 3.2);
            b.place(new T.SphereGeometry(0.28, 8, 6), lampGlobe, bx, 4.25, bz, 1, 1.1, 1);
          }
        }
      }
      // Graceful shallow segmental arch rings beneath deck (leaving clear navigable channel for Bateau-Mouche!)
      const clearSpan = Math.max(8, span - 2.4);
      const half = clearSpan * 0.5;
      const archCrown = -0.24;
      const archSpring = SEINE_WATER_Y + 3.2; // -3.00 m
      const rise = Math.max(1.2, archCrown - archSpring);
      const R = (half * half + rise * rise) / (2 * rise);
      const cy = archCrown - R;
      const ang = Math.atan2(archSpring - cy, half);
      const arc = Math.max(0.2, Math.PI - 2 * ang);
      const archGeo = new T.TorusGeometry(R, 0.28, 6, 16, arc);
      const bridgeArchGroup = new T.Group();
      bridgeArchGroup.position.set(br.cx, 0, br.cz);
      bridgeArchGroup.rotation.y = br.yaw;
      for (let i = 0; i < br.arches; i++) {
        const u = -br.length * 0.5 + (i + 0.5) * span;
        for (const side of [-1, 1]) {
          const m = new T.Mesh(archGeo, gothicWarm);
          m.position.set(u, cy, side * (br.width * 0.46));
          m.rotation.z = ang;
          bridgeArchGroup.add(m);
        }
      }
      group.add(bridgeArchGroup);
    }
    b.finish(group, true);
  }

  // 3. Square du Vert-Galant & Henri IV Equestrian Statue (Western Prow of Île de la Cité)
  {
    const b = new Batch();
    // Verdant tip terrace + bronze equestrian statue of King Henri IV overlooking Pont Neuf
    const hx = PONT_NEUF_POS[0] - 24;
    const hz = PONT_NEUF_POS[1] + 2;
    b.box(gothicWarm, hx, 2.4, hz, 5.2, 4.8, 3.2);
    b.box(bronze, hx, 6.2, hz, 3.4, 2.2, 1.3); // horse body
    b.column(bronze, hx + 0.3, 8.2, hz, 0.85, 2.2); // King Henri IV rider
    b.column(bronze, hx - 1.3, 7.6, hz, 0.65, 1.5); // horse neck/head
    // Weeping willow / plane-tree canopy cluster at Square du Vert-Galant prow
    const canopyMat = stone('#5d7b3a', 0.86);
    const trunkMat = stone('#544332', 0.9);
    for (const [tx, tz, sc] of [
      [428, 252, 1.0],
      [452, 246, 1.15],
      [458, 268, 1.05],
      [482, 256, 1.2],
    ]) {
      b.column(trunkMat, tx, 2.6 * sc, tz, 0.55 * sc, 5.2 * sc);
      b.place(new T.DodecahedronGeometry(4.8 * sc, 1), canopyMat, tx, 6.8 * sc, tz, 1.1, 0.82, 1.1);
    }
    b.finish(group, true);
  }

  // 4. Palais de Justice, Conciergerie Towers & Sainte-Chapelle Golden-Green Gothic Spire
  {
    const b = new Batch();
    const [sx, sz] = SAINTE_CHAPELLE_POS;
    // Palais de Justice courtyard complex (x=655..975, z=290..405)
    b.box(gothicWarm, 815, 10.5, 348, 310, 21, 105);
    b.box(leadRoof, 815, 23.0, 348, 304, 4.5, 98);
    // Conciergerie medieval conical-roofed riverside towers facing North Arm (Pont au Change)
    for (const tx of [745, 782, 818, 922]) {
      b.place(new T.CylinderGeometry(5.6, 5.9, 25, 12), gothic, tx, 12.5, 290, 1, 1, 1);
      b.place(new T.ConeGeometry(6.2, 13.5, 12), leadRoof, tx, 31.6, 290, 1, 1, 1);
      b.column(gold, tx, 39.2, 290, 0.25, 2.0);
    }
    // Iconic soaring 75 m Gothic Spire of Sainte-Chapelle!
    b.box(gothic, sx, 16, sz, 36, 32, 17);
    b.place(new T.ConeGeometry(10.5, 12, 4), leadRoof, sx, 36.5, sz, 1.7, 1, 0.8);
    b.place(new T.CylinderGeometry(2.6, 3.2, 10, 8), copperSpire, sx, 43.0, sz, 1, 1, 1);
    b.place(new T.ConeGeometry(2.8, 25, 8), copperSpire, sx, 60.5, sz, 1, 1, 1);
    b.column(gold, sx, 74.5, sz, 0.28, 3.6);
    b.finish(group, true);
  }

  // 5. Parvis Notre-Dame Stone Plaza + Point Zéro Compass Medallion
  {
    const parvisGeo = new T.PlaneGeometry(162, 126);
    parvisGeo.rotateX(-Math.PI / 2);
    const parvisMat = gothicStoneMat(mineral, '#d7cebc');
    const parvis = new T.Mesh(parvisGeo, parvisMat);
    parvis.position.set(PARVIS_ND_POS[0] - 12, 0.08, PARVIS_ND_POS[1] - 4);
    parvis.receiveShadow = true;
    group.add(parvis);

    // Point Zéro des routes de France (exact historical bronze star in front of Notre-Dame)
    const pzGeo = new T.CircleGeometry(1.45, 24);
    pzGeo.rotateX(-Math.PI / 2);
    const pzMesh = new T.Mesh(
      pzGeo,
      new T.MeshStandardMaterial({ map: makePointZeroTexture(), roughness: 0.4, metalness: 0.55 })
    );
    pzMesh.position.set(NOTRE_DAME_POS[0] - 78, 0.095, NOTRE_DAME_POS[1] - 10);
    group.add(pzMesh);

    // Classic Parvis streetlamps & framing Parisian trees
    const b = new Batch();
    for (const [lx, lz] of [
      [1095, 412], [1135, 416], [1175, 420],
      [1095, 518], [1135, 520], [1175, 522],
    ]) {
      b.column(iron, lx, 2.2, lz, 0.14, 4.4);
      b.place(new T.SphereGeometry(0.28, 8, 6), lampGlobe, lx, 4.55, lz, 1, 1.15, 1);
    }
    b.finish(group, true);
  }

  // 6. CATHÉDRALE NOTRE-DAME DE PARIS (128 m × 48 m × 69 m Twin Towers + 96 m Flèche!)
  {
    const nd = new T.Group();
    nd.position.set(NOTRE_DAME_POS[0], 0, NOTRE_DAME_POS[1]);
    nd.rotation.y = NOTRE_DAME_YAW;
    const b = new Batch();

    // Local axes: -X faces West (Parvis Notre-Dame), +X is East Choir/Apse, ±Z are North/South flanks.
    const wx = -52; // West Facade centerline

    // --- A. Iconic West Facade (41 m wide, 69 m tall twin towers!) ---
    // Lower portal block (y = 0..20 m)
    b.box(gothic, wx + 4, 10, 0, 14, 20, 41);
    // 4 heavy vertical Gothic buttress piers dividing the facade into 3 monumental bays
    for (const bz of [-19.6, -7.2, 7.2, 19.6]) {
      b.box(gothic, wx - 4.2, 22, bz, 4.6, 44, 3.2);
      b.box(gothicWarm, wx - 5.2, 11, bz, 2.2, 22, 2.2);
    }
    // Three deeply recessed pointed Gothic Portals (Last Judgment center, Virgin north, St. Anne south)
    for (const [pz, pw, ph] of [
      [0, 8.6, 12.6],
      [-13.4, 7.2, 11.0],
      [13.4, 7.2, 11.0],
    ]) {
      // Stepped Gothic stone archivolt jambs (3 recessed tiers + pointed stone tympanum)
      b.box(gothicWarm, wx - 3.2, ph * 0.5, pz, 3.6, ph, pw + 3.2);
      b.box(gothic, wx - 4.0, ph * 0.48, pz, 2.4, ph * 0.96, pw + 1.8);
      b.box(portalDark, wx - 4.5, ph * 0.44, pz, 1.6, ph * 0.86, pw);
      // Warm carved oak double cathedral doors + central trumeau stone pillar + wrought-iron strap bars
      const doorH = ph * 0.56;
      b.box(oakDoor, wx - 5.1, doorH * 0.5, pz, 0.6, doorH, pw * 0.78);
      b.column(gothic, wx - 5.4, doorH * 0.5, pz, 0.42, doorH);
      for (const hy of [1.4, 3.0, 4.6]) {
        b.box(iron, wx - 5.45, hy, pz, 0.14, 0.18, pw * 0.72);
      }
      // Sculpted limestone tympanum arch & warm recessed lantern above doorway
      b.box(gothic, wx - 5.1, doorH + 0.45, pz, 0.85, 0.8, pw * 0.84);
      const tymp = new T.CylinderGeometry(pw * 0.44, pw * 0.44, 1.0, 12, 1, false, 0, Math.PI);
      tymp.rotateZ(Math.PI / 2);
      b.place(tymp, gothicWarm, wx - 4.9, doorH + 0.85, pz, 1, 1.1, 1);
      // Pointed gable pediment crowning each portal
      const gab = new T.ConeGeometry(pw * 0.62, 5.2, 4);
      gab.rotateY(Math.PI / 4);
      b.place(gab, gothic, wx - 4.4, ph + 2.2, pz, 0.28, 1, 1.04);
    }

    // Gallery of Kings (Galerie des Rois, y = 20..25 m): 28 sculpted niches across the facade
    b.box(gothicWarm, wx - 3.6, 22.5, 0, 3.4, 5.2, 41.4);
    for (let i = -13; i <= 13; i++) {
      b.column(gothic, wx - 5.4, 22.5, i * 1.44, 0.32, 4.2);
    }

    // Rose Window Tier (y = 25..40 m) + Iconic 9.6 m WEST ROSE WINDOW!
    b.box(gothic, wx + 4, 32.5, 0, 14, 15, 41);
    const westRose = new T.Mesh(new T.CircleGeometry(5.4, 28), roseMat);
    westRose.position.set(wx - 4.9, 32.6, 0);
    westRose.rotation.y = -Math.PI / 2;
    nd.add(westRose);
    // Flanking twin pointed lancet windows under the towers
    for (const tz of [-13.4, 13.4]) {
      b.box(portalDark, wx - 3.8, 32.4, tz - 2.1, 1.4, 9.8, 2.8);
      b.box(portalDark, wx - 3.8, 32.4, tz + 2.1, 1.4, 9.8, 2.8);
    }

    // Open Tracery Grand Gallery of Chimeras (y = 40..46.5 m)
    b.box(gothicWarm, wx + 2, 43.2, 0, 12, 6.2, 41.2);
    for (let i = -12; i <= 12; i++) {
      b.column(gothic, wx - 4.5, 43.2, i * 1.58, 0.34, 5.6);
    }
    b.box(gothic, wx - 3.6, 46.6, 0, 4.2, 1.3, 42.0);

    // TWIN 69-METRE FLAT-TOPPED GOTHIC BELFRY TOWERS (y = 46.5..69.0 m)
    for (const tz of [-13.4, 13.4]) {
      b.box(gothic, wx + 2.5, 57.8, tz, 13.5, 22.5, 14.2);
      // Corner octagonal buttress pilasters
      for (const bx of [-6.8, 6.8]) {
        for (const bz of [-7.0, 7.0]) {
          b.box(gothicWarm, wx + 2.5 + bx, 57.8, tz + bz, 2.4, 23.0, 2.4);
        }
      }
      // Tall twin louvered belfry lancets on all 4 sides of each tower
      for (const lo of [-2.4, 2.4]) {
        b.box(portalDark, wx - 4.3, 57.2, tz + lo, 1.0, 13.5, 2.6);
        b.box(portalDark, wx + 9.4, 57.2, tz + lo, 1.0, 13.5, 2.6);
        b.box(portalDark, wx + 2.5 + lo, 57.2, tz + (tz > 0 ? 7.2 : -7.2), 2.6, 13.5, 1.0);
      }
      // Crown balustrade parapet at 69 m
      b.box(gothicWarm, wx + 2.5, 69.2, tz, 14.8, 1.8, 15.4);
    }

    // --- B. Nave, Transepts, Apse & Steep Lead Roof (x = -44 .. +60 m) ---
    // Lower side aisles (y = 0..17 m)
    b.box(gothicWarm, 4, 8.5, 0, 96, 17, 36);
    // Clerestory high nave (y = 17..33 m)
    b.box(gothic, 4, 25, 0, 94, 16, 18.5);
    // Semicircular Eastern Apse / Chevet (x = +50..+64 m)
    b.place(new T.CylinderGeometry(18, 18.4, 17, 16, 1, false, 0, Math.PI), gothicWarm, 52, 8.5, 0, 1, 1, 1);
    b.place(new T.CylinderGeometry(9.4, 9.6, 16, 16, 1, false, 0, Math.PI), gothic, 51, 25, 0, 1, 1, 1);

    // Steep Gothic Lead Roof crowning nave & choir (y = 33..43.5 m)
    const roofShape = new T.Shape();
    roofShape.moveTo(-9.6, 0);
    roofShape.lineTo(9.6, 0);
    roofShape.lineTo(0, 11.2);
    roofShape.closePath();
    const roofGeo = new T.ExtrudeGeometry(roofShape, { depth: 98, bevelEnabled: false });
    roofGeo.rotateY(Math.PI / 2);
    const roofMesh = new T.Mesh(roofGeo, leadRoof);
    roofMesh.position.set(-45, 32.8, 0);
    roofMesh.castShadow = true;
    nd.add(roofMesh);
    // Apse conical lead cap
    b.place(new T.ConeGeometry(9.8, 11.2, 16), leadRoof, 51, 38.4, 0, 1, 1, 1);

    // --- C. North & South Transepts with Giant 13 m Rose Windows ---
    const trX = 6;
    b.box(gothic, trX, 18.5, 0, 19, 37, 50);
    const trRoof = new T.ExtrudeGeometry(roofShape, { depth: 50, bevelEnabled: false });
    const trMesh = new T.Mesh(trRoof, leadRoof);
    trMesh.position.set(trX, 32.8, -25);
    nd.add(trMesh);
    for (const side of [-1, 1]) {
      // Pointed gable + pinnacles flanking transept facades
      const gbl = new T.ConeGeometry(10.5, 11.5, 4);
      gbl.rotateY(Math.PI / 4);
      b.place(gbl, gothic, trX, 42.5, side * 24.5, 1.0, 1, 0.25);
      for (const px of [-9.2, 9.2]) {
        b.box(gothicWarm, trX + px, 23, side * 25.0, 2.2, 46, 2.2);
        b.place(new T.ConeGeometry(1.4, 6.5, 6), gothic, trX + px, 49.0, side * 25.0, 1, 1, 1);
      }
      // Monumental North & South Stained-Glass Rose Windows!
      const sideRose = new T.Mesh(new T.CircleGeometry(6.2, 28), roseMat);
      sideRose.position.set(trX, 24.5, side * 25.3);
      if (side < 0) sideRose.rotation.y = Math.PI;
      nd.add(sideRose);
    }

    // --- D. 24 Iconic Gothic Flying Buttresses (飞扶壁) & Outer Pinnacles ---
    const buttressXs = [-34, -26, -18, -10, 22, 30, 38, 46];
    for (const bx of buttressXs) {
      for (const side of [-1, 1]) {
        // Outer freestanding masonry pier + pinnacle spire
        b.box(gothic, bx, 13.5, side * 21.8, 2.1, 27, 3.2);
        b.place(new T.ConeGeometry(1.35, 6.8, 6), gothic, bx, 30.2, side * 21.8, 1, 1, 1);
        // Double-tier sweeping flying arch flyer beams spanning pier -> high clerestory wall
        const lowerFlyer = new T.Mesh(new T.BoxGeometry(1.1, 1.4, 13.5), gothicWarm);
        lowerFlyer.position.set(bx, 18.8, side * 15.2);
        lowerFlyer.rotation.x = side * 0.42;
        nd.add(lowerFlyer);
        const upperFlyer = new T.Mesh(new T.BoxGeometry(1.0, 1.3, 13.8), gothic);
        upperFlyer.position.set(bx, 25.8, side * 15.2);
        upperFlyer.rotation.x = side * 0.48;
        nd.add(upperFlyer);
        // Clerestory stained-glass lancet window between buttresses
        b.box(warmGlass, bx + 4, 24.5, side * 9.4, 3.2, 9.2, 0.5);
      }
    }
    // Radiating Chevet apse flying buttresses around the eastern curve!
    for (let i = -3; i <= 3; i++) {
      const a = (i / 4) * Math.PI * 0.85;
      const ox = 51 + Math.cos(a) * 21.5;
      const oz = Math.sin(a) * 21.5;
      b.box(gothic, ox, 13.5, oz, 2.1, 27, 2.1, -a);
      b.place(new T.ConeGeometry(1.25, 6.2, 6), gothic, ox, 29.8, oz, 1, 1, 1);
      const apseFlyer = new T.Mesh(new T.BoxGeometry(12.5, 1.25, 1.0), gothic);
      apseFlyer.position.set(51 + Math.cos(a) * 15.0, 25.4, Math.sin(a) * 15.0);
      apseFlyer.rotation.y = -a;
      apseFlyer.rotation.z = -0.45;
      nd.add(apseFlyer);
    }

    // --- E. SOARING 96-METRE VIOLLET-LE-DUC FLÈCHE (CROSSING SPIRE)! ---
    b.place(new T.CylinderGeometry(3.8, 4.4, 8, 8), copperSpire, trX, 46.5, 0, 1, 1, 1);
    b.place(new T.CylinderGeometry(2.8, 3.6, 11, 8), copperSpire, trX, 55.5, 0, 1, 1, 1);
    b.place(new T.ConeGeometry(3.0, 32, 8), copperSpire, trX, 76.5, 0, 1, 1, 1);
    // Golden rooster & cross finial crowning 96 m!
    b.column(gold, trX, 94.2, 0, 0.28, 4.2);
    b.box(gold, trX, 95.0, 0, 1.6, 0.28, 0.28);

    b.finish(nd, true);
    group.add(nd);
  }

  // 7. Right Bank & Left Bank Parisian Haussmann Framing Facades, Bouquinistes, Café Terrace, Trees & Parvis Life!
  const haussFacadeMat = new T.MeshStandardMaterial({ color: '#e4dccb', roughness: 0.85, metalness: 0.02 });
  haussFacadeMat.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: mineral };
    s.uniforms.uNight = nightU;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHF; varying vec3 vHFN;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvHF = (modelMatrix * vec4(position, 1.)).xyz;\nvHFN = normalize(mat3(modelMatrix) * objectNormal);'
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uNight; varying vec3 vHF; varying vec3 vHFN;\n${limestoneGLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 an = abs(vHFN);
        float wall = 1.0 - step(0.6, an.y);
        float u = an.x > 0.5 ? vHF.z : vHF.x;
        float y = vHF.y;
        float plot = floor(u / 18.0);
        float tint = 0.94 + 0.1 * fract(sin(plot * 41.7) * 1831.3);
        vec3 st = limestone(vec2(u * 0.8, y), y, 0.55) * tint;
        // 5 floors of Parisian Haussmann French windows + ground shopfront arcades + 2F/5F balcony lines
        float bay = fract(u / 3.2);
        float flr = fract((y - 3.6) / 3.1);
        float inWin = wall * step(3.9, y) * step(y, 19.4)
                    * step(0.24, bay) * step(bay, 0.76) * step(0.18, flr) * step(flr, 0.82);
        float shop = wall * step(y, 3.4) * step(0.14, bay) * step(bay, 0.86) * step(0.15, y);
        float balcony = wall * (smoothstep(0.22, 0.0, abs(y - 6.7)) + smoothstep(0.22, 0.0, abs(y - 16.0)));
        vec3 winCol = vec3(0.16, 0.2, 0.25);
        diffuseColor.rgb *= st;
        diffuseColor.rgb = mix(diffuseColor.rgb, winCol, max(inWin, shop * 0.85));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.14, 0.16, 0.15), balcony * 0.75);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (uNight > 0.05) {
          vec3 an2 = abs(vHFN);
          float wall2 = 1.0 - step(0.6, an2.y);
          float u2 = an2.x > 0.5 ? vHF.z : vHF.x;
          float y2 = vHF.y;
          float bay2 = fract(u2 / 3.2);
          float flr2 = fract((y2 - 3.6) / 3.1);
          float wMask = wall2 * step(3.9, y2) * step(y2, 19.4)
                      * step(0.26, bay2) * step(bay2, 0.74) * step(0.2, flr2) * step(flr2, 0.8);
          float seed = fract(sin(dot(vec2(floor(u2 / 3.2), floor(y2 / 3.1)), vec2(12.9, 78.2))) * 43758.5);
          float lit = step(0.55, seed) * wMask + wall2 * step(y2, 3.3) * step(0.16, bay2) * step(bay2, 0.84) * 0.6;
          totalEmissiveRadiance += vec3(1.0, 0.78, 0.44) * lit * uNight * 0.85;
        }`
      );
  };
  haussFacadeMat.customProgramCacheKey = () => 'east-paris-haussmann-v1';

  {
    const b = new Batch();
    const haussRoof = stone('#4d5a66', 0.58, 0.28);
    const stallGreen = stone('#214534', 0.56, 0.25);
    const wood = stone('#6b4a2f', 0.74);
    const awningRed = stone('#7f2222', 0.76);
    const marbleTop = stone('#eee8dc', 0.32, 0.05);
    const treeTrunk = stone('#544332', 0.9);
    const treeLeaves = ['#5c7835', '#958032', '#b06429', '#4c6c31'].map((c) => stone(c, 0.86));

    // Right Bank quay frontage (Quai de la Mégisserie / Hôtel de Ville) with full Haussmann windows
    const rightBlocks: [number, number, number, number, number][] = [
      [570, 96, 155, 20, 34],
      [785, 134, 180, 21, 36],
      [1040, 206, 205, 22, 38],
      [1310, 286, 190, 21, 36],
    ];
    for (const [bx, bz, bw, bh, bd] of rightBlocks) {
      b.box(haussFacadeMat, bx, bh * 0.5, bz, bw, bh, bd, -0.26);
      b.box(haussRoof, bx, bh + 2.2, bz, bw - 3, 4.4, bd - 3, -0.26);
    }
    // Left Bank Latin Quarter frontage (Quai des Grands-Augustins / Shakespeare & Co)
    const leftBlocks: [number, number, number, number, number][] = [
      [560, 428, 150, 19, 34],
      [790, 520, 185, 20, 36],
      [1055, 616, 195, 19, 36],
      [1325, 668, 190, 19, 36],
    ];
    for (const [bx, bz, bw, bh, bd] of leftBlocks) {
      b.box(haussFacadeMat, bx, bh * 0.5, bz, bw, bh, bd, -0.26);
      b.box(haussRoof, bx, bh + 2.1, bz, bw - 3, 4.2, bd - 3, -0.26);
    }
    // Parvis Notre-Dame flanking lush multi-lobe plane trees, benches & cozy bistro café terrace!
    const parvisLobe = new T.IcosahedronGeometry(2.15, 0);
    const parvisTrees: [number, number, number][] = [
      [1082, 410, 1.05], [1106, 412, 0.95], [1132, 414, 1.1], [1158, 416, 1.0], [1184, 418, 1.08],
      [1082, 522, 1.0], [1112, 524, 1.12], [1142, 526, 0.96], [1172, 528, 1.05],
      [1342, 434, 1.15], [1365, 455, 1.05], [1362, 502, 1.1], // Square Jean XXIII garden behind apse!
    ];
    parvisTrees.forEach(([tx, tz, sc], i) => {
      b.column(treeTrunk, tx, 2.6 * sc, tz, 0.42 * sc, 5.2 * sc);
      const m1 = treeLeaves[i % treeLeaves.length];
      const m2 = treeLeaves[(i + 1) % treeLeaves.length];
      b.place(parvisLobe, m1, tx, 7.3 * sc, tz, 1.3 * sc, 1.1 * sc, 1.3 * sc);
      b.place(parvisLobe, m2, tx + 1.6 * sc, 6.3 * sc, tz + 1.0 * sc, 1.0 * sc, 0.9 * sc, 1.0 * sc);
      b.place(parvisLobe, m1, tx - 1.5 * sc, 6.5 * sc, tz - 1.1 * sc, 1.02 * sc, 0.9 * sc, 1.02 * sc);
      b.place(parvisLobe, m2, tx + 0.3 * sc, 8.4 * sc, tz - 0.5 * sc, 0.92 * sc, 0.8 * sc, 0.92 * sc);
    });
    // Park benches & Parvis bistro café terrace facing Notre-Dame West Facade
    for (const [bx, bz] of [[1102, 424], [1146, 426], [1104, 512], [1148, 514]]) {
      b.box(wood, bx, 0.54, bz, 2.0, 0.08, 0.48);
      b.box(wood, bx, 0.86, bz + (bz < 470 ? -0.2 : 0.2), 2.0, 0.44, 0.06);
      b.box(iron, bx - 0.8, 0.3, bz, 0.08, 0.46, 0.5);
      b.box(iron, bx + 0.8, 0.3, bz, 0.08, 0.46, 0.5);
    }
    // Cozy outdoor café terrace tables along Parvis north promenade
    for (let ci = 0; ci < 5; ci++) {
      const cx = 1112 + ci * 4.2;
      const cz = 432;
      b.column(iron, cx, 0.44, cz, 0.05, 0.72);
      b.column(marbleTop, cx, 0.82, cz, 0.38, 0.05);
      b.box(awningRed, cx - 0.55, 0.52, cz, 0.38, 0.05, 0.38);
      b.box(awningRed, cx + 0.55, 0.52, cz, 0.38, 0.05, 0.38);
    }
    // Iconic dark-green Bouquinistes bookstalls along Left Bank Quai Saint-Michel / Montebello!
    for (let i = 0; i < 18; i++) {
      const t = i / 17;
      const sx = 570 + t * 760;
      const sz = 390 + t * 238;
      if (onEastBridge(sx, sz)) continue;
      b.box(stallGreen, sx, 1.05, sz, 2.2, 0.9, 0.72, -0.28);
    }
    b.finish(group, true);
  }

  // 8. Living Parvis Notre-Dame: Strolling Pedestrians & Fluttering Parisian Pigeons!
  const walkerColors = ['#2d3a4b', '#6d3430', '#384f3d', '#494258', '#8a6b48', '#2a2a2e'];
  const walkers: { x0: number; z0: number; x1: number; z1: number; speed: number; phase: number; body: T.Group }[] = [];
  const headGeo = new T.SphereGeometry(0.14, 7, 6);
  const torsoGeo = new T.BoxGeometry(0.36, 0.62, 0.2);
  const legGeo = new T.BoxGeometry(0.12, 0.72, 0.14);
  const skinMat = stone('#e8c7ad', 0.8);
  const pantsMat = stone('#242830', 0.85);
  for (let i = 0; i < 14; i++) {
    const g = new T.Group();
    const coat = stone(walkerColors[i % walkerColors.length], 0.8);
    const torso = new T.Mesh(torsoGeo, coat);
    torso.position.y = 1.08;
    const head = new T.Mesh(headGeo, skinMat);
    head.position.y = 1.56;
    const legL = new T.Mesh(legGeo, pantsMat);
    legL.position.set(-0.09, 0.4, 0);
    const legR = new T.Mesh(legGeo, pantsMat);
    legR.position.set(0.09, 0.4, 0);
    g.add(torso, head, legL, legR);
    group.add(g);
    const laneZ = 438 + (i % 7) * 10.5;
    walkers.push({
      x0: 1096 + (i % 3) * 12,
      z0: laneZ,
      x1: 1204 - (i % 4) * 8,
      z1: laneZ + ((i % 2) * 2 - 1) * 14,
      speed: 0.045 + (i % 5) * 0.009,
      phase: (i * 0.37) % 1,
      body: g,
    });
  }

  // Fluttering & pecking Parisian pigeons around Point Zéro on Parvis Notre-Dame!
  const pigeonGeo = new T.ConeGeometry(0.11, 0.32, 5);
  pigeonGeo.rotateX(Math.PI / 2);
  const pigeonMat = stone('#7d8790', 0.78);
  const pigeonCount = 14;
  const pigeonInst = new T.InstancedMesh(pigeonGeo, pigeonMat, pigeonCount);
  group.add(pigeonInst);
  const pObj = new T.Object3D();

  parent.add(group);

  return {
    group,
    tick(elapsed: number) {
      clock.value = elapsed;
      // Animate strolling Parvis visitors
      for (const w of walkers) {
        const u = (elapsed * w.speed + w.phase) % 2;
        const t = u <= 1 ? u : 2 - u;
        const x = w.x0 + (w.x1 - w.x0) * t;
        const z = w.z0 + (w.z1 - w.z0) * t;
        w.body.position.set(x, 0.08, z);
        const dir = u <= 1 ? 1 : -1;
        w.body.rotation.y = Math.atan2((w.x1 - w.x0) * dir, (w.z1 - w.z0) * dir);
        const stride = Math.sin(elapsed * 6.5 + w.phase * 12) * 0.36;
        w.body.children[2].rotation.x = stride;
        w.body.children[3].rotation.x = -stride;
      }
      // Animate pigeons (some pecking near Point Zéro, 4 circling gently overhead!)
      const pzx = NOTRE_DAME_POS[0] - 78;
      const pzz = NOTRE_DAME_POS[1] - 10;
      for (let i = 0; i < pigeonCount; i++) {
        if (i < 10) {
          const a = i * 0.628 + elapsed * (0.18 + (i % 3) * 0.06);
          const rad = 3.2 + (i % 4) * 2.4;
          pObj.position.set(pzx + Math.cos(a) * rad, 0.22 + Math.abs(Math.sin(elapsed * 5 + i)) * 0.04, pzz + Math.sin(a) * rad);
          pObj.rotation.set(Math.sin(elapsed * 4 + i * 2) * 0.28, -a, 0);
        } else {
          const a = elapsed * 0.72 + i * 1.57;
          const rad = 12 + (i - 10) * 3.5;
          pObj.position.set(pzx + Math.cos(a) * rad, 5.2 + Math.sin(elapsed * 2.1 + i) * 1.4, pzz + Math.sin(a) * rad);
          pObj.rotation.set(0, -a, Math.sin(elapsed * 14 + i) * 0.35);
        }
        pObj.scale.setScalar(1);
        pObj.updateMatrix();
        pigeonInst.setMatrixAt(i, pObj.matrix);
      }
      pigeonInst.instanceMatrix.needsUpdate = true;
    },
    setNight(night: number) {
      const n = Math.max(0, Math.min(1, night));
      nightU.value = n;
      roseMat.emissiveIntensity = 0.32 + n * 1.45;
      warmGlass.emissiveIntensity = 0.08 + n * 0.9;
      lampGlobe.emissiveIntensity = 0.12 + n * 2.4;
      gold.emissiveIntensity = 0.1 + n * 0.55;
    },
  };
}
