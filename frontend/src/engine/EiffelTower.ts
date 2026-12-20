import * as T from 'three';
import { paris } from '../data/paris';
import { Batch, stone } from './ParisGeometry';
import { limestoneGLSL } from './PalaceStone';

// Tour Eiffel (330 m tall, 125 m base, rotated to real Champ-de-Mars / OSM pier axes):
//   - Parvis de la Tour Eiffel esplanade (156×156 m patterned stone-sand plaza, central compass
//     medallion, cast-iron lamps, benches & garden perimeter curbs).
//   - 4 corner legs resting on 16 battered masonry pier blocks + cast-iron hydraulic shoes +
//     ground-level glass ticket/elevator pavilions, with accurate 4-pier collision so visitors
//     walk freely underneath the central arches.
//   - Authentic 3-tone "Brun Tour Eiffel" exponential curved lattice (darkest at base, lighter
//     warm bronze near the top) with double-scale diagonal X-bracing and horizontal diaphragms.
//   - 4 Sauvestre decorative semicircular lace arches with inner scalloped soffit fringe,
//     filigree spandrel rosettes, and vertical truss struts up to the 1st-floor girder.
//   - 1st floor (57.6 m) with procedural 72 French Scientists gilded frieze, cantilevered corbel
//     brackets, open-work railings, structural under-deck ribs, and 3 angled glass pavilions.
//   - 2nd floor (115.7 m) double-tier observation deck + arched upper gallery.
//   - Animated inclined leg elevators (ground ↔ 1F ↔ 2F) and vertical summit elevators (2F ↔ 3F).
//   - Summit (276.1 m) two-level deck, domed lantern cupola, broadcast spire to 330 m, blinking
//     aviation beacons, rotating twin lighthouse beams, and nighttime Parisian "Scintillement"
//     sparkle points (1 Points draw call, zero dynamic PointLights).

const [EX, EZ] = paris.eiffel;
const EIFFEL_YAW = 0.372; // matches real OSM pier orientation (Champ-de-Mars axis)
const COS = Math.cos(EIFFEL_YAW);
const SIN = Math.sin(EIFFEL_YAW);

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
    spawnLocal: [0, -29.5], // faces outward (-Z local) toward Seine, Grand Palais, Louvre & Notre-Dame!
    spawnHeading: Math.PI + EIFFEL_YAW,
  },
  '2F': {
    id: '2F',
    label: '2F 露天全景廊',
    altitudeLabel: '121.8 m',
    y: 121.85,
    outerHalf: 16.9,
    innerHalf: 5.2,
    spawnLocal: [0, -14.0],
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
  return [dx * COS - dz * SIN, dx * SIN + dz * COS];
}

export function eiffelDeckWorldSpawn(deck: EiffelDeckId): { x: number; y: number; z: number; heading: number } {
  const spec = EIFFEL_DECKS[deck];
  const [lx, lz] = spec.spawnLocal;
  return {
    x: EX + lx * COS + lz * SIN,
    y: spec.y,
    z: EZ - lx * SIN + lz * COS,
    heading: spec.spawnHeading,
  };
}

/** Active Eiffel observation deck height when player is elevated on the tower (> 45 m). */
export function eiffelDeckGround(x: number, z: number, y: number): number | undefined {
  if (y < 45) return undefined;
  const [lx, lz] = toEiffelLocal(x, z);
  const m = Math.max(Math.abs(lx), Math.abs(lz));
  if (y > 240 && m <= EIFFEL_DECKS.summit.outerHalf + 1.2) return EIFFEL_DECKS.summit.y;
  if (y > 95 && y <= 240 && m <= EIFFEL_DECKS['2F'].outerHalf + 1.2) return EIFFEL_DECKS['2F'].y;
  if (y >= 45 && y <= 95 && m <= EIFFEL_DECKS['1F'].outerHalf + 1.2) return EIFFEL_DECKS['1F'].y;
  return undefined;
}

/** Safety railings & central elevator core collision on Eiffel Tower observation decks. */
export function eiffelDeckBlocked(x: number, z: number, y: number, r = 0.46): boolean {
  if (y < 45) return false;
  const [lx, lz] = toEiffelLocal(x, z);
  const m = Math.max(Math.abs(lx), Math.abs(lz));
  const spec = y > 240 ? EIFFEL_DECKS.summit : y > 95 ? EIFFEL_DECKS['2F'] : EIFFEL_DECKS['1F'];
  if (m > spec.outerHalf - r) return true; // outer safety railing
  if (m < spec.innerHalf + r) return true; // inner atrium / elevator core
  return false;
}

export function eiffelBlocked(x: number, z: number, r = 0.46): boolean {
  const dx = x - EX;
  const dz = z - EZ;
  if (Math.abs(dx) > 78 + r || Math.abs(dz) > 78 + r) return false;
  // Inverse of Three.js Y-rotation (+EIFFEL_YAW)
  const lx = dx * COS - dz * SIN;
  const lz = dx * SIN + dz * COS;
  // Four corner masonry piers & ticket pavilions at (±48, ±48); central arch plaza is open.
  return Math.abs(Math.abs(lx) - PIER_CENTER) < PIER_HALF + r &&
    Math.abs(Math.abs(lz) - PIER_CENTER) < PIER_HALF + r;
}

export interface BuiltEiffel {
  group: T.Group;
  tick(elapsed: number): void;
  setNight(night: number): void;
}

// Smooth continuous Eiffel Tower curve (outer edge half-width and inner edge half-width at y)
// Matches real dimensions: 125 m base -> 70.6 m @ 57.6 m -> 41.0 m @ 115.7 m -> merges @ 190 m -> 12.8 m @ 276 m
function towerCurve(y: number): { outer: number; inner: number; center: number; half: number } {
  const outer =
    y <= 57.6
      ? 60.5 - (60.5 - 35.3) * Math.pow(y / 57.6, 0.88)
      : y <= 115.7
        ? 35.3 - (35.3 - 20.4) * Math.pow((y - 57.6) / 58.1, 0.86)
        : 20.4 * Math.exp(-0.74 * ((y - 115.7) / 160.4));
  const inner =
    y <= 57.6
      ? 35.5 - (35.5 - 21.8) * Math.pow(y / 57.6, 0.94)
      : y <= 115.7
        ? 21.8 - (21.8 - 11.4) * Math.pow((y - 57.6) / 58.1, 0.96)
        : Math.max(0, 11.4 * Math.pow(Math.max(0, 1 - (y - 115.7) / 74.3), 1.08));
  return {
    outer,
    inner,
    center: (outer + inner) * 0.5,
    half: (outer - inner) * 0.5,
  };
}

function towerStoneMat(mineral: T.Texture) {
  const m = new T.MeshStandardMaterial({ color: '#d0c6b2', roughness: 0.88, metalness: 0.02 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: mineral };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vEP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEP = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vEP;\n${limestoneGLSL}`)
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb *= limestone(vec2(vEP.x + vEP.z, vEP.y), vEP.y, 1.0);'
      );
  };
  m.customProgramCacheKey = () => 'eiffel-pier-stone-v2';
  return m;
}

function parvisGroundMat(mineral: T.Texture) {
  const m = new T.MeshStandardMaterial({ color: '#d7ccb6', roughness: 0.86, metalness: 0.02 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: mineral };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPV;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPV = position.xz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vPV;\n${limestoneGLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 p = vPV;
        float r = length(p);
        float a = atan(p.y, p.x);
        // Central compass medallion directly beneath the tower arches + radial stone bands + Champ-de-Mars gravel
        float spoke = 1. - smoothstep(.018, .05, abs(fract(a / (3.14159265 / 4.0)) - .5));
        float ring1 = 1. - smoothstep(.4, 1.0, abs(r - 18.0));
        float ring2 = 1. - smoothstep(.4, 1.1, abs(r - 34.0));
        float outerBorder = smoothstep(70.0, 74.5, max(abs(p.x), abs(p.y)));
        float tile = mortar(p / 1.8, vec2(.022));
        vec3 sand = vec3(.83, .78, .68);
        vec3 paver = vec3(.73, .69, .62);
        vec3 trim = vec3(.61, .58, .53);
        float inCenter = 1. - smoothstep(33.5, 35.5, r);
        vec3 col = mix(sand, paver, inCenter * .65 + outerBorder * .7);
        col = mix(col, trim, clamp((spoke * inCenter * .55) + ring1 * .75 + ring2 * .65, 0., 1.));
        // Subtle paver grid inside the central plaza and sand grain outside
        col *= (1. + .22 * mineral(p * 1.8) + .14 * mineral(p * 17.)) * (1. - .18 * tile * (inCenter + outerBorder));
        diffuseColor.rgb = col;`
      );
  };
  m.customProgramCacheKey = () => 'eiffel-parvis-v1';
  return m;
}

// Procedural 72 French Scientists gilded frieze texture (18 names per side of the 1st-floor girder)
const SCIENTIST_SIDES = [
  'SEGVIN · LALANDE · TRESCA · PONCELET · BRESSE · LAGRANGE · BELANGER · CUVIER · LAPLACE · DULONG · CHASLES · LAVOISIER · AMPERE · CHEVREUL · FLACHAT · NAVIER · LEGENDRE · CHAPTAL',
  'JAMIN · GAY-LUSSAC · FIZEAU · SCHNEIDER · LE CHATELIER · BERTHIER · BARRAL · DE DION · GOUIN · JOUSSELIN · BROCA · BECQUEREL · CORIOLIS · CAIL · TRIGER · GIFFARD · PERRIER · STURM',
  'CAUCHY · BELGRAND · REGNAULT · FRESNEL · DE PRONY · VICAT · EBELMEN · COULOMB · POINSOT · FOUCAULT · DELAUNAY · MORIN · HAUY · COMBES · THENARD · ARAGO · POISSON · MONGE',
  'PETIET · DAGUERRE · WURTZ · LE VERRIER · PERDONNET · DELAMBRE · MALUS · BREGUET · POLONCEAU · DUMAS · CLAPEYRON · BORDA · FOURIER · BICHAT · SAUVAGE · PELOUZE · CARNOT · LAME',
];

function makeScientistsFriezeMaterial(names: string): T.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 128;
  const g = c.getContext('2d')!;
  // Brun Tour Eiffel dark bronze frieze backing
  g.fillStyle = '#4e3f33';
  g.fillRect(0, 0, 2048, 128);
  // Top & bottom molded cornice lines
  g.fillStyle = '#735f4d';
  g.fillRect(0, 0, 2048, 14);
  g.fillRect(0, 114, 2048, 14);
  g.fillStyle = '#332820';
  g.fillRect(0, 14, 2048, 6);
  g.fillRect(0, 108, 2048, 6);
  // Vertical structural rivet ribs dividing the 18 scientist name bays
  const parts = names.split(' · ');
  const bayW = 2048 / parts.length;
  g.font = 'bold 21px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  parts.forEach((name, idx) => {
    const x0 = idx * bayW;
    // Recessed darker nameplate bay
    g.fillStyle = '#3f3228';
    g.fillRect(x0 + 6, 24, bayW - 12, 80);
    // Rivet pilaster border
    g.fillStyle = '#635141';
    g.fillRect(x0, 20, 6, 88);
    // Gleaming gilded scientist name
    g.fillStyle = '#e0bd68';
    g.fillText(name, x0 + bayW * 0.5, 65, bayW - 18);
  });
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return new T.MeshStandardMaterial({
    map: tex,
    roughness: 0.48,
    metalness: 0.42,
    emissive: '#ffcf78',
    emissiveMap: tex,
    emissiveIntensity: 0,
  });
}

// Nighttime Parisian "Scintillement" (sparkling Eiffel Tower twinkle points - 1 draw call!)
function buildSparkles(coords: number[]): { points: T.Points; uniformTime: { value: number }; uniformNight: { value: number } } {
  const count = coords.length / 3;
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    phases[i] = ((Math.sin(i * 12.9898 + 4.1414) * 43758.5453) % 1 + 1) % 1;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
  geo.setAttribute('aPhase', new T.BufferAttribute(phases, 1));
  const uTime = { value: 0 };
  const uNight = { value: 0 };
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { uTime, uNight },
    vertexShader: `
      attribute float aPhase;
      uniform float uTime;
      uniform float uNight;
      varying float vAlpha;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        // Staccato Parisian camera-flash twinkle: sharp bright flashes at staggered phases
        float wave = sin(uTime * (6.5 + aPhase * 5.0) + aPhase * 62.8318);
        float flash = pow(max(0.0, wave), 7.0);
        vAlpha = uNight * (0.24 + 1.0 * flash);
        float size = (8.0 + 16.0 * flash) * (260.0 / max(45.0, -mv.z));
        gl_PointSize = clamp(size, 2.5, 18.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        // Crisp 4-point star glint core
        float crossGlint = exp(-abs(c.x) * 14.0) * exp(-abs(c.y) * 5.0) + exp(-abs(c.y) * 14.0) * exp(-abs(c.x) * 5.0);
        float core = exp(-d * 7.5);
        float intensity = clamp(core + crossGlint * 0.45, 0.0, 1.0);
        vec3 col = mix(vec3(1.0, 0.85, 0.55), vec3(1.0, 0.98, 0.92), core);
        gl_FragColor = vec4(col, intensity * vAlpha);
      }
    `,
  });
  const points = new T.Points(geo, mat);
  points.frustumCulled = false;
  points.visible = false;
  return { points, uniformTime: uTime, uniformNight: uNight };
}

export function buildEiffelTower(root: T.Group, mineral: T.Texture): BuiltEiffel {
  const group = new T.Group();
  group.name = 'eiffel-tower';
  group.position.set(EX, 0, EZ);
  group.rotation.y = EIFFEL_YAW;

  // Authentic 3-shade "Brun Tour Eiffel" gradation (darkest base -> medium mid -> lighter warm top)
  const ironBase = new T.MeshStandardMaterial({
    color: '#5f4c3d',
    roughness: 0.54,
    metalness: 0.44,
    emissive: '#ffb95e',
    emissiveIntensity: 0,
  });
  const ironMid = new T.MeshStandardMaterial({
    color: '#715c4a',
    roughness: 0.52,
    metalness: 0.42,
    emissive: '#ffc36e',
    emissiveIntensity: 0,
  });
  const ironTop = new T.MeshStandardMaterial({
    color: '#826b57',
    roughness: 0.5,
    metalness: 0.4,
    emissive: '#ffce80',
    emissiveIntensity: 0,
  });
  const ironDark = new T.MeshStandardMaterial({
    color: '#46372c',
    roughness: 0.62,
    metalness: 0.48,
    emissive: '#eb9d42',
    emissiveIntensity: 0,
  });
  const trimGold = new T.MeshStandardMaterial({
    color: '#d4b064',
    roughness: 0.36,
    metalness: 0.65,
    emissive: '#ffd888',
    emissiveIntensity: 0,
  });
  const glass = new T.MeshStandardMaterial({
    color: '#2c424f',
    roughness: 0.14,
    metalness: 0.28,
    emissive: '#ffe2ad',
    emissiveIntensity: 0,
  });
  const elevatorCarMat = new T.MeshStandardMaterial({
    color: '#b84b31', // classic Parisian terracotta-red / bronze elevator cabin
    roughness: 0.42,
    metalness: 0.35,
    emissive: '#ffcf80',
    emissiveIntensity: 0.12,
  });
  const lampIron = stone('#1f2c25', 0.48, 0.55);
  const lampGlobe = new T.MeshStandardMaterial({
    color: '#fff4d6',
    emissive: '#ffcf82',
    emissiveIntensity: 0.08,
    roughness: 0.25,
  });
  const benchWood = stone('#755031', 0.72);
  const pierStone = towerStoneMat(mineral);
  const redLight = new T.MeshStandardMaterial({
    color: '#ff2b2b',
    emissive: '#ff1f1f',
    emissiveIntensity: 1.6,
    roughness: 0.25,
  });

  const ironAt = (y: number) => (y < 60 ? ironBase : y < 165 ? ironMid : ironTop);
  const b = new Batch();
  const sparkles: number[] = [];

  // ------------------------------------------------------------------
  // 1. Parvis de la Tour Eiffel (156 × 156 m patterned stone & sand plaza + lamps & benches)
  // ------------------------------------------------------------------
  const parvisGeo = new T.PlaneGeometry(156, 156);
  parvisGeo.rotateX(-Math.PI / 2);
  const parvisMesh = new T.Mesh(parvisGeo, parvisGroundMat(mineral));
  parvisMesh.position.y = 0.064;
  parvisMesh.receiveShadow = true;
  group.add(parvisMesh);

  // Subtle raised central compass ring directly under the tower
  b.place(new T.CylinderGeometry(3.2, 3.5, 0.14, 16), pierStone, 0, 0.08, 0, 1, 1, 1);
  b.place(new T.CylinderGeometry(1.6, 1.6, 0.17, 16), trimGold, 0, 0.09, 0, 1, 1, 1);

  // Parvis stone curbs, cast-iron lamps, and Champ-de-Mars benches around the esplanade
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const toSide = (u: number, d: number): [number, number] => [u * ca + d * sa, -u * sa + d * ca];
    // Low stone border curb with wide central entrance opening (|u| > 18 m)
    for (const sg of [-1, 1]) {
      const [cx, cz] = toSide(sg * 47.5, 75.5);
      b.box(pierStone, cx, 0.24, cz, 56, 0.48, 0.65, a);
    }
    // Cast-iron lamps & benches lining the parvis approaches
    for (const u of [-58, -36, -18, 18, 36, 58]) {
      const [lx, lz] = toSide(u, 72.2);
      b.column(lampIron, lx, 0.35, lz, 0.34, 0.7);
      b.column(lampIron, lx, 2.25, lz, 0.13, 3.6);
      b.place(new T.SphereGeometry(0.24, 7, 6), lampGlobe, lx, 4.18, lz, 1, 1.15, 1);
      if (Math.abs(u) === 36) {
        const [bx, bz] = toSide(u, 69.0);
        b.box(benchWood, bx, 0.45, bz, 2.1, 0.07, 0.5, a);
        b.box(benchWood, bx, 0.75, bz, 2.1, 0.4, 0.06, a);
        b.box(lampIron, bx - ca * 0.85, 0.23, bz + sa * 0.85, 0.08, 0.46, 0.52, a);
        b.box(lampIron, bx + ca * 0.85, 0.23, bz - sa * 0.85, 0.08, 0.46, 0.52, a);
      }
    }
  }

  // ------------------------------------------------------------------
  // 2. Four Masonry Foundation Piers (16 granite sub-piers + shoes + glass ticket pavilions)
  // ------------------------------------------------------------------
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = sx * PIER_CENTER, pz = sz * PIER_CENTER;
      // Wide stepped base plinth connecting the 4 masonry shoe pedestals of this corner leg
      b.box(pierStone, px, 0.55, pz, 25.0, 1.1, 25.0);
      // 4 distinct battered granite pedestals directly under the 4 iron corner chords!
      for (const cx of [-1, 1]) {
        for (const cz of [-1, 1]) {
          const sxp = px + cx * 9.2, szp = pz + cz * 9.2;
          b.place(new T.CylinderGeometry(3.4, 4.3, 3.1, 4, 1, false, Math.PI / 4), pierStone, sxp, 2.45, szp, 1, 1, 1);
          // Cast-iron hydraulic bearing shoe & bolted flange collar
          b.box(ironDark, sxp, 4.45, szp, 4.2, 1.15, 4.2);
          b.box(ironBase, sxp, 5.25, szp, 3.4, 0.75, 3.4);
        }
      }
      // Recessed glass-and-iron entrance/ticket kiosk nestled cleanly between the 4 sub-piers
      b.box(glass, px, 2.75, pz, 11.4, 3.4, 11.4);
      b.box(ironDark, px, 4.6, pz, 12.2, 0.45, 12.2);
      // Corner pilasters around kiosk glass
      for (const kx of [-5.7, 0, 5.7]) {
        for (const kz of [-5.7, 5.7]) {
          b.box(ironBase, px + kx, 2.75, pz + kz, 0.28, 3.5, 0.28);
          b.box(ironBase, px + kz, 2.75, pz + kx, 0.28, 3.5, 0.28);
        }
      }
    }
  }

  // ------------------------------------------------------------------
  // 3. Four Exponential Curved Lattice Legs (y = 5 m -> 190 m, continuous curve, 3-tone iron)
  // ------------------------------------------------------------------
  const legYs = [5.0, 14, 24, 35, 46, 57.6, 70, 84, 99, 115.7, 134, 152, 171, 190];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let i = 1; i < legYs.length; i++) {
        const y0 = legYs[i - 1], y1 = legYs[i];
        const p0 = towerCurve(y0), p1 = towerCurve(y1);
        const ym = (y0 + y1) * 0.5;
        const chordMat = ironAt(ym);
        const chordW = y0 < 58 ? 1.55 : y0 < 116 ? 1.15 : 0.88;
        const braceW = y0 < 58 ? 0.5 : y0 < 116 ? 0.38 : 0.32;

        const corner = (y: number, c: number, h: number, ax: number, az: number) =>
          new T.Vector3(sx * c + ax * h, y, sz * c + az * h);

        // 4 main corner box girders
        for (const ax of [-1, 1]) {
          for (const az of [-1, 1]) {
            const a = corner(y0, p0.center, p0.half, ax, az);
            const c = corner(y1, p1.center, p1.half, ax, az);
            b.beam(chordMat, a, c, chordW);
            // Sparkle points along outer edges of the curved legs
            if (ax === sx && az === sz) {
              sparkles.push((a.x + c.x) * 0.5, (a.y + c.y) * 0.5, (a.z + c.z) * 0.5);
              sparkles.push(a.x, a.y, a.z);
            }
          }
        }

        // Dense horizontal collars + X-bracing on ALL 4 faces of each leg
        const sub = y0 < 58 ? 3 : 2;
        for (let k = 0; k < sub; k++) {
          const t0 = k / sub, t1 = (k + 1) / sub;
          const ya = y0 + (y1 - y0) * t0, yb = y0 + (y1 - y0) * t1;
          const pa = towerCurve(ya), pb = towerCurve(yb);

          for (const side of [-1, 1]) {
            const p00 = corner(ya, pa.center, pa.half, -1, side);
            const p10 = corner(ya, pa.center, pa.half, 1, side);
            const p01 = corner(yb, pb.center, pb.half, -1, side);
            const p11 = corner(yb, pb.center, pb.half, 1, side);
            b.beam(ironDark, p00, p11, braceW);
            b.beam(ironDark, p10, p01, braceW);
            // Horizontal ring collar at every sub-tier below 1st floor, and every segment above
            if (k === 0 || y0 < 58) b.beam(chordMat, p00, p10, braceW * 1.15);

            const q00 = corner(ya, pa.center, pa.half, side, -1);
            const q10 = corner(ya, pa.center, pa.half, side, 1);
            const q01 = corner(yb, pb.center, pb.half, side, -1);
            const q11 = corner(yb, pb.center, pb.half, side, 1);
            b.beam(ironDark, q00, q11, braceW);
            b.beam(ironDark, q10, q01, braceW);
            if (k === 0 || y0 < 58) b.beam(chordMat, q00, q10, braceW * 1.15);
          }

          // Internal diagonal wind-bracing diaphragm across leg cross-section at major nodes
          if (k === 0 && i % 2 === 0 && y0 < 160) {
            b.beam(ironDark, corner(ya, pa.center, pa.half, -1, -1), corner(ya, pa.center, pa.half, 1, 1), braceW * 0.85);
            b.beam(ironDark, corner(ya, pa.center, pa.half, 1, -1), corner(ya, pa.center, pa.half, -1, 1), braceW * 0.85);
          }
        }
      }

      // Inclined steel elevator guide rails inside the West (-1,±1) & East (+1,±1) legs (y = 5 -> 115 m)
      if (sz === 1) {
        for (let i = 1; i <= 9; i++) {
          const y0 = legYs[i - 1], y1 = legYs[i];
          const p0 = towerCurve(y0), p1 = towerCurve(y1);
          b.beam(
            ironDark,
            new T.Vector3(sx * p0.center, y0, sz * p0.center),
            new T.Vector3(sx * p1.center, y1, sz * p1.center),
            0.52
          );
        }
      }
    }
  }

  // ------------------------------------------------------------------
  // 4. Unified Upper Tapering Spire (y = 190 m -> 276.1 m, seamless from towerCurve)
  // ------------------------------------------------------------------
  const upperYs = [190, 204, 218, 232, 246, 261, 276.1];
  for (let i = 1; i < upperYs.length; i++) {
    const y0 = upperYs[i - 1], y1 = upperYs[i];
    const w0 = towerCurve(y0).outer, w1 = towerCurve(y1).outer;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const a = new T.Vector3(sx * w0, y0, sz * w0);
        const c = new T.Vector3(sx * w1, y1, sz * w1);
        b.beam(ironTop, a, c, 0.88);
        sparkles.push((a.x + c.x) * 0.5, (a.y + c.y) * 0.5, (a.z + c.z) * 0.5);
      }
    }
    const sub = 3;
    for (let k = 0; k < sub; k++) {
      const t0 = k / sub, t1 = (k + 1) / sub;
      const ya = y0 + (y1 - y0) * t0, yb = y0 + (y1 - y0) * t1;
      const wa = towerCurve(ya).outer, wb = towerCurve(yb).outer;
      for (const side of [-1, 1]) {
        b.beam(ironDark, new T.Vector3(-wa, ya, side * wa), new T.Vector3(wb, yb, side * wb), 0.36);
        b.beam(ironDark, new T.Vector3(wa, ya, side * wa), new T.Vector3(-wb, yb, side * wb), 0.36);
        b.beam(ironDark, new T.Vector3(side * wa, ya, -wa), new T.Vector3(side * wb, yb, wb), 0.36);
        b.beam(ironDark, new T.Vector3(side * wa, ya, wa), new T.Vector3(side * wb, yb, -wb), 0.36);
        if (k === 0) {
          b.beam(ironTop, new T.Vector3(-wa, ya, side * wa), new T.Vector3(wa, ya, side * wa), 0.52);
          b.beam(ironTop, new T.Vector3(side * wa, ya, -wa), new T.Vector3(side * wa, ya, wa), 0.52);
        }
      }
      if (k === 1) {
        sparkles.push(0, ya, wa, 0, ya, -wa, wa, ya, 0, -wa, ya, 0);
      }
    }
  }
  // Vertical central elevator shaft lattice core (y = 116 -> 276 m)
  for (const sx of [-2.4, 2.4]) {
    for (const sz of [-2.4, 2.4]) {
      b.beam(ironDark, new T.Vector3(sx, 116, sz), new T.Vector3(sx, 276, sz), 0.38);
    }
  }
  for (let y = 124; y < 274; y += 10) {
    b.box(ironMid, 0, y, 0, 5.1, 0.35, 5.1);
  }
  // Intermediate transfer landing at y = 193 m (where the 4 legs kiss)
  b.box(ironMid, 0, 193, 0, 20.6, 2.4, 20.6);
  b.box(trimGold, 0, 193.5, 0, 21.1, 0.35, 21.1);

  // ------------------------------------------------------------------
  // 5. Four Iconic Sauvestre Decorative Lace Arches (y = 10..42 m)
  // ------------------------------------------------------------------
  const archSpanR = 37.6;
  const archSpringY = 10.5;
  const archRise = 29.8;
  const archSegs = 28;
  const rosetteGeo = new T.TorusGeometry(2.3, 0.24, 6, 16);
  const rosetteSmGeo = new T.TorusGeometry(1.35, 0.18, 6, 14);
  const laceDropGeo = new T.TorusGeometry(0.85, 0.14, 5, 10, Math.PI);
  laceDropGeo.rotateZ(Math.PI); // hang downward as scalloped wrought-iron fringe

  for (let face = 0; face < 4; face++) {
    const ang = (face * Math.PI) / 2;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    // Project face coordinate (u along span, y height) onto the real sloped outer face of the tower
    const toFace = (u: number, y: number, extraD = 0) => {
      const d = towerCurve(y).outer - 1.8 + extraD;
      return new T.Vector3(u * ca + d * sa, y, -u * sa + d * ca);
    };

    for (let i = 0; i < archSegs; i++) {
      const a0 = (i / archSegs) * Math.PI;
      const a1 = ((i + 1) / archSegs) * Math.PI;
      const u0 = -Math.cos(a0) * archSpanR, y0 = archSpringY + Math.sin(a0) * archRise;
      const u1 = -Math.cos(a1) * archSpanR, y1 = archSpringY + Math.sin(a1) * archRise;
      const y0o = y0 + 3.4, y1o = y1 + 3.4;

      // Deep double-layered arch chords (outer face & recessed inner thickness for 3D depth!)
      for (const depth of [0, -1.5]) {
        b.beam(ironBase, toFace(u0, y0, depth), toFace(u1, y1, depth), 0.95);
        b.beam(ironBase, toFace(u0, y0o, depth), toFace(u1, y1o, depth), 0.85);
      }
      // Fine diagonal zig-zag lattice inside the arch ring
      b.beam(ironDark, toFace(u0, y0), toFace(u1, y1o), 0.36);
      b.beam(ironDark, toFace(u0, y0o), toFace(u1, y1), 0.36);
      // Cross-tie between front and back arch flanges
      if (i % 2 === 0) {
        b.beam(ironDark, toFace(u0, y0, 0), toFace(u0, y0, -1.5), 0.32);
        b.beam(ironDark, toFace(u0, y0o, 0), toFace(u0, y0o, -1.5), 0.32);
      }

      // Signature hanging scalloped iron lace fringe along the underside of the arch!
      if (i > 1 && i < archSegs - 1) {
        const um = (u0 + u1) * 0.5, ym = (y0 + y1) * 0.5 - 0.55;
        const p = toFace(um, ym, -0.35);
        b.place(laceDropGeo, ironDark, p.x, p.y, p.z, 1, 1, 1, ang);
      }

      // Vertical lace spandrel lattice columns rising from the arch up to the 1st-floor truss (y = 53.2 m)
      if (i > 1 && i < archSegs - 1 && Math.abs(u0) < 35.5) {
        const topY = 53.2;
        b.beam(ironDark, toFace(u0, y0o), toFace(u0, topY), 0.42);
        if (i % 2 === 0) {
          // Cross bracing in the spandrel panels where height is tall
          const midY = (y0o + topY) * 0.5;
          if (topY - y0o > 7) {
            b.beam(ironDark, toFace(u0, midY), toFace(u1, topY), 0.26);
            b.beam(ironDark, toFace(u1, midY), toFace(u0, topY), 0.26);
          }
          sparkles.push(...toFace(u0, (y0 + y0o) * 0.5, 0.3).toArray());
        }
      }
    }

    // Filigree circular rosette rings in the left & right arch spandrels!
    for (const s of [-1, 1]) {
      const pBig = toFace(s * 28.5, 45.2, -0.2);
      b.place(rosetteGeo, ironMid, pBig.x, pBig.y, pBig.z, 1, 1, 1, ang);
      const pSm = toFace(s * 21.0, 48.0, -0.2);
      b.place(rosetteSmGeo, ironMid, pSm.x, pSm.y, pSm.z, 1, 1, 1, ang);
    }
  }

  // ------------------------------------------------------------------
  // 6. First Floor (57.6 m) & Second Floor (115.7 m) with 72-Scientist Frieze,
  //    Cantilevered Corbel Brackets, Open-Work Balustrades & Glass Pavilions
  // ------------------------------------------------------------------
  const friezeMats = SCIENTIST_SIDES.map((names) => makeScientistsFriezeMaterial(names));

  const buildObservationFloor = (
    y: number,
    outer: number,
    inner: number,
    girderH: number,
    isFirst: boolean
  ) => {
    const band = (outer - inner) / 2;
    const mid = (outer + inner) / 4;
    const halfO = outer / 2;
    const halfI = inner / 2;
    const mat = ironAt(y);

    // Structural perimeter & inner girders + ribbed steel underside (breaks flat slab look from below!)
    for (const s of [-1, 1]) {
      b.box(mat, 0, y - girderH * 0.48, s * mid, outer, girderH * 0.68, band);
      b.box(mat, s * mid, y - girderH * 0.48, 0, band, girderH * 0.68, inner);
      // Molded cornice overhangs at top & bottom of the main girder
      b.box(ironDark, 0, y - 0.35, s * (halfO + 0.35), outer + 1.2, 0.55, 0.75);
      b.box(ironDark, s * (halfO + 0.35), y - 0.35, 0, 0.75, 0.55, outer + 1.2);
      b.box(trimGold, 0, y - girderH * 0.84, s * (halfO + 0.15), outer + 0.5, 0.38, 0.38);
      b.box(trimGold, s * (halfO + 0.15), y - girderH * 0.84, 0, 0.38, 0.38, outer + 0.5);
    }

    // Underside structural ribs & cantilevered decorative corbel brackets (every ~4.5 m)
    const corbelStep = isFirst ? 4.4 : 3.8;
    for (let face = 0; face < 4; face++) {
      const ang = (face * Math.PI) / 2;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const pt = (u: number, yy: number, d: number) =>
        new T.Vector3(u * ca + d * sa, yy, -u * sa + d * ca);
      for (let u = -halfO + 3; u <= halfO - 3; u += corbelStep) {
        // Angled corbel bracket supporting the overhanging deck edge
        b.beam(ironDark, pt(u, y - girderH - 2.6, halfO - 2.6), pt(u, y - 0.5, halfO + 0.4), 0.42);
        // Under-deck transverse rib beam across the ceiling soffit (visible when looking up from ground!)
        b.beam(ironDark, pt(u, y - girderH * 0.88, halfI), pt(u, y - girderH * 0.88, halfO), 0.32);
      }
      // Open-work outer observation railing: top handrail, mid rail & vertical balusters
      const railD = halfO + 0.35;
      b.beam(ironDark, pt(-halfO, y + 1.35, railD), pt(halfO, y + 1.35, railD), 0.16);
      b.beam(ironDark, pt(-halfO, y + 0.72, railD), pt(halfO, y + 0.72, railD), 0.1);
      for (let u = -halfO; u <= halfO; u += 1.9) {
        b.beam(ironDark, pt(u, y, railD), pt(u, y + 1.35, railD), 0.11);
      }
      // Classic brass panoramic coin-operated viewing telescopes along each deck railing!
      for (const tu of [-halfO * 0.45, 0, halfO * 0.45]) {
        const tp = pt(tu, y + 1.32, railD - 0.85);
        b.column(ironDark, tp.x, y + 0.65, tp.z, 0.14, 1.3);
        b.box(trimGold, tp.x, tp.y, tp.z, 0.22, 0.18, 0.52, ang);
      }
      // Inner atrium safety railing
      b.beam(ironDark, pt(-halfI, y + 1.25, halfI), pt(halfI, y + 1.25, halfI), 0.14);
      // Sparkle nodes along deck corners & perimeter
      for (let u = -halfO + 4; u <= halfO - 4; u += 9) {
        sparkles.push(...pt(u, y + 0.2, railD + 0.2).toArray());
      }
    }

    if (isFirst) {
      // Attach the 4 historic 72 French Scientists gilded frieze panels around the 1st-floor girder!
      const friezeGeo = new T.PlaneGeometry(outer + 0.2, 2.9);
      for (let face = 0; face < 4; face++) {
        const ang = (face * Math.PI) / 2;
        const m = new T.Mesh(friezeGeo, friezeMats[face]);
        m.position.set(Math.sin(ang) * (halfO + 0.22), y - 2.2, Math.cos(ang) * (halfO + 0.22));
        m.rotation.y = ang;
        group.add(m);
      }
      // Three iconic 1st-floor modern glass pavilions (Madame Brasserie, Ferrié, Gustave Eiffel)
      const po = (halfO + halfI) * 0.5;
      for (const face of [0, 1, 2]) {
        const ang = (face * Math.PI) / 2;
        const px = Math.sin(ang) * po, pz = Math.cos(ang) * po;
        const w = face % 2 === 0 ? 34 : band * 0.62;
        const d = face % 2 === 0 ? band * 0.62 : 34;
        b.box(glass, px, y + 2.55, pz, w, 4.4, d);
        b.box(ironMid, px, y + 4.9, pz, w + 1.4, 0.55, d + 1.4);
        // Vertical glass mullion fins on pavilions
        const span = 32;
        for (let u = -span / 2; u <= span / 2; u += 4) {
          const mx = px + Math.cos(ang) * u, mz = pz - Math.sin(ang) * u;
          b.box(ironDark, mx, y + 2.55, mz, face % 2 === 0 ? 0.22 : d + 0.18, 4.5, face % 2 === 0 ? d + 0.18 : 0.22);
        }
      }
    } else {
      // 2nd Floor: Double-tier gallery (115.7 m lower promenade + 121.5 m Jules Verne arched upper deck)
      const upperW = outer * 0.84;
      b.box(glass, 0, y + 2.8, 0, upperW * 0.9, 4.6, upperW * 0.9);
      b.box(ironMid, 0, y + 5.5, 0, upperW + 1.2, 1.25, upperW + 1.2);
      b.box(trimGold, 0, y + 5.7, 0, upperW + 1.5, 0.35, upperW + 1.5);
      // Arched arcade pilasters around the 2nd-floor upper gallery
      for (let face = 0; face < 4; face++) {
        const ang = (face * Math.PI) / 2;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const d = upperW * 0.46;
        for (let u = -upperW * 0.42; u <= upperW * 0.42; u += 3.2) {
          b.box(ironDark, u * ca + d * sa, y + 2.8, -u * sa + d * ca, 0.34, 4.8, 0.34, ang);
        }
      }
      // Upper open-air 2F railing
      const r2 = upperW * 0.5 + 0.4;
      for (const s of [-1, 1]) {
        b.box(ironDark, 0, y + 6.75, s * r2, upperW + 0.8, 1.15, 0.22);
        b.box(ironDark, s * r2, y + 6.75, 0, 0.22, 1.15, upperW + 0.8);
      }
    }
  };

  buildObservationFloor(57.6, 71.4, 34.4, 4.8, true);
  buildObservationFloor(115.7, 41.6, 16.4, 4.2, false);

  // ------------------------------------------------------------------
  // 7. Third Floor / Summit (276.1 m -> 330 m): Two-tier Deck, Cupola & Broadcast Mast
  // ------------------------------------------------------------------
  b.box(ironTop, 0, 274.2, 0, 18.8, 3.8, 18.8);
  b.box(trimGold, 0, 275.4, 0, 19.3, 0.35, 19.3);
  // Lower enclosed summit gallery (276.1 m)
  b.box(glass, 0, 278.4, 0, 15.6, 4.4, 15.6);
  for (let face = 0; face < 4; face++) {
    const a = (face * Math.PI) / 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    for (let u = -7.2; u <= 7.2; u += 2.4) {
      b.box(ironDark, u * ca + 7.9 * sa, 278.4, -u * sa + 7.9 * ca, 0.24, 4.5, 0.24, a);
    }
  }
  // Upper open-air champagne deck (282.0 m) with 4-sided walkable open safety railing & telescopes!
  b.box(ironTop, 0, 281.2, 0, 17.8, 1.6, 17.8);
  for (let face = 0; face < 4; face++) {
    const a = (face * Math.PI) / 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const pt = (u: number, yy: number, d: number) => new T.Vector3(u * ca + d * sa, yy, -u * sa + d * ca);
    b.beam(ironDark, pt(-8.6, 283.35, 8.6), pt(8.6, 283.35, 8.6), 0.14);
    b.beam(ironDark, pt(-8.6, 282.72, 8.6), pt(8.6, 282.72, 8.6), 0.09);
    for (let u = -8.4; u <= 8.4; u += 1.4) {
      b.beam(ironDark, pt(u, 282.0, 8.6), pt(u, 283.35, 8.6), 0.09);
    }
    const tp = pt(0, 283.32, 7.6);
    b.column(ironDark, tp.x, 282.65, tp.z, 0.12, 1.3);
    b.box(trimGold, tp.x, tp.y, tp.z, 0.2, 0.18, 0.5, a);
  }
  // Gustave Eiffel's domed lantern cupola (282 -> 300 m, compact central core leaving wide open deck all around)
  b.column(ironTop, 0, 288.5, 0, 3.6, 12.2);
  b.column(glass, 0, 292.6, 0, 4.5, 3.8);
  b.place(new T.SphereGeometry(4.8, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), ironTop, 0, 294.4, 0, 1, 1.35, 1);
  b.place(new T.TorusGeometry(5.2, 0.25, 6, 16), trimGold, 0, 294.4, 0, 1, 1, 1);
  // Tapered lattice broadcast mast (300 -> 330 m) with dish rings
  b.column(ironTop, 0, 307.5, 0, 1.65, 17);
  b.column(ironMid, 0, 319.0, 0, 1.0, 10);
  b.column(ironDark, 0, 326.5, 0, 0.55, 7);
  for (const ry of [303, 310, 317]) {
    b.place(new T.TorusGeometry(2.1 - (ry - 303) * 0.06, 0.14, 6, 12), ironDark, 0, ry, 0, 1, 1, 1);
  }
  b.place(new T.SphereGeometry(0.95, 8, 6), redLight, 0, 330.2, 0, 1, 1, 1);
  sparkles.push(0, 285, 7, 0, 285, -7, 7, 285, 0, -7, 285, 0, 0, 304, 1.8, 0, 314, -1.2);

  b.finish(group, false);

  // ------------------------------------------------------------------
  // 8. Animated Inclined Leg Elevators (ground ↔ 1F ↔ 2F) & Vertical Summit Elevators (2F ↔ 3F)
  // ------------------------------------------------------------------
  const elevGeo = new T.BoxGeometry(3.4, 2.8, 3.4);
  const elevGlassGeo = new T.BoxGeometry(3.52, 1.4, 3.52);
  const makeElevator = () => {
    const g = new T.Group();
    g.add(new T.Mesh(elevGeo, elevatorCarMat));
    g.add(new T.Mesh(elevGlassGeo, glass));
    group.add(g);
    return g;
  };
  const legElevW = makeElevator();
  const legElevE = makeElevator();
  const sumElevA = makeElevator();
  const sumElevB = makeElevator();
  sumElevA.scale.set(0.72, 0.85, 0.72);
  sumElevB.scale.set(0.72, 0.85, 0.72);

  // ------------------------------------------------------------------
  // 9. Nighttime Parisian Sparkle Points + Rotating Twin Summit Lighthouse Beams
  // ------------------------------------------------------------------
  const { points: sparklePoints, uniformTime: sparkleTime, uniformNight: sparkleNight } = buildSparkles(sparkles);
  group.add(sparklePoints);

  const beaconPivot = new T.Group();
  beaconPivot.position.set(0, 293.5, 0);
  const beamOpacity = { value: 0 };
  // Soft volumetric searchlight shader: fades smoothly along length & edges (no hard cone rim!)
  const beamMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    uniforms: { uOpacity: beamOpacity },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNorm;
      varying vec3 vView;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNorm = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNorm;
      varying vec3 vView;
      void main() {
        // ConeGeometry uv.y = 1 at apex (lantern) -> 0 at far open mouth
        float along = pow(clamp(vUv.y, 0.0, 1.0), 1.65) * smoothstep(0.0, 0.25, vUv.y);
        float edge = pow(abs(dot(normalize(vNorm), normalize(vView))), 1.35);
        float alpha = along * edge * uOpacity;
        gl_FragColor = vec4(1.0, 0.96, 0.84, alpha);
      }
    `,
  });
  const coneGeo = new T.ConeGeometry(16, 220, 16, 1, true);
  coneGeo.translate(0, -110, 0);
  coneGeo.rotateZ(Math.PI / 2);
  for (const dir of [-1, 1]) {
    const beam = new T.Mesh(coneGeo, beamMat);
    beam.rotation.y = dir > 0 ? 0 : Math.PI;
    beam.rotation.z = -0.045;
    beaconPivot.add(beam);
  }
  beaconPivot.visible = false;
  group.add(beaconPivot);

  root.add(group);
  let nightLevel = 0;

  return {
    group,
    setNight(n: number) {
      nightLevel = n;
      ironBase.emissiveIntensity = n * 0.28;
      ironMid.emissiveIntensity = n * 0.34;
      ironTop.emissiveIntensity = n * 0.42;
      ironDark.emissiveIntensity = n * 0.14;
      trimGold.emissiveIntensity = n * 0.78;
      glass.emissiveIntensity = n * 1.55;
      lampGlobe.emissiveIntensity = 0.08 + n * 2.3;
      elevatorCarMat.emissiveIntensity = 0.12 + n * 0.9;
      for (const fm of friezeMats) fm.emissiveIntensity = n * 0.65;
      beaconPivot.visible = n > 0.12;
      beamOpacity.value = Math.max(0, (n - 0.12) * 0.34);
      sparklePoints.visible = n > 0.12;
      sparkleNight.value = Math.max(0, (n - 0.12) / 0.88);
    },
    tick(elapsed: number) {
      // Inclined leg elevators smoothly travel ground (7 m) <-> 2nd floor (112 m)
      const cyc1 = 0.5 - 0.5 * Math.cos(elapsed * 0.11);
      const cyc2 = 0.5 - 0.5 * Math.cos(elapsed * 0.11 + Math.PI);
      const yW = 7.0 + cyc1 * 105.0;
      const yE = 7.0 + cyc2 * 105.0;
      const cW = towerCurve(yW).center;
      const cE = towerCurve(yE).center;
      legElevW.position.set(-cW, yW, cW);
      legElevE.position.set(cE, yE, cE);

      // Vertical summit elevators travel 2nd floor (120 m) <-> summit (272 m)
      const sy1 = 120.0 + (0.5 - 0.5 * Math.cos(elapsed * 0.09)) * 152.0;
      const sy2 = 120.0 + (0.5 - 0.5 * Math.cos(elapsed * 0.09 + Math.PI)) * 152.0;
      sumElevA.position.set(-1.35, sy1, 0);
      sumElevB.position.set(1.35, sy2, 0);

      // Aviation beacon gentle pulse
      redLight.emissiveIntensity = 1.1 + 1.0 * Math.max(0, Math.sin(elapsed * 2.6));

      if (nightLevel > 0.12) {
        beaconPivot.rotation.y = elapsed * 0.42;
        sparkleTime.value = elapsed;
      }
    },
  };
}
