import * as T from 'three';
import { paris } from '../data/paris';
import { Batch, stone } from './ParisGeometry';
import { limestoneGLSL } from './PalaceStone';
import type { WorldSeat } from './WorldArchitectures';

// Place de la Concorde (patterned stone plaza, upgraded Luxor Obelisk with hieroglyph &
// 1836 transport relief panels, Fontaine des Fleuves & Fontaine des Mers) and
// Jardin des Tuileries (sculpted stone basin rims, animated fountain jets, green iron chairs).

const [CX, CZ] = paris.concorde;

// Exact OSM water polygon centers from parisBanks.json
const CONCORDE_FOUNTAINS: [number, number][] = [
  [-1179.8, -150.3], // Fontaine des Fleuves (north)
  [-1191.3, -23.4],  // Fontaine des Mers (south)
];

const TUILERIES_ROUND_POOLS: [number, number, number, number, boolean][] = [
  // [x, z, radius, jetHeight, withChairs]
  [-523.2, -25.6, 19.8, 6.2, true],   // Grand Bassin Rond
  [-941.8, -64.8, 32.5, 7.6, true],   // Bassin Octogonal
  [-445.2, -83.0, 11.6, 2.4, false],  // Tuileries north-east basin
  [-457.2, 48.6, 11.5, 2.4, false],   // Tuileries south-east basin
  // Rond-Point des Champs-Élysées 6 fountains
  [-2075.7, -205.6, 4.7, 2.6, false],
  [-2107.4, -195.3, 4.5, 2.6, false],
  [-2046.8, -190.0, 4.7, 2.6, false],
  [-2110.6, -148.3, 4.7, 2.6, false],
  [-2049.7, -142.7, 4.5, 2.6, false],
  [-2081.5, -132.9, 4.6, 2.6, false],
];

const TUILERIES_RECT_POOLS: [number, number, number, number][] = [
  [-647.4, -74.6, 37.3, 16.8],
  [-654.2, -0.2, 37.8, 17.3],
];

export function squaresBlocked(x: number, z: number, r = 0.46): boolean {
  // Obelisk fence & pedestal
  if (Math.hypot(x - CX, z - CZ) < 7.1 + r) return true;
  // Concorde fountains (already blocked by water polygons, add curb margin)
  for (const [fx, fz] of CONCORDE_FOUNTAINS) {
    if (Math.hypot(x - fx, z - fz) < 8.1 + r) return true;
  }
  return false;
}

function makeHieroglyphTexture(): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 1024;
  const g = c.getContext('2d')!;
  // Pink Aswan granite base
  const grad = g.createLinearGradient(0, 0, 0, 1024);
  grad.addColorStop(0, '#c7a48b');
  grad.addColorStop(0.5, '#be9980');
  grad.addColorStop(1, '#ae8870');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 1024);
  // Subtle mineral speckles
  for (let i = 0; i < 1800; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    g.fillStyle = i % 2 ? 'rgba(65,42,30,0.09)' : 'rgba(245,226,205,0.09)';
    g.fillRect(Math.abs(x) * 256, Math.abs(y) * 1024, 3, 3);
  }
  // Three classic vertical incised columns of hieroglyphs & cartouches
  const cols = [52, 128, 204];
  g.strokeStyle = 'rgba(72,48,34,0.52)';
  g.fillStyle = 'rgba(72,48,34,0.46)';
  g.lineWidth = 2.5;
  for (const x of [24, 90, 166, 232]) {
    g.beginPath();
    g.moveTo(x, 22);
    g.lineTo(x, 995);
    g.stroke();
  }
  for (let ci = 0; ci < cols.length; ci++) {
    const cx = cols[ci];
    for (let row = 0; row < 28; row++) {
      const y = 36 + row * 34;
      const seed = (ci * 37 + row * 17) % 9;
      if (row % 7 === 2) {
        // Royal cartouche oval
        g.strokeRect(cx - 17, y - 10, 34, 24);
        g.beginPath();
        g.arc(cx, y - 2, 5, 0, Math.PI * 2);
        g.fill();
        g.fillRect(cx - 10, y + 6, 20, 4);
      } else if (seed === 0) {
        // Ankh-like glyph
        g.beginPath();
        g.arc(cx, y - 4, 5, 0, Math.PI * 2);
        g.stroke();
        g.fillRect(cx - 2, y + 1, 4, 12);
        g.fillRect(cx - 9, y + 4, 18, 3);
      } else if (seed === 1 || seed === 5) {
        // Winged / bird silhouette + bar
        g.fillRect(cx - 14, y - 6, 28, 4);
        g.beginPath();
        g.moveTo(cx - 10, y + 10);
        g.lineTo(cx - 3, y - 1);
        g.lineTo(cx + 12, y + 5);
        g.lineTo(cx + 6, y + 12);
        g.closePath();
        g.fill();
      } else if (seed === 2 || seed === 6) {
        // Scarab / sun disk + twin bars
        g.beginPath();
        g.arc(cx, y - 2, 7, 0, Math.PI * 2);
        g.fill();
        g.fillRect(cx - 14, y + 8, 28, 3);
      } else if (seed === 3 || seed === 7) {
        // Reed leaf & wavy water lines
        g.fillRect(cx - 12, y - 8, 5, 19);
        g.fillRect(cx - 3, y - 5, 16, 3);
        g.fillRect(cx - 3, y + 1, 16, 3);
        g.fillRect(cx - 3, y + 7, 16, 3);
      } else {
        // Eye / crescent + chevron
        g.beginPath();
        g.ellipse(cx, y + 1, 13, 6, 0, 0, Math.PI * 2);
        g.stroke();
        g.beginPath();
        g.arc(cx, y + 1, 3.5, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makePedestalReliefTexture(): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d')!;
  // Rose-grey Breton granite background
  g.fillStyle = '#9c8c7f';
  g.fillRect(0, 0, 512, 512);
  // Recessed bronze/granite panel frame
  g.strokeStyle = '#6f6258';
  g.lineWidth = 14;
  g.strokeRect(24, 24, 464, 464);
  // Gilded 1836 engineering diagram (hoisting the obelisk with timber derricks & ropes)
  g.strokeStyle = '#d9b55b';
  g.fillStyle = '#d9b55b';
  g.lineWidth = 5;
  // Base line
  g.beginPath();
  g.moveTo(64, 385);
  g.lineTo(448, 385);
  g.stroke();
  // Diagonal obelisk being hoisted
  g.save();
  g.translate(256, 360);
  g.rotate(-0.42);
  g.fillRect(-16, -220, 32, 220);
  g.restore();
  // Timber A-frame derricks & tension cables
  g.lineWidth = 3.5;
  for (const x of [115, 395]) {
    g.beginPath();
    g.moveTo(x - 30, 385);
    g.lineTo(x, 125);
    g.lineTo(x + 30, 385);
    g.stroke();
    for (const ty of [185, 250, 315]) {
      g.beginPath();
      g.moveTo(x, 125);
      g.lineTo(256, ty);
      g.stroke();
    }
  }
  // Latin inscription bars along bottom
  g.fillStyle = 'rgba(217,181,91,0.85)';
  g.fillRect(105, 412, 302, 7);
  g.fillRect(135, 430, 242, 6);
  g.fillRect(165, 446, 182, 5);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function concordePlazaMaterial(mineral: T.Texture) {
  const m = new T.MeshStandardMaterial({ color: '#d7cdb8', roughness: 0.84, metalness: 0.02 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: mineral };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vCP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCP = position.xz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vCP;\n${limestoneGLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 p = vCP;
        float r = length(p);
        float a = atan(p.y, p.x);
        // Radial French granite/limestone plaza bands around the Luxor Obelisk
        float spoke = 1. - smoothstep(.015, .045, abs(fract(a / (3.14159265 / 8.)) - .5));
        float ring = 1. - smoothstep(.0, .06, abs(fract(r / 14.0) - .5));
        float tile = mortar(p / 1.4, vec2(.025));
        vec3 warm = vec3(.84, .79, .70);
        vec3 granite = vec3(.66, .64, .60);
        vec3 col = mix(warm, granite, clamp(spoke * .55 + ring * .45 + step(78., r) * .25, 0., 1.));
        col *= (1. + .22 * mineral(p * 1.9) + .12 * mineral(p * 19.)) * (1. - .18 * tile);
        diffuseColor.rgb = col;`
      );
  };
  m.customProgramCacheKey = () => 'concorde-plaza-v1';
  return m;
}

export interface BuiltSquares {
  group: T.Group;
  seats: WorldSeat[];
  tick(elapsed: number): void;
}

export function buildParisSquares(root: T.Group, mineral: T.Texture): BuiltSquares {
  const group = new T.Group();
  group.name = 'paris-squares';

  const b = new Batch();
  const limestone = stone('#d6cab4', 0.86);
  const granite = stone('#9f9184', 0.78);
  const darkBronze = stone('#283831', 0.38, 0.58);
  const patinaBronze = stone('#3b594d', 0.44, 0.48);
  const gold = stone('#d8b14c', 0.24, 0.88);
  const iron = stone('#1b2420', 0.45, 0.62);
  const chairGreen = stone('#2f523a', 0.55, 0.35);

  // ------------------------------------------------------------------
  // 1. Place de la Concorde patterned stone esplanade (sits below road 0.062, above path 0.047)
  // ------------------------------------------------------------------
  const plazaShape = new T.Shape();
  // Classic chamfered octagon around the Concorde axis (190 m × 175 m)
  const hx = 92, hz = 86, ch = 26;
  plazaShape.moveTo(-hx + ch, -hz);
  plazaShape.lineTo(hx - ch, -hz);
  plazaShape.lineTo(hx, -hz + ch);
  plazaShape.lineTo(hx, hz - ch);
  plazaShape.lineTo(hx - ch, hz);
  plazaShape.lineTo(-hx + ch, hz);
  plazaShape.lineTo(-hx, hz - ch);
  plazaShape.lineTo(-hx, -hz + ch);
  plazaShape.closePath();
  const plazaGeo = new T.ShapeGeometry(plazaShape);
  plazaGeo.rotateX(-Math.PI / 2);
  const plazaMesh = new T.Mesh(plazaGeo, concordePlazaMaterial(mineral));
  plazaMesh.position.set(CX, 0.072, CZ);
  plazaMesh.receiveShadow = true;
  group.add(plazaMesh);

  // ------------------------------------------------------------------
  // 2. Luxor Obelisk (32 m total) with carved hieroglyph shaft & gilded transport diagrams
  // ------------------------------------------------------------------
  // Raised circular stone island + perimeter railing
  b.column(limestone, CX, 0.14, CZ, 7.6, 0.28);
  b.column(granite, CX, 0.42, CZ, 5.4, 0.36);
  // Stepped pedestal base + dado + cornice (h = 8.9 m)
  b.box(granite, CX, 1.35, CZ, 6.2, 1.5, 6.2);
  b.box(granite, CX, 2.55, CZ, 5.1, 0.95, 5.1);
  b.box(granite, CX, 5.45, CZ, 4.1, 4.85, 4.1);
  b.box(granite, CX, 8.2, CZ, 4.65, 0.72, 4.65);
  b.box(granite, CX, 8.78, CZ, 3.3, 0.48, 3.3);

  // Gilded transport diagram relief panels on all 4 pedestal faces
  const reliefMat = new T.MeshStandardMaterial({
    map: makePedestalReliefTexture(),
    roughness: 0.62,
    metalness: 0.22,
  });
  const reliefPlane = new T.PlaneGeometry(3.2, 3.6);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const m = new T.Mesh(reliefPlane, reliefMat);
    m.position.set(CX + Math.sin(a) * 2.08, 5.45, CZ + Math.cos(a) * 2.08);
    m.rotation.y = a;
    group.add(m);
  }

  // Tapered pink Aswan granite shaft (h = 22.83 m) with hieroglyph texture
  const shaftMat = new T.MeshStandardMaterial({
    map: makeHieroglyphTexture(),
    roughness: 0.72,
    metalness: 0.05,
  });
  // CylinderGeometry with 4 radial segments rotated 45° creates a clean 4-sided tapered obelisk shaft
  const shaftGeo = new T.CylinderGeometry(1.08, 1.72, 22.83, 4, 1, false, Math.PI / 4);
  const shaft = new T.Mesh(shaftGeo, shaftMat);
  shaft.position.set(CX, 9.0 + 11.415, CZ);
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  group.add(shaft);

  // Gleaming gilded pyramidion cap (h = 3.55 m)
  b.place(new T.ConeGeometry(1.08, 3.55, 4, 1, false, Math.PI / 4), gold, CX, 31.83 + 1.775, CZ, 1, 1, 1);

  // Wrought-iron perimeter fence posts & gilded spear tips around the obelisk island
  const fenceR = 6.95;
  const fenceCount = 24;
  for (let i = 0; i < fenceCount; i++) {
    const a = (i / fenceCount) * Math.PI * 2;
    const px = CX + Math.cos(a) * fenceR;
    const pz = CZ + Math.sin(a) * fenceR;
    b.column(iron, px, 1.05, pz, 0.07, 1.65);
    b.place(new T.ConeGeometry(0.08, 0.24, 5), gold, px, 1.98, pz, 1, 1, 1);
    const na = ((i + 1) / fenceCount) * Math.PI * 2;
    const nx = CX + Math.cos(na) * fenceR;
    const nz = CZ + Math.sin(na) * fenceR;
    b.beam(iron, new T.Vector3(px, 1.58, pz), new T.Vector3(nx, 1.58, nz), 0.06);
    b.beam(iron, new T.Vector3(px, 0.55, pz), new T.Vector3(nx, 0.55, nz), 0.06);
  }

  // ------------------------------------------------------------------
  // 3. Fontaine des Fleuves & Fontaine des Mers (two-tier gilded bronze fountains)
  // ------------------------------------------------------------------
  const jetSpecs: { x: number; z: number; baseY: number; height: number; radius: number; type: 'concorde' | 'spray' }[] = [];

  for (const [fx, fz] of CONCORDE_FOUNTAINS) {
    // Sculpted stone basin curb ring (16 segments around r = 7.7 m)
    const rimR = 7.7;
    const segs = 16;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const midA = (a0 + a1) / 2;
      const len = 2 * rimR * Math.sin(Math.PI / segs) + 0.16;
      const mx = fx + Math.cos(midA) * rimR;
      const mz = fz + Math.sin(midA) * rimR;
      b.box(limestone, mx, 0.42, mz, len, 0.84, 0.78, -midA + Math.PI / 2);
      b.box(limestone, mx, 0.88, mz, len + 0.06, 0.14, 0.94, -midA + Math.PI / 2);
    }
    // Central octagonal masonry & bronze pedestal
    b.column(darkBronze, fx, 1.1, fz, 2.35, 1.8);
    // 6 seated allegorical bronze figures / triton pedestals around the lower tier
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sx = fx + Math.cos(a) * 2.15;
      const sz = fz + Math.sin(a) * 2.15;
      b.box(darkBronze, sx, 1.25, sz, 0.82, 1.5, 0.82, -a);
      b.column(patinaBronze, sx, 2.35, sz, 0.42, 1.05);
      b.place(new T.SphereGeometry(0.28, 7, 6), gold, sx, 2.95, sz, 1, 1, 1);
    }
    // Lower grand flared bronze tazza (y = 3.4 m, r = 4.25 m)
    b.place(new T.CylinderGeometry(4.25, 2.1, 0.85, 16), darkBronze, fx, 3.25, fz, 1, 1, 1);
    b.place(new T.CylinderGeometry(4.38, 4.25, 0.22, 16), gold, fx, 3.74, fz, 1, 1, 1);
    // Upper sculpted stem & 3 gilded child/triton figures
    b.column(patinaBronze, fx, 5.1, fz, 1.15, 2.55);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      b.column(gold, fx + Math.cos(a) * 1.15, 4.95, fz + Math.sin(a) * 1.15, 0.34, 1.65);
    }
    // Upper bronze tazza (y = 6.5 m, r = 2.15 m) + finial
    b.place(new T.CylinderGeometry(2.15, 0.95, 0.65, 14), darkBronze, fx, 6.45, fz, 1, 1, 1);
    b.place(new T.CylinderGeometry(2.24, 2.15, 0.16, 14), gold, fx, 6.82, fz, 1, 1, 1);
    b.column(gold, fx, 7.65, fz, 0.42, 1.55);
    b.place(new T.SphereGeometry(0.45, 8, 6), gold, fx, 8.55, fz, 1, 1.25, 1);

    jetSpecs.push({ x: fx, z: fz, baseY: 3.75, height: 5.5, radius: 4.3, type: 'concorde' });
  }

  // ------------------------------------------------------------------
  // 4. Tuileries & Rond-Point Basins: limestone coping rims, jets & green iron chairs
  // ------------------------------------------------------------------
  const seats: WorldSeat[] = [];
  for (let pi = 0; pi < TUILERIES_ROUND_POOLS.length; pi++) {
    const [px, pz, rad, jetH, withChairs] = TUILERIES_ROUND_POOLS[pi];
    const segs = rad > 25 ? 8 : rad > 15 ? 24 : 16; // Bassin Octogonal is 8-sided!
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2 + (segs === 8 ? Math.PI / 8 : 0);
      const a1 = ((i + 1) / segs) * Math.PI * 2 + (segs === 8 ? Math.PI / 8 : 0);
      const midA = (a0 + a1) / 2;
      const len = 2 * rad * Math.sin(Math.PI / segs) + 0.18;
      const mx = px + Math.cos(midA) * rad;
      const mz = pz + Math.sin(midA) * rad;
      b.box(limestone, mx, 0.34, mz, len, 0.68, 0.65, -midA + Math.PI / 2);
      b.box(limestone, mx, 0.72, mz, len + 0.08, 0.12, 0.82, -midA + Math.PI / 2);
    }
    // Central stone fountain pedestal
    b.column(limestone, px, 0.55, pz, Math.min(2.1, rad * 0.12), 1.1);
    b.column(darkBronze, px, 1.25, pz, 0.45, 0.45);
    jetSpecs.push({ x: px, z: pz, baseY: 1.4, height: jetH, radius: Math.min(2.2, jetH * 0.34), type: 'spray' });

    // Classic green Parisian iron garden chairs (« chaises des Tuileries ») around the main basins
    if (withChairs) {
      const chairR = rad + 3.2;
      const count = rad > 25 ? 24 : 16;
      for (let i = 0; i < count; i++) {
        // Leave clear gaps along the east-west central walk
        const a = (i / count) * Math.PI * 2 + 0.18;
        if (Math.abs(Math.sin(a)) < 0.22) continue;
        // Slight organic jitter so chairs look casually moved by Parisians
        const jitterA = Math.sin(i * 7.3 + px) * 0.06;
        const jitterR = Math.cos(i * 5.1 + pz) * 0.45;
        const cx = px + Math.cos(a + jitterA) * (chairR + jitterR);
        const cz = pz + Math.sin(a + jitterA) * (chairR + jitterR);
        const yaw = Math.atan2(px - cx, pz - cz) + Math.sin(i * 11.7) * 0.28;
        const sy = Math.sin(yaw), cy = Math.cos(yaw);
        // Seat, tilted backrest, 4 thin legs
        b.box(chairGreen, cx, 0.44, cz, 0.46, 0.04, 0.46, yaw);
        b.box(chairGreen, cx - sy * 0.22, 0.74, cz - cy * 0.22, 0.46, 0.44, 0.04, yaw);
        for (const lx of [-0.19, 0.19]) {
          for (const lz of [-0.19, 0.19]) {
            b.box(chairGreen, cx + cy * lx + sy * lz, 0.22, cz - sy * lx + cy * lz, 0.035, 0.44, 0.035, yaw);
          }
        }
        seats.push({
          id: `tuileries-chair-${pi}-${i}`,
          x: cx,
          y: 0.055,
          z: cz,
          seatHeight: 0.46,
          heading: yaw,
          standX: cx + sy * 0.68,
          standZ: cz + cy * 0.68,
          label: '杜乐丽花园绿铁椅',
        });
      }
    }
  }

  // Rectangular Tuileries side basins coping
  for (const [rx, rz, rw, rd] of TUILERIES_RECT_POOLS) {
    const hw = rw / 2, hd = rd / 2;
    b.box(limestone, rx, 0.32, rz - hd, rw + 0.6, 0.64, 0.62);
    b.box(limestone, rx, 0.32, rz + hd, rw + 0.6, 0.64, 0.62);
    b.box(limestone, rx - hw, 0.32, rz, 0.62, 0.64, rd + 0.6);
    b.box(limestone, rx + hw, 0.32, rz, 0.62, 0.64, rd + 0.6);
  }

  b.finish(group, false);

  // ------------------------------------------------------------------
  // 5. Animated shimmering water jets & falling curtains (1 shared material)
  // ------------------------------------------------------------------
  const waterJetMat = new T.MeshStandardMaterial({
    color: '#e8f5f7',
    roughness: 0.18,
    metalness: 0.05,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const jetsGroup = new T.Group();
  const animatedJets: { mesh: T.Mesh; baseScaleY: number; phase: number }[] = [];
  const sprayGeo = new T.CylinderGeometry(0.14, 1.0, 1.0, 10, 1, true);
  sprayGeo.translate(0, 0.5, 0);
  const curtainGeo = new T.CylinderGeometry(0.92, 1.18, 1.0, 16, 1, true);
  curtainGeo.translate(0, 0.5, 0);

  for (let i = 0; i < jetSpecs.length; i++) {
    const j = jetSpecs[i];
    if (j.type === 'concorde') {
      // Lower & upper falling water curtains + top crown jet
      const c1 = new T.Mesh(curtainGeo, waterJetMat);
      c1.position.set(j.x, 0.12, j.z);
      c1.scale.set(4.15, 3.6, 4.15);
      jetsGroup.add(c1);
      animatedJets.push({ mesh: c1, baseScaleY: 3.6, phase: i * 1.7 });

      const c2 = new T.Mesh(curtainGeo, waterJetMat);
      c2.position.set(j.x, 3.7, j.z);
      c2.scale.set(2.05, 3.05, 2.05);
      jetsGroup.add(c2);
      animatedJets.push({ mesh: c2, baseScaleY: 3.05, phase: i * 1.7 + 1.1 });

      const top = new T.Mesh(sprayGeo, waterJetMat);
      top.position.set(j.x, 8.7, j.z);
      top.scale.set(0.65, 2.4, 0.65);
      jetsGroup.add(top);
      animatedJets.push({ mesh: top, baseScaleY: 2.4, phase: i * 2.1 + 0.4 });
    } else {
      // Crisp central water column + soft outer spray mist
      const core = new T.Mesh(sprayGeo, waterJetMat);
      core.position.set(j.x, j.baseY, j.z);
      core.scale.set(Math.min(0.28, j.radius * 0.16), j.height, Math.min(0.28, j.radius * 0.16));
      jetsGroup.add(core);
      animatedJets.push({ mesh: core, baseScaleY: j.height, phase: i * 1.3 });

      const mist = new T.Mesh(sprayGeo, waterJetMat);
      mist.position.set(j.x, j.baseY, j.z);
      mist.scale.set(Math.min(0.65, j.radius * 0.32), j.height * 0.72, Math.min(0.65, j.radius * 0.32));
      jetsGroup.add(mist);
      animatedJets.push({ mesh: mist, baseScaleY: j.height * 0.72, phase: i * 1.3 + 0.9 });
    }
  }
  group.add(jetsGroup);
  root.add(group);

  return {
    group,
    seats,
    tick(elapsed: number) {
      for (const a of animatedJets) {
        a.mesh.scale.y = a.baseScaleY * (0.94 + 0.08 * Math.sin(elapsed * 4.2 + a.phase));
      }
      waterJetMat.opacity = 0.5 + 0.08 * Math.sin(elapsed * 3.1);
    },
  };
}
