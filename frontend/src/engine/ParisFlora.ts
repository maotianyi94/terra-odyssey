import * as T from 'three';
import type { SeasonId } from '../types';
import { paris } from '../data/paris';
import { Batch, stone } from './ParisGeometry';

// Parisian Formal Gardens & Botanical Parterres (Jardin à la française):
//   - Jardin des Tuileries: clipped boxwood hedges, geometric blooming flowerbeds, and
//     Versailles green wooden planter boxes (caisses de Versailles) with citrus/bay topiaries
//     framing Grand Bassin Rond, Bassin Octogonal, and the central promenade.
//   - Champ de Mars / Parvis de la Tour Eiffel: ornamental rose & hydrangea shrub borders,
//     trimmed hedges, and floral beds framing the Eiffel Tower esplanade.
//   - Rond-Point des Champs-Élysées: circular floral parterres encircling the 6 fountains.
// All foliage sways gently in the GPU vertex shader and shifts palettes across all 4 seasons.

function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

// High-detail procedural boxwood hedge foliage canvas texture (bright leaf values so material.color tints cleanly)
function makeHedgeTexture(): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d')!;
  const rand = seededRand(4211);
  g.fillStyle = '#8aa878';
  g.fillRect(0, 0, 256, 256);
  const tones = ['#6c8c5c', '#7fa16d', '#96b882', '#a8c992', '#b8d6a0', '#739462'];
  for (let i = 0; i < 2600; i++) {
    const x = rand() * 256, y = rand() * 256;
    const rx = 2.4 + rand() * 4.0, ry = 1.7 + rand() * 2.8;
    g.fillStyle = tones[Math.floor(rand() * tones.length)];
    g.beginPath();
    g.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

// Alpha-cutout 3D flowering plant cluster texture (leafy green base + multi-petal floral crown)
function makeFlowerClusterTexture(): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 256, 256);
  const rand = seededRand(9012);

  // Leafy stems & blades rising from base (y = 252 upward)
  g.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const bx = 64 + rand() * 128;
    const tx = bx + (rand() - 0.5) * 90;
    const ty = 85 + rand() * 95;
    g.strokeStyle = i % 2 === 0 ? '#2f5e28' : '#3e7432';
    g.lineWidth = 5 + rand() * 4;
    g.beginPath();
    g.moveTo(bx, 252);
    g.quadraticCurveTo((bx + tx) * 0.5 + (rand() - 0.5) * 24, 185, tx, ty);
    g.stroke();
    // Leaf blade along stem
    g.fillStyle = i % 3 === 0 ? '#4a833a' : '#35682c';
    g.beginPath();
    g.ellipse((bx + tx) * 0.5, (252 + ty) * 0.52, 16, 7, (rand() - 0.5) * 1.1, 0, Math.PI * 2);
    g.fill();
  }
  // White/bright petals near top so per-instance vertex/instanceColor tints them into vivid tulips, roses, lavender, etc.!
  for (let i = 0; i < 9; i++) {
    const fx = 48 + rand() * 160;
    const fy = 44 + rand() * 88;
    const r = 13 + rand() * 11;
    // 5 crisp petals
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2 + rand() * 0.3;
      g.fillStyle = p % 2 === 0 ? '#ffffff' : '#f3f1ec';
      g.beginPath();
      g.ellipse(fx + Math.cos(a) * r * 0.55, fy + Math.sin(a) * r * 0.55, r * 0.55, r * 0.38, a, 0, Math.PI * 2);
      g.fill();
    }
    // Warm golden stamen center
    g.fillStyle = '#f5cb42';
    g.beginPath();
    g.arc(fx, fy, r * 0.25, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

// Crossed 3-plane botanical cluster geometry (looks lush & 3D from every angle, including bird's-eye!)
function crossedClusterGeometry(w: number, h: number): T.BufferGeometry {
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], idx: number[] = [];
  const planes = [0, Math.PI / 3, (2 * Math.PI) / 3];
  planes.forEach((ang, pi) => {
    const c = Math.cos(ang) * (w * 0.5), s = Math.sin(ang) * (w * 0.5);
    const base = pi * 4;
    pos.push(-c, 0, -s, c, 0, s, c, h, s, -c, h, -s);
    // Upward-biased normals so flowerbeds catch sunlight warmly without dark backfaces
    nrm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

const FLOWER_PALETTES: Record<SeasonId, string[]> = {
  spring: ['#e84a6f', '#f7b731', '#ffffff', '#b366e8', '#f582ae', '#ff6b6b'],
  summer: ['#d63031', '#5f76e8', '#ff8c38', '#f06292', '#9b59b6', '#ffd166'],
  autumn: ['#e67e22', '#c0392b', '#f1c40f', '#d35400', '#9b3556', '#e8a838'],
  winter: ['#7f9c88', '#a6b8b0', '#c8b8d6', '#d9e3e8', '#6a8272', '#b8c4bc'],
};

const HEDGE_TINTS: Record<SeasonId, string> = {
  spring: '#6fa84e',
  summer: '#4e8a3d',
  autumn: '#6a8742',
  winter: '#687d68',
};

export interface BuiltParisFlora {
  group: T.Group;
  applySeason(season: SeasonId): void;
  tick(elapsed: number): void;
}

export function buildParisFlora(root: T.Group): BuiltParisFlora {
  const group = new T.Group();
  group.name = 'paris-flora';
  root.add(group);

  const rand = seededRand(2026);
  const clock = { value: 0 };

  const hedgeTex = makeHedgeTexture();
  const hedgeMat = new T.MeshStandardMaterial({
    map: hedgeTex,
    color: HEDGE_TINTS.autumn,
    roughness: 0.92,
    metalness: 0,
  });
  const soilMat = stone('#4d3b2b', 0.96);
  const boxGreen = stone('#294b36', 0.68, 0.08); // classic Caisses de Versailles green wood
  const boxTrim = stone('#1e3828', 0.72);
  const trunkMat = stone('#6b523b', 0.92);
  const citrusMat = stone('#e89422', 0.45);

  const b = new Batch();

  type FlowerSpot = { x: number; z: number; scale: number; yaw: number; colorIdx: number };
  type ShrubSpot = { x: number; z: number; sx: number; sy: number; sz: number; yaw: number };
  const flowerSpots: FlowerSpot[] = [];
  const shrubSpots: ShrubSpot[] = [];

  // Helper: formal rectangular French parterre bed (dark garden soil + clipped boxwood border + dense flowers)
  const addRectParterre = (cx: number, cz: number, lenX: number, lenZ: number, yaw = 0, density = 1.0) => {
    const ca = Math.cos(yaw), sa = Math.sin(yaw);
    const toW = (lx: number, lz: number): [number, number] => [cx + lx * ca + lz * sa, cz - lx * sa + lz * ca];
    // Raised rich garden soil bed
    b.box(soilMat, cx, 0.07, cz, lenX, 0.1, lenZ, yaw);
    // Low clipped boxwood perimeter hedge (h = 0.56 m)
    const hw = lenX * 0.5, hd = lenZ * 0.5;
    const [nX, nZ] = toW(0, -hd);
    const [sX, sZ] = toW(0, hd);
    const [wX, wZ] = toW(-hw, 0);
    const [eX, eZ] = toW(hw, 0);
    b.box(hedgeMat, nX, 0.32, nZ, lenX + 0.45, 0.56, 0.48, yaw);
    b.box(hedgeMat, sX, 0.32, sZ, lenX + 0.45, 0.56, 0.48, yaw);
    b.box(hedgeMat, wX, 0.32, wZ, 0.48, 0.56, lenZ + 0.45, yaw);
    b.box(hedgeMat, eX, 0.32, eZ, 0.48, 0.56, lenZ + 0.45, yaw);
    // Corner sculpted boxwood spheres
    for (const sx of [-hw, hw]) {
      for (const sz of [-hd, hd]) {
        const [bx, bz] = toW(sx, sz);
        b.place(new T.SphereGeometry(0.42, 8, 6), hedgeMat, bx, 0.68, bz, 1, 1.05, 1);
      }
    }
    // Dense layered flower clusters inside the bed
    const step = 1.55 / density;
    for (let lx = -hw + 1.0; lx <= hw - 1.0; lx += step) {
      for (let lz = -hd + 1.0; lz <= hd - 1.0; lz += step) {
        const [fx, fz] = toW(lx + (rand() - 0.5) * 0.7, lz + (rand() - 0.5) * 0.7);
        flowerSpots.push({
          x: fx,
          z: fz,
          scale: 0.75 + rand() * 0.52,
          yaw: rand() * Math.PI * 2,
          colorIdx: Math.floor(rand() * 6),
        });
      }
    }
  };

  // Helper: circular floral border ring around fountains & round pools
  const addRingParterre = (cx: number, cz: number, rInner: number, rOuter: number, count: number) => {
    const rMid = (rInner + rOuter) * 0.5;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const r = rInner + rand() * (rOuter - rInner);
      flowerSpots.push({
        x: cx + Math.cos(a) * r,
        z: cz + Math.sin(a) * r,
        scale: 0.8 + rand() * 0.45,
        yaw: rand() * Math.PI * 2,
        colorIdx: i % 6,
      });
      if (i % 3 === 0) {
        shrubSpots.push({
          x: cx + Math.cos(a) * rMid,
          z: cz + Math.sin(a) * rMid,
          sx: 0.75 + rand() * 0.35,
          sy: 0.55 + rand() * 0.25,
          sz: 0.75 + rand() * 0.35,
          yaw: rand() * Math.PI * 2,
        });
      }
    }
  };

  // Helper: iconic Versailles green wooden planter box (Caisse de Versailles) with citrus topiary
  const addVersaillesPlanter = (x: number, z: number, yaw = 0) => {
    b.box(boxGreen, x, 0.46, z, 0.96, 0.86, 0.96, yaw);
    b.box(boxTrim, x, 0.92, z, 1.04, 0.08, 1.04, yaw);
    for (const sx of [-0.46, 0.46]) {
      for (const sz of [-0.46, 0.46]) {
        const ca = Math.cos(yaw), sa = Math.sin(yaw);
        const px = x + sx * ca + sz * sa, pz = z - sx * sa + sz * ca;
        b.place(new T.SphereGeometry(0.08, 6, 5), boxTrim, px, 1.02, pz, 1, 1, 1);
      }
    }
    b.column(trunkMat, x, 1.45, z, 0.14, 1.15);
    b.place(new T.SphereGeometry(0.76, 10, 8), hedgeMat, x, 2.38, z, 1, 1.15, 1);
    // Tiny golden citrus accents tucked into the topiary crown
    for (let k = 0; k < 4; k++) {
      const a = k * 1.57 + x;
      b.place(new T.SphereGeometry(0.08, 5, 4), citrusMat, x + Math.cos(a) * 0.68, 2.25 + (k % 2) * 0.28, z + Math.sin(a) * 0.68, 1, 1, 1);
    }
  };

  // ------------------------------------------------------------------
  // 1. Jardin des Tuileries: formal parterres, boxwood hedges & Versailles orange planters
  // ------------------------------------------------------------------
  const [cx, cz] = paris.concorde;
  const [carx, carz] = paris.carrousel;
  const tuiAngle = -Math.atan2(cz - carz, cx - carx); // axis yaw along Tuileries promenade

  // Parterres lining the central Tuileries walk between Carrousel & Bassin Octogonal
  for (const x of [-365, -425, -595, -675, -755, -835]) {
    const midZ = cz + ((carz - cz) * (x - cx)) / (carx - cx);
    for (const side of [-1, 1]) {
      addRectParterre(x, midZ + side * 24.5, 24, 9.5, tuiAngle, 0.85);
    }
  }

  // Versailles orange-tree planters encircling Grand Bassin Rond (-523.2, -25.6) & Bassin Octogonal (-941.8, -64.8)
  for (const [bx, bz, rad, cnt] of [
    [-523.2, -25.6, 25.5, 12],
    [-941.8, -64.8, 38.5, 16],
  ] as const) {
    for (let i = 0; i < cnt; i++) {
      const a = (i / cnt) * Math.PI * 2 + 0.25;
      if (Math.abs(Math.sin(a)) < 0.26) continue; // keep east-west promenade clear
      addVersaillesPlanter(bx + Math.cos(a) * rad, bz + Math.sin(a) * rad, -a);
    }
  }
  // Carrousel Arch flanking formal planters & flowerbeds
  for (const side of [-1, 1]) {
    addRectParterre(carx - 24, carz + side * 22, 18, 7.5, tuiAngle, 0.9);
    addVersaillesPlanter(carx + 16, carz + side * 15, 0);
    addVersaillesPlanter(carx - 16, carz + side * 15, 0);
  }

  // ------------------------------------------------------------------
  // 2. Rond-Point des Champs-Élysées: vibrant floral rings around the 6 fountains
  // ------------------------------------------------------------------
  const rondPointFountains: [number, number][] = [
    [-2075.7, -205.6], [-2107.4, -195.3], [-2046.8, -190.0],
    [-2110.6, -148.3], [-2049.7, -142.7], [-2081.5, -132.9],
  ];
  for (const [fx, fz] of rondPointFountains) {
    addRingParterre(fx, fz, 5.4, 8.6, 24);
  }
  // Lower Champs-Élysées garden flower borders (between Concorde & Rond-Point)
  const [exA, ezA] = paris.etoile;
  for (const x of [-1440, -1580, -1720, -1860]) {
    const midZ = cz + ((ezA - cz) * (x - cx)) / (exA - cx);
    for (const side of [-1, 1]) {
      addRectParterre(x, midZ + side * 44, 22, 8.5, tuiAngle, 0.72);
    }
  }

  // ------------------------------------------------------------------
  // 3. Champ de Mars & Eiffel Tower Parvis: ornamental flower borders, hedges & flowering shrubs
  // ------------------------------------------------------------------
  const [ex, ez] = paris.eiffel;
  // Real Champ de Mars centerline runs ESE (+0.932, +0.363) from Eiffel (-2735, 1349) toward École Militaire (-2125, 1526)
  const eifYaw = -0.372;
  const ec = Math.cos(0.372), es = Math.sin(0.372);
  const eifWorld = (lx: number, lz: number): [number, number] => [ex + lx * ec - lz * es, ez + lx * es + lz * ec];

  // Four formal flowerbed borders flanking the Parvis de la Tour Eiffel perimeter (just outside ±76 m curb)
  for (const s of [-1, 1]) {
    for (const u of [-42, 42]) {
      const [px1, pz1] = eifWorld(u, s * 84);
      addRectParterre(px1, pz1, 26, 7.5, eifYaw, 0.85);
      const [px2, pz2] = eifWorld(s * 84, u);
      addRectParterre(px2, pz2, 7.5, 26, eifYaw, 0.85);
    }
    // Ornamental Versailles planters at the 4 grand Parvis entrance corners
    for (const k of [-16, 16]) {
      const [vx, vz] = eifWorld(k, s * 73.5);
      addVersaillesPlanter(vx, vz, eifYaw);
      const [hx, hz] = eifWorld(s * 73.5, k);
      addVersaillesPlanter(hx, hz, eifYaw);
    }
  }
  // Lush flowering shrub & rose clusters lining the Champ de Mars formal lawn flanks (SE & NW of tower)
  for (let d = 115; d <= 285; d += 34) {
    for (const side of [-1, 1]) {
      const [sx, sz] = eifWorld(d, side * 54);
      addRectParterre(sx, sz, 18, 6.2, eifYaw, 0.75);
      // Organic ornamental shrub clusters beside the park walks
      for (let k = 0; k < 3; k++) {
        const [bx, bz] = eifWorld(d + (rand() - 0.5) * 16, side * (62 + rand() * 8));
        shrubSpots.push({ x: bx, z: bz, sx: 1.1 + rand() * 0.7, sy: 0.75 + rand() * 0.45, sz: 1.1 + rand() * 0.7, yaw: rand() * Math.PI * 2 });
      }
    }
  }

  b.finish(group, false);

  // ------------------------------------------------------------------
  // 4. Instanced 3D Flowering Plants & Organic Shrubs with GPU Wind Sway
  // ------------------------------------------------------------------
  const flowerTex = makeFlowerClusterTexture();
  const flowerMat = new T.MeshStandardMaterial({
    map: flowerTex,
    alphaTest: 0.34,
    roughness: 0.85,
    side: T.DoubleSide,
  });
  flowerMat.onBeforeCompile = (s) => {
    s.uniforms.uClock = clock;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uClock;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float sway = smoothstep(0.05, 0.75, position.y);
        #ifdef USE_INSTANCING
          vec3 wOrg = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
          vec3 wOrg = vec3(0.0);
        #endif
        float phase = wOrg.x * 0.17 + wOrg.z * 0.23;
        transformed.x += sin(uClock * 2.1 + phase) * 0.055 * sway;
        transformed.z += cos(uClock * 1.7 + phase * 1.3) * 0.045 * sway;`
      );
    // Keep upward normal sunlit on both sides of DoubleSide crossed flower planes
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal *= faceDirection;'
    );
  };
  flowerMat.customProgramCacheKey = () => 'paris-flowers-sway-v2';

  const mobile = typeof window !== 'undefined' && window.innerWidth < 820;
  const activeFlowers = mobile ? flowerSpots.filter((_, i) => i % 2 === 0) : flowerSpots;
  const flowerGeo = crossedClusterGeometry(0.92, 0.72);
  const flowerMesh = new T.InstancedMesh(flowerGeo, flowerMat, activeFlowers.length);
  const dummy = new T.Object3D();
  activeFlowers.forEach((f, i) => {
    dummy.position.set(f.x, 0.11, f.z);
    dummy.rotation.set(0, f.yaw, 0);
    dummy.scale.setScalar(f.scale);
    dummy.updateMatrix();
    flowerMesh.setMatrixAt(i, dummy.matrix);
  });
  flowerMesh.instanceMatrix.needsUpdate = true;
  flowerMesh.frustumCulled = false;
  group.add(flowerMesh);

  // Organic rounded park shrubs (instanced)
  const shrubGeo = new T.DodecahedronGeometry(0.85, 1);
  const shrubMesh = new T.InstancedMesh(shrubGeo, hedgeMat, shrubSpots.length);
  shrubSpots.forEach((sh, i) => {
    dummy.position.set(sh.x, sh.sy * 0.52, sh.z);
    dummy.rotation.set(0, sh.yaw, 0);
    dummy.scale.set(sh.sx, sh.sy, sh.sz);
    dummy.updateMatrix();
    shrubMesh.setMatrixAt(i, dummy.matrix);
  });
  shrubMesh.instanceMatrix.needsUpdate = true;
  shrubMesh.frustumCulled = false;
  group.add(shrubMesh);

  const paintSeason = (season: SeasonId) => {
    hedgeMat.color.set(HEDGE_TINTS[season]);
    const pal = FLOWER_PALETTES[season].map((h) => new T.Color(h));
    activeFlowers.forEach((f, i) => {
      flowerMesh.setColorAt(i, pal[f.colorIdx % pal.length]);
    });
    if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
    citrusMat.color.set(season === 'winter' ? '#6d8267' : season === 'spring' ? '#f7f4eb' : '#e89422');
  };
  paintSeason('autumn');

  return {
    group,
    applySeason: paintSeason,
    tick(elapsed: number) {
      clock.value = elapsed;
    },
  };
}
