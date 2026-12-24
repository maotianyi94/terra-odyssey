import * as T from 'three';
import { SHANGHAI_RIVER } from '../data/shanghai';
import { WallBox3D } from './LouvreAuthenticReplica';
import { Batch, floor, stone } from './ParisGeometry';
import {
  createShanghaiBrickMaterial,
  createShanghaiBundFacadeMaterial,
  createShanghaiPavingMaterial,
  createShanghaiRoofMaterial,
} from './ShanghaiShaders';
import type { WorldSeat } from './WorldArchitectures';

export interface BuiltShanghaiBundWest {
  group: T.Group;
  seats: WorldSeat[];
  update(elapsed: number, glow: number): void;
  dispose(): void;
}

/** Builds a crisp flush-mounted classical triangular pediment facing +X (zero floating overhang!). */
function createBundPedimentGeometry(depthX: number, halfW: number, height: number): T.BufferGeometry {
  const hd = depthX * 0.5;
  const v = [
    -hd, 0, -halfW,  -hd, 0, halfW,  -hd, height, 0,
     hd, 0, -halfW,   hd, 0, halfW,   hd, height, 0,
  ];
  const idx = [
    3, 4, 5,
    0, 2, 1,
    0, 3, 5,  0, 5, 2,
    1, 2, 5,  1, 5, 4,
    0, 1, 4,  0, 4, 3,
  ];
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Builds a curved upturned-eaves 4-sided Chinese roof (e.g. Bank of China, Bund 23). */
function createChineseUpturnedRoofGeometry(baseHalf: number, height: number): T.BufferGeometry {
  const segs = 10;
  const verts: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs; // 0 = eaves, 1 = apex
    // Concave pagoda curve: steeper near apex, gently flaring upward at eaves
    const r = baseHalf * (1 - Math.pow(t, 0.86));
    const y = height * Math.pow(t, 1.38) + (1 - t) * (1 - t) * 0.55;
    const cornerLift = (1 - t) * (1 - t) * 0.9;
    verts.push(
      -r, y + cornerLift, -r,
      r, y + cornerLift, -r,
      r, y + cornerLift, r,
      -r, y + cornerLift, r
    );
  }
  for (let i = 0; i < segs; i++) {
    const row0 = i * 4;
    const row1 = (i + 1) * 4;
    for (let k = 0; k < 4; k++) {
      const kNext = (k + 1) % 4;
      indices.push(row0 + k, row0 + kNext, row1 + kNext, row0 + k, row1 + kNext, row1 + k);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function makeClockFaceTexture(): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 8;
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 82, 128 + Math.sin(a) * 82);
    ctx.lineTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100);
    ctx.lineWidth = i % 3 === 0 ? 6 : 3.5;
    ctx.stroke();
  }
  ctx.strokeStyle = '#1e293b';
  ctx.lineCap = 'round';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128 - 44, 128 + 38);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128 - 64, 128 + 46);
  ctx.stroke();

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makeBundFacadePair(
  wallHex: string,
  trimHex: string,
  cols = 14,
  rows = 12
): { dayMap: T.CanvasTexture; nightMap: T.CanvasTexture } {
  const dayC = document.createElement('canvas');
  dayC.width = 512;
  dayC.height = 512;
  const dCtx = dayC.getContext('2d')!;
  dCtx.fillStyle = wallHex;
  dCtx.fillRect(0, 0, 512, 512);

  const nightC = document.createElement('canvas');
  nightC.width = 512;
  nightC.height = 512;
  const nCtx = nightC.getContext('2d')!;
  // Warm 2700K architectural floodlight wash strongest on lower/mid classical pilasters
  const wash = nCtx.createLinearGradient(0, 512, 0, 0);
  wash.addColorStop(0, 'rgba(245, 168, 52, 0.62)');
  wash.addColorStop(0.55, 'rgba(234, 152, 44, 0.42)');
  wash.addColorStop(1, 'rgba(217, 130, 36, 0.28)');
  nCtx.fillStyle = wash;
  nCtx.fillRect(0, 0, 512, 512);

  const cw = 512 / cols;
  const rh = 512 / rows;

  // Horizontal rustication & cornice courses
  for (let r = 0; r <= rows; r++) {
    dCtx.fillStyle = trimHex;
    dCtx.fillRect(0, r * rh - 2, 512, 4);
  }

  for (let k = 0; k < cols; k++) {
    // Vertical stone pilaster
    dCtx.fillStyle = trimHex;
    dCtx.fillRect(k * cw, 0, 6, 512);
    nCtx.fillStyle = 'rgba(253, 212, 118, 0.26)';
    nCtx.fillRect(k * cw, 0, 6, 512);

    for (let r = 1; r < rows; r++) {
      const wx = k * cw + 9;
      const wy = r * rh + 6;
      const ww = Math.max(8, cw - 15);
      const wh = Math.max(10, rh - 12);

      // Daytime: recessed stone surround + dark reflective casement window glass + muntin cross
      dCtx.fillStyle = trimHex;
      dCtx.fillRect(wx - 1.5, wy - 1.5, ww + 3, wh + 3);
      dCtx.fillStyle = '#222d3a';
      dCtx.fillRect(wx, wy, ww, wh);
      dCtx.fillStyle = trimHex;
      dCtx.fillRect(wx + ww * 0.47, wy, 1.4, wh);
      dCtx.fillRect(wx, wy + wh * 0.45, ww, 1.4);

      // Nighttime: warm interior salon glow in ~65% of windows
      if ((r * 7 + k * 5) % 5 !== 0) {
        nCtx.fillStyle = (r + k) % 3 === 0 ? '#fef08a' : '#fbbf24';
        nCtx.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
      } else {
        nCtx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        nCtx.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
      }
    }
  }

  const dayMap = new T.CanvasTexture(dayC);
  dayMap.colorSpace = T.SRGBColorSpace;
  dayMap.wrapS = dayMap.wrapT = T.RepeatWrapping;

  const nightMap = new T.CanvasTexture(nightC);
  nightMap.colorSpace = T.SRGBColorSpace;
  nightMap.wrapS = nightMap.wrapT = T.RepeatWrapping;
  return { dayMap, nightMap };
}

function makePuxiDistantTowerPair(
  glassHex: string,
  litHex: string
): { dayMap: T.CanvasTexture; nightMap: T.CanvasTexture } {
  const dayC = document.createElement('canvas');
  dayC.width = 256;
  dayC.height = 512;
  const dCtx = dayC.getContext('2d')!;
  dCtx.fillStyle = glassHex;
  dCtx.fillRect(0, 0, 256, 512);
  dCtx.strokeStyle = 'rgba(203, 213, 225, 0.25)';
  dCtx.lineWidth = 1;
  for (let x = 0; x <= 256; x += 16) {
    dCtx.beginPath();
    dCtx.moveTo(x, 0);
    dCtx.lineTo(x, 512);
    dCtx.stroke();
  }
  for (let y = 0; y <= 512; y += 10) {
    dCtx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    dCtx.fillRect(0, y, 256, 2.5);
  }

  const nightC = document.createElement('canvas');
  nightC.width = 256;
  nightC.height = 512;
  const nCtx = nightC.getContext('2d')!;
  nCtx.fillStyle = '#070b14';
  nCtx.fillRect(0, 0, 256, 512);
  for (let r = 1; r < 50; r++) {
    if (r % 12 === 0) continue;
    for (let k = 0; k < 16; k++) {
      if ((r * 13 + k * 7) % 5 <= 1) {
        nCtx.fillStyle = litHex;
        nCtx.fillRect(k * 16 + 2, r * 10 + 3, 12, 5);
      }
    }
  }

  const dayMap = new T.CanvasTexture(dayC);
  dayMap.colorSpace = T.SRGBColorSpace;
  dayMap.wrapS = dayMap.wrapT = T.RepeatWrapping;
  const nightMap = new T.CanvasTexture(nightC);
  nightMap.colorSpace = T.SRGBColorSpace;
  nightMap.wrapS = nightMap.wrapT = T.RepeatWrapping;
  return { dayMap, nightMap };
}

export function getWaibaiduDeckHeight(z: number): number {
  // Waibaidu Bridge spans NORTH-SOUTH across Suzhou Creek at Z ∈ [-214, -182], X ∈ [-232, -200]
  if (z < -208) {
    const t = Math.max(0, Math.min(1, (z - -218) / 10));
    return 0.1 + t * 2.1;
  }
  if (z > -188) {
    const t = Math.max(0, Math.min(1, (-178 - z) / 10));
    return 0.1 + t * 2.1;
  }
  const u = (z - -208) / 20;
  return 2.2 + Math.sin(u * Math.PI) * 0.45;
}

export function buildShanghaiBundWest(walls: WallBox3D[]): BuiltShanghaiBundWest {
  const group = new T.Group();
  group.name = 'shanghai-bund-west-corridor';

  const disposables: Array<{ dispose(): void }> = [];
  const trackMat = <M extends T.Material>(m: M): M => {
    disposables.push(m);
    return m;
  };
  const trackGeo = <G extends T.BufferGeometry>(g: G): G => {
    disposables.push(g);
    return g;
  };

  const westBankX = SHANGHAI_RIVER.westBankX; // -190
  const nightU = { value: 0 };
  const seats: WorldSeat[] = [];

  const graniteLightMat = trackMat(
    createShanghaiPavingMaterial({
      color: '#ddd4c4',
      tileW: 1.5,
      tileH: 1.0,
      groutDark: 0.22,
      roughness: 0.72,
      cacheKey: 'bund-granite-light',
    })
  );
  const graniteBaseMat = trackMat(
    createShanghaiPavingMaterial({
      color: '#b4ab9c',
      tileW: 1.8,
      tileH: 0.75,
      groutDark: 0.28,
      roughness: 0.8,
      cacheKey: 'bund-granite-base',
    })
  );
  const quayWallMat = trackMat(
    createShanghaiPavingMaterial({
      color: '#888378',
      tileW: 2.2,
      tileH: 0.9,
      groutDark: 0.3,
      roughness: 0.86,
      cacheKey: 'bund-quay',
    })
  );
  const asphaltMat = trackMat(stone('#262c36', 0.88, 0.04));
  const laneLineMat = trackMat(stone('#e2e8f0', 0.65));
  const castIronMat = trackMat(stone('#1d2633', 0.38, 0.8));
  const darkLobbyGlassMat = trackMat(
    new T.MeshStandardMaterial({
      color: '#1b2736',
      roughness: 0.16,
      metalness: 0.35,
      emissive: new T.Color('#b45309'),
      emissiveIntensity: 0.02,
    })
  );
  const benchWoodMat = trackMat(stone('#744222', 0.62, 0.05));
  const bronzeMat = trackMat(stone('#52422d', 0.34, 0.84));
  const emeraldCopperMat = trackMat(
    createShanghaiRoofMaterial({
      baseHex: '#2c8a74',
      ribHex: '#155446',
      scale: 0.85,
      roughness: 0.38,
      metalness: 0.42,
      mode: 'copper_seam',
      nightU,
      cacheKey: 'bund-copper',
    })
  );
  const slateMansardMat = trackMat(
    createShanghaiRoofMaterial({
      baseHex: '#313d4f',
      ribHex: '#1c2430',
      scale: 1.1,
      roughness: 0.6,
      metalness: 0.2,
      mode: 'slate_shingle',
      nightU,
      cacheKey: 'bund-mansard',
    })
  );
  const chineseGlazeRoofMat = trackMat(
    createShanghaiRoofMaterial({
      baseHex: '#215872',
      ribHex: '#0f2f40',
      scale: 1.2,
      roughness: 0.3,
      metalness: 0.28,
      mode: 'clay_tile',
      nightU,
      cacheKey: 'bund-boc-roof',
    })
  );
  const signalTerracottaMat = trackMat(stone('#b84a39', 0.65, 0.06));
  const lampGlobeMat = trackMat(
    new T.MeshStandardMaterial({
      color: '#fffbf0',
      emissive: new T.Color('#fde68a'),
      emissiveIntensity: 0.35,
      roughness: 0.16,
      metalness: 0.05,
    })
  );
  const warmLampMat = trackMat(
    new T.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: new T.Color('#fbbf24'),
      emissiveIntensity: 0.75,
      roughness: 0.2,
    })
  );
  const goldCrownMat = trackMat(
    new T.MeshStandardMaterial({
      color: '#f7d154',
      emissive: new T.Color('#d97706'),
      emissiveIntensity: 0.28,
      roughness: 0.24,
      metalness: 0.82,
    })
  );

  // World-space procedural Bund Heritage Facade shaders (zero UV stretching, crisp ashlar/mullions + 2700K golden night floodlighting!)
  const classicalCreamMat = trackMat(
    createShanghaiBundFacadeMaterial({
      wallHex: '#e1d5c0',
      trimHex: '#c6b599',
      windowTint: '#1a2533',
      bayW: 3.45,
      floorH: 4.15,
      baseY: 8.5,
      style: 'classical',
      nightU,
      cacheKey: 'classical-cream',
    })
  );
  const classicalWarmMat = trackMat(
    createShanghaiBundFacadeMaterial({
      wallHex: '#d5c3a6',
      trimHex: '#b8a383',
      windowTint: '#19232f',
      bayW: 3.6,
      floorH: 4.15,
      baseY: 8.5,
      style: 'classical',
      nightU,
      cacheKey: 'classical-warm',
    })
  );
  const palaceRedBrickMat = trackMat(
    createShanghaiBundFacadeMaterial({
      wallHex: '#8d4335',
      trimHex: '#ddd0bb',
      windowTint: '#1b2430',
      bayW: 3.3,
      floorH: 4.05,
      baseY: 8.5,
      style: 'redbrick',
      nightU,
      cacheKey: 'palace-redbrick',
    })
  );
  const artDecoStoneMat = trackMat(
    createShanghaiBundFacadeMaterial({
      wallHex: '#d6cebe',
      trimHex: '#e7e0d2',
      windowTint: '#1a2634',
      bayW: 3.15,
      floorH: 3.95,
      baseY: 8.5,
      style: 'artdeco',
      nightU,
      cacheKey: 'artdeco-stone',
    })
  );

  const clockTex = makeClockFaceTexture();
  disposables.push(clockTex);

  // Authentic weathered Taishan warm-brown Art-Deco brick for Broadway Mansions (上海大厦, matches real_waibaidu.jpg!)
  const broadwayBrickMat = trackMat(
    createShanghaiBrickMaterial({
      baseHex: '#7d503c',
      mortarHex: '#c6b6a2',
      bandPeriod: 0,
      brickW: 0.32,
      brickH: 0.11,
      withWindows: true,
      bayW: 2.85,
      floorH: 3.45,
      nightU,
      cacheKey: 'broadway-taishan-brick',
    })
  );
  const clockFaceMat = trackMat(
    new T.MeshStandardMaterial({
      map: clockTex,
      emissive: new T.Color('#fef08a'),
      emissiveMap: clockTex,
      emissiveIntensity: 0.85,
      roughness: 0.22,
    })
  );

  // =========================================================================
  // 1. 浦西地面、苏州河河口、中山东一路与外滩亲水花岗岩观景长廊
  // =========================================================================
  const puxiCobbleMat = trackMat(
    createShanghaiPavingMaterial({
      color: '#bab5ab',
      tileW: 1.6,
      tileH: 1.2,
      groutDark: 0.24,
      roughness: 0.84,
      cacheKey: 'puxi-cobble',
    })
  );
  // Split Puxi ground around Suzhou Creek Estuary (Z ∈ [-210, -186], X ∈ [-950, -190]) across a wide 1800m span so 259m view has no abrupt border!
  floor(group, puxiCobbleMat, -565, 0.06, -555, 750, 690); // North of Suzhou Creek (Z: -900 .. -210)
  floor(group, puxiCobbleMat, -565, 0.06, 357, 750, 1086); // South of Suzhou Creek (Z: -186 .. +900)

  // Zhongshan East 1st Road (6-lane iconic Bund boulevard, X ∈ [-244, -218], Z ∈ [-184, +295])
  floor(group, asphaltMat, -231, 0.08, 55, 26, 478);
  floor(group, graniteLightMat, -247, 0.14, 55, 6, 478); // West building-front granite sidewalk

  const b = new Batch();

  // Road median dashed lines & streetlamp poles along Zhongshan East 1st Road
  for (let z = -168; z <= 278; z += 16) {
    b.box(laneLineMat, -231, 0.095, z, 0.25, 0.02, 7.5);
  }

  // Suzhou Creek Granite Quay Walls (Z = -210 and Z = -186, X ∈ [-360, -190])
  b.box(quayWallMat, -275, -1.75, -210.6, 170, 3.8, 1.4);
  b.box(quayWallMat, -275, -1.75, -185.4, 170, 3.8, 1.4);
  walls.push(
    { minX: -360, maxX: -232.5, minZ: -211.3, maxZ: -209.8, minY: -2, maxY: 4 },
    { minX: -200.5, maxX: -190, minZ: -211.3, maxZ: -209.8, minY: -2, maxY: 4 },
    { minX: -360, maxX: -232.5, minZ: -186.2, maxZ: -184.7, minY: -2, maxY: 4 },
    { minX: -200.5, maxX: -190, minZ: -186.2, maxZ: -184.7, minY: -2, maxY: 4 }
  );

  // Elevated Bund Waterfront Granite Promenade (X ∈ [-214, -190], Z ∈ [-184, +285], top y = 1.85m, descending to y = -3.8m)
  b.box(graniteLightMat, -202, -0.975, 50.5, 24, 5.65, 469);
  // North Bund Promenade north of Suzhou Creek (X ∈ [-214, -190], Z ∈ [-365, -211], top y = 0.6m)
  b.box(quayWallMat, -202, -1.6, -288, 24, 4.4, 154);
  // South Bund Quay extension (Z ∈ [285, 375])
  b.box(quayWallMat, -202, -1.6, 330, 24, 4.4, 90);

  // Semicircular Projecting Riverfront Viewing Bastions (陈毅广场观景半圆台 Z=-16, 海关汇丰观景台 Z=+104, 黄浦公园台 Z=-158)
  for (const bz of [-158, -16, 104, 210]) {
    const bastion = new T.Mesh(
      trackGeo(new T.CylinderGeometry(8.5, 9.2, 5.65, 24, 1, false, 0, Math.PI)),
      graniteLightMat
    );
    bastion.position.set(westBankX, -0.975, bz);
    group.add(bastion);
  }

  // Grand Monumental Granite Staircases connecting Zhongshan East 1st Road (X=-220) up to Bund Promenade (X=-214, y=1.85m)
  for (let s = 0; s < 7; s++) {
    const sx = -219.6 + s * 0.86;
    const sh = ((s + 1) / 7) * 1.85;
    b.box(graniteLightMat, sx, sh * 0.5, 50.5, 0.92, sh, 465);
  }

  // Bund Carved Granite & Cast-Iron Floodwall Balustrade + Authentic Shanghai White Magnolia Globe Lamps (白玉兰灯)
  for (let z = -182; z <= 282; z += 4.5) {
    // Granite pier + cast-iron infill rail (keeps waterfront view airy!)
    b.box(graniteLightMat, westBankX - 0.55, 2.38, z, 0.42, 1.06, 0.42);
  }
  b.box(graniteLightMat, westBankX - 0.55, 2.02, 50, 0.44, 0.34, 466);
  b.box(graniteLightMat, westBankX - 0.55, 2.94, 50, 0.52, 0.14, 466);
  b.box(castIronMat, westBankX - 0.55, 2.52, 50, 0.08, 0.06, 466);
  b.box(castIronMat, westBankX - 0.55, 2.72, 50, 0.08, 0.06, 466);

  const globeGeo = trackGeo(new T.SphereGeometry(0.24, 12, 10));
  const lampGlobePos: Array<[number, number, number]> = [];

  const lawnMat = trackMat(stone('#2f6f3e', 0.9));
  const flowerMat = trackMat(stone('#be123c', 0.82));
  let bundSeatIdx = 0;
  for (let z = -168; z <= 268; z += 24) {
    // Riverfront Bund White Magnolia 3-globe heritage lamp (白玉兰灯)
    const lx = westBankX - 1.3;
    b.column(castIronMat, lx, 2.18, z, 0.42, 0.66); // Fluted cast-iron base
    b.column(castIronMat, lx, 4.3, z, 0.17, 4.1); // Slender dark-iron shaft
    b.box(castIronMat, lx, 5.88, z, 0.1, 0.1, 1.15); // Cross-arm
    lampGlobePos.push([lx, 6.46, z], [lx, 6.12, z - 0.52], [lx, 6.12, z + 0.52]);

    // West promenade edge single-globe lamp (x = -213.4)
    b.column(castIronMat, -213.4, 2.15, z + 12, 0.36, 0.6);
    b.column(castIronMat, -213.4, 4.1, z + 12, 0.15, 3.8);
    lampGlobePos.push([-213.4, 6.15, z + 12]);

    // Promenade viewing bench placed neatly along West edge (x = -211.6) facing East towards Lujiazui!
    // Leaves entire x ∈ [-209.5, -191.5] (18m wide!) completely unobstructed for walking & photography!
    const bz = z + 12;
    b.box(castIronMat, -211.6, 2.08, bz - 1.15, 0.62, 0.44, 0.1);
    b.box(castIronMat, -211.6, 2.08, bz + 1.15, 0.62, 0.44, 0.1);
    b.box(benchWoodMat, -211.55, 2.34, bz, 0.62, 0.08, 2.6);
    b.box(benchWoodMat, -211.86, 2.68, bz, 0.09, 0.56, 2.6);
    seats.push({
      id: `bund-bench-${bundSeatIdx++}`,
      x: -211.42,
      y: 1.85,
      z: bz,
      seatHeight: 0.49,
      heading: Math.PI / 2, // Facing East across Huangpu River to Lujiazui!
      standX: -210.2,
      standZ: bz,
      label: '外滩观景长椅 · 眺望陆家嘴',
    });

    // Low sculpted granite planter with trimmed boxwood hedges along western rim (x = -212.9)
    if (Math.abs(z - -16) > 14) {
      b.box(graniteBaseMat, -212.9, 2.02, z, 1.45, 0.34, 7.6);
      b.box(lawnMat, -212.9, 2.34, z, 1.05, 0.34, 7.0);
      for (const hz of [-2.4, 0, 2.4]) {
        b.column(flowerMat, -212.9, 2.54, z + hz, 0.52, 0.14);
      }
    }
  }
  const lampInst = new T.InstancedMesh(globeGeo, lampGlobeMat, lampGlobePos.length);
  const dummy = new T.Object3D();
  lampGlobePos.forEach(([x, y, z], idx) => {
    dummy.position.set(x, y, z);
    dummy.updateMatrix();
    lampInst.setMatrixAt(idx, dummy.matrix);
  });
  lampInst.instanceMatrix.needsUpdate = true;
  group.add(lampInst);

  // 陈毅广场 (Chen Yi Square @ Z = -16, directly opposite Nanjing East Road!)
  b.box(graniteBaseMat, -206, 2.75, -16, 3.6, 1.8, 3.6);
  b.column(bronzeMat, -206, 4.9, -16, 1.35, 2.6); // Heroic bronze statue silhouette

  // 黄浦公园 · 人民英雄纪念塔 (Monument to the People's Heroes @ Z = -164: 3 soaring 60m angled granite blades!)
  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3 + 0.3;
    const fx = -202 + Math.cos(ang) * 7.5;
    const fz = -164 + Math.sin(ang) * 7.5;
    const tx = -202 + Math.cos(ang) * 1.4;
    const tz = -164 + Math.sin(ang) * 1.4;
    b.beam(
      graniteLightMat,
      new T.Vector3(fx, 1.85, fz),
      new T.Vector3(tx, 58, tz),
      2.65
    );
  }
  walls.push({ minX: -211, maxX: -193, minZ: -173, maxZ: -155, minY: 0, maxY: 20 });

  // 外滩天文台气象信号塔 (Gutzlaff Signal Tower @ Z = +258: 36.8m Art-Nouveau white & terracotta cylindrical tower!)
  b.box(graniteLightMat, -201, 3.2, 258, 6.8, 2.7, 6.8);
  b.column(graniteLightMat, -201, 14.5, 258, 3.6, 20.0);
  b.column(signalTerracottaMat, -201, 25.5, 258, 4.4, 2.6);
  const signalDome = new T.Mesh(
    trackGeo(new T.SphereGeometry(2.1, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
    signalTerracottaMat
  );
  signalDome.position.set(-201, 26.8, 258);
  group.add(signalDome);
  b.column(castIronMat, -201, 33.5, 258, 0.24, 13.5); // Typhoon signal mast
  walls.push({ minX: -205, maxX: -197, minZ: 254, maxZ: 262, minY: 0, maxY: 28 });

  // Riverbank safety collision parapets along West Bank X = -190.5 (open at north cross-river bridge Z ∈ [-322, -302])
  walls.push(
    { minX: -191.2, maxX: -189.6, minZ: -302, maxZ: 360, minY: -2, maxY: 6 },
    { minX: -191.2, maxX: -189.6, minZ: -380, maxZ: -322, minY: -2, maxY: 6 }
  );

  // =========================================================================
  // 2. 百年外白渡钢桁架桥 (WAIBAIDU BRIDGE — SMOOTH DECK + 2-SPAN CAMELBACK PARKER STEEL TRUSSES)
  // =========================================================================
  const trussSteelMat = trackMat(stone('#6b7c8e', 0.44, 0.48));
  const trussDarkMat = trackMat(stone('#3b4754', 0.48, 0.56));
  const bridgeDeckMat = trackMat(stone('#343c47', 0.84, 0.06));
  const bridgePlaqueMat = trackMat(stone('#1d6a52', 0.45, 0.15));
  const fenderYellowMat = trackMat(stone('#d9a426', 0.62, 0.1));

  // Smooth curved bridge deck BufferGeometry (ZERO stair steps! Matches getWaibaiduDeckHeight(z) seamlessly!)
  const wbSegs = 32;
  const deckVerts: number[] = [];
  const deckIdx: number[] = [];
  const sideVerts: number[] = [];
  const sideIdx: number[] = [];
  for (let s = 0; s <= wbSegs; s++) {
    const z = -218 + (s / wbSegs) * 40;
    const y = getWaibaiduDeckHeight(z);
    // Main asphalt carriageway (X ∈ [-222.7, -209.3])
    deckVerts.push(
      -222.7, y, z,
      -209.3, y, z,
      -209.3, y - 0.62, z,
      -222.7, y - 0.62, z
    );
    // Raised pedestrian sidewalks on both flanks (X ∈ [-225.4, -222.7] & [-209.3, -206.6])
    sideVerts.push(
      -225.4, y + 0.14, z,
      -222.7, y + 0.14, z,
      -209.3, y + 0.14, z,
      -206.6, y + 0.14, z
    );
  }
  for (let s = 0; s < wbSegs; s++) {
    const r0 = s * 4;
    const r1 = (s + 1) * 4;
    // Top roadway
    deckIdx.push(r0 + 0, r0 + 1, r1 + 1, r0 + 0, r1 + 1, r1 + 0);
    // Side fascias & underside
    deckIdx.push(r0 + 1, r0 + 2, r1 + 2, r0 + 1, r1 + 2, r1 + 1);
    deckIdx.push(r0 + 3, r0 + 0, r1 + 0, r0 + 3, r1 + 0, r1 + 3);
    // Left & right granite sidewalks
    sideIdx.push(r0 + 0, r0 + 1, r1 + 1, r0 + 0, r1 + 1, r1 + 0);
    sideIdx.push(r0 + 2, r0 + 3, r1 + 3, r0 + 2, r1 + 3, r1 + 2);
  }
  const wbDeckGeo = trackGeo(new T.BufferGeometry());
  wbDeckGeo.setAttribute('position', new T.Float32BufferAttribute(deckVerts, 3));
  wbDeckGeo.setIndex(deckIdx);
  wbDeckGeo.computeVertexNormals();
  const wbDeckMesh = new T.Mesh(wbDeckGeo, bridgeDeckMat);
  wbDeckMesh.receiveShadow = true;
  group.add(wbDeckMesh);

  const wbSideGeo = trackGeo(new T.BufferGeometry());
  wbSideGeo.setAttribute('position', new T.Float32BufferAttribute(sideVerts, 3));
  wbSideGeo.setIndex(sideIdx);
  wbSideGeo.computeVertexNormals();
  const wbSideMesh = new T.Mesh(wbSideGeo, graniteLightMat);
  wbSideMesh.receiveShadow = true;
  group.add(wbSideMesh);

  // Road center dashed lines on Waibaidu deck
  for (let z = -215; z <= -181; z += 4.5) {
    b.box(laneLineMat, -216, getWaibaiduDeckHeight(z) + 0.02, z, 0.18, 0.02, 2.2);
  }

  // Authentic 2-Span Curved Camelback (Parker) Riveted Steel Trusses along X = -222.9 and X = -209.1
  // (Roadway inside trusses, cantilevered sidewalks outside with iron railings — exact real_waibaidu.jpg geometry!)
  const trussXs = [-222.9, -209.1] as const;
  const railXs = [-225.3, -206.7] as const;
  for (const [zStart, zEnd] of [
    [-212.5, -198],
    [-198, -183.5],
  ] as const) {
    const span = zEnd - zStart;
    const panels = 8;
    const archH = (u: number) => 2.8 + Math.sin(u * Math.PI) * 6.4;
    for (let p = 0; p < panels; p++) {
      const u0 = p / panels;
      const u1 = (p + 1) / panels;
      const z0 = zStart + u0 * span;
      const z1 = zStart + u1 * span;
      const yd0 = getWaibaiduDeckHeight(z0);
      const yd1 = getWaibaiduDeckHeight(z1);
      const ah0 = archH(u0);
      const ah1 = archH(u1);
      for (const sx of trussXs) {
        const b0 = new T.Vector3(sx, yd0, z0);
        const b1 = new T.Vector3(sx, yd1, z1);
        const t0 = new T.Vector3(sx, yd0 + ah0, z0);
        const t1 = new T.Vector3(sx, yd1 + ah1, z1);
        // Heavy riveted upper & lower chords
        b.beam(trussSteelMat, t0, t1, 0.42);
        b.beam(trussDarkMat, b0, b1, 0.36);
        // Vertical steel posts
        if (p > 0) b.beam(trussSteelMat, b0, t0, 0.30);
        // Alternating Parker diagonal X-bracing
        if (p === 0) {
          b.beam(trussSteelMat, b0, t1, 0.42); // Inclined end post!
        } else if (p === panels - 1) {
          b.beam(trussSteelMat, t0, b1, 0.42); // Inclined end post!
        } else {
          b.beam(trussSteelMat, b0, t1, 0.22);
          b.beam(trussSteelMat, b1, t0, 0.22);
        }
      }
      // Outer cantilevered pedestrian sidewalk steel railing & balusters
      for (const rx of railXs) {
        b.beam(
          trussDarkMat,
          new T.Vector3(rx, yd0 + 1.15, z0),
          new T.Vector3(rx, yd1 + 1.15, z1),
          0.11
        );
        b.beam(
          trussDarkMat,
          new T.Vector3(rx, yd0 + 0.62, z0),
          new T.Vector3(rx, yd1 + 0.62, z1),
          0.07
        );
        b.beam(
          trussDarkMat,
          new T.Vector3(rx, yd0 + 0.12, z0),
          new T.Vector3(rx, yd0 + 1.18, z0),
          0.1
        );
      }
      // Overhead portal & lateral sway bracing between left & right camelback trusses!
      if (p >= 2 && p <= panels - 2) {
        const topL = new T.Vector3(trussXs[0], yd0 + ah0, z0);
        const topR = new T.Vector3(trussXs[1], yd0 + ah0, z0);
        const kneeL = new T.Vector3(trussXs[0], yd0 + ah0 - 1.5, z0);
        const kneeR = new T.Vector3(trussXs[1], yd0 + ah0 - 1.5, z0);
        b.beam(trussSteelMat, topL, topR, 0.32);
        b.beam(trussSteelMat, kneeL, kneeR, 0.18);
        b.beam(trussSteelMat, kneeL, new T.Vector3(-216, yd0 + ah0, z0), 0.16);
        b.beam(trussSteelMat, kneeR, new T.Vector3(-216, yd0 + ah0, z0), 0.16);
      }
    }
    // Iconic green heritage bridge nameplate along the lower chord midpoint
    const zMid = (zStart + zEnd) * 0.5;
    const yMid = getWaibaiduDeckHeight(zMid);
    b.box(bridgePlaqueMat, -206.58, yMid + 0.58, zMid, 0.08, 0.52, 4.2);
  }
  // Central Suzhou Creek cutwater granite pier + yellow marine navigation dolphins (real_waibaidu.jpg!)
  b.box(quayWallMat, -216, -0.95, -198, 22, 6.2, 3.0);
  b.column(quayWallMat, -205.0, -0.95, -198, 3.2, 6.2); // East rounded cutwater nose
  b.column(quayWallMat, -227.0, -0.95, -198, 3.2, 6.2); // West rounded cutwater nose
  b.box(fenderYellowMat, -203.2, 0.35, -198, 0.9, 1.5, 2.2);
  walls.push(
    { minX: -225.7, maxX: -224.8, minZ: -216, maxZ: -180, minY: 0, maxY: 8 },
    { minX: -207.2, maxX: -206.3, minZ: -216, maxZ: -180, minY: 0, maxY: 8 }
  );

  // 北侧跨黄浦江景观钢拱大桥 (North Huangpu Cross-River Span @ Z = -312, X ∈ [-214, +214], walkable & bikeable!)
  for (let s = 0; s < 44; s++) {
    const x0 = -214 + (s / 44) * 428;
    const x1 = -214 + ((s + 1) / 44) * 428;
    const xm = (x0 + x1) * 0.5;
    const u = Math.max(0, Math.min(1, (xm + 190) / 380));
    const ym =
      xm < -190
        ? 0.6 + ((xm + 214) / 24) * 2.6
        : xm > 190
        ? 0.55 + ((214 - xm) / 24) * 2.65
        : 3.2 + Math.sin(u * Math.PI) * 2.4;
    b.box(bridgeDeckMat, xm, ym - 0.35, -312, 428 / 44 + 0.4, 0.7, 18);
    if (xm >= -190 && xm <= 180) {
      const archY = ym + 6.5 + Math.sin(u * Math.PI) * 16;
      const uNext = Math.max(0, Math.min(1, (x1 + 190) / 380));
      const ymNext = 3.2 + Math.sin(uNext * Math.PI) * 2.4;
      const archNext = ymNext + 6.5 + Math.sin(uNext * Math.PI) * 16;
      for (const sz of [-320.5, -303.5]) {
        b.beam(
          trussSteelMat,
          new T.Vector3(xm, archY, sz),
          new T.Vector3(x1, archNext, sz),
          0.75
        );
        if (s % 2 === 0) {
          b.beam(
            trussSteelMat,
            new T.Vector3(xm, ym, sz),
            new T.Vector3(xm, archY, sz),
            0.28
          );
        }
      }
    }
  }
  walls.push(
    { minX: -214, maxX: 214, minZ: -321.4, maxZ: -319.8, minY: 0, maxY: 12 },
    { minX: -214, maxX: 214, minZ: -304.2, maxZ: -302.6, minY: 0, maxY: 12 }
  );

  // =========================================================================
  // 3. 外滩 1–33 号万国建筑博览群 + 北外滩上海大厦 (18 DISTINCT MONUMENTAL HERITAGE PALACES!)
  // =========================================================================
  // 3a. 上海大厦 (Broadway Mansions, 1934 @ Z = -246: 5-tier stepped Taishan brown-brick Art-Deco ziggurat matching real_waibaidu.jpg!)
  // Rusticated 2-story granite base plinth + arched ground arcade
  b.box(graniteBaseMat, -238, 3.8, -246, 27.6, 7.6, 57.5);
  b.box(graniteLightMat, -238, 7.9, -246, 28.4, 0.85, 58.4);
  // Tier 1 main wing (7.6 .. 35m) with recessed center & projecting stepped shoulders
  b.box(broadwayBrickMat, -238, 21.3, -246, 26.2, 27.4, 56.0);
  // Deep vertical Art-Deco brick pilasters along South (facing Waibaidu Bridge!) & East facades
  for (let px = -249; px <= -227; px += 4.4) {
    b.box(broadwayBrickMat, px, 21.3, -217.7, 0.95, 27.4, 0.72);
  }
  for (let pz = -270; pz <= -222; pz += 4.8) {
    b.box(broadwayBrickMat, -224.6, 21.3, pz, 0.72, 27.4, 0.95);
  }
  b.box(graniteLightMat, -238, 35.4, -246, 27.0, 0.85, 56.8);
  // Tier 2 stepped shoulder block (35.8 .. 49.5m)
  b.box(broadwayBrickMat, -238, 42.6, -246, 23.4, 13.7, 43.0);
  for (let px = -247; px <= -229; px += 4.5) {
    b.box(broadwayBrickMat, px, 42.6, -224.2, 0.85, 13.7, 0.65);
  }
  b.box(graniteLightMat, -238, 49.9, -246, 24.2, 0.8, 43.8);
  // Tier 3 upper Art-Deco setback (50.3 .. 61.5m)
  b.box(broadwayBrickMat, -238, 55.9, -246, 20.0, 11.2, 30.5);
  b.box(graniteLightMat, -238, 61.9, -246, 20.8, 0.75, 31.3);
  // Tier 4 & Tier 5 sculpted penthouse crown (62.3 .. 77.5m)
  b.box(broadwayBrickMat, -238, 66.8, -246, 16.5, 9.0, 20.5);
  b.box(graniteLightMat, -238, 71.7, -246, 17.3, 0.75, 21.3);
  b.box(broadwayBrickMat, -238, 74.6, -246, 12.2, 5.2, 13.5);
  b.box(graniteLightMat, -238, 77.6, -246, 13.0, 0.85, 14.3);
  b.box(warmLampMat, -238, 78.3, -246, 11.4, 0.55, 12.0);
  walls.push({ minX: -253, maxX: -224, minZ: -275, maxZ: -217, minY: -1, maxY: 80 });

  // 3b. 原俄罗斯驻沪总领事馆 (Russian Consulate, 1916 @ X=-206, Z=-228: Baroque-Victorian red-brick & cream-stone villa)
  b.box(graniteBaseMat, -206, 1.9, -228, 19.2, 3.8, 23.2);
  b.box(palaceRedBrickMat, -206, 9.8, -228, 18.2, 12.2, 22.2);
  // Cream limestone corner quoins & dentil eaves cornice
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.box(graniteLightMat, -206 + sx * 9.0, 9.8, -228 + sz * 11.0, 1.2, 12.4, 1.2);
    }
  }
  b.box(graniteLightMat, -206, 16.2, -228, 19.4, 0.9, 23.4);
  // Pitched slate-grey French mansard roof
  const rcRoof = new T.Mesh(trackGeo(new T.CylinderGeometry(8.2, 13.2, 4.8, 4)), slateMansardMat);
  rcRoof.rotation.y = Math.PI / 4;
  rcRoof.position.set(-206, 19.0, -228);
  group.add(rcRoof);
  // Iconic SE corner octagonal stone turret & verdigris-copper bell-dome overlooking Suzhou Creek!
  b.column(graniteLightMat, -197.8, 13.5, -218.2, 4.8, 15.5);
  b.column(graniteBaseMat, -197.8, 21.6, -218.2, 5.2, 0.7);
  const rcCupola = new T.Mesh(
    trackGeo(new T.SphereGeometry(2.5, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
    emeraldCopperMat
  );
  rcCupola.position.set(-197.8, 22.0, -218.2);
  group.add(rcCupola);
  b.column(goldCrownMat, -197.8, 25.8, -218.2, 0.16, 2.8);
  walls.push({ minX: -216, maxX: -195, minZ: -240, maxZ: -216, minY: -1, maxY: 28 });

  // Helper to construct each tripartite Classical / Beaux-Arts / Art-Deco Bund Heritage Palace along front line X = -250!
  interface BundPalaceSpec {
    name: string;
    z: number;
    w: number; // North-South facade width along Z
    d: number; // East-West depth
    h: number; // Main cornice height
    mat: T.Material;
    columns: number; // Number of giant classical order columns on East riverfront facade
    pediment?: boolean;
    crown:
      | 'peninsula_stepped'
      | 'art_deco_step'
      | 'classical_balustrade'
      | 'boc_chinese_roof'
      | 'peace_emerald_pyramid'
      | 'palace_twin_domes'
      | 'zilin_twin_towers'
      | 'baroque_central_dome'
      | 'customs_big_ching'
      | 'hsbc_pantheon_dome'
      | 'french_mansard_twins'
      | 'gothic_gables'
      | 'corner_gilded_cupola'
      | 'waldorf_twin_cupolas';
  }

  const palaces: BundPalaceSpec[] = [
    // --- Block 1: Waitanyuan to Beijing East Rd (Z: -162 .. -88) ---
    {
      name: '外滩半岛酒店 The Peninsula',
      z: -142,
      w: 36,
      d: 32,
      h: 44,
      mat: artDecoStoneMat,
      columns: 0,
      crown: 'peninsula_stepped',
    },
    {
      name: '光陆大楼 Capitol Building (外滩28号)',
      z: -114,
      w: 17,
      d: 28,
      h: 37,
      mat: classicalCreamMat,
      columns: 4,
      crown: 'art_deco_step',
    },
    {
      name: '怡和洋行大楼 Jardine Matheson (外滩27号)',
      z: -94,
      w: 21,
      d: 30,
      h: 35,
      mat: classicalWarmMat,
      columns: 6,
      crown: 'classical_balustrade',
    },
    // [Cross-Street Canyon: 北京东路 Beijing East Rd @ Z = -80]
    // --- Block 2: Beijing Rd to Nanjing East Rd (Z: -74 .. -22) ---
    {
      name: '中国银行大楼 Bank of China (外滩23号)',
      z: -60,
      w: 25,
      d: 34,
      h: 64,
      mat: artDecoStoneMat,
      columns: 0,
      crown: 'boc_chinese_roof',
    },
    {
      name: '和平饭店北楼 Peace Hotel / Sassoon House (外滩20号)',
      z: -34,
      w: 25,
      d: 34,
      h: 54,
      mat: artDecoStoneMat,
      columns: 0,
      crown: 'peace_emerald_pyramid',
    },
    // [Cross-Street Canyon: 南京东路 Nanjing East Rd @ Z = -15]
    // --- Block 3: Nanjing Rd to Hankou Rd (Z: -8 .. +60) ---
    {
      name: '和平饭店南楼 Palace Hotel (外滩19号)',
      z: 4,
      w: 22,
      d: 30,
      h: 34,
      mat: palaceRedBrickMat,
      columns: 5,
      crown: 'palace_twin_domes',
    },
    {
      name: '麦加利银行 / 外滩18号 Bund 18',
      z: 24,
      w: 16,
      d: 28,
      h: 31,
      mat: classicalCreamMat,
      columns: 4,
      pediment: true,
      crown: 'classical_balustrade',
    },
    {
      name: '字林大楼 North China Daily News (外滩17号)',
      z: 41,
      w: 16,
      d: 30,
      h: 54,
      mat: classicalWarmMat,
      columns: 4,
      crown: 'zilin_twin_towers',
    },
    {
      name: '华俄道胜银行 Russo-Chinese Bank (外滩15号)',
      z: 56,
      w: 13,
      d: 27,
      h: 28,
      mat: classicalCreamMat,
      columns: 4,
      crown: 'baroque_central_dome',
    },
    // [Cross-Street Canyon: 汉口路 Hankou Rd @ Z = +66]
    // --- Block 4: Hankou Rd to Fuzhou Rd — Customs House & HSBC! (Z: +71 .. +146) ---
    {
      name: '交通银行大楼 Bank of Communications (外滩14号)',
      z: 78,
      w: 15,
      d: 28,
      h: 38,
      mat: artDecoStoneMat,
      columns: 0,
      crown: 'art_deco_step',
    },
    {
      name: '江海关大楼 Customs House (外滩13号)',
      z: 98,
      w: 23,
      d: 34,
      h: 41,
      mat: classicalCreamMat,
      columns: 4,
      crown: 'customs_big_ching',
    },
    {
      name: '原汇丰银行大楼 HSBC Building (外滩12号)',
      z: 128,
      w: 35,
      d: 36,
      h: 37,
      mat: classicalWarmMat,
      columns: 8,
      pediment: true,
      crown: 'hsbc_pantheon_dome',
    },
    // [Cross-Street Canyon: 福州路 Fuzhou Rd @ Z = +150]
    // --- Block 5: Fuzhou Rd to Guangdong Rd (Z: +155 .. +202) ---
    {
      name: '招商局与大北电报大楼 Great Northern Telegraph (外滩9号/7号)',
      z: 167,
      w: 23,
      d: 29,
      h: 32,
      mat: classicalCreamMat,
      columns: 6,
      crown: 'french_mansard_twins',
    },
    {
      name: '中国通商银行与日清大楼 Imperial Bank (外滩6号/5号)',
      z: 190,
      w: 21,
      d: 28,
      h: 31,
      mat: palaceRedBrickMat,
      columns: 0,
      crown: 'gothic_gables',
    },
    // [Cross-Street Canyon: 广东路 Guangdong Rd @ Z = +205]
    // --- Block 6: Guangdong Rd to Yan'an East Rd (Z: +210 .. +278) ---
    {
      name: '有利大楼 Three on the Bund (外滩3号)',
      z: 220,
      w: 20,
      d: 30,
      h: 35,
      mat: classicalWarmMat,
      columns: 5,
      crown: 'corner_gilded_cupola',
    },
    {
      name: '上海总会 / 华尔道夫 Waldorf Astoria (外滩2号)',
      z: 242,
      w: 22,
      d: 30,
      h: 32,
      mat: classicalCreamMat,
      columns: 6,
      pediment: true,
      crown: 'waldorf_twin_cupolas',
    },
    {
      name: '亚细亚大楼 Asia Building (外滩1号)',
      z: 266,
      w: 24,
      d: 32,
      h: 39,
      mat: classicalWarmMat,
      columns: 6,
      crown: 'classical_balustrade',
    },
  ];

  // Uniform East Facade Streetwall Alignment along X = -250 (building center bx = -250 - d/2)
  const FRONT_X = -250;
  const archHalfTorusGeo = trackGeo(new T.TorusGeometry(1.18, 0.24, 8, 16, Math.PI));
  const bigArchTorusGeo = trackGeo(new T.TorusGeometry(1.65, 0.3, 8, 18, Math.PI));

  for (const p of palaces) {
    const bx = FRONT_X - p.d * 0.5;
    const isHSBC = p.crown === 'hsbc_pantheon_dome';
    const isCustoms = p.crown === 'customs_big_ching';
    const isPeace = p.crown === 'peace_emerald_pyramid';

    // 1) Rusticated Granite Ground Plinth (0..8.5m) with True 3D Recessed Arched Arcade, Stone Piers, Archivolts & Keystones!
    // Recessed main core sits slightly behind piers so the arches have genuine physical shadow depth!
    b.box(graniteBaseMat, bx + 0.05, 4.25, p.z, p.d + 0.1, 8.5, p.w - 0.3);
    // Spandrel lintel beam above the ground arcade
    b.box(graniteBaseMat, FRONT_X + 0.48, 7.45, p.z, 0.92, 2.1, p.w - 0.1);
    // Rusticated corner quoins
    for (const s of [-1, 1]) {
      b.box(graniteLightMat, FRONT_X + 0.56, 4.25, p.z + s * (p.w * 0.5 - 0.75), 1.05, 8.5, 1.4);
    }

    const archCount = isHSBC ? 7 : Math.max(3, Math.round(p.w / 4.8));
    const archSpan = p.w - 3.0;
    const bayStep = archSpan / archCount;
    for (let a = 0; a <= archCount; a++) {
      const pierZ = p.z - archSpan * 0.5 + a * bayStep;
      // Projecting rusticated stone arcade pier + plinth base + impost capital
      b.box(graniteBaseMat, FRONT_X + 0.52, 3.25, pierZ, 0.98, 6.5, 1.05);
      b.box(graniteLightMat, FRONT_X + 0.62, 0.55, pierZ, 1.18, 1.1, 1.24);
      b.box(graniteLightMat, FRONT_X + 0.62, 5.15, pierZ, 1.18, 0.36, 1.26);
    }
    for (let a = 0; a < archCount; a++) {
      const az = p.z - archSpan * 0.5 + (a + 0.5) * bayStep;
      const isCenterGate = a === Math.floor(archCount / 2);
      const isTripleHSBC = isHSBC && Math.abs(a - Math.floor(archCount / 2)) <= 1;
      const openW = Math.max(1.5, bayStep - 1.15);
      // Recessed dark glazed portal / shopfront window set inside the pier shadow
      b.box(darkLobbyGlassMat, FRONT_X + 0.24, 3.05, az, 0.22, 5.7, openW);
      // Bronze doorway frame & mullion grid
      b.box(bronzeMat, FRONT_X + 0.38, 3.2, az, 0.12, 0.14, openW);
      b.box(bronzeMat, FRONT_X + 0.38, 1.6, az, 0.12, 3.2, 0.12);
      // 3D Stone Archivolt & Keystone!
      const archMesh = new T.Mesh(
        isCenterGate || isTripleHSBC ? bigArchTorusGeo : archHalfTorusGeo,
        graniteLightMat
      );
      archMesh.rotation.y = Math.PI / 2;
      archMesh.scale.set((openW * 0.52) / (isCenterGate || isTripleHSBC ? 1.65 : 1.18), 1.05, 1);
      archMesh.position.set(FRONT_X + 0.72, 5.18, az);
      group.add(archMesh);
      b.box(graniteLightMat, FRONT_X + 0.88, 6.55, az, 0.34, 0.62, 0.42); // Carved keystone!
      if (isCenterGate || isTripleHSBC) {
        b.box(warmLampMat, FRONT_X + 0.46, 4.95, az, 0.18, 0.88, openW * 0.65);
      }
    }

    // HSBC Iconic Twin Bronze Lions ("Stephen" & "Stitt") flanking the grand triple-arch portal!
    if (isHSBC) {
      for (const ls of [-1, 1]) {
        const lz = p.z + ls * 6.8;
        b.box(graniteLightMat, FRONT_X + 2.3, 0.75, lz, 2.1, 1.5, 1.45);
        b.box(bronzeMat, FRONT_X + 2.35, 1.95, lz, 1.6, 0.95, 0.82); // Recumbent bronze lion body
        b.column(bronzeMat, FRONT_X + 2.85, 2.35, lz, 0.78, 0.95); // Mane & proud raised head
      }
    }

    // 2) Main Facade Mass (8.5m .. p.h) — world-space procedural stone/brick + crisp dark-glass windows
    const mainH = p.h - 8.5;
    const body = new T.Mesh(
      trackGeo(new T.BoxGeometry(p.d, mainH, p.w - 0.5)),
      p.mat
    );
    body.position.set(bx, 8.5 + mainH * 0.5, p.z);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // 3) Deep Projecting Classical Belt Course (y=8.6m), Dentil Entablature Cornice (y=p.h) & Balustrade Parapet
    b.box(graniteLightMat, bx + 0.7, 8.72, p.z, p.d + 1.8, 0.82, p.w + 0.4);
    b.box(graniteBaseMat, bx + 0.45, 9.35, p.z, p.d + 1.2, 0.42, p.w + 0.1);
    b.box(graniteBaseMat, bx + 0.6, p.h - 0.55, p.z, p.d + 1.4, 0.72, p.w + 0.35);
    b.box(graniteLightMat, bx + 0.95, p.h + 0.45, p.z, p.d + 2.3, 1.05, p.w + 0.85);
    b.box(graniteBaseMat, bx + 0.35, p.h + 1.72, p.z, p.d + 0.7, 1.35, p.w - 0.15);

    // Art-Deco Vertical Stone Fins (Peace Hotel / Bank of China / Bank of Communications)
    if (p.columns === 0 && (isPeace || p.crown === 'boc_chinese_roof' || p.crown === 'art_deco_step')) {
      const finCount = Math.max(5, Math.round(p.w / 3.4));
      for (let f = 0; f < finCount; f++) {
        const fz = p.z - (p.w * 0.44) + (f / (finCount - 1)) * (p.w * 0.88);
        b.box(graniteLightMat, FRONT_X + 0.32, 8.5 + mainH * 0.5, fz, 0.72, mainH + 1.8, 0.62);
      }
    }

    // 4) Giant Fluted Classical Order Columns on the East Riverfront Facade with Plinths, Shafts & Capitals!
    if (p.columns > 0) {
      const colSpan = isCustoms ? p.w * 0.46 : p.w * 0.74;
      const colH = isCustoms ? 17.5 : Math.min(20.5, mainH - 3.2);
      const colX = isCustoms ? FRONT_X + 1.45 : FRONT_X + 1.05;
      // Projecting portico podium deck for Customs House Doric portico & HSBC colonnade
      b.box(graniteLightMat, FRONT_X + 0.8, 8.95, p.z, 2.2, 0.7, colSpan + 3.0);
      for (let c = 0; c < p.columns; c++) {
        const cz = p.z - colSpan * 0.5 + (p.columns === 1 ? 0 : (c / (p.columns - 1)) * colSpan);
        b.box(graniteBaseMat, colX, 9.65, cz, 1.55, 0.9, 1.55); // Column plinth
        b.column(graniteLightMat, colX, 10.1 + colH * 0.5, cz, isCustoms ? 1.28 : 1.12, colH);
        b.box(graniteLightMat, colX, 10.1 + colH + 0.42, cz, 1.65, 0.82, 1.65); // Corinthian/Doric capital
      }
      // Deep classical entablature architrave & frieze above colonnade
      b.box(graniteLightMat, colX - 0.1, 10.1 + colH + 1.35, p.z, 2.0, 1.35, colSpan + 2.8);
      if (isCustoms) {
        // Flanking corner rusticated wings on Customs House (visible in real_bund.jpg!)
        for (const ws of [-1, 1]) {
          b.box(graniteLightMat, FRONT_X + 0.55, 8.5 + mainH * 0.5, p.z + ws * (p.w * 0.37), 1.15, mainH, 4.2);
        }
      }
    }

    if (p.pediment) {
      // Flush-seated classical triangular pediment resting directly atop the entablature cornice
      const pedHalfW = isHSBC ? p.w * 0.31 : p.w * 0.28;
      const pedH = isHSBC ? 3.8 : 3.1;
      const ped = new T.Mesh(
        trackGeo(createBundPedimentGeometry(2.4, pedHalfW, pedH)),
        graniteLightMat
      );
      ped.position.set(FRONT_X - 0.15, p.h + 1.0, p.z);
      group.add(ped);
    }

    // 5) Iconic Rooftop Crowns, Domes, Pyramids & Clock Towers!
    switch (p.crown) {
      case 'peninsula_stepped': {
        b.box(artDecoStoneMat, bx + 1, p.h + 5, p.z, p.d * 0.72, 10, p.w * 0.68);
        b.box(graniteLightMat, bx + 1, p.h + 10.3, p.z, p.d * 0.74, 0.8, p.w * 0.7);
        b.box(artDecoStoneMat, bx + 2, p.h + 13.5, p.z, p.d * 0.48, 5.5, p.w * 0.42);
        break;
      }
      case 'art_deco_step': {
        b.box(graniteLightMat, FRONT_X - 4.8, p.h + 4.8, p.z, 9.6, 9.6, p.w * 0.6);
        b.box(graniteBaseMat, FRONT_X - 4.8, p.h + 10.8, p.z, 7.2, 3.2, p.w * 0.42);
        b.box(warmLampMat, FRONT_X - 4.4, p.h + 12.6, p.z, 6.8, 0.55, p.w * 0.38);
        break;
      }
      case 'boc_chinese_roof': {
        // Bank of China (外滩23号): stepped Art-Deco granite shaft + authentic upturned-eaves blue-glazed Chinese roof!
        const tx = FRONT_X - 6.8;
        b.box(artDecoStoneMat, tx, p.h + 4.5, p.z, 15.5, 9.0, 17.5);
        b.box(graniteLightMat, tx, p.h + 9.2, p.z, 16.8, 1.0, 18.8);
        const eaves = new T.Mesh(
          trackGeo(createChineseUpturnedRoofGeometry(10.6, 8.8)),
          chineseGlazeRoofMat
        );
        eaves.position.set(tx, p.h + 9.4, p.z);
        group.add(eaves);
        b.box(goldCrownMat, tx, p.h + 18.7, p.z, 1.1, 1.8, 1.1);
        break;
      }
      case 'peace_emerald_pyramid': {
        // Peace Hotel (Sassoon House): stepped Art-Deco granite drum with corner piers + 19m ribbed emerald-copper pyramid!
        const px = FRONT_X - 5.8;
        b.box(artDecoStoneMat, px, p.h + 4.8, p.z, 14.8, 9.6, 14.8);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            b.box(graniteLightMat, px + sx * 7.2, p.h + 5.6, p.z + sz * 7.2, 1.8, 11.2, 1.8);
          }
        }
        b.box(graniteLightMat, px, p.h + 9.9, p.z, 15.6, 0.9, 15.6);
        const pyr = new T.Mesh(
          trackGeo(new T.ConeGeometry(10.4, 19.2, 4)),
          emeraldCopperMat
        );
        pyr.rotation.y = Math.PI / 4;
        pyr.position.set(px, p.h + 19.9, p.z);
        group.add(pyr);
        b.column(goldCrownMat, px, p.h + 31.2, p.z, 0.24, 3.6);
        break;
      }
      case 'palace_twin_domes': {
        for (const s of [-1, 1]) {
          const cz = p.z + s * (p.w * 0.34);
          b.column(graniteLightMat, FRONT_X - 3.5, p.h + 3.2, cz, 4.8, 5.2);
          const dome = new T.Mesh(
            trackGeo(new T.SphereGeometry(2.5, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
            graniteLightMat
          );
          dome.position.set(FRONT_X - 3.5, p.h + 5.8, cz);
          group.add(dome);
          b.column(goldCrownMat, FRONT_X - 3.5, p.h + 8.9, cz, 0.16, 1.4);
        }
        break;
      }
      case 'zilin_twin_towers': {
        b.box(classicalWarmMat, FRONT_X - 5, p.h + 4.5, p.z, 11, 9, p.w * 0.78);
        for (const s of [-1, 1]) {
          b.column(graniteLightMat, FRONT_X - 4.5, p.h + 10.6, p.z + s * 4.4, 3.6, 3.2);
          const cup = new T.Mesh(
            trackGeo(new T.SphereGeometry(2.1, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2)),
            emeraldCopperMat
          );
          cup.position.set(FRONT_X - 4.5, p.h + 12.2, p.z + s * 4.4);
          group.add(cup);
        }
        break;
      }
      case 'baroque_central_dome': {
        b.column(graniteLightMat, FRONT_X - 3.5, p.h + 2.8, p.z, 5.4, 4.2);
        const d = new T.Mesh(
          trackGeo(new T.SphereGeometry(2.8, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
          slateMansardMat
        );
        d.position.set(FRONT_X - 3.5, p.h + 4.9, p.z);
        group.add(d);
        break;
      }
      case 'customs_big_ching': {
        // Customs House (江海关大楼, 1927): authentic 4-tier Art-Deco stepped granite clock tower matching real_bund.jpg!
        const cx = FRONT_X - 6.0;
        // Tier 1: Wide attic podium base
        b.box(graniteLightMat, cx, p.h + 4.2, p.z, 15.2, 8.4, 15.2);
        b.box(graniteBaseMat, cx, p.h + 8.6, p.z, 16.0, 0.85, 16.0);
        // Tier 2: Main clock shaft with projecting corner pilasters & cornice
        b.box(graniteLightMat, cx, p.h + 18.2, p.z, 11.8, 18.4, 11.8);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            b.box(graniteBaseMat, cx + sx * 5.6, p.h + 18.2, p.z + sz * 5.6, 1.5, 18.8, 1.5);
          }
        }
        b.box(graniteLightMat, cx, p.h + 27.6, p.z, 12.8, 0.95, 12.8);
        // Tier 3: Belfry bell chamber with dark arched sound-louvers on all 4 sides
        b.box(graniteLightMat, cx, p.h + 32.0, p.z, 9.2, 8.2, 9.2);
        b.box(darkLobbyGlassMat, cx + 4.65, p.h + 32.0, p.z, 0.16, 5.2, 4.6);
        b.box(darkLobbyGlassMat, cx - 4.65, p.h + 32.0, p.z, 0.16, 5.2, 4.6);
        b.box(darkLobbyGlassMat, cx, p.h + 32.0, p.z + 4.65, 4.6, 5.2, 0.16);
        b.box(darkLobbyGlassMat, cx, p.h + 32.0, p.z - 4.65, 4.6, 5.2, 0.16);
        b.box(graniteLightMat, cx, p.h + 36.4, p.z, 9.8, 0.75, 9.8);
        // Tier 4: Stepped copper lantern pyramid + flag mast spire
        const lantern = new T.Mesh(
          trackGeo(new T.ConeGeometry(5.8, 6.4, 4)),
          emeraldCopperMat
        );
        lantern.rotation.y = Math.PI / 4;
        lantern.position.set(cx, p.h + 39.8, p.z);
        group.add(lantern);
        b.column(goldCrownMat, cx, p.h + 46.2, p.z, 0.24, 7.2);

        const dialGeo = trackGeo(new T.CircleGeometry(3.25, 28));
        const bezelGeo = trackGeo(new T.TorusGeometry(3.32, 0.22, 8, 28));
        for (const [dx, dz, ry] of [
          [6.02, 0, Math.PI / 2],
          [-6.02, 0, -Math.PI / 2],
          [0, 6.02, 0],
          [0, -6.02, Math.PI],
        ] as const) {
          const dial = new T.Mesh(dialGeo, clockFaceMat);
          dial.position.set(cx + dx, p.h + 19.8, p.z + dz);
          dial.rotation.y = ry;
          const bezel = new T.Mesh(bezelGeo, bronzeMat);
          bezel.position.set(cx + dx * 1.005, p.h + 19.8, p.z + dz * 1.005);
          bezel.rotation.y = ry;
          group.add(dial, bezel);
        }
        break;
      }
      case 'hsbc_pantheon_dome': {
        // HSBC Building (外滩12号, 1923): monumental stepped attic + 16-column circular drum + ribbed Pantheon copper dome + lantern cupola (matches real_bund.jpg!)
        const hx = FRONT_X - 8.2;
        b.box(graniteLightMat, hx, p.h + 3.4, p.z, 19.5, 6.8, 22.0);
        b.box(graniteBaseMat, hx, p.h + 7.1, p.z, 20.6, 0.85, 23.0);
        const drum = new T.Mesh(
          trackGeo(new T.CylinderGeometry(9.2, 9.6, 7.4, 32)),
          graniteLightMat
        );
        drum.position.set(hx, p.h + 11.1, p.z);
        group.add(drum);
        // 16 Classical Colonnade Columns ringing the circular Pantheon drum!
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          b.column(graniteLightMat, hx + Math.cos(a) * 9.85, p.h + 11.1, p.z + Math.sin(a) * 9.85, 0.72, 6.8);
        }
        const drumCornice = new T.Mesh(
          trackGeo(new T.CylinderGeometry(10.5, 10.2, 1.05, 32)),
          graniteLightMat
        );
        drumCornice.position.set(hx, p.h + 15.1, p.z);
        const dome = new T.Mesh(
          trackGeo(new T.SphereGeometry(9.6, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2)),
          emeraldCopperMat
        );
        dome.position.set(hx, p.h + 15.4, p.z);
        // Lantern cupola atop the dome
        const cupolaDrum = new T.Mesh(
          trackGeo(new T.CylinderGeometry(2.1, 2.3, 3.2, 16)),
          graniteLightMat
        );
        cupolaDrum.position.set(hx, p.h + 26.2, p.z);
        const cupolaCap = new T.Mesh(
          trackGeo(new T.SphereGeometry(2.15, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
          emeraldCopperMat
        );
        cupolaCap.position.set(hx, p.h + 27.8, p.z);
        group.add(drumCornice, dome, cupolaDrum, cupolaCap);
        b.column(goldCrownMat, hx, p.h + 31.4, p.z, 0.22, 3.2);
        break;
      }
      case 'french_mansard_twins': {
        b.box(slateMansardMat, bx + 1, p.h + 2.8, p.z, p.d * 0.85, 4.2, p.w * 0.9);
        for (const s of [-1, 1]) {
          const md = new T.Mesh(
            trackGeo(new T.ConeGeometry(4.2, 5.6, 4)),
            slateMansardMat
          );
          md.rotation.y = Math.PI / 4;
          md.position.set(FRONT_X - 3.5, p.h + 6.5, p.z + s * (p.w * 0.32));
          group.add(md);
        }
        break;
      }
      case 'gothic_gables': {
        for (const s of [-1, 0, 1]) {
          const gb = new T.Mesh(
            trackGeo(new T.ConeGeometry(3.6, 6.8, 4)),
            palaceRedBrickMat
          );
          gb.rotation.y = Math.PI / 4;
          gb.position.set(FRONT_X - 2.8, p.h + 4.8, p.z + s * 6.2);
          group.add(gb);
        }
        break;
      }
      case 'corner_gilded_cupola': {
        const cz = p.z - p.w * 0.38;
        b.column(graniteLightMat, FRONT_X - 2.0, p.h + 4.2, cz, 4.6, 6.8);
        const cup = new T.Mesh(
          trackGeo(new T.SphereGeometry(2.5, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
          goldCrownMat
        );
        cup.position.set(FRONT_X - 2.0, p.h + 7.6, cz);
        group.add(cup);
        break;
      }
      case 'waldorf_twin_cupolas': {
        for (const s of [-1, 1]) {
          const cz = p.z + s * (p.w * 0.36);
          b.column(graniteLightMat, FRONT_X - 3.0, p.h + 3.6, cz, 4.2, 5.8);
          const cup = new T.Mesh(
            trackGeo(new T.SphereGeometry(2.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
            emeraldCopperMat
          );
          cup.position.set(FRONT_X - 3.0, p.h + 6.5, cz);
          group.add(cup);
        }
        break;
      }
      case 'classical_balustrade':
      default:
        break;
    }

    walls.push({
      minX: bx - p.d * 0.5 - 0.8,
      maxX: FRONT_X + 1.8,
      minZ: p.z - p.w * 0.5,
      maxZ: p.z + p.w * 0.5,
      minY: -1,
      maxY: p.h + 25,
    });
  }

  // =========================================================================
  // 4. 浦西历史街区纵深与远景天际线 (SICHUAN RD HERITAGE BLOCKS + DISTANT BUND CENTER 金冠大厦)
  // =========================================================================
  // Immediate 2nd-Row Heritage Blocks along Sichuan Middle Rd (X = -308, height 24..38m)
  // Keeps the sky cleanly open behind Peace Hotel's pyramid, Customs House's clock tower & HSBC's Pantheon dome!
  for (const [sz, sw, sh, useRed] of [
    [-132, 42, 30, false],
    [-52, 44, 34, false],
    [18, 46, 28, true],
    [96, 48, 30, false],
    [172, 42, 27, true],
    [238, 44, 29, false],
  ] as const) {
    b.box(useRed ? palaceRedBrickMat : classicalWarmMat, -308, sh * 0.5, sz, 26, sh, sw);
    b.box(graniteBaseMat, -308, sh + 0.6, sz, 27, 1.2, sw + 0.8);
    walls.push({
      minX: -322,
      maxX: -294,
      minZ: sz - sw * 0.5,
      maxZ: sz + sw * 0.5,
      minY: -1,
      maxY: sh + 4,
    });
  }

  // Distant Puxi Skyline (X = -465 .. -515): Bund Center Golden Lotus Crown + Nanjing West / People's Square High-Rises
  const puxiWarmPair = makePuxiDistantTowerPair('#3d4856', '#fde68a');
  const puxiCoolPair = makePuxiDistantTowerPair('#2d3f54', '#bae6fd');
  disposables.push(
    puxiWarmPair.dayMap,
    puxiWarmPair.nightMap,
    puxiCoolPair.dayMap,
    puxiCoolPair.nightMap
  );

  const puxiWarmTowerMat = trackMat(
    new T.MeshStandardMaterial({
      map: puxiWarmPair.dayMap,
      roughness: 0.24,
      metalness: 0.68,
      emissive: new T.Color('#ffffff'),
      emissiveMap: puxiWarmPair.nightMap,
      emissiveIntensity: 0.0,
    })
  );
  const puxiCoolTowerMat = trackMat(
    new T.MeshStandardMaterial({
      map: puxiCoolPair.dayMap,
      roughness: 0.22,
      metalness: 0.74,
      emissive: new T.Color('#ffffff'),
      emissiveMap: puxiCoolPair.nightMap,
      emissiveIntensity: 0.0,
    })
  );

  // 外滩中心 (Bund Center / 金冠大厦 @ X = -468, Z = +142, 198m tall + glowing golden lotus tiara!)
  b.box(puxiWarmTowerMat, -468, 92, 142, 38, 184, 38);
  const lotusCrown = new T.Mesh(
    trackGeo(new T.CylinderGeometry(18.5, 14.5, 14, 12, 1, true)),
    goldCrownMat
  );
  lotusCrown.position.set(-468, 191, 142);
  const lotusRing = new T.Mesh(trackGeo(new T.TorusGeometry(17.8, 0.9, 8, 24)), goldCrownMat);
  lotusRing.rotation.x = Math.PI / 2;
  lotusRing.position.set(-468, 198, 142);
  group.add(lotusCrown, lotusRing);

  // Distant People's Square / Nanjing Rd Skyline Backdrop (X = -490 .. -525)
  const puxiTowers: Array<[number, number, number, number, number, boolean]> = [
    [-495, -148, 36, 34, 152, false],
    [-512, -36, 38, 38, 178, true], // Shimao / Nanjing Rd distant peak
    [-498, 52, 34, 34, 138, false],
    [-505, 232, 36, 34, 144, true],
  ];
  for (const [tx, tz, tw, td, th, warm] of puxiTowers) {
    b.box(warm ? puxiWarmTowerMat : puxiCoolTowerMat, tx, th * 0.5, tz, td, th, tw);
    b.box(graniteLightMat, tx, th + 1.0, tz, td * 0.84, 2.0, tw * 0.84);
  }

  b.finish(group, true);

  return {
    group,
    seats,
    update(_elapsed: number, glow: number) {
      nightU.value = glow;
      darkLobbyGlassMat.emissiveIntensity = 0.02 + glow * 0.16;
      lampGlobeMat.emissiveIntensity = 0.22 + glow * 2.1;
      warmLampMat.emissiveIntensity = 0.14 + glow * 1.9;
      goldCrownMat.emissiveIntensity = 0.18 + glow * 1.45;
      clockFaceMat.emissiveIntensity = 0.25 + glow * 1.45;
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
