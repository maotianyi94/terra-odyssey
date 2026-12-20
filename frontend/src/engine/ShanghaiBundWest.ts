import * as T from 'three';
import { SHANGHAI_RIVER } from '../data/shanghai';
import { WallBox3D } from './LouvreAuthenticReplica';
import { Batch, floor, stone, tile } from './ParisGeometry';

export interface BuiltShanghaiBundWest {
  group: T.Group;
  update(elapsed: number, glow: number): void;
  dispose(): void;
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

  const stoneDiff = tile('limestone_diff', 0.14);
  const stoneNor = tile('limestone_nor', 0.14);
  const cobbleDiff = tile('cobble_diff', 0.2);
  disposables.push(stoneDiff, stoneNor, cobbleDiff);

  const graniteLightMat = trackMat(
    new T.MeshStandardMaterial({
      map: stoneDiff,
      normalMap: stoneNor,
      color: '#e3dacb',
      roughness: 0.72,
    })
  );
  const graniteBaseMat = trackMat(
    new T.MeshStandardMaterial({
      map: stoneDiff,
      normalMap: stoneNor,
      color: '#b8afa0',
      roughness: 0.8,
    })
  );
  const quayWallMat = trackMat(stone('#868279', 0.88, 0.04));
  const asphaltMat = trackMat(stone('#262c36', 0.88, 0.04));
  const laneLineMat = trackMat(stone('#e2e8f0', 0.65));
  const castIronMat = trackMat(stone('#1e293b', 0.4, 0.78));
  const benchWoodMat = trackMat(stone('#784421', 0.65, 0.05));
  const bronzeMat = trackMat(stone('#4a3b28', 0.36, 0.82));
  const emeraldCopperMat = trackMat(stone('#13856e', 0.4, 0.38));
  const slateMansardMat = trackMat(stone('#27303f', 0.64, 0.18));
  const chineseGlazeRoofMat = trackMat(stone('#1e4d6b', 0.34, 0.25));
  const signalTerracottaMat = trackMat(stone('#b84a39', 0.65, 0.06));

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
      color: '#fde047',
      emissive: new T.Color('#f59e0b'),
      emissiveIntensity: 0.65,
      roughness: 0.24,
      metalness: 0.78,
    })
  );

  // Classical & Art-Deco Facade Texture Pairs (crisp daylight stone/glass + warm 2700K golden night floodlighting!)
  const creamPair = makeBundFacadePair('#e6dac4', '#cbbba0', 12, 10);
  const warmPair = makeBundFacadePair('#dcc9ae', '#bca789', 12, 10);
  const palaceRedPair = makeBundFacadePair('#8e3b2e', '#dfd3be', 12, 10);
  const broadwayPair = makeBundFacadePair('#7a372a', '#a15d4a', 16, 18);
  const artDecoPair = makeBundFacadePair('#dad1c2', '#ece5d8', 14, 15);
  const clockTex = makeClockFaceTexture();
  disposables.push(
    creamPair.dayMap,
    creamPair.nightMap,
    warmPair.dayMap,
    warmPair.nightMap,
    palaceRedPair.dayMap,
    palaceRedPair.nightMap,
    broadwayPair.dayMap,
    broadwayPair.nightMap,
    artDecoPair.dayMap,
    artDecoPair.nightMap,
    clockTex
  );

  const classicalCreamMat = trackMat(
    new T.MeshStandardMaterial({
      map: creamPair.dayMap,
      roughness: 0.7,
      metalness: 0.06,
      emissive: new T.Color('#ffffff'),
      emissiveMap: creamPair.nightMap,
      emissiveIntensity: 0.0,
    })
  );
  const classicalWarmMat = trackMat(
    new T.MeshStandardMaterial({
      map: warmPair.dayMap,
      roughness: 0.72,
      metalness: 0.06,
      emissive: new T.Color('#ffffff'),
      emissiveMap: warmPair.nightMap,
      emissiveIntensity: 0.0,
    })
  );
  const palaceRedBrickMat = trackMat(
    new T.MeshStandardMaterial({
      map: palaceRedPair.dayMap,
      roughness: 0.76,
      emissive: new T.Color('#ffffff'),
      emissiveMap: palaceRedPair.nightMap,
      emissiveIntensity: 0.0,
    })
  );
  const broadwayBrickMat = trackMat(
    new T.MeshStandardMaterial({
      map: broadwayPair.dayMap,
      roughness: 0.78,
      emissive: new T.Color('#ffffff'),
      emissiveMap: broadwayPair.nightMap,
      emissiveIntensity: 0.0,
    })
  );
  const artDecoStoneMat = trackMat(
    new T.MeshStandardMaterial({
      map: artDecoPair.dayMap,
      roughness: 0.68,
      emissive: new T.Color('#ffffff'),
      emissiveMap: artDecoPair.nightMap,
      emissiveIntensity: 0.0,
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
    new T.MeshStandardMaterial({ map: cobbleDiff, color: '#cbd5e1', roughness: 0.84 })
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

  // Bund Carved Granite Floodwall Balustrade + Twin-Globe Heritage Streetlamps + Viewing Benches + Flower Parterres
  for (let z = -182; z <= 282; z += 3.5) {
    b.column(graniteLightMat, westBankX - 0.55, 2.36, z, 0.34, 1.02);
  }
  b.box(graniteLightMat, westBankX - 0.55, 2.9, 50, 0.56, 0.16, 466);

  const lawnMat = trackMat(stone('#2f6f3e', 0.9));
  const flowerMat = trackMat(stone('#be123c', 0.82));
  for (let z = -168; z <= 268; z += 24) {
    // Twin-globe heritage cast-iron lamp along river rail (spaced so z=24 spawn is completely unobstructed!)
    b.column(castIronMat, westBankX - 1.25, 3.9, z, 0.22, 4.1);
    b.box(warmLampMat, westBankX - 1.25, 6.08, z - 0.42, 0.44, 0.56, 0.44);
    b.box(warmLampMat, westBankX - 1.25, 6.08, z + 0.42, 0.44, 0.56, 0.44);

    // Street-side heritage lamp along West edge of Promenade
    b.column(castIronMat, -213.2, 3.8, z + 12, 0.2, 3.9);
    b.box(warmLampMat, -213.2, 5.85, z + 12, 0.46, 0.52, 0.46);

    // Promenade viewing bench facing East
    b.box(benchWoodMat, westBankX - 5.2, 2.18, z + 12, 0.78, 0.12, 3.0);
    b.box(benchWoodMat, westBankX - 5.54, 2.54, z + 12, 0.12, 0.65, 3.0);

    // Raised granite floral parterre bed on upper promenade
    if (Math.abs(z - -16) > 14) {
      b.box(graniteBaseMat, -209.5, 2.1, z, 3.4, 0.5, 9.5);
      b.box(lawnMat, -209.5, 2.38, z, 2.9, 0.12, 9.0);
      b.box(flowerMat, -209.5, 2.46, z, 1.4, 0.12, 6.4);
    }
  }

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
  // 2. 百年外白渡钢桁架桥 (WAIBAIDU BRIDGE OVER SUZHOU CREEK, X ∈ [-232, -200], Z ∈ [-218, -178])
  // =========================================================================
  const trussSteelMat = trackMat(stone('#526071', 0.42, 0.78));
  const bridgeDeckMat = trackMat(stone('#3f4856', 0.78, 0.14));
  for (let s = 0; s < 16; s++) {
    const z0 = -218 + (s / 16) * 40;
    const z1 = -218 + ((s + 1) / 16) * 40;
    const zm = (z0 + z1) * 0.5;
    const ym = getWaibaiduDeckHeight(zm);
    b.box(bridgeDeckMat, -216, ym - 0.28, zm, 18.5, 0.56, 40 / 16 + 0.3);
  }
  // Camelback riveted steel arch truss chords & X-bracing along X = -224.8 and X = -207.2
  for (const [zStart, zEnd] of [
    [-211, -198],
    [-198, -185],
  ] as const) {
    const span = zEnd - zStart;
    for (let p = 0; p < 6; p++) {
      const u0 = p / 6;
      const u1 = (p + 1) / 6;
      const z0 = zStart + u0 * span;
      const z1 = zStart + u1 * span;
      const yd0 = getWaibaiduDeckHeight(z0);
      const yd1 = getWaibaiduDeckHeight(z1);
      const ah0 = 4.6 + Math.sin(u0 * Math.PI) * 5.2;
      const ah1 = 4.6 + Math.sin(u1 * Math.PI) * 5.2;
      for (const sx of [-224.8, -207.2]) {
        const b0 = new T.Vector3(sx, yd0, z0);
        const b1 = new T.Vector3(sx, yd1, z1);
        const t0 = new T.Vector3(sx, yd0 + ah0, z0);
        const t1 = new T.Vector3(sx, yd1 + ah1, z1);
        b.beam(trussSteelMat, t0, t1, 0.44);
        b.beam(trussSteelMat, b0, t0, 0.36);
        b.beam(trussSteelMat, b0, t1, 0.26);
        b.beam(trussSteelMat, b1, t0, 0.26);
        b.beam(
          trussSteelMat,
          new T.Vector3(sx, yd0 + 1.1, z0),
          new T.Vector3(sx, yd1 + 1.1, z1),
          0.18
        );
      }
      if (p === 3) {
        b.beam(
          trussSteelMat,
          new T.Vector3(-224.8, yd0 + ah0, z0),
          new T.Vector3(-207.2, yd0 + ah0, z0),
          0.34
        );
      }
    }
  }
  b.box(quayWallMat, -216, -0.9, -198, 20, 6.2, 3.2); // Central Suzhou Creek stone pier
  walls.push(
    { minX: -225.6, maxX: -224.1, minZ: -216, maxZ: -180, minY: 0, maxY: 8 },
    { minX: -207.9, maxX: -206.4, minZ: -216, maxZ: -180, minY: 0, maxY: 8 }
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
  // 3a. 上海大厦 (Broadway Mansions @ Z = -246: 78m stepped dark-red Art-Deco brick icon overlooking Waibaidu Bridge!)
  b.box(broadwayBrickMat, -238, 22, -246, 26, 44, 54);
  b.box(broadwayBrickMat, -238, 52, -246, 22, 18, 36);
  b.box(broadwayBrickMat, -238, 68, -246, 18, 16, 20);
  b.box(graniteLightMat, -238, 76.6, -246, 18.8, 1.4, 20.8);
  walls.push({ minX: -253, maxX: -224, minZ: -274, maxZ: -218, minY: -1, maxY: 80 });

  // 3b. 原俄罗斯驻沪总领事馆 (Russian Consulate @ X=-206, Z=-228: Baroque cream villa & turret at creek confluence)
  b.box(classicalCreamMat, -206, 8.5, -228, 18, 17, 22);
  const rcRoof = new T.Mesh(trackGeo(new T.ConeGeometry(13.5, 5.5, 4)), signalTerracottaMat);
  rcRoof.rotation.y = Math.PI / 4;
  rcRoof.position.set(-206, 19.7, -228);
  group.add(rcRoof);
  b.column(classicalCreamMat, -198, 20, -220, 4.6, 8);
  const rcCupola = new T.Mesh(trackGeo(new T.ConeGeometry(2.8, 4.5, 12)), emeraldCopperMat);
  rcCupola.position.set(-198, 26.2, -220);
  group.add(rcCupola);
  walls.push({ minX: -216, maxX: -196, minZ: -240, maxZ: -216, minY: -1, maxY: 28 });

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

  for (const p of palaces) {
    const bx = FRONT_X - p.d * 0.5;

    // 1) Rusticated Granite Ground Plinth (0..8.5m) + Recessed Roman Ground-Floor Entrance Arches & Warm Brass Portals!
    b.box(graniteBaseMat, bx + 0.4, 4.25, p.z, p.d + 0.8, 8.5, p.w - 0.3);
    const archCount = Math.max(3, Math.round(p.w / 5.4));
    const archSpan = p.w * 0.78;
    for (let a = 0; a < archCount; a++) {
      const az = p.z - archSpan * 0.5 + (archCount === 1 ? 0 : (a / (archCount - 1)) * archSpan);
      const isCenterGate = a === Math.floor(archCount / 2);
      b.box(castIronMat, FRONT_X + 0.86, isCenterGate ? 3.5 : 3.2, az, 0.28, isCenterGate ? 6.6 : 5.6, isCenterGate ? 2.8 : 2.1);
      if (isCenterGate) {
        b.box(warmLampMat, FRONT_X + 0.96, 5.6, az, 0.22, 1.1, 2.2);
      }
    }

    // 2) Main Facade Mass (8.5m .. p.h)
    const mainH = p.h - 8.5;
    const body = new T.Mesh(
      trackGeo(new T.BoxGeometry(p.d, mainH, p.w - 0.5)),
      p.mat
    );
    body.position.set(bx, 8.5 + mainH * 0.5, p.z);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // 3) Deep Projecting Classical Belt Course (y=8.6m), Entablature Cornice (y=p.h) & Roof Parapet
    b.box(graniteLightMat, bx + 0.6, 8.7, p.z, p.d + 1.5, 0.75, p.w + 0.2);
    b.box(graniteLightMat, bx + 0.8, p.h + 0.55, p.z, p.d + 2.0, 1.15, p.w + 0.6);
    b.box(graniteBaseMat, bx + 0.3, p.h + 1.8, p.z, p.d + 0.6, 1.3, p.w - 0.2);

    // 4) Giant Fluted Classical Order Columns on the East Riverfront Facade (FRONT_X + 1.1m)
    if (p.columns > 0) {
      const colSpan = p.w * 0.76;
      const colH = Math.min(20, mainH - 3.5);
      for (let c = 0; c < p.columns; c++) {
        const cz = p.z - colSpan * 0.5 + (p.columns === 1 ? 0 : (c / (p.columns - 1)) * colSpan);
        b.column(graniteLightMat, FRONT_X + 1.05, 8.8 + colH * 0.5, cz, 1.12, colH);
      }
      // Classical entablature lintel beam above colonnade
      b.box(graniteLightMat, FRONT_X + 1.0, 8.8 + colH + 0.6, p.z, 1.5, 1.2, colSpan + 2.2);
    }

    if (p.pediment) {
      const ped = new T.Mesh(
        trackGeo(new T.ConeGeometry(p.w * 0.28, 4.2, 4)),
        graniteLightMat
      );
      ped.rotation.y = Math.PI / 4;
      ped.scale.set(0.35, 1, 1.4);
      ped.position.set(FRONT_X + 1.1, p.h + 3.2, p.z);
      group.add(ped);
    }

    // 5) Iconic Rooftop Crowns, Domes, Pyramids & Clock Towers!
    switch (p.crown) {
      case 'peninsula_stepped': {
        b.box(artDecoStoneMat, bx + 1, p.h + 5, p.z, p.d * 0.72, 10, p.w * 0.68);
        b.box(artDecoStoneMat, bx + 2, p.h + 12.5, p.z, p.d * 0.48, 5, p.w * 0.42);
        break;
      }
      case 'art_deco_step': {
        b.box(graniteLightMat, FRONT_X - 4.5, p.h + 4.5, p.z, 9, 9, p.w * 0.58);
        b.box(warmLampMat, FRONT_X - 4.2, p.h + 9.4, p.z, 8.4, 0.7, p.w * 0.42);
        break;
      }
      case 'boc_chinese_roof': {
        // Bank of China: stepped stone attic + authentic blue-glazed 4-sloped Chinese pyramidal eaves roof!
        const tx = FRONT_X - 6.5;
        b.box(artDecoStoneMat, tx, p.h + 4.2, p.z, 15, 8.4, 17);
        const eaves = new T.Mesh(
          trackGeo(new T.ConeGeometry(14.2, 8.2, 4)),
          chineseGlazeRoofMat
        );
        eaves.rotation.y = Math.PI / 4;
        eaves.position.set(tx, p.h + 12.2, p.z);
        group.add(eaves);
        b.box(goldCrownMat, tx, p.h + 16.6, p.z, 1.2, 1.6, 1.2);
        break;
      }
      case 'peace_emerald_pyramid': {
        // Peace Hotel (Sassoon House): stepped granite drum + iconic 19m emerald-copper pyramid!
        const px = FRONT_X - 5.5;
        b.box(graniteLightMat, px, p.h + 5.0, p.z, 13.5, 10, 13.5);
        const pyr = new T.Mesh(
          trackGeo(new T.ConeGeometry(9.8, 19.0, 4)),
          emeraldCopperMat
        );
        pyr.rotation.y = Math.PI / 4;
        pyr.position.set(px, p.h + 19.5, p.z);
        group.add(pyr);
        break;
      }
      case 'palace_twin_domes': {
        // Palace Hotel (Peace Hotel South): twin white Baroque corner cupolas!
        for (const s of [-1, 1]) {
          const cz = p.z + s * (p.w * 0.34);
          b.column(graniteLightMat, FRONT_X - 3.5, p.h + 3.2, cz, 4.8, 5.2);
          const dome = new T.Mesh(
            trackGeo(new T.SphereGeometry(2.5, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
            graniteLightMat
          );
          dome.position.set(FRONT_X - 3.5, p.h + 5.8, cz);
          group.add(dome);
        }
        break;
      }
      case 'zilin_twin_towers': {
        b.box(classicalWarmMat, FRONT_X - 5, p.h + 4.5, p.z, 11, 9, p.w * 0.78);
        for (const s of [-1, 1]) {
          const cup = new T.Mesh(
            trackGeo(new T.SphereGeometry(2.2, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2)),
            emeraldCopperMat
          );
          cup.position.set(FRONT_X - 4.5, p.h + 9.1, p.z + s * 4.4);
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
        // Customs House: monumental 79m square Art-Deco clock tower + 4 glowing clock dials + copper lantern!
        const cx = FRONT_X - 5.5;
        b.box(graniteLightMat, cx, p.h + 13.5, p.z, 11.5, 27, 11.5);
        b.box(graniteLightMat, cx, p.h + 31.0, p.z, 8.4, 8, 8.4);
        const lantern = new T.Mesh(
          trackGeo(new T.ConeGeometry(5.2, 5.5, 4)),
          emeraldCopperMat
        );
        lantern.rotation.y = Math.PI / 4;
        lantern.position.set(cx, p.h + 37.7, p.z);
        group.add(lantern);

        const dialGeo = trackGeo(new T.PlaneGeometry(6.4, 6.4));
        for (const [dx, dz, ry] of [
          [5.85, 0, Math.PI / 2],
          [-5.85, 0, -Math.PI / 2],
          [0, 5.85, 0],
          [0, -5.85, Math.PI],
        ] as const) {
          const dial = new T.Mesh(dialGeo, clockFaceMat);
          dial.position.set(cx + dx, p.h + 19.5, p.z + dz);
          dial.rotation.y = ry;
          group.add(dial);
        }
        break;
      }
      case 'hsbc_pantheon_dome': {
        // HSBC Building: stepped neoclassical drum + triumphant Roman Pantheon copper dome!
        const hx = FRONT_X - 8.0;
        b.box(graniteLightMat, hx, p.h + 3.2, p.z, 18, 6.4, 20);
        const drum = new T.Mesh(
          trackGeo(new T.CylinderGeometry(9.6, 10.2, 6.5, 28)),
          graniteLightMat
        );
        drum.position.set(hx, p.h + 9.2, p.z);
        const dome = new T.Mesh(
          trackGeo(new T.SphereGeometry(9.5, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2)),
          emeraldCopperMat
        );
        dome.position.set(hx, p.h + 12.4, p.z);
        group.add(drum, dome);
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
        // Three on the Bund: famous corner open-work gilded Baroque turret at its north-east corner!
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
    update(_elapsed: number, glow: number) {
      classicalCreamMat.emissiveIntensity = glow * 0.95;
      classicalWarmMat.emissiveIntensity = glow * 0.95;
      palaceRedBrickMat.emissiveIntensity = glow * 0.88;
      broadwayBrickMat.emissiveIntensity = glow * 0.88;
      artDecoStoneMat.emissiveIntensity = glow * 0.92;
      puxiWarmTowerMat.emissiveIntensity = glow * 1.1;
      puxiCoolTowerMat.emissiveIntensity = glow * 1.05;
      warmLampMat.emissiveIntensity = 0.25 + glow * 1.95;
      goldCrownMat.emissiveIntensity = 0.2 + glow * 1.55;
      clockFaceMat.emissiveIntensity = 0.35 + glow * 1.45;
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
