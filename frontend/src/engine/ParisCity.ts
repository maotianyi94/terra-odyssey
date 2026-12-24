import * as T from 'three';
import type { SeasonId } from '../types';
import { limestoneGLSL } from './PalaceStone';
import { Batch, polygon, stone } from './ParisGeometry';
import {createTram, type Track} from './ParisTram';
import { createTraffic, type RoadGraph } from './ParisTraffic';
import { createPedestrians } from './ParisPedestrians';
import type { WorldSeat } from './WorldArchitectures';

// Paris street district v2 (scripts/paris_city.py → scripts/bake-city.mjs → public/paris/city-v2.bin).
//
// - Chunked (~320 m) so frustum culling and distance LOD work per chunk.
// - One draw call per chunk for all building mass (walls, mansards, roofs) and one for the
//   ground (carriageway, raised sidewalks with curbs, lawns, paths). Haussmann façades,
//   shopfronts, balconies and dormers are procedural in the fragment shader.
// - Street furniture (lamps, benches, awnings, chimneys) is instanced per chunk and only
//   shown near the player; the radius shrinks on low render tiers.
// - Collision and sidewalk height use a uniform grid instead of scanning every polygon.

type Rings = number[][];
interface Meta {
  tram?:Track[];
  cell: number;
  rise: number;
  chunks: {
    key: string;
    cx: number;
    cz: number;
    r: number;
    b?: [number, number, number, number];
    g?: [number, number, number, number];
    f?: [number, number, number, number];
    lamps: [number, number, number][];
    benches: [number, number, number][];
    awn: [number, number, number, number][];
    metros?: [number, number, number][];
    morris?: [number, number, number][];
  }[];
  blocks: { rings: Rings; h: number }[];
  sidewalks: Record<string, Rings[]>;
  road: RoadGraph;
  signals: [number, number, number, number, number][];
  crosswalks: [number, number, number, number][];
}

export interface ParisCity {
  group: T.Group;
  blocked(x: number, z: number, r?: number): boolean;
  pushOutOfPeople?(x: number, z: number, r?: number): { x: number; z: number };
  groundAt(x: number, z: number): number;
  findNearestSeat(x: number, z: number, maxDist?: number): WorldSeat | null;
  update(x: number, z: number, economy: boolean): void;
  tick(dt: number, elapsed: number, share: number, local: boolean, raining?: boolean): void;
  notifyPedestrians?(x: number, z: number, radius?: number): void;
  setNight(night: number): void;
  setSeason(season: SeasonId): void;
  dispose(): void;
}

const SIDEWALK_Y = 0.15;
const ROAD_Y = 0.088;
const GRID = 40;

// ---------------------------------------------------------------- materials
function facadeMaterial(mineral: T.Texture, night: { value: number }) {
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: mineral };
    s.uniforms.uNight = night;
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 aFacade; attribute float aSeed;
        varying vec4 vFac; varying float vSeed; varying vec3 vCityPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vFac = aFacade; vSeed = aSeed; vCityPos = position;`
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec4 vFac; varying float vSeed; varying vec3 vCityPos;
        uniform float uNight;
        ${limestoneGLSL}
        float cityHash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + vSeed * 91.7) * 43758.5453); }
        vec3 cityCol; float cityRough; float cityMetal; vec3 cityEmi;
        void cityFacade(){
          float u = vFac.x, v = vFac.y, H = vFac.z, kind = vFac.w;
          cityRough = .86; cityMetal = 0.; cityEmi = vec3(0.);
          float bay = 3. + .6 * vSeed;
          float bx = fract(u / bay), bayIdx = floor(u / bay);
          float lot = floor(u / 15.), ls = cityHash(vec2(lot, 3.1));
          vec3 glass = vec3(.075, .09, .1);
          vec3 lamp = vec3(1., .72, .42);
          float fw = max(fwidth(u), fwidth(v));
          float detail = 1. - smoothstep(.3, 1.1, fw);
          if (kind > 2.5) { // varied Parisian zinc/slate/terrace roof tops (organic from Eiffel aerial view!)
            float rSeed = cityHash(vec2(floor(vCityPos.x / 18.), floor(vCityPos.z / 18.)));
            vec3 rSlate = mix(vec3(.30, .34, .39), vec3(.43, .46, .50), rSeed);
            vec3 rWarm = vec3(.52, .47, .41);
            cityCol = mix(rSlate, rWarm, step(.76, rSeed) * .55) * (0.88 + 0.34 * mineral(vCityPos.xz * 0.45));
            // Subtle roof ridges & skylight frames visible from above
            float ridge = smoothstep(0.06, 0.0, abs(fract((vCityPos.x + vCityPos.z) * 0.08) - 0.5));
            cityCol *= 1.0 - 0.10 * ridge;
            cityRough = .66; cityMetal = .28;
            return;
          }
          if (kind > 1.5) { // zinc mansard with standing seams and dormers
            vec3 zinc = mix(vec3(.36, .40, .45), vec3(.42, .45, .49), ls);
            float seam = 1. - smoothstep(.0, .04 + fwidth(u * 2.) , abs(fract(u * 2.) - .5) - .44);
            cityCol = zinc * (1. - .12 * seam * detail) * (1. + .25 * mineral(vec2(u * 3., v * 9.)));
            cityRough = .55; cityMetal = .35;
            bool dormer = bx > .33 && bx < .67 && v > .45 && v < 2.25;
            if (dormer && detail > .02) {
              bool pane = bx > .38 && bx < .62 && v > .62 && v < 2.0;
              vec3 frame = vec3(.88, .85, .78);
              vec3 d = pane ? glass : frame;
              float lit = step(.72, cityHash(vec2(bayIdx, 9.)));
              cityCol = mix(cityCol, d, detail);
              if (pane) { cityRough = .15; cityMetal = 0.; cityEmi = lamp * lit * uNight * .9 * detail; }
              else { cityRough = .7; cityMetal = 0.; }
            }
            return;
          }
          // Walls: cream limestone, a few tones per lot so a block reads as several buildings.
          vec3 stoneC = mix(vec3(.88, .82, .71), vec3(.80, .73, .61), ls) * (.96 + .08 * cityHash(vec2(lot, 7.)));
          cityCol = stoneC * limestone(vec2(u, v), v, 1.);
          vec3 avg = stoneC * .74;
          float corn = H - .7;
          if (v > corn) { // cornice
            cityCol *= 1.07;
            if (v < corn + .14) cityCol *= .62;
            cityCol = mix(avg * 1.15, cityCol, detail);
            return;
          }
          bool street = kind < .5;
          float gH = 4.4, ent = 6.5;
          if (street && v < gH) { // shopfront
            bool pier = bx < .13 || bx > .87;
            if (!pier && v > .28 && v < 3.45) {
              bool frameLine = bx < .16 || bx > .84 || v < .36 || v > 3.37 || abs(bx - .5) < .012;
              vec3 shopFrame = mix(vec3(.10, .17, .13), vec3(.22, .07, .07), step(.5, ls));
              cityCol = frameLine ? shopFrame : glass * 1.2;
              cityRough = frameLine ? .5 : .1;
              if (!frameLine) cityEmi = lamp * uNight * (.55 + .45 * cityHash(vec2(bayIdx, 1.))) * 1.15;
            } else if (!pier && v >= 3.45 && v < 4.15) {
              vec3 sign = ls < .25 ? vec3(.07, .18, .12) : ls < .5 ? vec3(.34, .07, .07) : ls < .75 ? vec3(.06, .09, .2) : vec3(.12, .1, .08);
              cityCol = sign;
              cityRough = .45;
              if (abs(v - 3.8) < .1 && abs(bx - .5) < .25) cityCol = vec3(.85, .72, .42);
            } else {
              float groove = 1. - smoothstep(.0, .03 + fwidth(v * 2.), abs(fract(v * 2.) - .5) - .45);
              cityCol *= 1. - .22 * groove * detail;
            }
            cityCol = mix(avg * .8, cityCol, detail);
            return;
          }
          float base = street ? ent : .9;
          if (street && v < ent) { // entresol: low, wide windows
            bool w = bx > .28 && bx < .72 && v > gH + .45 && v < ent - .35;
            if (w) { cityCol = glass; cityRough = .12; cityEmi = lamp * uNight * step(.6, cityHash(vec2(bayIdx, 2.))) * .7; }
            cityCol = mix(avg, cityCol, detail);
            return;
          }
          float fh = 3.05;
          float lv = (v - base) / fh, fl = floor(lv), fy = fract(lv) * fh;
          float topFl = floor((corn - .3 - base) / fh) - 1.;
          if (v < corn - .25) {
            bool win = bx > .3 && bx < .7 && fy > .55 && fy < 2.7;
            bool surround = bx > .26 && bx < .74 && fy > .45 && fy < 2.85;
            if (surround && !win) cityCol = stoneC * 1.1;
            if (win) {
              bool mullion = abs(bx - .5) < .018 || abs(fy - 1.95) < .025;
              cityCol = mullion ? vec3(.9, .88, .82) : glass;
              cityRough = mullion ? .6 : .1;
              float lit = step(.58, cityHash(vec2(bayIdx, fl)));
              if (!mullion) cityEmi = lamp * lit * uNight * (.6 + .4 * cityHash(vec2(fl, bayIdx)));
            }
            // Continuous wrought-iron balconies on the 2nd and top floors (street side).
            if (street && (fl == 0. || fl == topFl) && fy > .5 && fy < 1.5) {
              bool rail = fy > 1.4 || fy < .58 || fract(u * 5.) < .22;
              if (rail) { cityCol = vec3(.06, .07, .07); cityMetal = .5; cityRough = .45; cityEmi = vec3(0.); }
              else if (fy < .7) cityCol *= .7; // shadow of the slab
            }
            if (fy < .1) cityCol *= .9; // string course
          }
          cityCol = mix(avg, cityCol, detail);
          cityEmi *= detail * .9 + .1;
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        cityFacade();
        diffuseColor.rgb *= cityCol;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = cityRough;`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = cityMetal;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += cityEmi;`
      );
  };
  m.customProgramCacheKey = () => 'paris-facade-v2';
  return m;
}

function groundMaterial(
  mineral: T.Texture,
  lawnTint: { value: T.Color },
  fleckCol: { value: T.Color },
  fleckStrength: { value: number }
) {
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: mineral };
    s.uniforms.uLawnTint = lawnTint;
    s.uniforms.uFleckCol = fleckCol;
    s.uniforms.uFleckStrength = fleckStrength;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float aKind; varying float vKind; varying vec3 vGPos;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvKind = aKind; vGPos = position;`);
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vKind; varying vec3 vGPos;
        uniform vec3 uLawnTint; uniform vec3 uFleckCol; uniform float uFleckStrength;
        ${limestoneGLSL}
        vec3 groundCol; float groundRough;
        void cityGround(){
          vec2 p = vGPos.xz;
          float k = vKind + .5;
          groundRough = .9;
          // Granite setts (pavés) on the full Étoile roundabout (r < 126 m) and Champs-Élysées carriageway, laid in fans.
          vec2 et = p - vec2(-3302., -281.);
          float etR = length(et);
          float champs = step(-3240., p.x) * step(p.x, -1250.) * step(abs(p.y - (-87. + (p.x + 1186.) * .0919)), 36.);
          bool setts = k < 1. && (etR < 126. || champs > .5);
          if (setts) {
            vec2 q = p / 1.25;
            vec2 cell = floor(vec2(q.x + .5 * mod(floor(q.y), 2.), q.y));
            vec2 f = vec2(q.x + .5 * mod(floor(q.y), 2.), q.y) - cell - vec2(.5, 0.);
            float r = length(f) * 1.25;
            float ring = fract(r / .12);
            float ang = atan(f.x, f.y + .001) * r / .11;
            float joint = max(1. - smoothstep(.0, .14, ring) , 1. - smoothstep(.0, .12, abs(fract(ang) - .5) * 2.));
            float stoneV = mineral(floor(vec2(r / .12, ang)) + cell * 7.);
            // Subtle concentric tire-wear shading across the 66 m-wide Étoile cobblestone circle
            float ringTrack = (etR > 41. && etR < 103.) ? (.94 + .06 * cos((etR - 42.) * 0.62)) : 1.0;
            groundCol = vec3(.37, .365, .36) * ringTrack * (1. + .48 * stoneV + .15 * mineral(p * 41.)) * (1. - .42 * joint * (1. - smoothstep(.0, .02, fwidth(r))));
            groundRough = .76;
            return;
          }
          if (k < 1.) { // asphalt
            groundCol = vec3(.23, .235, .245) * (1. + .55 * mineral(p * 2.3) + .25 * mineral(p * 31.));
            groundRough = .82;
          } else if (k < 2.) { // pale stone pavers (+ 12-pointed star plaza on the Arc de Triomphe island!)
            float j = mortar(p / .6, vec2(.02));
            if (etR < 40.5) {
              float a = atan(et.y, et.x) + .092;
              float ray = step(.5, fract(a / (3.14159265 / 6.0)));
              float border = smoothstep(36.2, 37.2, etR);
              vec3 lightGran = vec3(.80, .77, .71);
              vec3 darkGran = vec3(.63, .61, .57);
              groundCol = mix(lightGran, darkGran, ray * .42 * step(18., etR) + border * .35) * (1. + .2 * mineral(p * 2.5)) * (1. - .22 * j);
            } else {
              groundCol = vec3(.74, .71, .65) * (1. + .3 * mineral(floor(p / .6) * 3.) + .12 * mineral(p * 23.)) * (1. - .28 * j);
            }
          } else if (k < 3.) { // granite curb
            groundCol = vec3(.58, .58, .57) * (1. + .3 * mineral(p * 9.));
            groundRough = .7;
          } else if (k < 4.) { // rich seasonal Parisian lawn: mowing stripes, fine grass-blade grain & seasonal flecks
            float stripe = step(.5, fract(dot(p, vec2(.94, .34)) / 3.4));
            float patchN = mineral(p * .65);
            float bladeN = mineral(p * 19.) * .38 + mineral(p * 53.) * .26;
            vec3 turf = uLawnTint * (1. + .32 * patchN + bladeN) * (.93 + .11 * stripe);
            // Seasonal micro-flecks: clover/daisies in spring-summer, fallen golden leaves in autumn, frost in winter
            float fleck = smoothstep(.34, .47, mineral(p * 9.5 + vec2(3.7, 1.9))) * (1. - smoothstep(.02, .12, fwidth(p.x)));
            groundCol = mix(turf, uFleckCol, fleck * uFleckStrength);
            groundRough = .94;
          } else { // stabilised sand path
            groundCol = vec3(.80, .74, .62) * (1. + .3 * mineral(p * 4.) + .15 * mineral(p * 40.));
          }
        }`
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\ncityGround();\ndiffuseColor.rgb *= groundCol;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = groundRough;`);
  };
  m.customProgramCacheKey = () => 'paris-ground-v3';
  return m;
}

function hoopMaterial() {
  // Overlapping semicircular iron hoops (« arceaux »), cut out of a vertical strip.
  const m = new T.MeshStandardMaterial({ color: '#1f3326', roughness: 0.55, metalness: 0.5, side: T.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aFacade; varying vec2 vHoop;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHoop = aFacade.xy;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vHoop;')
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        float u = vHoop.x, v = vHoop.y;
        float iron = 0.;
        for (int k = 0; k < 2; k++) {
          float off = float(k) * .45;
          float c = (floor((u - off) / .9) + .5) * .9 + off;
          float d = abs(length(vec2(u - c, v)) - .4);
          iron = max(iron, 1. - smoothstep(.012, .03 + fwidth(u), d));
        }
        if (iron < .5) discard;`
      );
  };
  m.customProgramCacheKey = () => 'paris-hoops';
  return m;
}

// White road paint generated at load: zebra crossings and dashed lane lines, per chunk.
function buildPaint(meta: Meta) {
  const Y = 0.096;
  const per = new Map<string, number[]>();
  const quad = (cx: number, cz: number, ux: number, uz: number, len: number, wid: number) => {
    const key = Math.floor(cx / meta.cell) + ',' + Math.floor(cz / meta.cell);
    let a = per.get(key);
    if (!a) per.set(key, (a = []));
    const rx = uz, rz = -ux, hx = (ux * len) / 2, hz = (uz * len) / 2, wx = (rx * wid) / 2, wz = (rz * wid) / 2;
    // two triangles, counter-clockwise seen from above
    const p = [
      [cx - hx - wx, cz - hz - wz], [cx + hx - wx, cz + hz - wz], [cx + hx + wx, cz + hz + wz],
      [cx - hx - wx, cz - hz - wz], [cx + hx + wx, cz + hz + wz], [cx - hx + wx, cz - hz + wz],
    ];
    // ensure +y facing: cross of (p1-p0) x (p2-p0) must have positive y
    const cyv = (p[2][0] - p[0][0]) * (p[1][1] - p[0][1]) - (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]);
    const order = cyv >= 0 ? [0, 1, 2, 3, 4, 5] : [0, 2, 1, 3, 5, 4];
    for (const i of order) a.push(p[i][0], Y, p[i][1]);
  };
  for (const [cx, cz, ang, w] of meta.crosswalks) {
    const ux = Math.sin(ang), uz = Math.cos(ang), rx = uz, rz = -ux;
    for (let t = -w + 0.7; t <= w - 0.7; t += 1.0) quad(cx + rx * t, cz + rz * t, ux, uz, 3.2, 0.5);
  }
  const { nodes, edges } = meta.road;
  const trim = (ni: number) => (nodes[ni].e.length < 3 ? 0 : Math.max(...nodes[ni].e.map((e) => edges[e].w)) + 6.5);
  for (const e of edges) {
    if (e.w > 18) continue; // Place Charles de Gaulle roundabout is famously unpainted cobblestones!
    const n = e.p.length / 2;
    const cum = [0];
    for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(e.p[2 * i] - e.p[2 * i - 2], e.p[2 * i + 1] - e.p[2 * i - 1]));
    const total = cum[n - 1];
    const offs: number[] = [];
    if (e.ow) {
      const nl = Math.max(1, Math.floor((2 * e.w) / 3.2));
      for (let k = 1; k < nl; k++) offs.push(-e.w + (k * 2 * e.w) / nl);
    } else {
      const nl = Math.max(1, Math.floor(e.w / 3.2));
      offs.push(0);
      for (let k = 1; k < nl; k++) offs.push((k * e.w) / nl, (-k * e.w) / nl);
    }
    const s1 = total - trim(e.b);
    let seg = 0;
    for (let s = trim(e.a) + 1; s + 3 < s1; s += 8) {
      const m = s + 1.5;
      while (seg < n - 2 && cum[seg + 1] < m) seg++;
      const x0 = e.p[2 * seg], z0 = e.p[2 * seg + 1], x1 = e.p[2 * seg + 2], z1 = e.p[2 * seg + 3];
      const l = cum[seg + 1] - cum[seg] || 1, t = (m - cum[seg]) / l;
      const ux = (x1 - x0) / l, uz = (z1 - z0) / l;
      const px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t;
      for (const off of offs) quad(px + uz * off, pz - ux * off, ux, uz, 3, 0.14);
    }
  }
  const out = new Map<string, T.BufferGeometry>();
  for (const [key, arr] of per) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(arr, 3));
    const nrm = new Float32Array(arr.length);
    for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
    g.setAttribute('normal', new T.BufferAttribute(nrm, 3));
    g.computeBoundingSphere();
    out.set(key, g);
  }
  return out;
}

// ---------------------------------------------------------------- decoding
function decodeBuilding(raw: ArrayBuffer, [vOff, vc, iOff, ic]: number[]) {
  const view = new DataView(raw);
  const pos = new Float32Array(vc * 3),
    nrm = new Int8Array(vc * 3),
    fac = new Float32Array(vc * 4),
    seed = new Float32Array(vc);
  for (let i = 0, o = vOff; i < vc; i++, o += 16) {
    pos[i * 3] = view.getInt16(o, true) * 0.1 - 1500;
    pos[i * 3 + 1] = view.getInt16(o + 2, true) * 0.1;
    pos[i * 3 + 2] = view.getInt16(o + 4, true) * 0.1;
    nrm[i * 3] = view.getInt8(o + 6);
    nrm[i * 3 + 1] = view.getInt8(o + 7);
    nrm[i * 3 + 2] = view.getInt8(o + 8);
    fac[i * 4 + 3] = view.getUint8(o + 9);
    fac[i * 4] = view.getUint16(o + 10, true) * 0.1;
    fac[i * 4 + 1] = view.getUint16(o + 12, true) * 0.01;
    fac[i * 4 + 2] = view.getUint8(o + 14) * 0.2;
    seed[i] = view.getUint8(o + 15) / 255;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.BufferAttribute(nrm, 3, true));
  geo.setAttribute('aFacade', new T.BufferAttribute(fac, 4));
  geo.setAttribute('aSeed', new T.BufferAttribute(seed, 1));
  geo.setIndex(new T.BufferAttribute(new Uint16Array(raw, iOff, ic), 1));
  return geo;
}
function decodeGround(raw: ArrayBuffer, [vOff, vc, iOff, ic]: number[]) {
  const view = new DataView(raw);
  const pos = new Float32Array(vc * 3),
    nrm = new Int8Array(vc * 3),
    kind = new Float32Array(vc);
  for (let i = 0, o = vOff; i < vc; i++, o += 10) {
    pos[i * 3] = view.getInt16(o, true) * 0.1 - 1500;
    const rawY = view.getInt16(o + 2, true);
    pos[i * 3 + 2] = view.getInt16(o + 4, true) * 0.1;
    nrm[i * 3] = view.getInt8(o + 6);
    nrm[i * 3 + 1] = view.getInt8(o + 7);
    nrm[i * 3 + 2] = view.getInt8(o + 8);
    const k = view.getUint8(o + 9);
    kind[i] = k;
    // Exact per-layer ground heights: avoids int16 decimetre quantization making lawn & path coplanar (Z-fighting!)
    pos[i * 3 + 1] =
      k === 3 ? 0.02 :
      k === 4 ? 0.055 :
      k === 0 ? ROAD_Y :
      k === 1 ? SIDEWALK_Y :
      k === 2 ? (rawY > 0 ? SIDEWALK_Y : 0.0) :
      rawY * 0.1;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.BufferAttribute(nrm, 3, true));
  geo.setAttribute('aKind', new T.BufferAttribute(kind, 1));
  geo.setIndex(new T.BufferAttribute(new Uint16Array(raw, iOff, ic), 1));
  return geo;
}

// ---------------------------------------------------------------- spatial grid
class PolyGrid {
  private cells = new Map<string, ((x: number, z: number) => boolean)[]>();
  add(rings: Rings) {
    const r = rings[0];
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < r.length; i += 2) {
      x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]);
      z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]);
    }
    const test = polygon(rings);
    for (let i = Math.floor(x0 / GRID); i <= Math.floor(x1 / GRID); i++)
      for (let j = Math.floor(z0 / GRID); j <= Math.floor(z1 / GRID); j++) {
        const key = i + ',' + j;
        const list = this.cells.get(key);
        if (list) list.push(test);
        else this.cells.set(key, [test]);
      }
  }
  hitPoint(x: number, z: number) {
    const list = this.cells.get(Math.floor(x / GRID) + ',' + Math.floor(z / GRID));
    if (!list) return false;
    for (const test of list) if (test(x, z)) return true;
    return false;
  }
  hit(x: number, z: number, r = 0) {
    if (this.hitPoint(x, z)) return true;
    if (r <= 0.02) return false;
    // 8-point circular perimeter probe prevents avatar & car meshes from clipping into building facades
    const d = r * 0.7071;
    return (
      this.hitPoint(x + r, z) ||
      this.hitPoint(x - r, z) ||
      this.hitPoint(x, z + r) ||
      this.hitPoint(x, z - r) ||
      this.hitPoint(x + d, z + d) ||
      this.hitPoint(x - d, z + d) ||
      this.hitPoint(x + d, z - d) ||
      this.hitPoint(x - d, z - d)
    );
  }
}

// ---------------------------------------------------------------- build
export function parseCity(raw: ArrayBuffer, mineral: T.Texture): ParisCity {
  const head = new Uint8Array(raw, 0, 4);
  if (String.fromCharCode(...head) !== 'PCV2') throw Error('Invalid Paris city data');
  const metaLen = new DataView(raw).getUint32(4, true);
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 8, metaLen))) as Meta;
  const body = raw.slice(8 + metaLen);

  const night = { value: 0 };
  const windClock = { value: 0 };
  const lawnTint = { value: new T.Color('#4c5c26') };
  const fleckCol = { value: new T.Color('#c88a2e') };
  const fleckStrength = { value: 0.42 };
  const facade = facadeMaterial(mineral, night);
  const pave = groundMaterial(mineral, lawnTint, fleckCol, fleckStrength);

  // Soft alpha-cutout multi-blade grass patch texture (28 fine sunlit blades per crossed tuft — zero dark spikes!)
  const grassBladeTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    const g = cv.getContext('2d')!;
    g.clearRect(0, 0, 128, 128);
    let sd = 5151;
    const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    g.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      const bx = 10 + rnd() * 108;
      const lean = (rnd() - 0.5) * 34;
      const tipY = 18 + rnd() * 56;
      const grad = g.createLinearGradient(bx, 126, bx + lean, tipY);
      grad.addColorStop(0, '#5a6e38');
      grad.addColorStop(0.55, '#9ab55c');
      grad.addColorStop(1, '#cde085');
      g.strokeStyle = grad;
      g.lineWidth = 2.4 + rnd() * 2.2;
      g.beginPath();
      g.moveTo(bx, 127);
      g.quadraticCurveTo(bx + lean * 0.45, (127 + tipY) * 0.5, bx + lean, tipY);
      g.stroke();
    }
    const t = new T.CanvasTexture(cv);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  })();

  // Crossed 3-plane soft grass clump geometry (lush from every angle, gentle height 0.25 m)
  const grassTuftGeo = (() => {
    const pos: number[] = [], nrm: number[] = [], uv: number[] = [], idx: number[] = [];
    const w = 0.82, h = 0.24;
    [0, Math.PI / 3, (2 * Math.PI) / 3].forEach((a, pi) => {
      const c = Math.cos(a) * w * 0.5, s = Math.sin(a) * w * 0.5;
      const b0 = pi * 4;
      pos.push(-c, 0, -s, c, 0, s, c, h, s, -c, h, -s);
      nrm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      idx.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  })();
  const grassTuftMat = new T.MeshStandardMaterial({
    map: grassBladeTex,
    color: '#889950',
    alphaTest: 0.32,
    roughness: 0.9,
    side: T.DoubleSide,
  });
  grassTuftMat.onBeforeCompile = (s) => {
    s.uniforms.uClock = windClock;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uClock;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float tip = smoothstep(0.03, 0.22, position.y);
        #ifdef USE_INSTANCING
          vec3 org = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
          vec3 org = vec3(0.0);
        #endif
        float wv = sin(uClock * 2.3 + org.x * 0.24 + org.z * 0.19);
        transformed.x += wv * 0.065 * tip;
        transformed.z += cos(uClock * 1.9 + org.z * 0.27) * 0.05 * tip;`
      );
    // Cancel Three.js DoubleSide backface normal flip so upward normal (0,1,0) stays sunlit on BOTH sides!
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal *= faceDirection;'
    );
  };
  grassTuftMat.customProgramCacheKey = () => 'paris-grass-tuft-v3';

  // Tiny wildflower / seasonal fallen-leaf scatter mesh on lawns
  const lawnAccentGeo = new T.OctahedronGeometry(0.085, 0);
  lawnAccentGeo.scale(1.2, 0.35, 1.2);
  const lawnAccentMat = new T.MeshStandardMaterial({ color: '#d48d2a', roughness: 0.78 });
  const hoopMat = hoopMaterial();
  const paintMat = new T.MeshStandardMaterial({ color: '#e9e8e2', roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const iron = stone('#1f2a24', 0.5, 0.55);
  const balconyStone = stone('#d8cfbc', 0.84, 0.02);
  const lantern = new T.MeshStandardMaterial({ color: '#fff3d6', emissive: '#ffcf8a', emissiveIntensity: 0, roughness: 0.3 });
  // Soft warm radial night streetlamp halo (AdditiveBlending, zero dynamic PointLights!)
  const lampHaloTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 64;
    const g = cv.getContext('2d')!;
    const rg = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    rg.addColorStop(0, 'rgba(255, 224, 152, 0.95)');
    rg.addColorStop(0.35, 'rgba(255, 194, 102, 0.42)');
    rg.addColorStop(1, 'rgba(255, 165, 60, 0.0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, 64, 64);
    const t = new T.CanvasTexture(cv);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  })();
  const lampHaloMat = new T.MeshBasicMaterial({
    map: lampHaloTex,
    transparent: true,
    opacity: 0,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const lampHaloGeo = (() => {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    const r = 1.65;
    // Crossed billboard planes so glow looks spherical from every camera orbit angle
    for (let p = 0; p < 2; p++) {
      const b0 = p * 4;
      if (p === 0) pos.push(-r, -r, 0, r, -r, 0, r, r, 0, -r, r, 0);
      else pos.push(0, -r, -r, 0, -r, r, 0, r, r, 0, r, -r);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      idx.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  })();
  const wood = stone('#6b4a2f', 0.7);
  const chimneyMat = stone('#b9a58e', 0.85);
  const potMat = stone('#a5583d', 0.8);
  const guimardGreen = stone('#214534', 0.48, 0.52);
  const stairDark = stone('#26282a', 0.9);
  const marbleTop = stone('#eee8dc', 0.32, 0.05);
  const bistroChairMat = stone('#7f2a2a', 0.65, 0.08);
  const bistroRattan = stone('#c5a372', 0.72);
  const awningMats = ['#7a1f1f', '#1f4d36', '#1d2f55', '#8a6a2a', '#5a2440', '#2c2c2c'].map((c) =>
    new T.MeshStandardMaterial({ color: c, roughness: 0.75, side: T.DoubleSide })
  );
  const awningGeo = new T.BoxGeometry(1, 1, 1);

  // Shared procedural textures for Parisian street icons (Métro Art Nouveau sign & Morris posters).
  const metroSignTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 64;
    const g = cv.getContext('2d')!;
    g.fillStyle = '#efe2b8';
    g.fillRect(0, 0, 256, 64);
    g.strokeStyle = '#1f4734';
    g.lineWidth = 6;
    g.strokeRect(4, 4, 248, 56);
    g.fillStyle = '#8b1e1e';
    g.font = 'bold 26px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('MÉTROPOLITAIN', 128, 34);
    const t = new T.CanvasTexture(cv);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  })();
  const metroSignMat = new T.MeshStandardMaterial({
    map: metroSignTex,
    emissive: '#ffdca0',
    emissiveMap: metroSignTex,
    emissiveIntensity: 0.12,
    roughness: 0.45,
  });

  const morrisPosterTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 256;
    const g = cv.getContext('2d')!;
    const posters = [
      { bg: '#20364a', fg: '#f4d17a', title: 'OPÉRA', sub: 'GARNIER' },
      { bg: '#7d2222', fg: '#f6ebd4', title: 'LOUVRE', sub: 'EXPOSITION' },
      { bg: '#2b4a37', fg: '#f3d88c', title: 'THÉÂTRE', sub: 'PARIS' },
      { bg: '#4e2f4a', fg: '#f6e7c9', title: 'CONCERT', sub: 'SOIRÉE' },
    ];
    posters.forEach((p, idx) => {
      const x0 = idx * 128;
      g.fillStyle = p.bg;
      g.fillRect(x0, 0, 128, 256);
      g.strokeStyle = '#1c3629';
      g.lineWidth = 8;
      g.strokeRect(x0 + 4, 4, 120, 248);
      g.fillStyle = p.fg;
      g.fillRect(x0 + 18, 22, 92, 6);
      g.font = 'bold 20px Georgia, serif';
      g.textAlign = 'center';
      g.fillText(p.title, x0 + 64, 72);
      g.font = '13px sans-serif';
      g.fillText(p.sub, x0 + 64, 98);
      // Simple vintage poster graphic motif
      g.beginPath();
      g.arc(x0 + 64, 168, 34, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,240,200,0.22)';
      g.fill();
      g.fillStyle = p.fg;
      g.fillRect(x0 + 26, 222, 76, 5);
    });
    const t = new T.CanvasTexture(cv);
    t.colorSpace = T.SRGBColorSpace;
    t.wrapS = T.RepeatWrapping;
    return t;
  })();
  const morrisPosterMat = new T.MeshStandardMaterial({
    map: morrisPosterTex,
    emissive: '#ffe4b5',
    emissiveMap: morrisPosterTex,
    emissiveIntensity: 0.08,
    roughness: 0.42,
  });

  // 手机/低端设备（与 RenderBudget 的 small 判定一致）：缩短细节半径、远处裁剪、不投射城区阴影
  const nav = (typeof navigator === 'undefined' ? {} : navigator) as { deviceMemory?: number; hardwareConcurrency?: number };
  const small =
    (typeof window !== 'undefined' && (window.innerWidth || 1200) < 820) ||
    (nav.deviceMemory ?? 8) <= 4 ||
    (nav.hardwareConcurrency ?? 8) <= 4;
  const group = new T.Group();
  group.name = 'paris-city-v2';
  const blocks = new PolyGrid();
  const walks = new PolyGrid();
  for (const b of meta.blocks) blocks.add(b.rings);
  for (const polys of Object.values(meta.sidewalks)) for (const rings of polys) walks.add(rings);

  // Chimney stacks along each block's roof line (behind the mansard crest).
  const chimneysByChunk = new Map<string, [number, number, number][]>();
  for (const b of meta.blocks) {
    const r = b.rings[0];
    let acc = 0;
    let cx = 0, cz = 0;
    for (let i = 0; i < r.length; i += 2) { cx += r[i]; cz += r[i + 1]; }
    cx /= r.length / 2; cz /= r.length / 2;
    const key = Math.floor(cx / meta.cell) + ',' + Math.floor(cz / meta.cell);
    const list = chimneysByChunk.get(key) ?? [];
    for (let i = 0; i < r.length; i += 2) {
      const j = (i + 2) % r.length;
      const len = Math.hypot(r[j] - r[i], r[j + 1] - r[i + 1]);
      for (let s = 4; s < len - 3; s += 11) {
        acc++;
        if (acc % 2) continue;
        const t = s / len;
        const px = r[i] + (r[j] - r[i]) * t, pz = r[i + 1] + (r[j + 1] - r[i + 1]) * t;
        // Pull 2.6 m towards the block centre: on the flat roof just behind the crest.
        const dx = cx - px, dz = cz - pz, d = Math.hypot(dx, dz) || 1;
        list.push([px + (dx / d) * 2.6, b.h + meta.rise, pz + (dz / d) * 2.6]);
      }
    }
    chimneysByChunk.set(key, list);
  }

  const chunks: {
    cx: number; cz: number; r: number; base: T.Group; detail: T.Group | null;
    grassDetail: T.Group | null; groundGeo: T.BufferGeometry | null;
    groundTris: Float32Array | null | undefined;
    seats: WorldSeat[];
    fence: T.Mesh | null; spec: Meta['chunks'][number];
  }[] = [];
  const paintByChunk = buildPaint(meta);
  for (const spec of meta.chunks) {
    const base = new T.Group();
    if (spec.b) {
      const mesh = new T.Mesh(decodeBuilding(body, spec.b), facade);
      mesh.geometry.computeBoundingSphere();
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      base.add(mesh);
    }
    let groundGeo: T.BufferGeometry | null = null;
    if (spec.g) {
      groundGeo = decodeGround(body, spec.g);
      const mesh = new T.Mesh(groundGeo, pave);
      mesh.geometry.computeBoundingSphere();
      mesh.receiveShadow = true;
      base.add(mesh);
    }
    const paintGeo = paintByChunk.get(spec.key);
    if (paintGeo) {
      const mesh = new T.Mesh(paintGeo, paintMat);
      mesh.receiveShadow = true;
      base.add(mesh);
    }
    let fence: T.Mesh | null = null;
    if (spec.f) {
      fence = new T.Mesh(decodeBuilding(body, spec.f), hoopMat);
      fence.geometry.computeBoundingSphere();
      fence.visible = false;
      base.add(fence);
    }
    group.add(base);
    chunks.push({ cx: spec.cx, cz: spec.cz, r: spec.r, base, detail: null, grassDetail: null, groundGeo, groundTris: undefined, seats: [], fence, spec });
  }
  const tram=meta.tram && createTram(group,meta.tram,night,small);
  const traffic = createTraffic(meta.road, meta.signals, group, small, ROAD_Y);
  const walkersOnPavement = createPedestrians(meta.road, group, (x, z) => (walks.hit(x, z) ? SIDEWALK_Y : 0), small);

  // Details are built lazily the first time a chunk comes within range.
  function buildDetail(c: (typeof chunks)[number]) {
    const g = new T.Group();
    const b = new Batch();
    for (const [x, z, yaw] of c.spec.lamps) {
      const y = walks.hit(x, z) ? SIDEWALK_Y : 0;
      b.column(iron, x, y + 0.35, z, 0.36, 0.7); // cast-iron base
      b.column(iron, x, y + 2.3, z, 0.14, 3.6); // post
      b.box(iron, x, y + 4.12, z, 0.5, 0.06, 0.5, yaw); // lantern roof
      b.box(lantern, x, y + 3.8, z, 0.38, 0.55, 0.38, yaw);
    }
    c.seats = [];
    for (let bi = 0; bi < c.spec.benches.length; bi++) {
      const [x, z, yaw] = c.spec.benches[bi];
      const y = walks.hit(x, z) ? SIDEWALK_Y : 0;
      const sy = Math.sin(yaw), cy = Math.cos(yaw);
      const rx = cy, rz = -sy;
      b.box(wood, x, y + 0.45, z, 1.8, 0.06, 0.45, yaw);
      b.box(wood, x - sy * 0.2, y + 0.74, z - cy * 0.2, 1.8, 0.4, 0.05, yaw);
      for (const s of [-0.75, 0.75]) b.box(iron, x + rx * s, y + 0.22, z + rz * s, 0.06, 0.44, 0.5, yaw);
      for (const [si, off] of ([-0.42, 0.42] as const).entries()) {
        const sx = x + rx * off;
        const sz = z + rz * off;
        c.seats.push({
          id: `paris-bench-${c.spec.key}-${bi}-${si}`,
          x: sx,
          y,
          z: sz,
          seatHeight: 0.48,
          heading: yaw,
          standX: sx + sy * 0.68,
          standZ: sz + cy * 0.68,
          label: '巴黎街角木长椅',
        });
      }
    }
    for (const [x, y, z] of chimneysByChunk.get(c.spec.key) ?? []) {
      b.box(chimneyMat, x, y + 0.9, z, 0.9, 1.8, 0.55);
      b.column(potMat, x - 0.22, y + 1.95, z, 0.16, 0.3);
      b.column(potMat, x + 0.22, y + 1.95, z, 0.16, 0.3);
    }
    // Art Nouveau Guimard Métro entrances (real OSM subway_entrance POIs).
    for (const [x, z, yaw] of c.spec.metros ?? []) {
      const y = walks.hit(x, z) ? SIDEWALK_Y : 0;
      const sy = Math.sin(yaw), cy = Math.cos(yaw); // forward along street
      const rx = cy, rz = -sy;                      // right perpendicular
      // Descending stair opening slab + 3-sided cast-iron Guimard balustrade
      b.box(stairDark, x, y + 0.04, z, 1.8, 0.08, 3.6, yaw);
      for (const s of [-0.95, 0.95]) {
        b.box(guimardGreen, x + rx * s, y + 0.56, z + rz * s, 0.08, 1.05, 3.7, yaw);
        b.box(guimardGreen, x + rx * s, y + 1.12, z + rz * s, 0.12, 0.08, 3.76, yaw);
      }
      b.box(guimardGreen, x - sy * 1.82, y + 0.56, z - cy * 1.82, 1.96, 1.05, 0.08, yaw);
      // Twin tall Art Nouveau entrance stems + amber globe lanterns at the front end
      for (const s of [-0.96, 0.96]) {
        const px = x + sy * 1.78 + rx * s;
        const pz = z + cy * 1.78 + rz * s;
        b.column(guimardGreen, px, y + 1.8, pz, 0.13, 3.6);
        b.place(new T.SphereGeometry(0.22, 8, 6), lantern, px, y + 3.72, pz, 1, 1.15, 1);
      }
      // Header bar + MÉTROPOLITAIN sign box spanning the entrance arch
      const sx = x + sy * 1.78, sz = z + cy * 1.78;
      b.box(guimardGreen, sx, y + 3.32, sz, 2.28, 0.14, 0.16, yaw);
      b.box(metroSignMat, sx, y + 2.94, sz, 2.1, 0.52, 0.12, yaw);
    }
    // Classic Parisian Morris columns (Colonnes Morris) along boulevards.
    for (const [x, z, yaw] of c.spec.morris ?? []) {
      const y = walks.hit(x, z) ? SIDEWALK_Y : 0;
      b.column(guimardGreen, x, y + 0.42, z, 0.68, 0.84);
      b.place(new T.CylinderGeometry(0.62, 0.62, 2.35, 14), morrisPosterMat, x, y + 2.0, z, 1, 1, 1);
      // Overhanging scalloped canopy + ribbed dome + finial
      b.place(new T.CylinderGeometry(0.84, 0.94, 0.32, 12), guimardGreen, x, y + 3.32, z, 1, 1, 1);
      b.place(new T.SphereGeometry(0.76, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), guimardGreen, x, y + 3.45, z, 1, 1.05, 1);
      b.column(guimardGreen, x, y + 4.35, z, 0.08, 0.55);
      void yaw;
    }
    // Café terraces tucked under shop awnings where there is clear sidewalk space.
    const cafeStep = small ? 4 : 2;
    for (let ai = 0; ai < c.spec.awn.length; ai += cafeStep) {
      const [ax, az, yaw] = c.spec.awn[ai];
      const nx = Math.sin(yaw), nz = Math.cos(yaw); // outward from wall
      const tx = -nz, tz = nx;                      // along wall
      for (const side of [-0.62, 0.62]) {
        const px = ax + nx * 0.95 + tx * side;
        const pz = az + nz * 0.95 + tz * side;
        if (!walks.hit(px, pz) || blocks.hit(px, pz)) continue;
        const y = SIDEWALK_Y;
        // Bistro round marble table
        b.column(iron, px, y + 0.36, pz, 0.05, 0.72);
        b.column(iron, px, y + 0.04, pz, 0.24, 0.06);
        b.column(marbleTop, px, y + 0.74, pz, 0.32, 0.045);
        // Two café chairs flanking the table
        const cMat = (ai + (side > 0 ? 1 : 0)) % 2 === 0 ? bistroChairMat : bistroRattan;
        for (const [ci, cs] of ([-0.46, 0.46] as const).entries()) {
          const cx = px + tx * cs;
          const cz = pz + tz * cs;
          b.box(cMat, cx, y + 0.45, cz, 0.36, 0.04, 0.36, yaw);
          b.box(cMat, cx + tx * cs * 0.34, y + 0.68, cz + tz * cs * 0.34, 0.04, 0.42, 0.34, yaw);
          b.column(iron, cx, y + 0.22, cz, 0.04, 0.44);
          const fx = -Math.sign(cs) * tx;
          const fz = -Math.sign(cs) * tz;
          c.seats.push({
            id: `paris-cafe-${c.spec.key}-${ai}-${side > 0 ? 1 : 0}-${ci}`,
            x: cx,
            y,
            z: cz,
            seatHeight: 0.47,
            heading: Math.atan2(fx, fz),
            standX: cx + nx * 0.62,
            standZ: cz + nz * 0.62,
            label: '巴黎街头咖啡座',
          });
        }
      }
    }
    // Near-range 3D Haussmann wrought-iron balconies (2F & 5F balcons filants) & cornice ledges!
    if (!small) {
      for (let ai = 0; ai < c.spec.awn.length; ai += 2) {
        const [ax, az, yaw] = c.spec.awn[ai];
        const nx = Math.sin(yaw), nz = Math.cos(yaw); // outward from wall
        // 2nd-floor & 5th-floor projecting limestone slab + wrought-iron railing bar
        for (const by of [6.85, 16.05]) {
          const bx = ax + nx * 0.28;
          const bz = az + nz * 0.28;
          b.box(balconyStone, bx, by, bz, 3.6, 0.22, 0.72, yaw);
          b.box(iron, bx + nx * 0.3, by + 0.52, bz + nz * 0.3, 3.55, 0.92, 0.06, yaw);
        }
      }
    }
    b.finish(g, false);
    // Warm golden night halos on streetlamp lanterns (single InstancedMesh per near chunk!)
    if (c.spec.lamps.length && !small) {
      const haloInst = new T.InstancedMesh(lampHaloGeo, lampHaloMat, c.spec.lamps.length);
      const ho = new T.Object3D();
      c.spec.lamps.forEach(([x, z], i) => {
        const y = walks.hit(x, z) ? SIDEWALK_Y : 0;
        ho.position.set(x, y + 3.85, z);
        ho.rotation.set(0, 0, 0);
        ho.scale.setScalar(1);
        ho.updateMatrix();
        haloInst.setMatrixAt(i, ho.matrix);
      });
      haloInst.frustumCulled = false;
      g.add(haloInst);
    }
    // Awnings: sloped canvas over a shop window, colour per shop.
    const byColor = new Map<number, [number, number, number][]>();
    for (const [x, z, yaw, k] of c.spec.awn) {
      const list = byColor.get(k % awningMats.length) ?? [];
      list.push([x, z, yaw]);
      byColor.set(k % awningMats.length, list);
    }
    const obj = new T.Object3D();
    for (const [k, list] of byColor) {
      const inst = new T.InstancedMesh(awningGeo, awningMats[k], list.length);
      list.forEach(([x, z, yaw], i) => {
        obj.position.set(x, 3.25, z);
        obj.rotation.set(0, yaw, 0);
        obj.rotateX(0.38);
        obj.scale.set(2.4, 0.05, 1.35);
        obj.updateMatrix();
        inst.setMatrixAt(i, obj.matrix);
      });
      inst.castShadow = false;
      inst.receiveShadow = true;
      g.add(inst);
    }
    c.base.add(g);
    c.detail = g;
  }

  // Lazy 3D grass-blade tufts & seasonal wildflowers sampled directly from each chunk's lawn triangles
  function buildGrassDetail(c: (typeof chunks)[number]) {
    const gg = new T.Group();
    const geo = c.groundGeo;
    if (geo) {
      const pos = geo.getAttribute('position') as T.BufferAttribute;
      const kind = geo.getAttribute('aKind') as T.BufferAttribute;
      const idx = geo.getIndex();
      if (pos && kind && idx) {
        const tris: { ax: number; az: number; bx: number; bz: number; cx: number; cz: number; area: number }[] = [];
        const pathTris: { ax: number; az: number; bx: number; bz: number; cx: number; cz: number; minX: number; maxX: number; minZ: number; maxZ: number }[] = [];
        let totalArea = 0;
        for (let i = 0; i < idx.count; i += 3) {
          const i0 = idx.getX(i), i1 = idx.getX(i + 1), i2 = idx.getX(i + 2);
          const k0 = Math.round(kind.getX(i0));
          const ax = pos.getX(i0), az = pos.getZ(i0);
          const bx = pos.getX(i1), bz = pos.getZ(i1);
          const cx = pos.getX(i2), cz = pos.getZ(i2);
          if (k0 === 4 || k0 === 0 || k0 === 1) {
            // Keep grass tufts off sand paths, roads and sidewalks that overlay lawn triangles
            pathTris.push({
              ax, az, bx, bz, cx, cz,
              minX: Math.min(ax, bx, cx) - 0.6, maxX: Math.max(ax, bx, cx) + 0.6,
              minZ: Math.min(az, bz, cz) - 0.6, maxZ: Math.max(az, bz, cz) + 0.6,
            });
            continue;
          }
          if (k0 !== 3) continue; // kind 3 = lawn
          const area = Math.abs((bx - ax) * (cz - az) - (cx - ax) * (bz - az)) * 0.5;
          if (area < 1.5) continue;
          tris.push({ ax, az, bx, bz, cx, cz, area });
          totalArea += area;
        }
        const onOverlay = (x: number, z: number) => {
          for (const t of pathTris) {
            if (x < t.minX || x > t.maxX || z < t.minZ || z > t.maxZ) continue;
            const d1 = (x - t.bx) * (t.az - t.bz) - (t.ax - t.bx) * (z - t.bz);
            const d2 = (x - t.cx) * (t.bz - t.cz) - (t.bx - t.cx) * (z - t.cz);
            const d3 = (x - t.ax) * (t.cz - t.az) - (t.cx - t.ax) * (z - t.az);
            const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
            const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
            if (!(hasNeg && hasPos)) return true;
          }
          return false;
        };
        if (totalArea > 8) {
          const maxTufts = small ? 340 : 1250;
          const target = Math.min(maxTufts, Math.max(40, Math.floor(totalArea / (small ? 26 : 10))));
          let seed = Math.abs(Math.floor(c.cx * 13 + c.cz * 37)) + 97;
          const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
          const tuftPts: [number, number, number, number][] = [];
          const accentPts: [number, number, number, number][] = [];
          const eifCos = Math.cos(0.372), eifSin = Math.sin(0.372);
          for (const tri of tris) {
            const n = Math.max(0, Math.round((tri.area / totalArea) * target));
            for (let k = 0; k < n; k++) {
              let r1 = rand(), r2 = rand();
              if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2; }
              const x = tri.ax + (tri.bx - tri.ax) * r1 + (tri.cx - tri.ax) * r2;
              const z = tri.az + (tri.bz - tri.az) * r1 + (tri.cz - tri.az) * r2;
              if (onOverlay(x, z)) continue;
              // Keep clear of the Eiffel Tower stone Parvis esplanade (156×156 m)
              const edx = x + 2735.1, edz = z - 1348.85;
              if (Math.abs(edx) < 110 && Math.abs(edz) < 110) {
                const lx = edx * eifCos - edz * eifSin, lz = edx * eifSin + edz * eifCos;
                if (Math.abs(lx) < 79.5 && Math.abs(lz) < 79.5) continue;
              }
              tuftPts.push([x, z, rand() * Math.PI * 2, 0.8 + rand() * 0.55]);
              if (rand() < 0.16) accentPts.push([x + (rand() - 0.5) * 0.5, z + (rand() - 0.5) * 0.5, rand() * Math.PI * 2, 0.7 + rand() * 0.65]);
            }
          }
          const o = new T.Object3D();
          if (tuftPts.length) {
            const inst = new T.InstancedMesh(grassTuftGeo, grassTuftMat, tuftPts.length);
            tuftPts.forEach(([x, z, yaw, sc], i) => {
              o.position.set(x, 0.025, z);
              o.rotation.set(0, yaw, 0);
              o.scale.set(sc, sc, sc);
              o.updateMatrix();
              inst.setMatrixAt(i, o.matrix);
            });
            inst.instanceMatrix.needsUpdate = true;
            gg.add(inst);
          }
          if (accentPts.length) {
            const acc = new T.InstancedMesh(lawnAccentGeo, lawnAccentMat, accentPts.length);
            accentPts.forEach(([x, z, yaw, sc], i) => {
              o.position.set(x, 0.14, z);
              o.rotation.set(0, yaw, 0);
              o.scale.setScalar(sc);
              o.updateMatrix();
              acc.setMatrixAt(i, o.matrix);
            });
            acc.instanceMatrix.needsUpdate = true;
            gg.add(acc);
          }
        }
      }
    }
    c.base.add(gg);
    c.grassDetail = gg;
  }

  // Lazy per-chunk flat ground triangle lookup (matches exact visual road/path/lawn Y so feet never sink).
  function getChunkGroundTris(c: (typeof chunks)[number]): Float32Array | null {
    if (c.groundTris !== undefined) return c.groundTris;
    const geo = c.groundGeo;
    if (!geo) return (c.groundTris = null);
    const pos = geo.getAttribute('position') as T.BufferAttribute | undefined;
    const kind = geo.getAttribute('aKind') as T.BufferAttribute | undefined;
    const idx = geo.getIndex();
    if (!pos || !kind || !idx) return (c.groundTris = null);
    const buf: number[] = [];
    for (let i = 0; i < idx.count; i += 3) {
      const i0 = idx.getX(i), i1 = idx.getX(i + 1), i2 = idx.getX(i + 2);
      const k = Math.round(kind.getX(i0));
      if (k !== 0 && k !== 3 && k !== 4) continue; // road 0.088, lawn 0.02, path 0.055 (sidewalks handled by walks.hit)
      const y = pos.getY(i0);
      if (y <= 0.005) continue;
      const ax = pos.getX(i0), az = pos.getZ(i0);
      const bx = pos.getX(i1), bz = pos.getZ(i1);
      const cx = pos.getX(i2), cz = pos.getZ(i2);
      buf.push(
        ax, az, bx, bz, cx, cz,
        Math.min(ax, bx, cx), Math.max(ax, bx, cx),
        Math.min(az, bz, cz), Math.max(az, bz, cz),
        y
      );
    }
    return (c.groundTris = buf.length ? new Float32Array(buf) : null);
  }

  function surfaceGroundAt(x: number, z: number): number {
    if (tram?.platform(x, z)) return 0.48;
    if (walks.hit(x, z)) return SIDEWALK_Y;
    let best = 0;
    for (const c of chunks) {
      if (Math.hypot(x - c.cx, z - c.cz) > c.r + 2) continue;
      const tris = getChunkGroundTris(c);
      if (!tris) continue;
      for (let i = 0; i < tris.length; i += 11) {
        const y = tris[i + 10];
        if (y <= best) continue;
        if (x < tris[i + 6] || x > tris[i + 7] || z < tris[i + 8] || z > tris[i + 9]) continue;
        const ax = tris[i], az = tris[i + 1];
        const bx = tris[i + 2], bz = tris[i + 3];
        const cx = tris[i + 4], cz = tris[i + 5];
        const d1 = (x - bx) * (az - bz) - (ax - bx) * (z - bz);
        const d2 = (x - cx) * (bz - cz) - (bx - cx) * (z - cz);
        const d3 = (x - ax) * (cz - az) - (cx - ax) * (z - az);
        if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) {
          best = y;
          if (best >= ROAD_Y - 1e-4) return best;
        }
      }
    }
    return best;
  }

  // Spatial grid of solid Parisian street furniture (lamps, Morris columns, Métro balustrades, benches)
  const PROP_CELL = 24;
  const propGrid = new Map<string, Array<{ x: number; z: number; r: number }>>();
  const addPropObs = (x: number, z: number, r: number) => {
    const k = Math.floor(x / PROP_CELL) + ',' + Math.floor(z / PROP_CELL);
    const list = propGrid.get(k);
    if (list) list.push({ x, z, r });
    else propGrid.set(k, [{ x, z, r }]);
  };
  for (const spec of meta.chunks) {
    for (const [x, z] of spec.lamps) addPropObs(x, z, 0.28);
    for (const [x, z] of spec.morris ?? []) addPropObs(x, z, 0.76);
    for (const [x, z, yaw] of spec.metros ?? []) {
      const sy = Math.sin(yaw), cy = Math.cos(yaw);
      addPropObs(x, z, 1.05);
      addPropObs(x - sy * 1.15, z - cy * 1.15, 1.02);
      addPropObs(x + sy * 1.15, z + cy * 1.15, 1.02);
    }
    for (const [x, z] of spec.benches) addPropObs(x, z, 0.42);
  }
  const hitPropObstacle = (x: number, z: number, r: number) => {
    const cx = Math.floor(x / PROP_CELL);
    const cz = Math.floor(z / PROP_CELL);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const list = propGrid.get(cx + dx + ',' + (cz + dz));
        if (!list) continue;
        for (const o of list) {
          const lim = o.r + r;
          const ox = x - o.x;
          const oz = z - o.z;
          if (ox * ox + oz * oz < lim * lim) return true;
        }
      }
    }
    return false;
  };

  let viewerX = Infinity, viewerZ = Infinity;
  let lastX = Infinity, lastZ = Infinity, lastEconomy: boolean | null = null;
  return {
    group,
    blocked: (x, z, r = 0.46) => blocks.hit(x, z, r) || hitPropObstacle(x, z, r * 0.85),
    pushOutOfPeople: (x, z, r = 0.46) => {
      const p1 = walkersOnPavement.pushOut(x, z, r);
      return traffic.pushOut(p1.x, p1.z, r);
    },
    groundAt: surfaceGroundAt,
    findNearestSeat(x, z, maxDist = 2.6) {
      let best: WorldSeat | null = null;
      let bestD = maxDist;
      for (const c of chunks) {
        if (!c.detail || !c.detail.visible || c.seats.length === 0) continue;
        if (Math.hypot(c.cx - x, c.cz - z) > c.r + maxDist + 2) continue;
        for (const s of c.seats) {
          const d = Math.hypot(s.x - x, s.z - z);
          if (d < bestD) {
            bestD = d;
            best = s;
          }
        }
      }
      return best;
    },
    update(x, z, economy) {
      // Vehicle detail uses the current position even when the buildings are unchanged.
      viewerX = x; viewerZ = z;
      if (Math.abs(x - lastX) + Math.abs(z - lastZ) < 6 && economy === lastEconomy) return;
      lastX = x; lastZ = z; lastEconomy = economy;
      const detailRange = economy ? 130 : small ? 185 : 270;
      const farCut = economy ? 1500 : small ? 1850 : 2500;
      const shadowRange = economy || small ? 0 : 115;
      for (const c of chunks) {
        const d = Math.hypot(c.cx - x, c.cz - z) - c.r;
        c.base.visible = d < farCut;
        const near = d < detailRange;
        if (near && !c.detail) buildDetail(c);
        if (c.detail) c.detail.visible = near;
        const nearGrass = d < (economy ? 65 : small ? 90 : 165);
        if (nearGrass && !c.grassDetail) buildGrassDetail(c);
        if (c.grassDetail) c.grassDetail.visible = nearGrass;
        if (c.fence) c.fence.visible = d < (economy ? 60 : small ? 90 : 140);
        const mesh = c.base.children[0];
        if (mesh instanceof T.Mesh && mesh.material === facade) mesh.castShadow = d < shadowRange;
      }
    },
    setNight(n) {
      night.value = n;
      lantern.emissiveIntensity = n * 2.2;
      lampHaloMat.opacity = Math.max(0, (n - 0.15) * 0.78);
      metroSignMat.emissiveIntensity = 0.12 + n * 0.95;
      morrisPosterMat.emissiveIntensity = 0.08 + n * 0.75;
    },
    setSeason(season) {
      const cfg: Record<SeasonId, { lawn: string; tuft: string; fleck: string; accent: string; str: number }> = {
        spring: { lawn: '#446b29', tuft: '#7aa84a', fleck: '#f6f3d8', accent: '#f8f5e0', str: 0.45 },
        summer: { lawn: '#345a22', tuft: '#65963e', fleck: '#f2e8a0', accent: '#f5df72', str: 0.32 },
        autumn: { lawn: '#4c5c26', tuft: '#88994c', fleck: '#cc8329', accent: '#cf7d24', str: 0.46 },
        winter: { lawn: '#4b5a46', tuft: '#7e8f76', fleck: '#d6e2e8', accent: '#c9d6dc', str: 0.35 },
      };
      const c = cfg[season];
      lawnTint.value.set(c.lawn);
      grassTuftMat.color.set(c.tuft);
      fleckCol.value.set(c.fleck);
      lawnAccentMat.color.set(c.accent);
      fleckStrength.value = c.str;
    },
    tick(dt, elapsed, share, local, raining = false) {
      windClock.value = elapsed;
      const on = group.visible && Number.isFinite(lastX);
      const railSlots = tram?.tick(dt, viewerX, viewerZ, on, small || !!lastEconomy, local) ?? 0;
      traffic.tick(dt, viewerX, viewerZ, night.value, on, !!lastEconomy, share, local, railSlots);
      walkersOnPavement.tick(dt, elapsed, lastX, lastZ, on && local, raining);
    },
    notifyPedestrians(x: number, z: number, radius = 15) {
      walkersOnPavement.notifyGreet(x, z, radius);
    },
    dispose() {
      tram?.dispose();
      traffic.dispose();
      walkersOnPavement.dispose();
      const resources = new Set<{ dispose(): void }>([
        facade, pave, hoopMat, paintMat, iron, balconyStone, lantern, lampHaloTex, lampHaloMat, lampHaloGeo,
        wood, chimneyMat, potMat,
        guimardGreen, stairDark, marbleTop, bistroChairMat, bistroRattan,
        metroSignTex, metroSignMat, morrisPosterTex, morrisPosterMat,
        grassBladeTex, grassTuftGeo, grassTuftMat, lawnAccentGeo, lawnAccentMat,
        awningGeo, ...awningMats,
      ]);
      group.traverse((n) => {
        if (n instanceof T.InstancedMesh) n.dispose();
        if (n instanceof T.Mesh) resources.add(n.geometry);
      });
      resources.forEach((r) => r.dispose());
    },
  };
}
