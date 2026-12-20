import * as T from 'three';
import { DISNEY_POS, ORIENTAL_PEARL_POS } from '../data/shanghai';
import { WallBox3D } from './LouvreAuthenticReplica';
import { Batch, stone } from './ParisGeometry';

export interface BuiltShanghaiEast {
  group: T.Group;
  update(dt: number, elapsed: number, nightFactor: number, twilightFactor: number): void;
  dispose(): void;
}

/**
 * Separate Daytime Reflective Glass Curtain-Wall Map (`dayMap`) and Nighttime Office Illumination Map (`nightMap`)!
 * Daytime shows pure gleaming sky-tinted architectural glass & silver mullions (0 yellow noise);
 * Nighttime ignites clean, micro-scale horizontal office suites smoothly via `emissiveIntensity = glow * ...`.
 */
function makeCurtainWallPair(
  dayGlassTopHex: string,
  dayGlassBotHex: string,
  spandrelHex: string,
  litHex: string,
  mullionHex: string,
  cols = 32,
  rows = 56,
  repeatX = 1,
  repeatY = 1
): { dayMap: T.CanvasTexture; nightMap: T.CanvasTexture } {
  const dayC = document.createElement('canvas');
  dayC.width = 512;
  dayC.height = 1024;
  const dCtx = dayC.getContext('2d')!;
  const skyGrad = dCtx.createLinearGradient(0, 0, 0, 1024);
  skyGrad.addColorStop(0, dayGlassTopHex);
  skyGrad.addColorStop(1, dayGlassBotHex);
  dCtx.fillStyle = skyGrad;
  dCtx.fillRect(0, 0, 512, 1024);

  const nightC = document.createElement('canvas');
  nightC.width = 512;
  nightC.height = 1024;
  const nCtx = nightC.getContext('2d')!;
  nCtx.fillStyle = '#050912';
  nCtx.fillRect(0, 0, 512, 1024);

  const cw = 512 / cols;
  const rh = 1024 / rows;

  for (let r = 0; r < rows; r++) {
    const isMechFloor = r % 14 === 0;
    dCtx.fillStyle = spandrelHex;
    dCtx.fillRect(0, r * rh, 512, isMechFloor ? rh * 0.85 : Math.max(2, rh * 0.24));
    if (isMechFloor) continue;

    // Coherent horizontal multi-bay office suite bands at night (clean horizontal architectural rhythm!)
    let suiteLit = false;
    let suiteAlpha = 0.6;
    for (let k = 0; k < cols; k++) {
      if (k % 4 === 0) {
        const h = Math.sin(r * 19.73 + (k / 4) * 13.37) * 43758.5453;
        const frac = h - Math.floor(h);
        suiteLit = frac > 0.42;
        suiteAlpha = 0.45 + frac * 0.5;
      }
      if (suiteLit) {
        nCtx.fillStyle = litHex;
        nCtx.globalAlpha = suiteAlpha;
        nCtx.fillRect(
          k * cw + 1.5,
          r * rh + rh * 0.28,
          Math.max(2, cw - 2.5),
          Math.max(2.5, rh * 0.58)
        );
      }
    }
  }
  nCtx.globalAlpha = 1;

  dCtx.strokeStyle = mullionHex;
  dCtx.lineWidth = 1.2;
  for (let k = 0; k <= cols; k++) {
    dCtx.beginPath();
    dCtx.moveTo(k * cw, 0);
    dCtx.lineTo(k * cw, 1024);
    dCtx.stroke();
  }

  const dayMap = new T.CanvasTexture(dayC);
  dayMap.colorSpace = T.SRGBColorSpace;
  dayMap.wrapS = dayMap.wrapT = T.RepeatWrapping;
  dayMap.repeat.set(repeatX, repeatY);

  const nightMap = new T.CanvasTexture(nightC);
  nightMap.colorSpace = T.SRGBColorSpace;
  nightMap.wrapS = nightMap.wrapT = T.RepeatWrapping;
  nightMap.repeat.set(repeatX, repeatY);
  return { dayMap, nightMap };
}

function makeAuroraGoldScreenTexture(): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#f59e0b');
  g.addColorStop(0.45, '#fbbf24');
  g.addColorStop(1, '#b45309');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);

  // Subtle horizontal LED scanlines + glowing "SHANGHAI" emblem motif
  ctx.fillStyle = 'rgba(254, 243, 199, 0.32)';
  for (let y = 16; y < 512; y += 18) {
    ctx.fillRect(14, y, 228, 3);
  }
  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 48, 208, 416);
  ctx.font = '700 44px "PingFang SC", sans-serif';
  ctx.fillStyle = '#fffbeb';
  ctx.textAlign = 'center';
  ctx.fillText('震 旦', 128, 210);
  ctx.font = '600 26px "Helvetica Neue", sans-serif';
  ctx.fillText('AURORA', 128, 268);

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makePearlSphereTexture(): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#f8fafc');
  grad.addColorStop(0.16, '#f472b6');
  grad.addColorStop(0.44, '#be185d');
  grad.addColorStop(0.5, '#e0f2fe'); // Equatorial white observation gallery window belt!
  grad.addColorStop(0.56, '#be185d');
  grad.addColorStop(0.84, '#db2777');
  grad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Crisp geodesic metallic cladding facets
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1.2;
  for (let y = 0; y <= 256; y += 21.33) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  for (let x = -256; x <= 512; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 148, 256);
    ctx.moveTo(x + 148, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return tex;
}

function makeCastleStoneTexture(): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f6e7dc';
  ctx.fillRect(0, 0, 256, 256);
  const rowH = 24;
  for (let row = 0; row < 11; row++) {
    const y = row * rowH;
    const offset = (row % 2) * 24;
    for (let col = -1; col < 7; col++) {
      const x = col * 48 + offset;
      const tint = 238 + ((row * 5 + col * 11) % 14);
      ctx.fillStyle = `rgb(${tint}, ${tint - 13}, ${tint - 22})`;
      ctx.fillRect(x + 1, y + 1, 46, rowH - 2);
    }
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

function makeStainedGlassMosaicTexture(hueShift = 0): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 384);
  g.addColorStop(0, `hsl(${(215 + hueShift) % 360}, 82%, 34%)`);
  g.addColorStop(0.45, `hsl(${(335 + hueShift) % 360}, 78%, 58%)`);
  g.addColorStop(1, `hsl(${(42 + hueShift) % 360}, 92%, 56%)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 384);

  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 128, 96, Math.PI, 0);
  ctx.lineTo(224, 372);
  ctx.lineTo(32, 372);
  ctx.closePath();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(128, 118, 46, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    ctx.beginPath();
    ctx.moveTo(128, 118);
    ctx.lineTo(128 + Math.cos(a) * 46, 118 + Math.sin(a) * 46);
    ctx.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makeTronCanopyTexture(): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(14, 32, 68, 0.72)';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  const pulse = ctx.createLinearGradient(0, 0, 512, 0);
  pulse.addColorStop(0, 'rgba(34, 211, 238, 0.15)');
  pulse.addColorStop(0.5, 'rgba(56, 189, 248, 0.92)');
  pulse.addColorStop(1, 'rgba(34, 211, 238, 0.15)');
  ctx.fillStyle = pulse;
  ctx.fillRect(0, 108, 512, 40);

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function makeFireworkSparkSprite(): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.28, 'rgba(255, 250, 230, 0.85)');
  g.addColorStop(0.62, 'rgba(255, 255, 255, 0.25)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function buildShanghaiEast(walls: WallBox3D[]): BuiltShanghaiEast {
  const group = new T.Group();
  group.name = 'shanghai-pudong-lujiazui-and-disneyland';

  const disposables: Array<{ dispose(): void }> = [];
  const trackMat = <M extends T.Material>(m: M): M => {
    disposables.push(m);
    return m;
  };
  const trackGeo = <G extends T.BufferGeometry>(g: G): G => {
    disposables.push(g);
    return g;
  };

  // =========================================================================
  // 1. 东方明珠广播电视塔 (ORIENTAL PEARL — TRUE SLENDER 468m PROPORTIONS + 259m SKYWALK)
  // =========================================================================
  const pearlGroup = new T.Group();
  pearlGroup.position.set(ORIENTAL_PEARL_POS.x, 0, ORIENTAL_PEARL_POS.z);
  group.add(pearlGroup);

  const concreteMat = trackMat(stone('#dde2ea', 0.52, 0.1));
  const darkSteelMat = trackMat(stone('#334155', 0.34, 0.74));
  const brightSteelMat = trackMat(stone('#cbd5e1', 0.22, 0.86));
  const podiumGraniteMat = trackMat(stone('#d6d0c4', 0.72, 0.05));

  const pearlTex = makePearlSphereTexture();
  disposables.push(pearlTex);
  const pearlSphereMat = trackMat(
    new T.MeshStandardMaterial({
      map: pearlTex,
      color: '#ffffff',
      roughness: 0.24,
      metalness: 0.52,
      emissive: new T.Color('#be185d'),
      emissiveMap: pearlTex,
      emissiveIntensity: 0.22,
    })
  );

  const neonMagentaMat = trackMat(
    new T.MeshStandardMaterial({
      color: '#fb7185',
      emissive: new T.Color('#e11d48'),
      emissiveIntensity: 0.85,
      roughness: 0.2,
    })
  );
  const neonCyanMat = trackMat(
    new T.MeshStandardMaterial({
      color: '#e0f2fe',
      emissive: new T.Color('#38bdf8'),
      emissiveIntensity: 0.85,
      roughness: 0.2,
    })
  );
  const neonWarmWhiteMat = trackMat(
    new T.MeshStandardMaterial({
      color: '#fef9c3',
      emissive: new T.Color('#fde047'),
      emissiveIntensity: 0.7,
      roughness: 0.22,
    })
  );
  const strobeBeaconMat = trackMat(new T.MeshBasicMaterial({ color: '#ff2a55' }));

  // 1a. Circular Tiered Granite Podium (R = 34m at y = 1.8m)
  for (let tier = 0; tier < 4; tier++) {
    const r = 40.5 - tier * 2.1;
    const h = 0.45 * (tier + 1);
    const disc = new T.Mesh(trackGeo(new T.CylinderGeometry(r, r + 0.4, h, 48)), podiumGraniteMat);
    disc.position.y = h * 0.5;
    disc.receiveShadow = true;
    pearlGroup.add(disc);
  }

  // Glowing Elevator Boarding Portal Ring at ground center
  const portalRing = new T.Mesh(trackGeo(new T.RingGeometry(2.1, 2.75, 40)), neonCyanMat);
  portalRing.rotation.x = -Math.PI / 2;
  portalRing.position.set(0, ORIENTAL_PEARL_POS.podiumY + 0.05, 0);
  pearlGroup.add(portalRing);

  const elevatorShaftGlassMat = trackMat(
    new T.MeshPhysicalMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.26,
      roughness: 0.08,
      metalness: 0.1,
    })
  );
  const centralGlassShaft = new T.Mesh(
    trackGeo(new T.CylinderGeometry(2.5, 2.5, 268, 20, 1, true)),
    elevatorShaftGlassMat
  );
  centralGlassShaft.position.y = 135;
  pearlGroup.add(centralGlassShaft);

  const elevatorCab = new T.Mesh(trackGeo(new T.CylinderGeometry(1.95, 1.95, 4.4, 16)), neonCyanMat);
  elevatorCab.position.y = 12;
  pearlGroup.add(elevatorCab);

  // 1b. Slender True-Proportion Triple Vertical Columns (colRadius = 6.9m, Ø5.1m) + 3 Diagonal Legs (Ø4.4m)
  const pearlBatch = new Batch();
  const colRadius = 6.9;
  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3 + Math.PI / 6;
    const cx = Math.cos(ang) * colRadius;
    const cz = Math.sin(ang) * colRadius;
    pearlBatch.column(concreteMat, cx, 170, cz, 5.1, 336);

    const wx = ORIENTAL_PEARL_POS.x + cx;
    const wz = ORIENTAL_PEARL_POS.z + cz;
    walls.push({
      minX: wx - 2.9,
      maxX: wx + 2.9,
      minZ: wz - 2.9,
      maxZ: wz + 2.9,
      minY: -1,
      maxY: 16,
    });
  }

  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3 + Math.PI / 2;
    const footX = Math.cos(ang) * 46;
    const footZ = Math.sin(ang) * 46;
    const topX = Math.cos(ang) * 8.6;
    const topZ = Math.sin(ang) * 8.6;
    pearlBatch.beam(
      concreteMat,
      new T.Vector3(footX, 0, footZ),
      new T.Vector3(topX, 76, topZ),
      4.4
    );
    pearlBatch.column(podiumGraniteMat, footX, 2.0, footZ, 8.2, 4.0);
    const wfx = ORIENTAL_PEARL_POS.x + footX;
    const wfz = ORIENTAL_PEARL_POS.z + footZ;
    walls.push({
      minX: wfx - 4.3,
      maxX: wfx + 4.3,
      minZ: wfz - 4.3,
      maxZ: wfz + 4.3,
      minY: -1,
      maxY: 10,
    });
  }

  for (let y = 24; y <= 328; y += 19) {
    if ((y > 72 && y < 120) || (y > 252 && y < 296)) continue;
    const ring = new T.Mesh(trackGeo(new T.TorusGeometry(colRadius, 1.15, 10, 32)), concreteMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    pearlGroup.add(ring);
  }
  pearlBatch.finish(pearlGroup, true);

  // 1c. Lower Sphere (Ø47m -> R=23.5m @ y=95m), 5 Vertical Pearls, Upper Sphere (R=20.8m @ y=274.5m), Space Capsule (R=7.4m @ y=346m)
  const lowerSphere = new T.Mesh(trackGeo(new T.SphereGeometry(23.5, 40, 28)), pearlSphereMat);
  lowerSphere.position.y = 95;
  pearlGroup.add(lowerSphere);

  const lowerObsBand = new T.Mesh(trackGeo(new T.TorusGeometry(23.7, 0.55, 10, 48)), neonCyanMat);
  lowerObsBand.rotation.x = Math.PI / 2;
  lowerObsBand.position.y = 95;
  pearlGroup.add(lowerObsBand);

  // 5 Middle Pearls aligned along the triple-column shaft
  const middlePearls: Array<[number, number]> = [
    [134, 6.4],
    [157, 6.1],
    [180, 5.8],
    [203, 5.6],
    [226, 5.3],
  ];
  middlePearls.forEach(([py, rad], idx) => {
    const ang = idx * 2.094;
    const px = Math.cos(ang) * 2.4;
    const pz = Math.sin(ang) * 2.4;
    const sm = new T.Mesh(trackGeo(new T.SphereGeometry(rad, 24, 18)), pearlSphereMat);
    sm.position.set(px, py, pz);
    pearlGroup.add(sm);

    const halo = new T.Mesh(
      trackGeo(new T.TorusGeometry(rad + 0.18, 0.22, 8, 28)),
      idx % 2 === 0 ? neonMagentaMat : neonCyanMat
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.set(px, py, pz);
    pearlGroup.add(halo);
  });

  const upperSphere = new T.Mesh(trackGeo(new T.SphereGeometry(20.8, 40, 28)), pearlSphereMat);
  upperSphere.position.y = 274.5;
  pearlGroup.add(upperSphere);

  const upperObsBand = new T.Mesh(trackGeo(new T.TorusGeometry(21.05, 0.5, 10, 48)), neonWarmWhiteMat);
  upperObsBand.rotation.x = Math.PI / 2;
  upperObsBand.position.y = 274.5;
  pearlGroup.add(upperObsBand);

  // 1d. ★ 259m WALKABLE 360° TRANSPARENT GLASS SKYWALK ★
  const skyY = ORIENTAL_PEARL_POS.skywalkY;
  const inR = ORIENTAL_PEARL_POS.skywalkInnerR - 0.3;
  const outR = ORIENTAL_PEARL_POS.skywalkOuterR + 0.35;

  const skywalkGlassFloorMat = trackMat(
    new T.MeshPhysicalMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: 0.3,
      roughness: 0.06,
      metalness: 0.12,
      side: T.DoubleSide,
      depthWrite: false,
    })
  );
  const glassFloor = new T.Mesh(trackGeo(new T.RingGeometry(inR, outR, 64, 2)), skywalkGlassFloorMat);
  glassFloor.rotation.x = -Math.PI / 2;
  glassFloor.position.y = skyY - 0.02;
  pearlGroup.add(glassFloor);

  const skywalkFrameBatch = new Batch();
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI * 2) / 32;
    const p0 = new T.Vector3(Math.cos(a) * inR, skyY - 0.08, Math.sin(a) * inR);
    const p1 = new T.Vector3(Math.cos(a) * outR, skyY - 0.08, Math.sin(a) * outR);
    skywalkFrameBatch.beam(darkSteelMat, p0, p1, 0.15);
    skywalkFrameBatch.column(
      brightSteelMat,
      Math.cos(a) * outR,
      skyY + 0.72,
      Math.sin(a) * outR,
      0.08,
      1.45
    );
  }
  skywalkFrameBatch.finish(pearlGroup, false);

  for (const [r, yOff, rad, mat] of [
    [inR, skyY - 0.06, 0.14, darkSteelMat],
    [(inR + outR) * 0.5, skyY - 0.06, 0.08, darkSteelMat],
    [outR, skyY - 0.06, 0.16, darkSteelMat],
    [outR, skyY + 1.42, 0.075, brightSteelMat],
    [outR, skyY + 3.45, 0.16, brightSteelMat],
  ] as const) {
    const torus = new T.Mesh(trackGeo(new T.TorusGeometry(r, rad, 10, 64)), mat);
    torus.rotation.x = Math.PI / 2;
    torus.position.y = yOff;
    pearlGroup.add(torus);
  }

  const parapetGlass = new T.Mesh(
    trackGeo(new T.CylinderGeometry(outR, outR, 1.42, 64, 1, true)),
    skywalkGlassFloorMat
  );
  parapetGlass.position.y = skyY + 0.71;
  const innerCoreWall = new T.Mesh(trackGeo(new T.CylinderGeometry(inR, inR, 3.6, 48)), concreteMat);
  innerCoreWall.position.y = skyY + 1.75;
  const skywalkCeiling = new T.Mesh(trackGeo(new T.RingGeometry(inR, outR + 0.25, 64)), concreteMat);
  skywalkCeiling.rotation.x = Math.PI / 2;
  skywalkCeiling.position.y = skyY + 3.5;
  const skywalkRimLed = new T.Mesh(trackGeo(new T.TorusGeometry(outR + 0.1, 0.13, 8, 64)), neonCyanMat);
  skywalkRimLed.rotation.x = Math.PI / 2;
  skywalkRimLed.position.y = skyY - 0.12;
  pearlGroup.add(parapetGlass, innerCoreWall, skywalkCeiling, skywalkRimLed);

  // 1e. Space Capsule (y = 346m) + Slender 468m Broadcast Needle Spire
  const spaceCapsule = new T.Mesh(trackGeo(new T.SphereGeometry(7.4, 28, 20)), pearlSphereMat);
  spaceCapsule.position.y = 346;
  const capsuleRing = new T.Mesh(trackGeo(new T.TorusGeometry(7.65, 0.3, 8, 32)), neonWarmWhiteMat);
  capsuleRing.rotation.x = Math.PI / 2;
  capsuleRing.position.y = 346;
  const antennaBase = new T.Mesh(trackGeo(new T.CylinderGeometry(1.4, 3.4, 48, 16)), concreteMat);
  antennaBase.position.y = 376;
  const antennaMast = new T.Mesh(trackGeo(new T.CylinderGeometry(0.22, 1.35, 68, 12)), brightSteelMat);
  antennaMast.position.y = 434;
  const aviationBeacon = new T.Mesh(trackGeo(new T.SphereGeometry(1.05, 12, 10)), strobeBeaconMat);
  aviationBeacon.position.y = 468.2;
  pearlGroup.add(spaceCapsule, capsuleRing, antennaBase, antennaMast, aviationBeacon);

  // =========================================================================
  // 2. 陆家嘴金融半岛全景摩天建筑群 (DAY/NIGHT SEPARATED GLASS + UNOBSTRUCTED POSTCARD SIGHTLINES!)
  // =========================================================================
  const shTowerPair = makeCurtainWallPair('#5685a8', '#2d5373', '#1c354d', '#d8f3fc', 'rgba(224,242,254,0.38)', 36, 16, 1, 1);
  const swfcPair = makeCurtainWallPair('#3a618c', '#1f3b5c', '#13263d', '#e0f2fe', 'rgba(186,230,253,0.32)', 32, 16, 1, 1);
  const jinmaoPair = makeCurtainWallPair('#5b6b7d', '#374454', '#222b38', '#fef3c7', 'rgba(226,232,240,0.48)', 24, 14, 1, 1);
  const silverPair = makeCurtainWallPair('#4b6b88', '#2b4359', '#1b2c3d', '#e2e8f0', 'rgba(203,213,225,0.35)', 28, 46, 1, 1);
  const warmPair = makeCurtainWallPair('#7a6b52', '#4f4433', '#30291e', '#fde68a', 'rgba(234,209,158,0.38)', 24, 44, 1, 1);
  const auroraLedTex = makeAuroraGoldScreenTexture();
  disposables.push(
    shTowerPair.dayMap,
    shTowerPair.nightMap,
    swfcPair.dayMap,
    swfcPair.nightMap,
    jinmaoPair.dayMap,
    jinmaoPair.nightMap,
    silverPair.dayMap,
    silverPair.nightMap,
    warmPair.dayMap,
    warmPair.nightMap,
    auroraLedTex
  );

  const shTowerMat = trackMat(
    new T.MeshStandardMaterial({
      map: shTowerPair.dayMap,
      roughness: 0.14,
      metalness: 0.72,
      emissive: new T.Color('#ffffff'),
      emissiveMap: shTowerPair.nightMap,
      emissiveIntensity: 0.0,
    })
  );
  const swfcMat = trackMat(
    new T.MeshStandardMaterial({
      map: swfcPair.dayMap,
      roughness: 0.14,
      metalness: 0.76,
      emissive: new T.Color('#ffffff'),
      emissiveMap: swfcPair.nightMap,
      emissiveIntensity: 0.0,
    })
  );
  const jinmaoMat = trackMat(
    new T.MeshStandardMaterial({
      map: jinmaoPair.dayMap,
      roughness: 0.2,
      metalness: 0.72,
      emissive: new T.Color('#ffffff'),
      emissiveMap: jinmaoPair.nightMap,
      emissiveIntensity: 0.0,
    })
  );
  const silverTowerMat = trackMat(
    new T.MeshStandardMaterial({
      map: silverPair.dayMap,
      roughness: 0.18,
      metalness: 0.7,
      emissive: new T.Color('#ffffff'),
      emissiveMap: silverPair.nightMap,
      emissiveIntensity: 0.0,
    })
  );
  const warmTowerMat = trackMat(
    new T.MeshStandardMaterial({
      map: warmPair.dayMap,
      roughness: 0.24,
      metalness: 0.58,
      emissive: new T.Color('#ffffff'),
      emissiveMap: warmPair.nightMap,
      emissiveIntensity: 0.0,
    })
  );
  const auroraScreenMat = trackMat(
    new T.MeshStandardMaterial({
      map: auroraLedTex,
      emissive: new T.Color('#f59e0b'),
      emissiveMap: auroraLedTex,
      emissiveIntensity: 0.95,
      roughness: 0.2,
    })
  );
  const globeGlassMat = trackMat(
    new T.MeshStandardMaterial({
      color: '#0e7490',
      roughness: 0.16,
      metalness: 0.68,
      emissive: new T.Color('#0891b2'),
      emissiveIntensity: 0.2,
    })
  );

  const lujiazuiBatch = new Batch();

  // 2a. 上海中心大厦 (Shanghai Tower — Full 632m Tallest Peak @ (542, +88), Unobstructed South-Center Peak!)
  const shTowerGroup = new T.Group();
  shTowerGroup.position.set(542, 0, 88);
  group.add(shTowerGroup);
  const shSegs = 24;
  const shTotalH = 632;
  const segH = shTotalH / shSegs;
  for (let i = 0; i < shSegs; i++) {
    const t0 = i / shSegs;
    const t1 = (i + 1) / shSegs;
    const r0 = 33 * (1 - t0 * 0.44);
    const r1 = 33 * (1 - t1 * 0.44);
    const isSkyLobby = i > 0 && i % 3 === 0;
    const seg = new T.Mesh(
      trackGeo(new T.CylinderGeometry(r1, r0, segH - (isSkyLobby ? 1.8 : 0.1), 9)),
      shTowerMat
    );
    seg.position.y = i * segH + segH * 0.5;
    seg.rotation.y = t0 * ((120 * Math.PI) / 180);
    seg.scale.set(1.08, 1, 0.92);
    shTowerGroup.add(seg);

    if (isSkyLobby) {
      const darkRecess = new T.Mesh(
        trackGeo(new T.CylinderGeometry(r0 * 0.92, r0 * 0.92, 2.2, 18)),
        darkSteelMat
      );
      darkRecess.position.y = i * segH;
      shTowerGroup.add(darkRecess);
    }
  }
  const shCrownHalo = new T.Mesh(trackGeo(new T.TorusGeometry(18.2, 0.55, 8, 28)), neonCyanMat);
  shCrownHalo.rotation.x = Math.PI / 2;
  shCrownHalo.rotation.z = 0.14;
  shCrownHalo.position.y = shTotalH - 4;
  shTowerGroup.add(shCrownHalo);
  walls.push({ minX: 508, maxX: 576, minZ: 54, maxZ: 122, minY: -1, maxY: 60 });

  // 2b. 上海环球金融中心 (SWFC — 492m Sculpted Diagonal Glass Blade + 474m Trapezoidal Skybridge Aperture @ (596, +38))
  const swfcGroup = new T.Group();
  swfcGroup.position.set(596, 0, 38);
  swfcGroup.rotation.y = 0.34;
  group.add(swfcGroup);
  for (let s = 0; s < 10; s++) {
    const t = s / 10;
    const h = 41.8;
    const w = 52 - t * 6;
    const d = 52 - t * 24;
    const blk = new T.Mesh(trackGeo(new T.BoxGeometry(w, h + 0.3, d)), swfcMat);
    blk.position.y = s * h + h * 0.5;
    swfcGroup.add(blk);
  }
  const swfcLeft = new T.Mesh(trackGeo(new T.BoxGeometry(11.5, 74, 26)), swfcMat);
  swfcLeft.position.set(-17.2, 455, 0);
  const swfcRight = new T.Mesh(trackGeo(new T.BoxGeometry(11.5, 74, 26)), swfcMat);
  swfcRight.position.set(17.2, 455, 0);
  const swfcTopCap = new T.Mesh(trackGeo(new T.BoxGeometry(46, 15, 26)), swfcMat);
  swfcTopCap.position.set(0, 484.5, 0);
  const swfcSkybridge = new T.Mesh(trackGeo(new T.BoxGeometry(24, 2.2, 26.5)), neonCyanMat);
  swfcSkybridge.position.set(0, 474, 0);
  swfcGroup.add(swfcLeft, swfcRight, swfcTopCap, swfcSkybridge);
  walls.push({ minX: 568, maxX: 624, minZ: 10, maxZ: 66, minY: -1, maxY: 60 });

  // 2c. 金茂大厦 (Jin Mao Tower — 420.5m 13-Tier Silver-Stainless-Steel Neo-Art-Deco Pagoda @ (506, +8), Unobstructed Center Sightline!)
  const jinmaoGroup = new T.Group();
  jinmaoGroup.position.set(506, 0, 8);
  group.add(jinmaoGroup);
  let jmY = 0;
  for (let tier = 0; tier < 12; tier++) {
    const h = 34.5 - tier * 1.15;
    const w = 46 * Math.pow(0.935, tier);
    const core = new T.Mesh(trackGeo(new T.BoxGeometry(w, h, w * 0.82)), jinmaoMat);
    core.position.y = jmY + h * 0.5;
    const cross = new T.Mesh(trackGeo(new T.BoxGeometry(w * 0.82, h, w)), jinmaoMat);
    cross.position.y = jmY + h * 0.5;
    jinmaoGroup.add(core, cross);

    lujiazuiBatch.box(brightSteelMat, 506, jmY + h, 8, w + 1.5, 1.15, w + 1.5);
    jmY += h;
  }
  for (let cTier = 0; cTier < 4; cTier++) {
    const cw = 18 - cTier * 3.6;
    const ch = 6.5;
    const crownBox = new T.Mesh(trackGeo(new T.BoxGeometry(cw, ch, cw)), neonWarmWhiteMat);
    crownBox.position.y = jmY + cTier * ch + ch * 0.5;
    jinmaoGroup.add(crownBox);
  }
  const jmSpire = new T.Mesh(trackGeo(new T.ConeGeometry(2.2, 46, 8)), brightSteelMat);
  jmSpire.position.y = jmY + 26 + 23;
  jinmaoGroup.add(jmSpire);
  walls.push({ minX: 481, maxX: 531, minZ: -17, maxZ: 33, minY: -1, maxY: 60 });

  // 2d. 上海国际会议中心 (Shanghai International Convention Center — Twin Riverfront Glass Globes @ (252, -124))
  lujiazuiBatch.box(silverTowerMat, 254, 12, -124, 30, 24, 82);
  const globeN = new T.Mesh(trackGeo(new T.SphereGeometry(14.0, 28, 20)), globeGlassMat);
  globeN.position.set(248, 25, -148);
  const globeS = new T.Mesh(trackGeo(new T.SphereGeometry(11.8, 28, 20)), globeGlassMat);
  globeS.position.set(248, 22, -98);
  group.add(globeN, globeS);
  walls.push({ minX: 234, maxX: 272, minZ: -168, maxZ: -80, minY: -1, maxY: 42 });

  // 2e. 正大广场 (Super Brand Mall — Low 26m Riverfront Podium @ (272, -26), Preserving Open Lujiazui Central Park Sightline to Trio!)
  lujiazuiBatch.box(warmTowerMat, 272, 13, -26, 40, 26, 86);
  lujiazuiBatch.box(neonWarmWhiteMat, 251.6, 22, -26, 0.8, 1.4, 78);
  walls.push({ minX: 251, maxX: 294, minZ: -70, maxZ: 18, minY: -1, maxY: 28 });

  // 2f. 震旦国际大厦 (Aurora Plaza — 180m Champagne-Gold Waterfront Icon + Giant Amber LED Screen @ (256, +126))
  lujiazuiBatch.box(warmTowerMat, 256, 88, 126, 34, 176, 42);
  lujiazuiBatch.box(neonWarmWhiteMat, 256, 178, 126, 28, 4, 36);
  const auroraScreen = new T.Mesh(trackGeo(new T.PlaneGeometry(32, 56)), auroraScreenMat);
  auroraScreen.position.set(238.7, 94, 126);
  auroraScreen.rotation.y = -Math.PI / 2;
  group.add(auroraScreen);
  walls.push({ minX: 238, maxX: 274, minZ: 104, maxZ: 148, minY: -1, maxY: 50 });

  // 2g. 花旗集团大厦 (Citigroup Tower — 180m Silver Curtain-Wall Tower @ (262, +188))
  lujiazuiBatch.box(silverTowerMat, 262, 90, 188, 36, 180, 42);
  lujiazuiBatch.box(neonCyanMat, 243.7, 172, 188, 0.9, 14, 38);
  walls.push({ minX: 243, maxX: 281, minZ: 166, maxZ: 210, minY: -1, maxY: 50 });

  // 2h. 上海国金中心双子塔 (Shanghai IFC North 260m & South 250m Diamond-Crown Towers @ (468, -148) & (482, -92))
  for (const [ix, iz, ih] of [
    [468, -148, 260],
    [482, -92, 248],
  ] as const) {
    lujiazuiBatch.box(silverTowerMat, ix, ih * 0.5, iz, 40, ih, 40, Math.PI / 4);
    lujiazuiBatch.box(neonCyanMat, ix, ih + 1.5, iz, 32, 3, 32, Math.PI / 4);
    walls.push({ minX: ix - 25, maxX: ix + 25, minZ: iz - 25, maxZ: iz + 25, minY: -1, maxY: 50 });
  }

  // 2i. 南北两翼陆家嘴完整金融摩天群
  const secondaryLujiazui: Array<{
    x: number;
    z: number;
    w: number;
    d: number;
    h: number;
    warm?: boolean;
    crown: 'flat_led' | 'spire' | 'classical_dome' | 'slanted';
  }> = [
    // North Wing (Z = -295 .. -195)
    { x: 262, z: -202, w: 36, d: 30, h: 148, warm: true, crown: 'flat_led' }, // 浦东香格里拉紫金楼
    { x: 278, z: -246, w: 36, d: 34, h: 176, crown: 'slanted' }, // 香格里拉浦江楼
    { x: 356, z: -222, w: 38, d: 36, h: 228, crown: 'spire' }, // 交通银行金融大厦
    { x: 405, z: -188, w: 38, d: 38, h: 172, warm: true, crown: 'classical_dome' }, // 平安金融大厦罗马穹顶
    { x: 535, z: -202, w: 42, d: 40, h: 226, crown: 'flat_led' }, // 中银大厦
    // South Wing (Z = +240 .. +330)
    { x: 274, z: 246, w: 38, d: 36, h: 208, crown: 'slanted' }, // 招商银行上海大厦
    { x: 288, z: 298, w: 36, d: 36, h: 186, warm: true, crown: 'flat_led' }, // 时代金融中心江景塔
    { x: 392, z: 212, w: 40, d: 38, h: 218, crown: 'flat_led' }, // 太平金融大厦
    { x: 442, z: 268, w: 42, d: 38, h: 262, crown: 'spire' }, // 裕景国际主塔
    { x: 515, z: 238, w: 38, d: 38, h: 196, warm: true, crown: 'flat_led' }, // 未来资产群楼
  ];

  for (const t of secondaryLujiazui) {
    const mat = t.warm ? warmTowerMat : silverTowerMat;
    lujiazuiBatch.box(mat, t.x, t.h * 0.5, t.z, t.d, t.h, t.w);
    if (t.crown === 'flat_led') {
      lujiazuiBatch.box(t.warm ? neonWarmWhiteMat : neonCyanMat, t.x, t.h + 1.2, t.z, t.d + 0.6, 2.2, t.w + 0.6);
    } else if (t.crown === 'spire') {
      lujiazuiBatch.box(neonCyanMat, t.x, t.h + 4, t.z, t.d * 0.55, 8, t.w * 0.55);
      lujiazuiBatch.column(brightSteelMat, t.x, t.h + 22, t.z, 1.2, 28);
    } else if (t.crown === 'classical_dome') {
      const dm = new T.Mesh(
        trackGeo(new T.SphereGeometry(t.w * 0.34, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2)),
        podiumGraniteMat
      );
      dm.position.set(t.x, t.h, t.z);
      group.add(dm);
    } else {
      lujiazuiBatch.box(neonCyanMat, t.x - t.d * 0.25, t.h + 5, t.z, t.d * 0.45, 10, t.w);
    }
    walls.push({
      minX: t.x - t.d * 0.5,
      maxX: t.x + t.d * 0.5,
      minZ: t.z - t.w * 0.5,
      maxZ: t.z + t.w * 0.5,
      minY: -1,
      maxY: 45,
    });
  }

  lujiazuiBatch.finish(group, true);

  // =========================================================================
  // 3. 上海迪士尼度假区 (SHANGHAI DISNEYLAND: MICKEY PLAZA · CAROUSEL · CASTLE · TRON)
  // =========================================================================
  const disneyGroup = new T.Group();
  group.add(disneyGroup);

  const castleStoneTex = makeCastleStoneTexture();
  disposables.push(castleStoneTex);
  const castleWallMat = trackMat(
    new T.MeshStandardMaterial({
      map: castleStoneTex,
      color: '#f9ebe0',
      roughness: 0.68,
      metalness: 0.04,
      emissive: new T.Color('#f472b6'),
      emissiveIntensity: 0.0,
    })
  );
  const royalBlueRoofMat = trackMat(
    new T.MeshStandardMaterial({
      color: '#1d4ed8',
      roughness: 0.36,
      metalness: 0.22,
      emissive: new T.Color('#1e40af'),
      emissiveIntensity: 0.08,
    })
  );
  const goldFinialMat = trackMat(
    new T.MeshStandardMaterial({
      color: '#facc15',
      roughness: 0.22,
      metalness: 0.88,
      emissive: new T.Color('#ca8a04'),
      emissiveIntensity: 0.22,
    })
  );
  const warmCarnivalMat = trackMat(
    new T.MeshStandardMaterial({
      color: '#fef08a',
      emissive: new T.Color('#f59e0b'),
      emissiveIntensity: 0.75,
      roughness: 0.2,
    })
  );

  // 3a. Mickey Floral Welcome Parterre
  const mickeySlope = new T.Group();
  mickeySlope.position.set(DISNEY_POS.mickeyPlazaX, 0.15, DISNEY_POS.mickeyPlazaZ);
  mickeySlope.rotation.z = 0.26;
  disneyGroup.add(mickeySlope);

  const lawnMat = trackMat(stone('#2e7d32', 0.88));
  const floralRedMat = trackMat(stone('#dc2626', 0.82));
  const floralCreamMat = trackMat(stone('#fef3c7', 0.8));

  const mound = new T.Mesh(trackGeo(new T.CylinderGeometry(11, 12.5, 1.4, 32)), lawnMat);
  mound.position.y = 0.7;
  const faceDisc = new T.Mesh(trackGeo(new T.CylinderGeometry(4.4, 4.4, 0.22, 24)), floralCreamMat);
  faceDisc.position.set(0, 1.45, 0);
  const earL = new T.Mesh(trackGeo(new T.CylinderGeometry(2.7, 2.7, 0.24, 20)), floralRedMat);
  earL.position.set(-3.4, 1.46, -3.6);
  const earR = new T.Mesh(trackGeo(new T.CylinderGeometry(2.7, 2.7, 0.24, 20)), floralRedMat);
  earR.position.set(3.4, 1.46, -3.6);
  mickeySlope.add(mound, faceDisc, earL, earR);
  walls.push({
    minX: DISNEY_POS.mickeyPlazaX - 11.5,
    maxX: DISNEY_POS.mickeyPlazaX + 11.5,
    minZ: DISNEY_POS.mickeyPlazaZ - 11.5,
    maxZ: DISNEY_POS.mickeyPlazaZ + 11.5,
    minY: -1,
    maxY: 4,
  });

  // 3b. Fantasia Carousel
  const carouselBase = new T.Group();
  carouselBase.position.set(DISNEY_POS.carouselX, 0.15, DISNEY_POS.carouselZ);
  disneyGroup.add(carouselBase);

  const carouselPlinth = new T.Mesh(
    trackGeo(new T.CylinderGeometry(11.2, 12.2, 0.85, 36)),
    podiumGraniteMat
  );
  carouselPlinth.position.y = 0.42;
  const carouselRoof = new T.Mesh(trackGeo(new T.ConeGeometry(11.8, 5.4, 32)), royalBlueRoofMat);
  carouselRoof.position.y = 8.4;
  const carouselCrownTrim = new T.Mesh(
    trackGeo(new T.TorusGeometry(11.5, 0.35, 10, 36)),
    warmCarnivalMat
  );
  carouselCrownTrim.rotation.x = Math.PI / 2;
  carouselCrownTrim.position.y = 5.75;
  const carouselFinial = new T.Mesh(trackGeo(new T.SphereGeometry(0.95, 16, 12)), goldFinialMat);
  carouselFinial.position.y = 11.3;
  carouselBase.add(carouselPlinth, carouselRoof, carouselCrownTrim, carouselFinial);

  const carouselSpinner = new T.Group();
  carouselSpinner.position.y = 0.85;
  carouselBase.add(carouselSpinner);

  const centerMirrorColumn = new T.Mesh(
    trackGeo(new T.CylinderGeometry(2.2, 2.5, 4.9, 20)),
    goldFinialMat
  );
  centerMirrorColumn.position.y = 2.45;
  carouselSpinner.add(centerMirrorColumn);

  const carouselHorses: Array<{ mesh: T.Group; phase: number }> = [];
  const horsePalette = ['#ffffff', '#fde68a', '#fbcfe8', '#bae6fd'];
  const horseBodyGeo = trackGeo(new T.CapsuleGeometry(0.32, 0.95, 6, 12));
  const horseHeadGeo = trackGeo(new T.ConeGeometry(0.24, 0.62, 10));
  const poleGeo = trackGeo(new T.CylinderGeometry(0.045, 0.045, 4.8, 8));

  for (let i = 0; i < 16; i++) {
    const ringIdx = i % 2;
    const r = ringIdx === 0 ? 8.4 : 5.8;
    const ang = (Math.floor(i / 2) * Math.PI * 2) / 8 + ringIdx * 0.39;
    const px = Math.cos(ang) * r;
    const pz = Math.sin(ang) * r;

    const pole = new T.Mesh(poleGeo, goldFinialMat);
    pole.position.set(px, 2.4, pz);
    carouselSpinner.add(pole);

    const horse = new T.Group();
    horse.position.set(px, 1.8, pz);
    horse.rotation.y = -ang;
    const hMat = trackMat(stone(horsePalette[i % horsePalette.length], 0.35, 0.08));
    const body = new T.Mesh(horseBodyGeo, hMat);
    body.rotation.x = Math.PI / 2;
    const neck = new T.Mesh(horseHeadGeo, hMat);
    neck.position.set(0, 0.55, 0.52);
    neck.rotation.x = 0.55;
    const saddle = new T.Mesh(trackGeo(new T.BoxGeometry(0.52, 0.22, 0.48)), royalBlueRoofMat);
    saddle.position.set(0, 0.26, -0.05);
    horse.add(body, neck, saddle);
    carouselSpinner.add(horse);
    carouselHorses.push({ mesh: horse, phase: i * 0.78 });
  }
  walls.push({
    minX: DISNEY_POS.carouselX - 11.4,
    maxX: DISNEY_POS.carouselX + 11.4,
    minZ: DISNEY_POS.carouselZ - 11.4,
    maxZ: DISNEY_POS.carouselZ + 11.4,
    minY: -1,
    maxY: 8,
  });

  // 3c. Enchanted Storybook Castle (60m Tall + Walk-In Royal Rotunda)
  const cx = DISNEY_POS.castleX;
  const cz = DISNEY_POS.castleZ;
  const cy = DISNEY_POS.castleFloorY;
  const castleGroup = new T.Group();
  castleGroup.position.set(cx, 0, cz);
  disneyGroup.add(castleGroup);

  const castleBatch = new Batch();
  castleBatch.box(podiumGraniteMat, 0, -0.85, 0, 66, 4.7, 60);
  castleBatch.box(castleWallMat, 0, 0.4, 44, 14.5, 2.2, 28);
  for (const side of [-1, 1]) {
    castleBatch.box(castleWallMat, side * 7.0, cy + 0.55, 43, 0.7, 1.1, 26);
    for (let bz = 32; bz <= 54; bz += 7.3) {
      castleBatch.column(castleWallMat, side * 7.0, cy + 1.4, bz, 0.85, 1.8);
      castleBatch.box(warmCarnivalMat, side * 7.0, cy + 2.5, bz, 0.46, 0.56, 0.46);
    }
  }

  castleBatch.box(castleWallMat, -9.8, cy + 7.5, 13, 9.6, 15, 2.6);
  castleBatch.box(castleWallMat, 9.8, cy + 7.5, 13, 9.6, 15, 2.6);
  castleBatch.box(castleWallMat, 0, cy + 12.2, 13, 10.4, 5.6, 2.8);
  castleBatch.box(goldFinialMat, 0, cy + 9.6, 14.4, 9.2, 0.75, 0.6);

  const portalArch = new T.Mesh(
    trackGeo(new T.TorusGeometry(4.3, 0.42, 10, 28, Math.PI)),
    goldFinialMat
  );
  portalArch.position.set(0, cy + 9.4, 14.35);
  const roseMedallion = new T.Mesh(trackGeo(new T.CircleGeometry(2.3, 24)), royalBlueRoofMat);
  roseMedallion.position.set(0, cy + 17.5, 7.15);
  const roseRim = new T.Mesh(trackGeo(new T.TorusGeometry(2.35, 0.22, 8, 28)), goldFinialMat);
  roseRim.position.set(0, cy + 17.5, 7.2);
  castleGroup.add(portalArch, roseMedallion, roseRim);

  castleBatch.box(goldFinialMat, 0, cy + 15.1, 13.2, 28.8, 0.55, 2.9);
  castleBatch.box(goldFinialMat, 0, cy + 26.6, -2, 20.6, 0.55, 18.6);
  for (const lx of [-9.8, 9.8]) {
    castleBatch.box(royalBlueRoofMat, lx, cy + 8.6, 14.38, 2.1, 5.2, 0.16);
    castleBatch.box(goldFinialMat, lx, cy + 11.3, 14.42, 2.4, 0.35, 0.22);
  }

  castleBatch.box(castleWallMat, 0, cy + 9.5, -13, 28.6, 19, 2.8);
  for (const sx of [-13, 13]) {
    castleBatch.box(castleWallMat, sx, cy + 7.5, -8.8, 2.6, 15, 9.6);
    castleBatch.box(castleWallMat, sx, cy + 7.5, 8.8, 2.6, 15, 9.6);
    castleBatch.box(castleWallMat, sx, cy + 12.2, 0, 2.6, 5.6, 8.4);
  }

  walls.push(
    { minX: cx - 14.8, maxX: cx - 4.4, minZ: cz + 11.4, maxZ: cz + 14.6, minY: 0, maxY: 18 },
    { minX: cx + 4.4, maxX: cx + 14.8, minZ: cz + 11.4, maxZ: cz + 14.6, minY: 0, maxY: 18 },
    { minX: cx - 14.8, maxX: cx + 14.8, minZ: cz - 14.6, maxZ: cz - 11.4, minY: 0, maxY: 22 },
    { minX: cx - 14.6, maxX: cx - 11.4, minZ: cz - 14.2, maxZ: cz - 3.6, minY: 0, maxY: 18 },
    { minX: cx - 14.6, maxX: cx - 11.4, minZ: cz + 3.6, maxZ: cz + 14.2, minY: 0, maxY: 18 },
    { minX: cx + 11.4, maxX: cx + 14.6, minZ: cz - 14.2, maxZ: cz - 3.6, minY: 0, maxY: 18 },
    { minX: cx + 11.4, maxX: cx + 14.6, minZ: cz + 3.6, maxZ: cz + 14.2, minY: 0, maxY: 18 },
    { minX: cx - 7.6, maxX: cx - 6.4, minZ: cz + 29, maxZ: cz + 57, minY: 0, maxY: 4 },
    { minX: cx + 6.4, maxX: cx + 7.6, minZ: cz + 29, maxZ: cz + 57, minY: 0, maxY: 4 }
  );

  castleBatch.box(castleWallMat, 0, cy + 20.5, -2, 20, 12, 18);
  castleBatch.box(castleWallMat, 0, cy + 29.5, -3, 12.5, 10, 12.5);

  const addCastleTurret = (
    tx: number,
    tz: number,
    baseY: number,
    radius: number,
    shaftH: number,
    spireH: number
  ) => {
    castleBatch.column(castleWallMat, tx, baseY + shaftH * 0.5, tz, radius * 2, shaftH);
    castleBatch.column(castleWallMat, tx, baseY + shaftH + 0.45, tz, radius * 2.22, 0.9);
    const spire = new T.Mesh(trackGeo(new T.ConeGeometry(radius * 1.18, spireH, 16)), royalBlueRoofMat);
    spire.position.set(tx, baseY + shaftH + 0.9 + spireH * 0.5, tz);
    spire.castShadow = true;
    castleGroup.add(spire);

    const finialStem = new T.Mesh(trackGeo(new T.CylinderGeometry(0.08, 0.14, 2.2, 8)), goldFinialMat);
    finialStem.position.set(tx, baseY + shaftH + 0.9 + spireH + 1.0, tz);
    const peonyOrb = new T.Mesh(
      trackGeo(new T.SphereGeometry(Math.max(0.32, radius * 0.18), 12, 10)),
      goldFinialMat
    );
    peonyOrb.position.set(tx, baseY + shaftH + 0.9 + spireH + 2.1, tz);
    castleGroup.add(finialStem, peonyOrb);
  };

  addCastleTurret(0, -4, cy + 33, 4.1, 11.5, 13.0);
  addCastleTurret(-7.2, 5.5, cy + 22, 2.7, 10.5, 10.2);
  addCastleTurret(7.4, 4.8, cy + 24, 2.9, 11.5, 11.0);
  addCastleTurret(-14.2, 13.8, cy, 3.3, 19.5, 9.5);
  addCastleTurret(14.2, 13.8, cy, 3.3, 19.5, 9.5);
  addCastleTurret(-14.5, -13.8, cy, 3.5, 22.0, 10.4);
  addCastleTurret(14.5, -13.8, cy, 3.5, 22.0, 10.4);
  addCastleTurret(-21.5, 4.0, cy, 2.8, 14.5, 8.2);
  addCastleTurret(21.5, 4.0, cy, 2.8, 14.5, 8.2);
  addCastleTurret(-10.2, -7.5, cy + 24, 2.5, 11.0, 9.4);
  addCastleTurret(10.5, -8.0, cy + 25, 2.6, 12.0, 9.8);

  castleBatch.finish(castleGroup, true);

  const rotundaFloor = new T.Mesh(
    trackGeo(new T.CylinderGeometry(11.6, 11.6, 0.08, 32)),
    trackMat(stone('#f5ebe0', 0.32, 0.06))
  );
  rotundaFloor.position.set(0, cy + 0.04, 0);
  const goldCompassRing = new T.Mesh(trackGeo(new T.RingGeometry(4.2, 4.75, 32)), goldFinialMat);
  goldCompassRing.rotation.x = -Math.PI / 2;
  goldCompassRing.position.set(0, cy + 0.09, 0);
  castleGroup.add(rotundaFloor, goldCompassRing);

  [0, 1, 2].forEach((mIdx) => {
    const mosaicTex = makeStainedGlassMosaicTexture(mIdx * 95);
    disposables.push(mosaicTex);
    const mosaicMat = trackMat(
      new T.MeshStandardMaterial({
        map: mosaicTex,
        emissive: new T.Color('#ffffff'),
        emissiveMap: mosaicTex,
        emissiveIntensity: 0.65,
        roughness: 0.25,
      })
    );
    const panel = new T.Mesh(trackGeo(new T.PlaneGeometry(4.4, 6.8)), mosaicMat);
    panel.position.set((mIdx - 1) * 7.2, cy + 5.8, -11.45);
    castleGroup.add(panel);
  });

  const chandelier = new T.Group();
  chandelier.position.set(0, cy + 12.6, 0);
  const chStem = new T.Mesh(trackGeo(new T.CylinderGeometry(0.08, 0.08, 5.2, 8)), goldFinialMat);
  chStem.position.y = 2.4;
  const chRing1 = new T.Mesh(trackGeo(new T.TorusGeometry(2.4, 0.14, 10, 28)), warmCarnivalMat);
  chRing1.rotation.x = Math.PI / 2;
  const chRing2 = new T.Mesh(trackGeo(new T.TorusGeometry(1.4, 0.12, 10, 24)), warmCarnivalMat);
  chRing2.rotation.x = Math.PI / 2;
  chRing2.position.y = -0.9;
  chandelier.add(chStem, chRing1, chRing2);
  castleGroup.add(chandelier);

  const bookPedestal = new T.Mesh(trackGeo(new T.CylinderGeometry(1.05, 1.35, 1.15, 16)), goldFinialMat);
  bookPedestal.position.set(0, cy + 0.58, -3.5);
  const openBook = new T.Mesh(trackGeo(new T.BoxGeometry(1.35, 0.18, 0.95)), warmCarnivalMat);
  openBook.position.set(0, cy + 1.24, -3.5);
  openBook.rotation.x = 0.35;
  castleGroup.add(bookPedestal, openBook);
  walls.push({
    minX: cx - 1.4,
    maxX: cx + 1.4,
    minZ: cz - 3.5 - 1.4,
    maxZ: cz - 3.5 + 1.4,
    minY: 0,
    maxY: 4,
  });

  // 3d. Nighttime Castle Fireworks with Soft Star-Glow Sprites
  const SHELL_COUNT = 5;
  const SPARKS_PER_SHELL = 72;
  const TOTAL_SPARKS = SHELL_COUNT * SPARKS_PER_SHELL;
  const fwPos = new Float32Array(TOTAL_SPARKS * 3);
  const fwCol = new Float32Array(TOTAL_SPARKS * 3);
  const fwGeo = trackGeo(new T.BufferGeometry());
  fwGeo.setAttribute('position', new T.BufferAttribute(fwPos, 3));
  fwGeo.setAttribute('color', new T.BufferAttribute(fwCol, 3));

  const fwSparkTex = makeFireworkSparkSprite();
  disposables.push(fwSparkTex);
  const fwMat = trackMat(
    new T.PointsMaterial({
      size: 2.8,
      map: fwSparkTex,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  );
  const fireworksPoints = new T.Points(fwGeo, fwMat);
  fireworksPoints.frustumCulled = false;
  castleGroup.add(fireworksPoints);

  const shellColors = [
    new T.Color('#fbbf24'),
    new T.Color('#fb7185'),
    new T.Color('#38bdf8'),
    new T.Color('#c084fc'),
    new T.Color('#4ade80'),
  ];
  const sparkDirs: T.Vector3[] = [];
  for (let i = 0; i < TOTAL_SPARKS; i++) {
    const u = Math.random() * 2 - 1;
    const theta = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.max(0, 1 - u * u));
    const speed = 11 + Math.random() * 14;
    sparkDirs.push(new T.Vector3(r * Math.cos(theta) * speed, u * speed, r * Math.sin(theta) * speed));
  }
  const shellCenters: Array<[number, number, number]> = [
    [-22, 68, -22],
    [24, 74, -24],
    [0, 86, -28],
    [-34, 62, -18],
    [35, 65, -20],
  ];

  // 3e. Tomorrowland · TRON Lightcycle Power Run
  const tronGroup = new T.Group();
  tronGroup.position.set(DISNEY_POS.tronX, 0, DISNEY_POS.tronZ);
  disneyGroup.add(tronGroup);

  const tronFloorMat = trackMat(stone('#e2e8f0', 0.42, 0.18));
  const tronRibMat = trackMat(stone('#f8fafc', 0.28, 0.35));
  const tronTex = makeTronCanopyTexture();
  disposables.push(tronTex);
  const tronCanopyMat = trackMat(
    new T.MeshStandardMaterial({
      map: tronTex,
      color: '#38bdf8',
      emissive: new T.Color('#0284c7'),
      emissiveMap: tronTex,
      emissiveIntensity: 0.95,
      transparent: true,
      opacity: 0.76,
      roughness: 0.18,
      metalness: 0.25,
      side: T.DoubleSide,
      depthWrite: false,
    })
  );

  const tronBatch = new Batch();
  tronBatch.box(tronFloorMat, -8, 1.1, 0, 84, 2.2, 66);
  for (let s = 0; s < 11; s++) {
    const rx = -71 + s * 2.0;
    const rh = ((s + 1) / 11) * 2.2;
    tronBatch.box(tronFloorMat, rx, rh * 0.5, 0, 2.2, rh, 20);
  }

  const segU = 42;
  const segV = 18;
  const canopyVerts: number[] = [];
  const canopyUvs: number[] = [];
  const canopyIndices: number[] = [];

  const evalCanopy = (u: number, v: number): [number, number, number] => {
    const x = -44 + u * 92;
    const zCenter = Math.sin(u * Math.PI * 1.65) * 8.5;
    const halfSpan = 16 + Math.sin(u * Math.PI) * 7.5;
    const archH = 12.5 + Math.sin(u * Math.PI * 2.1 + 0.4) * 4.2;
    const z = zCenter + v * halfSpan;
    const y = 2.2 + Math.max(0, (1 - v * v * 0.88) * archH) + 3.2 * (1 - Math.abs(v) * 0.4);
    return [x, y, z];
  };

  for (let iu = 0; iu <= segU; iu++) {
    const u = iu / segU;
    for (let iv = 0; iv <= segV; iv++) {
      const v = (iv / segV) * 2 - 1;
      const [px, py, pz] = evalCanopy(u, v);
      canopyVerts.push(px, py, pz);
      canopyUvs.push(u, iv / segV);
    }
  }
  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = iu * (segV + 1) + iv;
      const b = a + 1;
      const c = (iu + 1) * (segV + 1) + iv;
      const d = c + 1;
      canopyIndices.push(a, c, b, b, c, d);
    }
  }
  const canopyGeo = trackGeo(new T.BufferGeometry());
  canopyGeo.setAttribute('position', new T.Float32BufferAttribute(canopyVerts, 3));
  canopyGeo.setAttribute('uv', new T.Float32BufferAttribute(canopyUvs, 2));
  canopyGeo.setIndex(canopyIndices);
  canopyGeo.computeVertexNormals();
  tronGroup.add(new T.Mesh(canopyGeo, tronCanopyMat));

  for (let rIdx = 0; rIdx <= 12; rIdx++) {
    const u = rIdx / 12;
    for (let iv = 0; iv < 10; iv++) {
      const v0 = (iv / 10) * 2 - 1;
      const v1 = ((iv + 1) / 10) * 2 - 1;
      tronBatch.beam(tronRibMat, new T.Vector3(...evalCanopy(u, v0)), new T.Vector3(...evalCanopy(u, v1)), 0.42);
    }
    for (const side of [-1, 1]) {
      const edge = new T.Vector3(...evalCanopy(u, side));
      const foot = new T.Vector3(edge.x, 2.2, edge.z + side * 1.8);
      tronBatch.beam(tronRibMat, foot, edge, 0.48);
    }
  }
  tronBatch.finish(tronGroup, true);

  const trackCurve = new T.CatmullRomCurve3(
    [
      new T.Vector3(-34, 6.2, -5),
      new T.Vector3(-12, 9.5, 6),
      new T.Vector3(14, 11.2, 8),
      new T.Vector3(36, 8.4, -2),
      new T.Vector3(28, 6.5, -14),
      new T.Vector3(0, 7.2, -12),
      new T.Vector3(-26, 5.8, -11),
    ],
    true
  );
  const coasterTrack = new T.Mesh(trackGeo(new T.TubeGeometry(trackCurve, 96, 0.36, 8, true)), darkSteelMat);
  const coasterNeonRail = new T.Mesh(trackGeo(new T.TubeGeometry(trackCurve, 96, 0.14, 6, true)), neonCyanMat);
  coasterNeonRail.position.y = 0.28;
  tronGroup.add(coasterTrack, coasterNeonRail);

  const lightcycleOrangeMat = trackMat(
    new T.MeshStandardMaterial({
      color: '#fb923c',
      emissive: new T.Color('#f97316'),
      emissiveIntensity: 1.8,
      roughness: 0.15,
    })
  );
  const lightcycles: Array<{ mesh: T.Group; offset: number }> = [];
  for (let lc = 0; lc < 3; lc++) {
    const bike = new T.Group();
    const lcMat = lc === 2 ? lightcycleOrangeMat : neonCyanMat;
    const body = new T.Mesh(trackGeo(new T.CapsuleGeometry(0.42, 2.2, 6, 12)), lcMat);
    body.rotation.x = Math.PI / 2;
    const trail = new T.Mesh(trackGeo(new T.BoxGeometry(0.18, 0.65, 5.4)), lcMat);
    trail.position.z = -3.1;
    bike.add(body, trail);
    tronGroup.add(bike);
    lightcycles.push({ mesh: bike, offset: lc * 0.33 });
  }

  return {
    group,
    update(_dt: number, elapsed: number, nightFactor: number, twilightFactor: number) {
      const glow = Math.max(nightFactor, twilightFactor * 0.65);

      // 1. Oriental Pearl
      const elevPhase = (Math.sin(elapsed * 0.32) + 1) * 0.5;
      elevatorCab.position.y = 4 + elevPhase * 255;
      pearlSphereMat.emissiveIntensity = 0.04 + glow * 0.96;
      neonMagentaMat.emissiveIntensity = 0.15 + glow * 1.65;
      neonCyanMat.emissiveIntensity = 0.15 + glow * 1.65;
      neonWarmWhiteMat.emissiveIntensity = 0.12 + glow * 1.45;
      aviationBeacon.visible = Math.sin(elapsed * 5.2) > -0.15;

      // 2. Lujiazui Full Financial Skyline Night Curtain Walls (0.0 during daytime = crisp sky-glass!)
      shTowerMat.emissiveIntensity = glow * 1.15;
      swfcMat.emissiveIntensity = glow * 1.12;
      jinmaoMat.emissiveIntensity = glow * 1.15;
      silverTowerMat.emissiveIntensity = glow * 1.08;
      warmTowerMat.emissiveIntensity = glow * 1.12;
      auroraScreenMat.emissiveIntensity = 0.15 + glow * 1.35;
      globeGlassMat.emissiveIntensity = 0.08 + glow * 0.65;

      // 3. Fantasia Carousel
      carouselSpinner.rotation.y = elapsed * 0.42;
      for (const h of carouselHorses) {
        h.mesh.position.y = 1.85 + Math.sin(elapsed * 2.3 + h.phase) * 0.38;
      }
      warmCarnivalMat.emissiveIntensity = 0.45 + glow * 1.4;

      // 4. Enchanted Storybook Castle & Fireworks
      castleWallMat.emissiveIntensity = glow * 0.24;
      royalBlueRoofMat.emissiveIntensity = 0.06 + glow * 0.32;

      if (glow > 0.22) {
        fireworksPoints.visible = true;
        fwMat.opacity = Math.min(0.96, (glow - 0.22) * 1.5);
        const posAttr = fwGeo.attributes.position as T.BufferAttribute;
        const colAttr = fwGeo.attributes.color as T.BufferAttribute;

        for (let s = 0; s < SHELL_COUNT; s++) {
          const cycle = 3.4;
          const localT = (elapsed + s * 0.68) % cycle;
          const [cx0, cy0, cz0] = shellCenters[s];
          const baseColor = shellColors[s % shellColors.length];
          const fade = Math.max(0, 1 - localT / 2.5);
          const twinkle = 0.72 + 0.28 * Math.sin(elapsed * 18 + s * 3);

          for (let p = 0; p < SPARKS_PER_SHELL; p++) {
            const idx = s * SPARKS_PER_SHELL + p;
            const dir = sparkDirs[idx];
            const burstT = Math.min(2.4, localT);
            const drag = 1 - Math.exp(-burstT * 1.7);
            posAttr.setXYZ(
              idx,
              cx0 + dir.x * drag * 1.35,
              cy0 + dir.y * drag * 1.35 - 3.6 * burstT * burstT,
              cz0 + dir.z * drag * 1.35
            );
            colAttr.setXYZ(
              idx,
              baseColor.r * fade * twinkle,
              baseColor.g * fade * twinkle,
              baseColor.b * fade * twinkle
            );
          }
        }
        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;
      } else {
        fireworksPoints.visible = false;
      }

      // 5. TRON Lightcycle Power Run
      tronTex.offset.x = -(elapsed * 0.38) % 1;
      tronCanopyMat.emissiveIntensity = 0.55 + glow * 1.35;
      for (const lc of lightcycles) {
        const u = (elapsed * 0.16 + lc.offset) % 1;
        const pt = trackCurve.getPointAt(u);
        const tangent = trackCurve.getTangentAt(u);
        lc.mesh.position.copy(pt);
        lc.mesh.lookAt(pt.clone().add(tangent));
      }
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
