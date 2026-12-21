import * as T from 'three';
import seine from '../data/parisSeine.json';
import { limestoneGLSL } from './PalaceStone';
import { Batch, paving, polygon, stone } from './ParisGeometry';

// The Seine between Pont des Arts and Pont d'Iéna (scripts/paris_seine.py):
//   - water sunk 6.2 m below the street, lower quays (bas-ports) at −4.4 m, ashlar quay walls
//     and a stone parapet along the street edge, interrupted at the bridges;
//   - bridges with masonry arches (Concorde, Royal, Iéna…), iron arches (Pont des Arts),
//     single steel spans (Senghor, Alma) and Pont Alexandre III with its gilded pylons;
//   - moored péniches along the quays and the tour boat running Pont des Arts ↔ Iéna.

type Poly = number[][];
const S = seine as {
  waterY: number;
  quayY: number;
  water: Poly[];
  quay: Poly[];
  outerWalls: number[][];
  innerWalls: number[][];
  parapets: number[][];
  bridges: { c: [number, number]; yaw: number; L: number; W: number; t0: number; t1: number; style: string; n: number }[];
  landings: [number, number][];
  path: number[];
};
export const SEINE_WATER_Y = S.waterY;
export const SEINE_QUAY_Y = S.quayY;

const riverTests = [...S.water, ...S.quay].map((p) => polygon(p));
const waterTests = S.water.map((p) => polygon(p));
/** Inside the river bed (water or lower quay), below street level. */
export const inSeine = (x: number, z: number) => riverTests.some((t) => t(x, z));

// ---------------------------------------------------------------- boat route
// Extend cruise eastward from Pont des Arts along the North Arm past Pont Neuf to Notre-Dame de Paris!
// Aligned dead-center through the central arches of Pont Neuf N (534, 184), Pont au Change (835, 236), and Pont Notre-Dame (1085, 312).
const EAST_CRUISE_PATH = [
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
const FULL_PATH = [...EAST_CRUISE_PATH, ...S.path];
const px: number[] = [], pz: number[] = [], cum: number[] = [0];
for (let i = 0; i < FULL_PATH.length; i += 2) {
  px.push(FULL_PATH[i]);
  pz.push(FULL_PATH[i + 1]);
  if (i) cum.push(cum[cum.length - 1] + Math.hypot(px[px.length - 1] - px[px.length - 2], pz[pz.length - 1] - pz[pz.length - 2]));
}
const ROUTE = cum[cum.length - 1];
const SPEED = 5.4, DWELL = 22;
function along(s: number) {
  s = Math.min(ROUTE, Math.max(0, s));
  let i = 1;
  while (i < cum.length - 1 && cum[i] < s) i++;
  const l = cum[i] - cum[i - 1] || 1, t = (s - cum[i - 1]) / l;
  // Look ahead a little so the hull turns smoothly into each bend.
  const j = Math.min(cum.length - 1, i + 1);
  const dx = (px[i] - px[i - 1]) * (1 - t) + (px[j] - px[i]) * t;
  const dz = (pz[i] - pz[i - 1]) * (1 - t) + (pz[j] - pz[i]) * t;
  return { x: px[i - 1] + (px[i] - px[i - 1]) * t, z: pz[i - 1] + (pz[i] - pz[i - 1]) * t, dx, dz };
}
/** Tour boat pose: out along the route, U-turn, back, U-turn. Pure function of time. */
export function seineBoatTransform(time: number) {
  const travel = ROUTE / SPEED, period = 2 * (travel + DWELL);
  // Start in open sunlit water near Pont Neuf / Louvre so both Notre-Dame and the Historic Axis shine
  const t = (((time + 228) % period) + period) % period;
  let s: number, back: boolean, turn = 0;
  if (t < travel) { s = t * SPEED; back = false; }
  else if (t < travel + DWELL) { s = ROUTE; back = false; turn = (t - travel) / DWELL; }
  else if (t < 2 * travel + DWELL) { s = ROUTE - (t - travel - DWELL) * SPEED; back = true; }
  else { s = 0; back = true; turn = (t - 2 * travel - DWELL) / DWELL; }
  const p = along(s);
  let yaw = Math.atan2(back ? p.dz : -p.dz, back ? -p.dx : p.dx);
  yaw += Math.PI * (turn * turn * (3 - 2 * turn));
  return { x: p.x, y: S.waterY + 0.1 + 0.045 * Math.sin(time * 1.4), z: p.z, yaw };
}
/** Nearest bank (bridge abutment / Parvis Notre-Dame) to step off the boat. */
export function seineLanding(x: number, z: number): [number, number] {
  const allLandings: [number, number][] = [
    ...S.landings,
    [534, 240],
    [1160, 466],
  ];
  let best = allLandings[0], bd = Infinity;
  for (const l of allLandings) {
    const d = Math.hypot(l[0] - x, l[1] - z);
    if (d < bd) { bd = d; best = l; }
  }
  return best;
}

// ---------------------------------------------------------------- materials
function ashlar(mineral: T.Texture, base: string) {
  const m = new T.MeshStandardMaterial({ color: base, roughness: 0.9, side: T.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: mineral };
    s.uniforms.uWaterY = { value: S.waterY };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWall; varying float vWY;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvWall = uv; vWY = position.y;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vWall; varying float vWY; uniform float uWaterY;\n${limestoneGLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 st = limestone(vWall * vec2(.75, 1.15), vWY - uWaterY, .9);
        float damp = 1. - smoothstep(uWaterY, uWaterY + 1.6, vWY);          // tide line
        float algae = (1. - smoothstep(uWaterY - .2, uWaterY + .55, vWY));
        float streak = max(0., mineral(vec2(vWall.x * 3., vWY * .3)) + .05);
        diffuseColor.rgb *= st * (1. - .38 * damp - .12 * streak);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .24, .16), algae * .6);`
      );
  };
  m.customProgramCacheKey = () => 'seine-ashlar-' + base;
  return m;
}
function riverWater(mineral: T.Texture, clock: { value: number }, night: { value: number }) {
  const m = new T.MeshStandardMaterial({ color: '#3b5853', roughness: 0.14, metalness: 0.18 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: mineral };
    s.uniforms.uClock = clock;
    s.uniforms.uNight = night;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vRiver;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRiver = (modelMatrix * vec4(position, 1.)).xz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vRiver; uniform float uClock; uniform float uNight;\n${limestoneGLSL}`)
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        // Downstream Seine current flowing WSW (-0.94, +0.34) with dual-scale wind ripples
        vec2 flow = vec2(-0.94, 0.34);
        vec2 q = vRiver * .28 - flow * (uClock * 1.15);
        vec2 r = vRiver * 1.15 - flow * (uClock * 2.15) + vec2(0.0, uClock * 0.25);
        vec2 s2 = vRiver * 2.9 - flow * (uClock * 3.2);
        vec2 slope = vec2(mineral(q) - mineral(q + vec2(.55, 0.)), mineral(q) - mineral(q + vec2(0., .55))) * 1.1
                   + vec2(mineral(r) - mineral(r + vec2(.35, 0.)), mineral(r) - mineral(r + vec2(0., .35))) * .65
                   + vec2(mineral(s2) - mineral(s2 + vec2(.22, 0.)), mineral(s2) - mineral(s2 + vec2(0., .22))) * .3;
        normal = normalize(normal + vec3(slope.x, 0., slope.y));`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 fdir = vec2(-0.94, 0.34);
        float swell = mineral(vRiver * .09 - fdir * uClock * .55);
        float streak = smoothstep(.18, .48, mineral(vRiver * vec2(.18, .65) - fdir * uClock * 1.35));
        vec3 deepCol = mix(vec3(.21, .34, .33), vec3(.31, .43, .39), .5 + swell);
        diffuseColor.rgb = mix(deepCol, vec3(.78, .86, .87), streak * .24 * (1. - .55 * uNight));`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // Subtle warm golden city reflection shimmer across the ripples at night
        float glint = smoothstep(.26, .46, mineral(vRiver * .45 - vec2(-0.94, 0.34) * uClock * 1.6));
        totalEmissiveRadiance += vec3(.42, .29, .14) * glint * uNight * .42;`
      );
  };
  m.customProgramCacheKey = () => 'seine-water-v2';
  return m;
}

/** Sample tree planting spots along both Seine upper riverbanks (for ParisTrees.ts). */
export function seineBankTreeSpots(): [number, number][] {
  const spots: [number, number][] = [];
  const inAny = (x: number, z: number) => inSeine(x, z);
  for (const line of S.parapets) {
    let acc = 12;
    for (let i = 0; i + 3 < line.length; i += 2) {
      const ax = line[i], az = line[i + 1], bx = line[i + 2], bz = line[i + 3];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1) continue;
      const dx = (bx - ax) / len, dz = (bz - az) / len;
      // Outward normal away from the river onto the embankment promenade
      let nx = dz, nz = -dx;
      if (inAny((ax + bx) / 2 + nx * 2.5, (az + bz) / 2 + nz * 2.5)) { nx = -nx; nz = -nz; }
      let s = 18 - acc;
      while (s < len) {
        const px = ax + dx * s + nx * 3.6;
        const pz = az + dz * s + nz * 3.6;
        if (spots.every(([ox, oz]) => Math.hypot(px - ox, pz - oz) > 15)) {
          spots.push([px, pz]);
        }
        s += 22;
      }
      acc = (acc + len) % 22;
    }
  }
  return spots;
}

// Vertical strip along a polyline, normals towards `inside`.
function wallStrip(line: number[], y0: number, y1: number, inside: (x: number, z: number) => boolean) {
  const pos: number[] = [], uv: number[] = [], nrm: number[] = [];
  let u = 0;
  for (let i = 0; i + 3 < line.length; i += 2) {
    const ax = line[i], az = line[i + 1], bx = line[i + 2], bz = line[i + 3];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.05) continue;
    let nx = (bz - az) / len, nz = -(bx - ax) / len;
    if (!inside((ax + bx) / 2 + nx * 0.8, (az + bz) / 2 + nz * 0.8)) { nx = -nx; nz = -nz; }
    const quad = [[ax, y0, az, u, y0], [bx, y0, bz, u + len, y0], [bx, y1, bz, u + len, y1], [ax, y1, az, u, y1]];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const [x, y, z, uu, vv] = quad[k];
      pos.push(x, y, z);
      uv.push(uu, vv);
      nrm.push(nx, 0, nz);
    }
    u += len;
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  return g;
}

// ---------------------------------------------------------------- bridges
function bridgeProfile(b: (typeof S.bridges)[number]) {
  const deckTop = 0.06;
  const stoneLike = b.style === 'stone';
  // Authentic slim Parisian segmental arches so Bateaux-Mouches clear every span with generous headroom
  const thick = stoneLike ? 0.62 : b.style === 'iron' ? 0.42 : 0.58;
  const crown = deckTop - thick;
  const pier = stoneLike ? 3.8 : b.style === 'iron' ? 1.4 : 0;
  const n = b.n;
  const span = (b.t1 - b.t0 - 2 - (n - 1) * pier) / n;
  const spring = b.style === 'stone' ? S.waterY + 2.2 : b.style === 'iron' ? S.waterY + 2.8 : S.waterY + 2.0;
  const rise = crown - spring;
  const half = span / 2;
  const R = (half * half + rise * rise) / (2 * rise);
  const cy = crown - R;
  return { deckTop, stoneLike, thick, crown, pier, n, span, spring, rise, half, R, cy };
}

/** Underside arch clearance Y when beneath (or within marginZ of) a Seine bridge in parisSeine.json, else null. */
export function seineBridgeCeiling(x: number, z: number, marginZ = 3.2): number | null {
  let best: number | null = null;
  for (const b of S.bridges) {
    const dx = x - b.c[0];
    const dz = z - b.c[1];
    if (Math.abs(dx) > b.L && Math.abs(dz) > b.L) continue;
    const cos = Math.cos(b.yaw);
    const sin = Math.sin(b.yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (Math.abs(lz) > b.W * 0.5 + marginZ || lx < b.t0 - 2 || lx > b.t1 + 2) continue;
    const p = bridgeProfile(b);
    let archY = p.crown;
    for (let i = 0; i < p.n; i++) {
      const a = b.t0 + 1 + i * (p.span + p.pier);
      const c = a + p.span;
      if (lx >= a && lx <= c) {
        const off = lx - (a + c) * 0.5;
        const disc = p.R * p.R - off * off;
        if (disc > 0) archY = p.cy + Math.sqrt(disc);
        break;
      }
    }
    best = best === null ? archY : Math.min(best, archY);
  }
  return best;
}

function buildBridge(b: (typeof S.bridges)[number], mats: Record<string, T.Material>, gold: T.Material) {
  const g = new T.Group();
  const batch = new Batch(); // in bridge-local coordinates
  g.position.set(b.c[0], 0, b.c[1]);
  g.rotation.y = b.yaw;
  const { deckTop, stoneLike, crown, pier, n, span, spring, half, R, cy } = bridgeProfile(b);
  const s0 = b.t0 - (stoneLike ? 3 : 1), s1 = b.t1 + (stoneLike ? 3 : 1);
  const bottom = S.waterY - 1.2;
  const shape = new T.Shape();
  shape.moveTo(s0, bottom);
  shape.lineTo(s1, bottom);
  shape.lineTo(s1, deckTop);
  shape.lineTo(s0, deckTop);
  shape.closePath();
  for (let i = 0; i < n; i++) {
    const a = b.t0 + 1 + i * (span + pier), c = a + span, mid = (a + c) / 2;
    const ang = Math.atan2(spring - cy, half);
    const hole = new T.Path();
    hole.moveTo(a, S.waterY - 0.7);
    hole.lineTo(c, S.waterY - 0.7);
    hole.lineTo(c, spring);
    hole.absarc(mid, cy, R, ang, Math.PI - ang, false);
    hole.lineTo(a, S.waterY - 0.7);
    shape.holes.push(hole);
  }
  const geo = new T.ExtrudeGeometry(shape, { depth: b.W, bevelEnabled: false, curveSegments: 18 });
  geo.translate(0, 0, -b.W / 2);
  const mat = mats[b.style] ?? mats.stone;
  const body = new T.Mesh(geo, mat);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  // Cutwaters on the masonry piers
  if (stoneLike)
    for (let i = 1; i < n; i++) {
      const sx = b.t0 + 1 + i * (span + pier) - pier / 2;
      for (const side of [-1, 1]) {
        const cut = new T.Mesh(new T.CylinderGeometry(pier / 2, pier / 2, spring - S.waterY + 1.2, 12, 1, false, 0, Math.PI), mat);
        cut.position.set(sx, (spring + S.waterY - 1.2) / 2, side * b.W / 2);
        cut.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; // rounded nose up/downstream
        g.add(cut);
      }
    }
  // Parapets / balustrades along the deck edges (the Carrousel already has its railings)
  const isCarrousel = Math.abs(b.c[0] + 137) < 20 && Math.abs(b.c[1] - 249) < 20;
  if (!isCarrousel)
    for (const side of [-1, 1]) {
      const len = s1 - s0;
      if (b.style === 'iron' || b.style === 'steel') {
        batch.box(mats.rail, (s0 + s1) / 2, deckTop + 1.0, side * (b.W / 2 - 0.05), len, 0.06, 0.06);
        for (let s = s0; s <= s1; s += 1.2) batch.box(mats.rail, s, deckTop + 0.5, side * (b.W / 2 - 0.05), 0.04, 1.0, 0.04);
      } else {
        batch.box(mats.balustrade, (s0 + s1) / 2, deckTop + 0.12, side * (b.W / 2 - 0.25), len, 0.24, 0.5);
        batch.box(mats.balustrade, (s0 + s1) / 2, deckTop + 1.02, side * (b.W / 2 - 0.25), len, 0.16, 0.56);
        for (let s = s0 + 0.3; s <= s1 - 0.3; s += 0.42) batch.column(mats.balustrade, s, deckTop + 0.57, side * (b.W / 2 - 0.25), 0.22, 0.75);
      }
    }
  // Pont Alexandre III: four 17 m pylons crowned with gilded Pegasus groups
  if (b.style === 'alexandre')
    for (const s of [b.t0 - 7, b.t1 + 7])
      for (const side of [-1, 1]) {
        batch.box(mats.balustrade, s, 0.06 + 8.5, side * (b.W / 2 + 2.2), 3.4, 17, 3.4);
        batch.box(mats.balustrade, s, 17.2, side * (b.W / 2 + 2.2), 4.0, 0.6, 4.0);
        batch.place(new T.SphereGeometry(1, 10, 8), gold, s, 18.6, side * (b.W / 2 + 2.2), 1.3, 1.6, 2.0);
        batch.place(new T.ConeGeometry(0.8, 2.4, 8), gold, s, 20.2, side * (b.W / 2 + 2.2), 1, 1, 1);
      }
  batch.finish(g, true);
  return g;
}

// ---------------------------------------------------------------- build
export function buildSeine(root: T.Group, mineral: T.Texture) {
  const group = new T.Group();
  group.name = 'seine';
  root.add(group);
  const clock = { value: 0 };
  const night = { value: 0 };
  const water = riverWater(mineral, clock, night);
  paving(group, S.water, water, S.waterY);
  paving(group, S.quay, stone('#a39782', 0.9), S.quayY);
  const wallMat = ashlar(mineral, '#cbbfa8');
  const inAny = (x: number, z: number) => inSeine(x, z);
  const inWater = (x: number, z: number) => waterTests.some((t) => t(x, z));
  for (const line of S.outerWalls) {
    const m = new T.Mesh(wallStrip(line, S.quayY, 0.0, inAny), wallMat);
    m.receiveShadow = true;
    group.add(m);
  }
  for (const line of S.innerWalls) {
    const m = new T.Mesh(wallStrip(line, S.waterY - 0.6, S.quayY, inWater), wallMat);
    m.receiveShadow = true;
    group.add(m);
  }
  // Street-edge parapet: two faces + coping, 0.95 m high
  const parapetMat = ashlar(mineral, '#d2c7b1');
  const coping = stone('#d9cfba', 0.8);
  const batch = new Batch();
  for (const line of S.parapets) {
    for (const side of [0, 0.45]) {
      const shifted: number[] = [];
      for (let i = 0; i < line.length; i += 2) shifted.push(line[i], line[i + 1]);
      // offset the second face towards the river by the parapet thickness
      if (side) {
        for (let i = 0; i < line.length; i += 2) {
          const j = Math.min(i + 2, line.length - 2), k = Math.max(i - 2, 0);
          const dx = line[j] - line[k], dz = line[j + 1] - line[k + 1], l = Math.hypot(dx, dz) || 1;
          let nx = dz / l, nz = -dx / l;
          if (!inAny(line[i] + nx * 1.5, line[i + 1] + nz * 1.5)) { nx = -nx; nz = -nz; }
          shifted[i] = line[i] + nx * side;
          shifted[i + 1] = line[i + 1] + nz * side;
        }
      }
      const m = new T.Mesh(wallStrip(shifted, 0, 0.95, side ? (x, z) => !inAny(x, z) : inAny), parapetMat);
      group.add(m);
    }
    for (let i = 0; i + 3 < line.length; i += 2) {
      const ax = line[i], az = line[i + 1], bx = line[i + 2], bz = line[i + 3];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.1) continue;
      const dx = (bx - ax) / len, dz = (bz - az) / len;
      let nx = dz, nz = -dx;
      if (!inAny((ax + bx) / 2 + nx * 1.5, (az + bz) / 2 + nz * 1.5)) { nx = -nx; nz = -nz; }
      batch.box(coping, (ax + bx) / 2 + nx * 0.22, 1.0, (az + bz) / 2 + nz * 0.22, 0.6, 0.12, len + 0.05, Math.atan2(dx, dz));
    }
  }
  // Bridges
  const mats: Record<string, T.Material> = {
    stone: ashlar(mineral, '#cdbfa4'),
    iron: stone('#2f3438', 0.5, 0.6),
    steel: stone('#55605c', 0.45, 0.55),
    alexandre: stone('#4c5a54', 0.4, 0.6),
    balustrade: stone('#d6ccb8', 0.8),
    rail: stone('#1f2326', 0.5, 0.6),
  };
  const gold = new T.MeshStandardMaterial({ color: '#d4a64a', metalness: 0.9, roughness: 0.28, emissive: '#3a2a08' });
  for (const b of S.bridges) group.add(buildBridge(b, mats, gold));
  // Moored péniches along the lower quays + quay lamps + Parisian Bouquinistes bookstalls
  const roofM = stone('#3d3d3d', 0.6);
  const hull = stone('#25343a', 0.55, 0.22);
  const cabinC = ['#ebe5d6', '#7d3a2d', '#2b4d3b', '#d9c69e'].map((c) => stone(c, 0.7));
  const penicheGlass = new T.MeshStandardMaterial({
    color: '#2e4552',
    emissive: '#ffcf86',
    emissiveIntensity: 0.15,
    roughness: 0.2,
  });
  const quayIron = stone('#1c2a23', 0.48, 0.55);
  const quayGlobe = new T.MeshStandardMaterial({
    color: '#fff4da',
    emissive: '#ffce7a',
    emissiveIntensity: 0.1,
    roughness: 0.25,
  });
  const bouqGreen = stone('#214231', 0.65, 0.2);
  const planterGreen = stone('#3e6a37', 0.85);

  let placed = 0;
  let lampAcc = 24;
  for (const line of S.innerWalls) {
    let u = 40;
    for (let i = 0; i + 3 < line.length; i += 2) {
      const ax = line[i], az = line[i + 1], bx = line[i + 2], bz = line[i + 3];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1) continue;
      const dx = (bx - ax) / len, dz = (bz - az) / len;
      let nx = dz, nz = -dx;
      if (!inWater((ax + bx) / 2 + nx * 3, (az + bz) / 2 + nz * 3)) { nx = -nx; nz = -nz; }
      const yaw = Math.atan2(dx, dz);

      // Cast-iron lamps along the lower quay promenade (y = -4.4 m)
      let ls = 48 - lampAcc;
      while (ls < len) {
        const lx = ax + dx * ls - nx * 2.2;
        const lz = az + dz * ls - nz * 2.2;
        batch.column(quayIron, lx, S.quayY + 1.85, lz, 0.13, 3.7);
        batch.column(quayIron, lx, S.quayY + 0.35, lz, 0.32, 0.7);
        batch.place(new T.SphereGeometry(0.24, 7, 6), quayGlobe, lx, S.quayY + 3.85, lz, 1, 1.15, 1);
        ls += 48;
      }
      lampAcc = (lampAcc + len) % 48;

      if (len < 30) { u += len; continue; }
      if (u > 110 && placed < 26) {
        const cx = (ax + bx) / 2 + nx * 2.5, cz = (az + bz) / 2 + nz * 2.5;
        batch.box(hull, cx, S.waterY + 0.45, cz, 3.8, 1.6, 25, yaw);
        batch.box(cabinC[placed % cabinC.length], cx, S.waterY + 1.85, cz, 3.1, 1.45, 15.5, yaw);
        batch.box(penicheGlass, cx, S.waterY + 1.92, cz, 3.22, 0.62, 13.6, yaw);
        batch.box(roofM, cx, S.waterY + 2.64, cz, 3.45, 0.15, 16.2, yaw);
        // Deck greenery pots at bow & stern of each péniche
        batch.box(planterGreen, cx + dx * 9.6, S.waterY + 1.55, cz + dz * 9.6, 2.2, 0.65, 1.4, yaw);
        batch.box(planterGreen, cx - dx * 9.6, S.waterY + 1.55, cz - dz * 9.6, 2.2, 0.65, 1.4, yaw);
        placed++;
        u = 0;
      }
      u += len;
    }
  }

  // Classic green Parisian Bouquinistes bookstalls perched on the street-level parapet near the Louvre
  for (const line of S.parapets) {
    let bAcc = 0;
    for (let i = 0; i + 3 < line.length; i += 2) {
      const ax = line[i], az = line[i + 1], bx = line[i + 2], bz = line[i + 3];
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      if (mx < -560 || mx > 260) continue;
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 4) continue;
      const dx = (bx - ax) / len, dz = (bz - az) / len;
      let nx = dz, nz = -dx;
      if (!inAny(mx + nx * 1.5, mz + nz * 1.5)) { nx = -nx; nz = -nz; }
      const yaw = Math.atan2(dx, dz);
      for (let s = 3; s < len - 3; s += 5.2) {
        bAcc++;
        if (bAcc % 3 === 0) continue; // natural clusters of stalls
        const sx = ax + dx * s + nx * 0.25;
        const sz = az + dz * s + nz * 0.25;
        batch.box(bouqGreen, sx, 1.38, sz, 0.85, 0.68, 2.1, yaw);
        batch.box(bouqGreen, sx + nx * 0.18, 1.96, sz + nz * 0.18, 0.08, 0.72, 2.1, yaw); // open lid
      }
    }
  }
  batch.finish(group, false);

  // Two passing oncoming scenic Bateau-Mouche boats cruising the Seine (lateral offset avoids player boat)
  const passerWakeMat = new T.MeshBasicMaterial({
    color: '#d8ecef',
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const passerHullMat = stone('#f0ebe0', 0.52, 0.12);
  const passerTrimMat = stone('#1e3d4f', 0.45, 0.28);
  const passerGlassMat = new T.MeshStandardMaterial({
    color: '#2c4a58',
    emissive: '#ffcf7d',
    emissiveIntensity: 0.15,
    roughness: 0.18,
    metalness: 0.25,
  });
  const passers: { g: T.Group; timeOffset: number; latOffset: number }[] = [];
  for (const [timeOffset, latOffset] of [
    [410, 14.5],
    [920, -14.5],
  ]) {
    const g = new T.Group();
    const hMesh = new T.Mesh(new T.BoxGeometry(24, 1.35, 5.4), passerHullMat);
    hMesh.position.y = 0.65;
    const stripe = new T.Mesh(new T.BoxGeometry(24.3, 0.35, 5.5), passerTrimMat);
    stripe.position.y = 1.15;
    const cabin = new T.Mesh(new T.BoxGeometry(15.5, 1.8, 4.7), passerGlassMat);
    cabin.position.y = 2.05;
    const roof = new T.Mesh(new T.BoxGeometry(16.2, 0.18, 5.0), passerHullMat);
    roof.position.y = 3.0;
    const wake = new T.Mesh(new T.PlaneGeometry(18, 4.4).rotateX(-Math.PI / 2), passerWakeMat);
    wake.position.set(-19, 0.08, 0);
    g.add(hMesh, stripe, cabin, roof, wake);
    group.add(g);
    passers.push({ g, timeOffset, latOffset });
  }

  return {
    group,
    tick(elapsed: number) {
      clock.value = elapsed;
      for (const p of passers) {
        const pose = seineBoatTransform(elapsed + p.timeOffset);
        const nx = Math.sin(pose.yaw);
        const nz = Math.cos(pose.yaw);
        p.g.position.set(pose.x + nx * p.latOffset, pose.y, pose.z + nz * p.latOffset);
        p.g.rotation.y = pose.yaw;
      }
    },
    setNight(n: number) {
      night.value = n;
      quayGlobe.emissiveIntensity = 0.1 + n * 2.2;
      penicheGlass.emissiveIntensity = 0.15 + n * 1.35;
      passerGlassMat.emissiveIntensity = 0.15 + n * 1.65;
    },
  };
}
