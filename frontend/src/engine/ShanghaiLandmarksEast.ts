import * as T from 'three';
import { DISNEY_POS, ORIENTAL_PEARL_POS } from '../data/shanghai';
import { WallBox3D } from './LouvreAuthenticReplica';
import { Batch, stone } from './ParisGeometry';
import {
  createDisneyCastleStoneMaterial,
  createShanghaiPavingMaterial,
  createShanghaiRockworkMaterial,
  createShanghaiRoofMaterial,
} from './ShanghaiShaders';

export interface BuiltShanghaiEast {
  group: T.Group;
  update(dt: number, elapsed: number, nightFactor: number, twilightFactor: number): void;
  dispose(): void;
}

/**
 * Authentic helical-twisting rounded-triangular loft for Shanghai Tower (632m).
 * Features a 120° continuous helical twist, signature recessed diagonal atrium V-notch, and asymmetric sloped crown parapet!
 */
function createShanghaiTowerGeometry(totalH: number): T.BufferGeometry {
  const segR = 42;
  const segY = 56;
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const baseR = 34.0 * (1 - v * 0.44) * (1 + 0.04 * Math.sin(v * Math.PI));
    const twist = v * ((122 * Math.PI) / 180);
    for (let ir = 0; ir <= segR; ir++) {
      const u = ir / segR;
      const theta = u * Math.PI * 2;
      // Rounded Reuleaux-like triangle cross-section + sharp helical atrium V-notch near theta = 0
      const tri = 1 + 0.125 * Math.cos(3 * theta) + 0.025 * Math.cos(6 * theta);
      const notchDist = Math.min(theta, Math.PI * 2 - theta);
      const notch = 1 - 0.13 * Math.exp(-Math.pow(notchDist / 0.14, 2));
      const r = baseR * tri * notch;
      const ang = theta + twist;
      // Asymmetric sweeping sloped crown parapet at top 8% of tower
      let y = v * totalH;
      if (v > 0.90) {
        const topFactor = (v - 0.90) / 0.10;
        y += topFactor * Math.sin(theta - 0.4) * 14.5;
      }
      verts.push(Math.cos(ang) * r, y, Math.sin(ang) * r);
      uvs.push(u * 3.0, v * 5.0);
    }
  }
  for (let iy = 0; iy < segY; iy++) {
    for (let ir = 0; ir < segR; ir++) {
      const a = iy * (segR + 1) + ir;
      const b = a + 1;
      const c = (iy + 1) * (segR + 1) + ir;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/**
 * Smooth double-curve tapered chisel shaft for Shanghai World Financial Center (SWFC, 0..418m).
 * Sweeps cleanly from a 52x52m square base into a 48x18m chamfered razor-wedge below the trapezoidal aperture!
 */
function createSwfcShaftGeometry(shaftH: number): T.BufferGeometry {
  const segY = 24;
  // 8-point chamfered octagon perimeter per ring for crisp diagonal chisel facets
  const ringPts = 8;
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const w = 26.0 - v * 2.5; // Half-width along X (52m -> 47m)
    const d = 26.0 * (1 - Math.pow(v, 1.15) * 0.65); // Half-depth along Z (52m -> 18.2m chisel taper!)
    const ch = 1.6 + v * 4.4; // Diagonal chamfer increases upward
    const y = v * shaftH;
    const pts: Array<[number, number]> = [
      [-w + ch, d],
      [w - ch, d],
      [w, d - ch],
      [w, -d + ch],
      [w - ch, -d],
      [-w + ch, -d],
      [-w, -d + ch],
      [-w, d - ch],
    ];
    for (let k = 0; k <= ringPts; k++) {
      const [px, pz] = pts[k % ringPts];
      verts.push(px, y, pz);
      uvs.push((k / ringPts) * 4, v * 4);
    }
  }
  for (let iy = 0; iy < segY; iy++) {
    for (let k = 0; k < ringPts; k++) {
      const a = iy * (ringPts + 1) + k;
      const b = a + 1;
      const c = (iy + 1) * (ringPts + 1) + k;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** Builds one angled trapezoidal pier for SWFC's iconic bottle-opener aperture (418m .. 492m). */
function createSwfcAperturePierGeometry(side: -1 | 1): T.BufferGeometry {
  // Bottom (y=0): outerX=23.5*side, innerX=18.5*side (wide 37m aperture bottom), halfZ=9.1
  // Top (y=60):   outerX=23.0*side, innerX=11.0*side (narrower 22m aperture top -> authentic trapezoid!), halfZ=6.4
  const h = 60;
  const oB = 23.5 * side;
  const iB = 18.2 * side;
  const oT = 23.0 * side;
  const iT = 11.5 * side;
  const zB = 9.1;
  const zT = 6.4;
  const xMinB = Math.min(oB, iB);
  const xMaxB = Math.max(oB, iB);
  const xMinT = Math.min(oT, iT);
  const xMaxT = Math.max(oT, iT);

  const v = [
    xMinB, 0, zB,   xMaxB, 0, zB,   xMaxB, 0, -zB,   xMinB, 0, -zB,
    xMinT, h, zT,   xMaxT, h, zT,   xMaxT, h, -zT,   xMinT, h, -zT,
  ];
  const idx = [
    0, 1, 5, 0, 5, 4, // +Z face
    1, 2, 6, 1, 6, 5, // +X face
    2, 3, 7, 2, 7, 6, // -Z face
    3, 0, 4, 3, 4, 7, // -X face
    4, 5, 6, 4, 6, 7, // top
  ];
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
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
  const podiumGraniteMat = trackMat(
    createShanghaiPavingMaterial({
      color: '#d8d2c6',
      tileW: 1.5,
      tileH: 1.0,
      groutDark: 0.2,
      roughness: 0.72,
      cacheKey: 'east-podium-granite',
    })
  );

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

    // Iconic 3 small coral-pink spheres embedded halfway up each diagonal tripod leg (clearly visible in real_lujiazui.jpg!)
    const legSphX = footX * 0.56 + topX * 0.44;
    const legSphY = 34.5;
    const legSphZ = footZ * 0.56 + topZ * 0.44;
    const legSphere = new T.Mesh(trackGeo(new T.SphereGeometry(7.2, 24, 18)), pearlSphereMat);
    legSphere.position.set(legSphX, legSphY, legSphZ);
    const legRing = new T.Mesh(trackGeo(new T.TorusGeometry(7.35, 0.26, 8, 28)), neonMagentaMat);
    legRing.rotation.x = Math.PI / 2;
    legRing.position.set(legSphX, legSphY, legSphZ);
    pearlGroup.add(legSphere, legRing);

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
    // Horizontal magenta-accent structural connector collars between the two main spheres
    if (y >= 122 && y <= 246 && y % 38 === 24) {
      const accentRing = new T.Mesh(
        trackGeo(new T.TorusGeometry(colRadius + 1.05, 0.28, 8, 32)),
        neonMagentaMat
      );
      accentRing.rotation.x = Math.PI / 2;
      accentRing.position.y = y;
      pearlGroup.add(accentRing);
    }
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
  // 2. 陆家嘴金融半岛全景摩天建筑群 (DAYTIME SKY-BLUE REFLECTIVE GLASS + NIGHTTIME ILLUMINATED SUITES!)
  // =========================================================================
  const shTowerPair = makeCurtainWallPair('#92c3e0', '#5a8eb5', '#365878', '#d8f3fc', 'rgba(235,247,255,0.52)', 36, 16, 1, 1);
  const swfcPair = makeCurtainWallPair('#7eb2d8', '#4d7ea6', '#2e4e6e', '#e0f2fe', 'rgba(219,240,255,0.46)', 32, 16, 1, 1);
  const jinmaoPair = makeCurtainWallPair('#9cb1c7', '#6a8096', '#3e4f60', '#fef3c7', 'rgba(241,245,249,0.62)', 24, 14, 1, 1);
  const silverPair = makeCurtainWallPair('#87b0cd', '#577e9e', '#324d66', '#e2e8f0', 'rgba(226,232,240,0.48)', 28, 46, 1, 1);
  const warmPair = makeCurtainWallPair('#c4b192', '#928064', '#5a4e3c', '#fde68a', 'rgba(245,232,202,0.5)', 24, 44, 1, 1);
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
      roughness: 0.24,
      metalness: 0.24,
      emissive: new T.Color('#ffffff'),
      emissiveMap: shTowerPair.nightMap,
      emissiveIntensity: 0.0,
    })
  );
  const swfcMat = trackMat(
    new T.MeshStandardMaterial({
      map: swfcPair.dayMap,
      roughness: 0.22,
      metalness: 0.26,
      emissive: new T.Color('#ffffff'),
      emissiveMap: swfcPair.nightMap,
      emissiveIntensity: 0.0,
    })
  );
  const jinmaoMat = trackMat(
    new T.MeshStandardMaterial({
      map: jinmaoPair.dayMap,
      roughness: 0.28,
      metalness: 0.28,
      emissive: new T.Color('#ffffff'),
      emissiveMap: jinmaoPair.nightMap,
      emissiveIntensity: 0.0,
    })
  );
  const silverTowerMat = trackMat(
    new T.MeshStandardMaterial({
      map: silverPair.dayMap,
      roughness: 0.26,
      metalness: 0.24,
      emissive: new T.Color('#ffffff'),
      emissiveMap: silverPair.nightMap,
      emissiveIntensity: 0.0,
    })
  );
  const warmTowerMat = trackMat(
    new T.MeshStandardMaterial({
      map: warmPair.dayMap,
      roughness: 0.32,
      metalness: 0.2,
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
      color: '#2b95b0',
      roughness: 0.2,
      metalness: 0.26,
      emissive: new T.Color('#0e7490'),
      emissiveIntensity: 0.22,
    })
  );

  const lujiazuiBatch = new Batch();

  // 2a. 上海中心大厦 (Shanghai Tower — Full 632m Smooth Helical Rounded-Triangle Curtain Wall + Sloped Crown @ (542, +88))
  const shTowerGroup = new T.Group();
  shTowerGroup.position.set(542, 0, 88);
  group.add(shTowerGroup);
  const shTotalH = 632;
  const shOuterMesh = new T.Mesh(trackGeo(createShanghaiTowerGeometry(shTotalH)), shTowerMat);
  shTowerGroup.add(shOuterMesh);
  // 8 recessed horizontal sky-lobby mechanical bands & gleaming spiral glass ridge
  for (let zIdx = 1; zIdx <= 8; zIdx++) {
    const v = zIdx / 9;
    const rBand = 34.0 * (1 - v * 0.44) * 0.98;
    const lobbyRing = new T.Mesh(
      trackGeo(new T.CylinderGeometry(rBand, rBand * 1.01, 2.4, 24)),
      darkSteelMat
    );
    lobbyRing.position.y = v * shTotalH;
    shTowerGroup.add(lobbyRing);
  }
  // Sweeping luminous crown rim tracing the asymmetric top parapet
  const shCrownHalo = new T.Mesh(trackGeo(new T.TorusGeometry(19.2, 0.55, 8, 36)), neonCyanMat);
  shCrownHalo.rotation.x = Math.PI / 2;
  shCrownHalo.rotation.y = 0.24;
  shCrownHalo.position.y = shTotalH - 2;
  shTowerGroup.add(shCrownHalo);
  walls.push({ minX: 508, maxX: 576, minZ: 54, maxZ: 122, minY: -1, maxY: 60 });

  // 2b. 上海环球金融中心 (SWFC — 492m Smooth Tapered Chisel Monolith + Authentic Trapezoidal Sky-Portal Aperture @ (596, +38))
  const swfcGroup = new T.Group();
  swfcGroup.position.set(596, 0, 38);
  swfcGroup.rotation.y = 0.34;
  group.add(swfcGroup);
  const swfcShaft = new T.Mesh(trackGeo(createSwfcShaftGeometry(418)), swfcMat);
  swfcGroup.add(swfcShaft);
  const swfcLeftPier = new T.Mesh(trackGeo(createSwfcAperturePierGeometry(-1)), swfcMat);
  swfcLeftPier.position.y = 418;
  const swfcRightPier = new T.Mesh(trackGeo(createSwfcAperturePierGeometry(1)), swfcMat);
  swfcRightPier.position.y = 418;
  const swfcTopBeam = new T.Mesh(trackGeo(new T.BoxGeometry(46.2, 14, 12.8)), swfcMat);
  swfcTopBeam.position.set(0, 485, 0);
  const swfcSkybridge = new T.Mesh(trackGeo(new T.BoxGeometry(24.5, 2.6, 13.6)), neonCyanMat);
  swfcSkybridge.position.set(0, 474, 0);
  // Subtle silver diagonal edge blades highlighting SWFC's iconic tapered profile
  const swfcRim = new T.Mesh(trackGeo(new T.BoxGeometry(46.6, 1.4, 13.4)), brightSteelMat);
  swfcRim.position.set(0, 492.4, 0);
  swfcGroup.add(swfcLeftPier, swfcRightPier, swfcTopBeam, swfcSkybridge, swfcRim);
  walls.push({ minX: 568, maxX: 624, minZ: 10, maxZ: 66, minY: -1, maxY: 60 });

  // 2c. 金茂大厦 (Jin Mao Tower — 420.5m 13-Tier Silver-Stainless-Steel Neo-Art-Deco Pagoda @ (506, +8))
  const jinmaoGroup = new T.Group();
  jinmaoGroup.position.set(506, 0, 8);
  group.add(jinmaoGroup);
  let jmY = 0;
  for (let tier = 0; tier < 12; tier++) {
    const h = 34.5 - tier * 1.15;
    const w = 46 * Math.pow(0.935, tier);
    const core = new T.Mesh(trackGeo(new T.BoxGeometry(w, h, w * 0.80)), jinmaoMat);
    core.position.y = jmY + h * 0.5;
    const cross = new T.Mesh(trackGeo(new T.BoxGeometry(w * 0.80, h, w)), jinmaoMat);
    cross.position.y = jmY + h * 0.5;
    jinmaoGroup.add(core, cross);

    // Stainless-steel stepped pagoda setback collar + twin corner silver flange ribs
    lujiazuiBatch.box(brightSteelMat, 506, jmY + h, 8, w + 1.6, 1.15, w + 1.6);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        lujiazuiBatch.box(
          brightSteelMat,
          506 + sx * (w * 0.41),
          jmY + h * 0.5,
          8 + sz * (w * 0.41),
          1.4,
          h,
          1.4
        );
      }
    }
    jmY += h;
  }
  for (let cTier = 0; cTier < 5; cTier++) {
    const cw = 19 - cTier * 3.1;
    const ch = 5.4;
    const crownBox = new T.Mesh(trackGeo(new T.BoxGeometry(cw, ch, cw)), neonWarmWhiteMat);
    crownBox.position.y = jmY + cTier * ch + ch * 0.5;
    jinmaoGroup.add(crownBox);
    lujiazuiBatch.box(brightSteelMat, 506, jmY + (cTier + 1) * ch, 8, cw + 0.9, 0.7, cw + 0.9);
  }
  const jmSpire = new T.Mesh(trackGeo(new T.ConeGeometry(2.1, 48, 8)), brightSteelMat);
  jmSpire.position.y = jmY + 27 + 24;
  jinmaoGroup.add(jmSpire);
  walls.push({ minX: 481, maxX: 531, minZ: -17, maxZ: 33, minY: -1, maxY: 60 });

  // 2d. 上海国际会议中心 (Shanghai International Convention Center — Twin Geodesic Waterfront Glass Globes @ (252, -124))
  lujiazuiBatch.box(silverTowerMat, 255, 11.5, -124, 30, 23, 84);
  lujiazuiBatch.box(brightSteelMat, 239.5, 22.8, -124, 2.2, 1.4, 86);
  for (const [gz, gr, gy] of [
    [-148, 14.2, 25.5],
    [-98, 11.8, 22.5],
  ] as const) {
    const globe = new T.Mesh(trackGeo(new T.SphereGeometry(gr, 28, 20)), globeGlassMat);
    globe.position.set(247, gy, gz);
    group.add(globe);
    // Crisp geodesic silver latitude/longitude rings matching real_lujiazui.jpg!
    for (let k = 0; k < 4; k++) {
      const mer = new T.Mesh(trackGeo(new T.TorusGeometry(gr + 0.14, 0.22, 6, 32)), brightSteelMat);
      mer.position.set(247, gy, gz);
      mer.rotation.y = (k * Math.PI) / 4;
      group.add(mer);
    }
    const eq = new T.Mesh(trackGeo(new T.TorusGeometry(gr + 0.14, 0.28, 6, 32)), brightSteelMat);
    eq.rotation.x = Math.PI / 2;
    eq.position.set(247, gy, gz);
    group.add(eq);
  }
  walls.push({ minX: 234, maxX: 272, minZ: -168, maxZ: -80, minY: -1, maxY: 42 });

  // 2e. 正大广场 (Super Brand Mall — Low 26m Riverfront Podium @ (272, -26))
  lujiazuiBatch.box(warmTowerMat, 272, 13, -26, 40, 26, 86);
  lujiazuiBatch.box(brightSteelMat, 251.5, 25.5, -26, 1.4, 1.4, 87);
  lujiazuiBatch.box(neonWarmWhiteMat, 251.6, 21.8, -26, 0.7, 1.1, 78);
  walls.push({ minX: 251, maxX: 294, minZ: -70, maxZ: 18, minY: -1, maxY: 28 });

  // 2f. 震旦国际大厦 (Aurora Plaza — 180m Sculpted Champagne-Gold Waterfront Tower with Curved Crown @ (256, +126))
  // Removed flat orange sticker plane; sculpted stepped golden curtain wall + integrated night LED ribs!
  lujiazuiBatch.box(warmTowerMat, 256, 72, 126, 34, 144, 42);
  lujiazuiBatch.box(warmTowerMat, 258, 158, 126, 28, 28, 36); // Upper riverfront setback
  lujiazuiBatch.box(warmTowerMat, 260, 177, 126, 22, 10, 28); // Sculpted rooftop penthouse crown
  // Architectural golden corner fins & subtle riverfront night LED strips
  for (const dz of [-19, -7, 7, 19]) {
    lujiazuiBatch.box(brightSteelMat, 238.8, 72, 126 + dz, 0.9, 144, 1.2);
  }
  for (const ly of [144, 172, 182]) {
    lujiazuiBatch.box(neonWarmWhiteMat, 239.2 + (ly > 150 ? 4 : 0), ly, 126, 1.0, 1.3, ly > 175 ? 28 : 38);
  }
  // Subtle Aurora riverfront LED facade screen (only ignites warmly at dusk/night, never tacky daytime orange!)
  const auroraScreen = new T.Mesh(trackGeo(new T.PlaneGeometry(30, 52)), auroraScreenMat);
  auroraScreen.position.set(238.75, 86, 126);
  auroraScreen.rotation.y = -Math.PI / 2;
  auroraScreen.visible = false; // Activated only at night via update()!
  group.add(auroraScreen);
  walls.push({ minX: 238, maxX: 274, minZ: 104, maxZ: 148, minY: -1, maxY: 50 });

  // 2g. 花旗集团大厦 (Citigroup Tower — 180m Silver Curtain-Wall Tower + Stepped Crown @ (262, +188))
  lujiazuiBatch.box(silverTowerMat, 262, 86, 188, 36, 172, 42);
  lujiazuiBatch.box(silverTowerMat, 264, 178, 188, 28, 12, 34);
  lujiazuiBatch.box(brightSteelMat, 243.8, 171, 188, 1.2, 2.2, 42);
  lujiazuiBatch.box(neonCyanMat, 243.7, 162, 188, 0.7, 3.2, 38);
  walls.push({ minX: 243, maxX: 281, minZ: 166, maxZ: 210, minY: -1, maxY: 50 });

  // 2h. 上海国金中心双子塔 (Shanghai IFC North 260m & South 250m Diamond-Faceted Crystal Crown Towers!)
  for (const [ix, iz, ih] of [
    [468, -148, 260],
    [482, -92, 248],
  ] as const) {
    lujiazuiBatch.box(silverTowerMat, ix, ih * 0.46, iz, 38, ih * 0.92, 38, Math.PI / 4);
    lujiazuiBatch.box(silverTowerMat, ix, ih * 0.96, iz, 31, ih * 0.08, 31, Math.PI / 4);
    // Iconic crystalline diamond-sloped glass prism crown matching real_lujiazui.jpg!
    const crystal = new T.Mesh(trackGeo(new T.ConeGeometry(21.5, 24, 4)), silverTowerMat);
    crystal.position.set(ix, ih + 11.5, iz);
    crystal.scale.set(1.0, 1.0, 0.85);
    group.add(crystal);
    lujiazuiBatch.box(neonCyanMat, ix, ih + 0.8, iz, 30, 2.0, 30, Math.PI / 4);
    walls.push({ minX: ix - 25, maxX: ix + 25, minZ: iz - 25, maxZ: iz + 25, minY: -1, maxY: 50 });
  }

  // 2i. 南北两翼及纵深陆家嘴完整金融摩天群 (Rich Stepped / Sloped / Chamfered Silhouette matching real_lujiazui.jpg!)
  const secondaryLujiazui: Array<{
    x: number;
    z: number;
    w: number;
    d: number;
    h: number;
    warm?: boolean;
    rot?: number;
    crown: 'flat_led' | 'spire' | 'classical_dome' | 'slanted' | 'stepped_twin';
  }> = [
    // North Wing (Z = -295 .. -185)
    { x: 262, z: -202, w: 34, d: 28, h: 148, warm: true, crown: 'stepped_twin' }, // 浦东香格里拉紫金楼
    { x: 278, z: -246, w: 34, d: 32, h: 178, crown: 'slanted' }, // 香格里拉浦江楼
    { x: 356, z: -222, w: 36, d: 34, h: 232, crown: 'spire' }, // 交通银行金融大厦
    { x: 405, z: -188, w: 36, d: 36, h: 174, warm: true, crown: 'classical_dome' }, // 平安金融大厦罗马穹顶
    { x: 535, z: -202, w: 40, d: 38, h: 228, crown: 'slanted' }, // 中银大厦
    // South Wing (Z = +210 .. +330)
    { x: 274, z: 246, w: 36, d: 34, h: 210, crown: 'slanted' }, // 招商银行上海大厦
    { x: 288, z: 298, w: 34, d: 34, h: 188, warm: true, crown: 'stepped_twin' }, // 时代金融中心江景塔
    { x: 392, z: 212, w: 38, d: 36, h: 220, crown: 'flat_led' }, // 太平金融大厦
    { x: 442, z: 268, w: 40, d: 36, h: 264, crown: 'spire' }, // 裕景国际主塔
    { x: 515, z: 238, w: 36, d: 36, h: 198, warm: true, crown: 'stepped_twin' }, // 未来资产群楼
    // Mid-depth & Background Lujiazui Skyline Fill (rich multi-layer city density!)
    { x: 342, z: -156, w: 28, d: 28, h: 132, crown: 'stepped_twin' },
    { x: 348, z: 148, w: 30, d: 28, h: 146, warm: true, crown: 'slanted' },
    { x: 424, z: 148, w: 32, d: 30, h: 174, crown: 'flat_led' },
    { x: 582, z: -138, w: 36, d: 34, h: 212, rot: Math.PI / 6, crown: 'spire' },
    { x: 632, z: -48, w: 38, d: 36, h: 188, warm: true, crown: 'stepped_twin' },
    { x: 652, z: 142, w: 38, d: 34, h: 204, crown: 'slanted' },
    { x: 618, z: 224, w: 34, d: 34, h: 168, warm: true, crown: 'flat_led' },
    { x: 468, z: -268, w: 34, d: 34, h: 192, crown: 'slanted' },
  ];

  for (const t of secondaryLujiazui) {
    const mat = t.warm ? warmTowerMat : silverTowerMat;
    const ry = t.rot ?? 0;
    // Lower podium + main shaft + upper architectural setback
    lujiazuiBatch.box(mat, t.x, 12, t.z, t.d + 5, 24, t.w + 5, ry);
    lujiazuiBatch.box(mat, t.x, t.h * 0.44, t.z, t.d, t.h * 0.88, t.w, ry);
    lujiazuiBatch.box(mat, t.x, t.h * 0.94, t.z, t.d * 0.82, t.h * 0.12, t.w * 0.82, ry);
    if (t.crown === 'flat_led') {
      lujiazuiBatch.box(brightSteelMat, t.x, t.h + 0.8, t.z, t.d * 0.86, 1.4, t.w * 0.86, ry);
      lujiazuiBatch.box(t.warm ? neonWarmWhiteMat : neonCyanMat, t.x, t.h + 2.0, t.z, t.d * 0.78, 1.6, t.w * 0.78, ry);
    } else if (t.crown === 'spire') {
      lujiazuiBatch.box(mat, t.x, t.h + 6, t.z, t.d * 0.52, 12, t.w * 0.52, ry);
      lujiazuiBatch.box(neonCyanMat, t.x, t.h + 12.5, t.z, t.d * 0.48, 1.6, t.w * 0.48, ry);
      lujiazuiBatch.column(brightSteelMat, t.x, t.h + 28, t.z, 1.1, 32);
    } else if (t.crown === 'classical_dome') {
      lujiazuiBatch.box(podiumGraniteMat, t.x, t.h + 3, t.z, t.d * 0.76, 6, t.w * 0.76, ry);
      const dm = new T.Mesh(
        trackGeo(new T.SphereGeometry(t.w * 0.34, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2)),
        podiumGraniteMat
      );
      dm.position.set(t.x, t.h + 6, t.z);
      group.add(dm);
    } else if (t.crown === 'stepped_twin') {
      lujiazuiBatch.box(mat, t.x, t.h + 7, t.z - t.w * 0.16, t.d * 0.62, 14, t.w * 0.36, ry);
      lujiazuiBatch.box(mat, t.x, t.h + 11, t.z + t.w * 0.16, t.d * 0.54, 22, t.w * 0.32, ry);
      lujiazuiBatch.box(t.warm ? neonWarmWhiteMat : neonCyanMat, t.x, t.h + 22.5, t.z + t.w * 0.16, t.d * 0.56, 1.2, t.w * 0.34, ry);
    } else {
      // Slanted glass prism wedge crown
      const wedge = new T.Mesh(trackGeo(new T.CylinderGeometry(0.1, t.d * 0.54, 18, 4)), mat);
      wedge.rotation.y = Math.PI / 4 + ry;
      wedge.position.set(t.x, t.h + 9, t.z);
      group.add(wedge);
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
  // 3. 上海迪士尼度假区 (SHANGHAI DISNEYLAND: MICKEY PLAZA · CAROUSEL · ENCHANTED STORYBOOK CASTLE · FANTASIA GARDENS · TRON)
  // =========================================================================
  const disneyGroup = new T.Group();
  group.add(disneyGroup);

  const disneyNightU = { value: 0 };
  // Authentic warm terracotta-rose & honey-sandstone castle masonry (matches real_disney.jpg!)
  const castleWallMat = trackMat(createDisneyCastleStoneMaterial(disneyNightU));
  const castleTrimMat = trackMat(
    createShanghaiPavingMaterial({
      color: '#ede3d4',
      tileW: 1.0,
      tileH: 0.5,
      groutDark: 0.18,
      roughness: 0.66,
      cacheKey: 'disney-cream-trim',
    })
  );
  // Weathered slate-cobalt blue castle shingle roofs (NOT overly saturated neon blue!)
  const royalBlueRoofMat = trackMat(
    createShanghaiRoofMaterial({
      baseHex: '#4b6b94',
      ribHex: '#2f4768',
      scale: 1.15,
      roughness: 0.44,
      metalness: 0.18,
      mode: 'slate_shingle',
      nightU: disneyNightU,
      cacheKey: 'disney-slate-cobalt',
    })
  );
  // Signature verdigris teal-copper central spire & cupolas (prominent in real_disney.jpg!)
  const castleCopperMat = trackMat(
    createShanghaiRoofMaterial({
      baseHex: '#4f8c7d',
      ribHex: '#2c5a4f',
      scale: 1.0,
      roughness: 0.36,
      metalness: 0.36,
      mode: 'copper_seam',
      nightU: disneyNightU,
      cacheKey: 'disney-teal-copper',
    })
  );
  const rockworkMat = trackMat(createShanghaiRockworkMaterial());
  const crimsonBannerMat = trackMat(stone('#a41634', 0.72, 0.06));
  const castleWindowMat = trackMat(
    new T.MeshStandardMaterial({
      color: '#1b2636',
      roughness: 0.14,
      metalness: 0.32,
      emissive: new T.Color('#fbbf24'),
      emissiveIntensity: 0.04,
    })
  );
  const parkIronMat = trackMat(stone('#1f3a32', 0.42, 0.65));
  const topiaryMat = trackMat(stone('#255c2e', 0.88, 0.02));
  const gardenBloomPinkMat = trackMat(stone('#d9467a', 0.8, 0.02));
  const gardenBloomGoldMat = trackMat(stone('#eab308', 0.8, 0.02));
  const parkGlobeMat = trackMat(
    new T.MeshStandardMaterial({
      color: '#fffdf5',
      emissive: new T.Color('#fef08a'),
      emissiveIntensity: 0.25,
      roughness: 0.16,
    })
  );
  const goldFinialMat = trackMat(
    new T.MeshStandardMaterial({
      color: '#f2c94c',
      roughness: 0.24,
      metalness: 0.84,
      emissive: new T.Color('#ca8a04'),
      emissiveIntensity: 0.2,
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

  // 3c. Enchanted Storybook Castle (Rebuilt Directly From real_disney.jpg! 63m Tall + Walk-In Royal Rotunda + Rockwork Moat + Fantasia Gardens)
  const cx = DISNEY_POS.castleX;
  const cz = DISNEY_POS.castleZ;
  const cy = DISNEY_POS.castleFloorY;
  const castleGroup = new T.Group();
  castleGroup.position.set(cx, 0, cz);
  disneyGroup.add(castleGroup);

  const castleBatch = new Batch();
  // Castle island foundation platform & ceremonial grand stone bridge across the moat
  castleBatch.box(podiumGraniteMat, 0, -0.85, 0, 66, 4.7, 60);
  castleBatch.box(castleTrimMat, 0, 0.4, 44, 14.5, 2.2, 28);
  for (const side of [-1, 1]) {
    castleBatch.box(castleTrimMat, side * 7.0, cy + 0.55, 43, 0.72, 1.1, 26);
    for (let bz = 32; bz <= 54; bz += 7.3) {
      castleBatch.column(castleTrimMat, side * 7.0, cy + 1.4, bz, 0.85, 1.8);
      castleBatch.box(parkGlobeMat, side * 7.0, cy + 2.48, bz, 0.42, 0.48, 0.42);
    }
  }

  // Craggy Stratified Rockwork Moat Cliffs framing the castle island base (signature real_disney.jpg foreground!)
  const rockGeo = trackGeo(new T.DodecahedronGeometry(1, 1));
  const rockClusters: Array<[number, number, number, number, number, number, number]> = [
    [-25, 1.8, 25, 10.5, 5.2, 7.5, 0.4],
    [-16, 1.4, 27, 8.2, 4.4, 6.2, 1.1],
    [-34, 1.5, 14, 9.5, 5.0, 9.2, 0.8],
    [-32, 1.2, -8, 10.0, 4.8, 10.5, 1.8],
    [25, 1.8, 25, 10.5, 5.2, 7.5, -0.5],
    [16, 1.4, 27, 8.2, 4.4, 6.2, 0.9],
    [34, 1.5, 14, 9.5, 5.0, 9.2, -0.7],
    [32, 1.2, -8, 10.0, 4.8, 10.5, 2.1],
    [-38, 0.8, 26, 7.5, 3.6, 6.5, 0.3],
    [38, 0.8, 26, 7.5, 3.6, 6.5, -0.3],
  ];
  for (const [rx, ry, rz, sx, sy, sz, rotY] of rockClusters) {
    const rk = new T.Mesh(rockGeo, rockworkMat);
    rk.position.set(rx, ry, rz);
    rk.scale.set(sx, sy, sz);
    rk.rotation.set(0.15, rotY, 0.08);
    rk.receiveShadow = true;
    castleGroup.add(rk);
  }
  // Low crenelated perimeter stone turret bastion on left & right rocky outcroppings
  for (const bs of [-1, 1]) {
    castleBatch.column(castleWallMat, bs * 31.5, cy + 2.8, 22.5, 6.8, 6.8);
    castleBatch.column(castleTrimMat, bs * 31.5, cy + 6.4, 22.5, 7.3, 0.65);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      castleBatch.box(castleTrimMat, bs * 31.5 + Math.cos(a) * 3.3, cy + 7.1, 22.5 + Math.sin(a) * 3.3, 0.9, 0.85, 0.9);
    }
  }

  // Lower Walk-In Royal Rotunda Perimeter Walls (preserving exact entrance opening & interior!)
  castleBatch.box(castleWallMat, -9.8, cy + 7.5, 13, 9.6, 15, 2.6);
  castleBatch.box(castleWallMat, 9.8, cy + 7.5, 13, 9.6, 15, 2.6);
  castleBatch.box(castleWallMat, 0, cy + 12.2, 13, 10.4, 5.6, 2.8);
  // Expanded terracotta-rose lower flanking palace wings (gives real_disney.jpg's wide majestic base!)
  castleBatch.box(castleWallMat, -19.5, cy + 7.0, 5.5, 11.5, 14.0, 18.5);
  castleBatch.box(castleWallMat, 19.5, cy + 7.0, 5.5, 11.5, 14.0, 18.5);
  // Cream limestone horizontal belt courses, stringcourses & crenellation parapets!
  castleBatch.box(castleTrimMat, 0, cy + 15.1, 13.2, 29.6, 0.75, 3.1);
  castleBatch.box(castleTrimMat, -19.5, cy + 14.1, 5.5, 12.2, 0.7, 19.2);
  castleBatch.box(castleTrimMat, 19.5, cy + 14.1, 5.5, 12.2, 0.7, 19.2);
  castleBatch.box(castleTrimMat, -19.5, cy + 7.4, 5.5, 12.0, 0.55, 19.0);
  castleBatch.box(castleTrimMat, 19.5, cy + 7.4, 5.5, 12.0, 0.55, 19.0);
  // Pitched slate-cobalt mansard hipped roofs over the left & right palace wings + golden cresting!
  for (const ws of [-1, 1]) {
    const wingRoof = new T.Mesh(trackGeo(new T.CylinderGeometry(3.8, 8.6, 5.8, 4)), royalBlueRoofMat);
    wingRoof.rotation.y = Math.PI / 4;
    wingRoof.scale.set(1.05, 1.0, 1.48);
    wingRoof.position.set(ws * 19.5, cy + 17.3, 5.5);
    castleGroup.add(wingRoof);
    castleBatch.box(goldFinialMat, ws * 19.5, cy + 20.3, 5.5, 0.45, 0.55, 8.2);
    // Decorative dark arched palace windows with cream stone surrounds on the wings
    for (const wz of [14.9]) {
      for (const wxOff of [-2.8, 2.8]) {
        const wx = ws * 19.5 + wxOff;
        for (const wy of [cy + 4.4, cy + 10.6]) {
          castleBatch.box(castleTrimMat, wx, wy, wz, 2.35, 3.4, 0.35);
          castleBatch.box(castleWindowMat, wx, wy, wz + 0.12, 1.75, 2.8, 0.22);
        }
      }
    }
  }

  // Grand Arched Portal + 6 Royal Crimson-and-Gold Hanging Banners + Crenelated Twin Gate Bastions (real_disney.jpg!)
  castleBatch.box(castleTrimMat, 0, cy + 9.4, 14.4, 9.6, 0.85, 0.8);
  const portalArch = new T.Mesh(
    trackGeo(new T.TorusGeometry(4.3, 0.48, 10, 28, Math.PI)),
    castleTrimMat
  );
  portalArch.position.set(0, cy + 9.3, 14.35);
  castleGroup.add(portalArch);
  // 6 tall hanging crimson velvet royal banners with gold trim flanking the portal (3 left, 3 right!)
  for (const bx of [-10.8, -8.2, -5.6, 5.6, 8.2, 10.8]) {
    const bh = Math.abs(bx) > 9 ? 6.4 : 5.8;
    castleBatch.box(crimsonBannerMat, bx, cy + 4.1, 14.55, 1.65, bh, 0.16);
    castleBatch.box(goldFinialMat, bx, cy + 4.1 + bh * 0.5 + 0.12, 14.6, 1.88, 0.24, 0.24);
    castleBatch.box(goldFinialMat, bx, cy + 4.1 - bh * 0.5 + 0.22, 14.62, 1.65, 0.16, 0.18);
  }
  // Crenelated projecting balcony turrets directly above the banners
  for (const bs of [-1, 1]) {
    castleBatch.box(castleWallMat, bs * 8.2, cy + 11.4, 14.6, 5.2, 4.4, 2.4);
    castleBatch.box(castleTrimMat, bs * 8.2, cy + 13.7, 14.6, 5.6, 0.55, 2.7);
    for (let m = -2; m <= 2; m++) {
      castleBatch.box(castleTrimMat, bs * 8.2 + m * 1.15, cy + 14.3, 15.7, 0.62, 0.72, 0.52);
    }
  }

  // Monumental Neo-Gothic Cream-Stone Central Gabled Frontispiece above the Portal (real_disney.jpg center!)
  castleBatch.box(castleTrimMat, 0, cy + 18.8, 12.6, 7.6, 9.8, 4.2);
  castleBatch.box(castleWindowMat, 0, cy + 18.2, 14.72, 3.8, 5.4, 0.2);
  castleBatch.box(castleTrimMat, 0, cy + 18.2, 14.84, 0.24, 5.5, 0.18);
  castleBatch.box(castleTrimMat, 0, cy + 18.2, 14.84, 3.9, 0.24, 0.18);
  const frontGableRoof = new T.Mesh(trackGeo(new T.ConeGeometry(5.6, 7.8, 4)), royalBlueRoofMat);
  frontGableRoof.rotation.y = Math.PI / 4;
  frontGableRoof.scale.set(0.86, 1, 0.72);
  frontGableRoof.position.set(0, cy + 27.5, 12.2);
  castleGroup.add(frontGableRoof);
  castleBatch.box(goldFinialMat, 0, cy + 31.8, 12.2, 0.35, 1.8, 0.35);

  // Rear & Side Rotunda Walls (preserving exact walk-in openings & interior!)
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

  // Upper Tiered Keep Masses (2F & 3F Story Terraces)
  castleBatch.box(castleWallMat, 0, cy + 21.5, -1.5, 22.5, 13.5, 19.5);
  castleBatch.box(castleTrimMat, 0, cy + 28.4, -1.5, 23.4, 0.75, 20.4);
  castleBatch.box(castleWallMat, 1.5, cy + 33.2, -3.0, 14.5, 10.5, 13.5);
  castleBatch.box(castleTrimMat, 1.5, cy + 38.6, -3.0, 15.2, 0.65, 14.2);

  // ★ Iconic Sweeping Diagonal Grand Stone Staircase climbing cleanly across the upper central keep behind the front gable (matches real_disney.jpg!) ★
  castleBatch.beam(
    castleTrimMat,
    new T.Vector3(10.2, cy + 23.8, 8.2),
    new T.Vector3(2.8, cy + 31.8, 8.2),
    1.85
  );
  castleBatch.beam(
    castleTrimMat,
    new T.Vector3(10.2, cy + 25.1, 9.1),
    new T.Vector3(2.8, cy + 33.1, 9.1),
    0.42
  );

  // Steep Slate-Cobalt Central-Left Oculus Roof Pavilion (real_disney.jpg!)
  const oculusRoof = new T.Mesh(trackGeo(new T.CylinderGeometry(2.6, 6.2, 8.8, 4)), royalBlueRoofMat);
  oculusRoof.rotation.y = Math.PI / 4;
  oculusRoof.position.set(-2.2, cy + 38.0, 1.2);
  const oculusRim = new T.Mesh(trackGeo(new T.TorusGeometry(1.45, 0.24, 8, 20)), castleTrimMat);
  oculusRim.position.set(-2.2, cy + 36.2, 5.35);
  const oculusGlass = new T.Mesh(trackGeo(new T.CircleGeometry(1.38, 18)), castleWindowMat);
  oculusGlass.position.set(-2.2, cy + 36.2, 5.32);
  castleGroup.add(oculusRoof, oculusRim, oculusGlass);
  // Verdigris teal-copper onion cupola + tall golden finial atop the oculus pavilion!
  castleBatch.column(castleTrimMat, -2.2, cy + 44.2, 1.2, 3.2, 4.2);
  const leftCupola = new T.Mesh(trackGeo(new T.ConeGeometry(2.0, 4.8, 12)), castleCopperMat);
  leftCupola.position.set(-2.2, cy + 48.6, 1.2);
  castleGroup.add(leftCupola);
  castleBatch.column(goldFinialMat, -2.2, cy + 53.5, 1.2, 0.24, 5.4);

  // ★ HERO TALLEST CENTRAL-RIGHT CREAM-STONE LANTERN SPIRE + VERDIGRIS TEAL-COPPER CROWN & GOLDEN PEONY FINIAL (Reaches 63m — exact real_disney.jpg peak!) ★
  castleBatch.column(castleWallMat, 4.8, cy + 36.0, -1.8, 7.6, 12.0);
  castleBatch.column(castleTrimMat, 4.8, cy + 42.4, -1.8, 8.4, 1.1); // Corbeled stone balcony gallery
  castleBatch.column(castleTrimMat, 4.8, cy + 47.6, -1.8, 4.6, 9.8); // Slender tall octagonal cream stone lantern shaft
  castleBatch.column(castleTrimMat, 4.8, cy + 52.8, -1.8, 5.6, 1.0); // Upper ornate gallery crown
  const heroCopperBase = new T.Mesh(trackGeo(new T.ConeGeometry(2.85, 5.2, 12)), castleCopperMat);
  heroCopperBase.position.set(4.8, cy + 55.8, -1.8);
  const heroCopperSpire = new T.Mesh(trackGeo(new T.ConeGeometry(1.45, 7.2, 10)), castleCopperMat);
  heroCopperSpire.position.set(4.8, cy + 60.8, -1.8);
  const heroPeonyStem = new T.Mesh(trackGeo(new T.CylinderGeometry(0.1, 0.16, 4.2, 8)), goldFinialMat);
  heroPeonyStem.position.set(4.8, cy + 66.0, -1.8);
  const heroPeonyOrb = new T.Mesh(trackGeo(new T.SphereGeometry(0.62, 14, 10)), goldFinialMat);
  heroPeonyOrb.position.set(4.8, cy + 67.6, -1.8);
  castleGroup.add(heroCopperBase, heroCopperSpire, heroPeonyStem, heroPeonyOrb);

  // Helper for authentic layered storybook turrets (slate-cobalt OR verdigris-copper roofs, cream corbel collar, dormer accent, golden finial!)
  const addCastleTurret = (
    tx: number,
    tz: number,
    baseY: number,
    radius: number,
    shaftH: number,
    spireH: number,
    useCopper = false,
    useCreamShaft = false
  ) => {
    const shaftMat = useCreamShaft ? castleTrimMat : castleWallMat;
    const roofMat = useCopper ? castleCopperMat : royalBlueRoofMat;
    castleBatch.column(shaftMat, tx, baseY + shaftH * 0.5, tz, radius * 2, shaftH);
    castleBatch.column(castleTrimMat, tx, baseY + shaftH + 0.45, tz, radius * 2.26, 0.92);
    // Tiny dark gothic turret lancet window facing front (+Z)
    castleBatch.box(castleWindowMat, tx, baseY + shaftH * 0.62, tz + radius * 0.96, radius * 0.46, Math.min(2.6, shaftH * 0.28), 0.22);
    const spire = new T.Mesh(trackGeo(new T.ConeGeometry(radius * 1.18, spireH, 16)), roofMat);
    spire.position.set(tx, baseY + shaftH + 0.9 + spireH * 0.5, tz);
    spire.castShadow = true;
    castleGroup.add(spire);

    // Mini dormer gable jutting out of larger turret roofs
    if (radius >= 2.4 && !useCopper) {
      castleBatch.box(castleTrimMat, tx, baseY + shaftH + 2.0, tz + radius * 0.88, radius * 0.62, 1.9, 1.1);
      const dmRoof = new T.Mesh(trackGeo(new T.ConeGeometry(radius * 0.48, 1.8, 4)), roofMat);
      dmRoof.rotation.y = Math.PI / 4;
      dmRoof.position.set(tx, baseY + shaftH + 3.6, tz + radius * 0.88);
      castleGroup.add(dmRoof);
    }

    const finialStem = new T.Mesh(trackGeo(new T.CylinderGeometry(0.08, 0.14, 2.4, 8)), goldFinialMat);
    finialStem.position.set(tx, baseY + shaftH + 0.9 + spireH + 1.1, tz);
    const peonyOrb = new T.Mesh(
      trackGeo(new T.SphereGeometry(Math.max(0.3, radius * 0.16), 12, 10)),
      goldFinialMat
    );
    peonyOrb.position.set(tx, baseY + shaftH + 0.9 + spireH + 2.3, tz);
    castleGroup.add(finialStem, peonyOrb);
  };

  // Asymmetric 16-Turret Storybook Skyline Silhouette (closely echoes real_disney.jpg!)
  addCastleTurret(10.6, -2.5, cy + 28, 2.7, 11.5, 13.5, false, true); // Slender cobalt spire right of main copper peak
  addCastleTurret(12.2, 2.8, cy + 24, 1.75, 6.2, 7.6, false, false); // Corbeled bartizan mini-turret
  addCastleTurret(-10.5, 2.0, cy + 20, 2.8, 11.2, 12.6, false, false); // Left-center cobalt tower
  addCastleTurret(-15.8, -1.5, cy + 16, 2.3, 11.0, 10.2, false, true); // Mid-left slender spire
  addCastleTurret(-22.8, 12.5, cy, 3.2, 17.5, 9.8, false, false); // Far-left front bastion turret
  addCastleTurret(-14.2, 14.2, cy, 2.7, 18.2, 9.2, false, false); // Inner-left front turret
  addCastleTurret(14.2, 14.2, cy, 2.7, 18.2, 9.2, false, false); // Inner-right front turret
  addCastleTurret(22.8, 12.5, cy, 3.2, 17.5, 9.8, false, false); // Far-right front bastion turret
  addCastleTurret(21.5, -4.0, cy + 12, 3.1, 13.5, 8.2, true, true); // Far-right iconic verdigris-copper domed tower!
  addCastleTurret(16.8, 5.5, cy + 14, 1.85, 7.8, 7.5, false, false); // Right wing accent turret
  addCastleTurret(-14.5, -13.8, cy, 3.4, 21.5, 10.6, false, false); // Rear-left corner tower
  addCastleTurret(14.5, -13.8, cy, 3.4, 21.5, 10.6, false, false); // Rear-right corner tower
  addCastleTurret(-9.6, -9.2, cy + 24, 2.4, 11.5, 9.8, false, true); // Rear-left upper spire
  addCastleTurret(10.2, -9.6, cy + 25, 2.5, 12.0, 10.4, false, true); // Rear-right upper spire

  castleBatch.finish(castleGroup, true);

  // ★ 3c-2. Lush Fantasia Gardens Foreground (z = cz + 56 .. cz + 102 — framing the castle photo view just like real_disney.jpg!) ★
  const gardenBatch = new Batch();
  const gardenGlobePos: Array<[number, number, number]> = [];
  const topiaryConeGeo = trackGeo(new T.ConeGeometry(1.25, 4.4, 12));
  const umbrellaConeGeo = trackGeo(new T.ConeGeometry(2.6, 0.82, 12));

  for (const side of [-1, 1]) {
    const gx = cx + side * 24;
    const gz = cz + 68;
    // Manicured emerald garden parterres with cream stone curbing
    gardenBatch.box(castleTrimMat, gx, 0.34, gz, 28, 0.42, 24);
    gardenBatch.box(topiaryMat, gx, 0.58, gz, 26.6, 0.14, 22.6);
    // Blooming rose-pink & golden flower parterre ribbons
    gardenBatch.box(gardenBloomPinkMat, gx, 0.72, gz - 6.5, 22, 0.22, 3.4);
    gardenBatch.box(gardenBloomGoldMat, gx, 0.72, gz + 0.5, 18, 0.22, 2.8);
    gardenBatch.box(gardenBloomPinkMat, gx, 0.72, gz + 7.2, 22, 0.22, 3.2);

    // Sculpted conical evergreen cypress topiaries (prominent in real_disney.jpg!)
    for (const [txOff, tzOff, ts] of [
      [-10.5, -8.5, 1.15],
      [-5.2, -9.5, 0.92],
      [6.5, -8.8, 1.08],
      [11.0, -7.2, 0.85],
    ] as const) {
      const topiary = new T.Mesh(topiaryConeGeo, topiaryMat);
      topiary.position.set(gx + side * txOff, 0.65 + 2.2 * ts, gz + tzOff);
      topiary.scale.set(ts, ts, ts);
      disneyGroup.add(topiary);
    }

    // Crimson terrace parasols along the Fantasia Gardens promenade (visible in real_disney.jpg!)
    for (const [uxOff, uzOff] of [
      [-6.5, 4.2],
      [4.5, 5.6],
    ] as const) {
      const ux = gx + side * uxOff;
      const uz = gz + uzOff;
      gardenBatch.column(parkIronMat, ux, 1.55, uz, 0.1, 2.8);
      const umb = new T.Mesh(umbrellaConeGeo, crimsonBannerMat);
      umb.position.set(ux, 3.05, uz);
      disneyGroup.add(umb);
    }

    // Ornate Dark-Green Victorian Multi-Globe Disney Park Lamps along the Castle Bridge Approach!
    for (const lz of [cz + 56, cz + 72, cz + 88]) {
      const lx = cx + side * 9.8;
      gardenBatch.column(parkIronMat, lx, 0.55, lz, 0.52, 0.85);
      gardenBatch.column(parkIronMat, lx, 2.95, lz, 0.18, 4.4);
      gardenBatch.box(parkIronMat, lx, 4.65, lz, 1.3, 0.1, 0.1);
      gardenGlobePos.push([lx, 5.25, lz], [lx - 0.58, 4.92, lz], [lx + 0.58, 4.92, lz]);
    }
    // White stone garden fence piers & dark wrought-iron rail along southern garden edge
    for (let fx = cx + side * 12; side > 0 ? fx <= cx + 38 : fx >= cx - 38; fx += side * 6.5) {
      gardenBatch.box(castleTrimMat, fx, 0.82, cz + 81, 0.68, 1.38, 0.68);
    }
    gardenBatch.box(parkIronMat, gx, 1.05, cz + 81, 27, 0.08, 0.08);
    gardenBatch.box(parkIronMat, gx, 0.62, cz + 81, 27, 0.08, 0.08);
  }
  gardenBatch.finish(disneyGroup, true);

  const gardenGlobeGeo = trackGeo(new T.SphereGeometry(0.24, 12, 10));
  const gardenGlobeInst = new T.InstancedMesh(gardenGlobeGeo, parkGlobeMat, gardenGlobePos.length);
  const gDummy = new T.Object3D();
  gardenGlobePos.forEach(([x, y, z], idx) => {
    gDummy.position.set(x, y, z);
    gDummy.updateMatrix();
    gardenGlobeInst.setMatrixAt(idx, gDummy.matrix);
  });
  gardenGlobeInst.instanceMatrix.needsUpdate = true;
  disneyGroup.add(gardenGlobeInst);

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
      auroraScreen.visible = glow > 0.25;
      auroraScreenMat.emissiveIntensity = Math.max(0, (glow - 0.25) * 1.4);
      globeGlassMat.emissiveIntensity = 0.08 + glow * 0.65;

      // 3. Fantasia Carousel
      carouselSpinner.rotation.y = elapsed * 0.42;
      for (const h of carouselHorses) {
        h.mesh.position.y = 1.85 + Math.sin(elapsed * 2.3 + h.phase) * 0.38;
      }
      warmCarnivalMat.emissiveIntensity = 0.45 + glow * 1.4;

      // 4. Enchanted Storybook Castle & Fireworks
      disneyNightU.value = glow;
      castleWindowMat.emissiveIntensity = 0.04 + glow * 0.95;
      parkGlobeMat.emissiveIntensity = 0.22 + glow * 2.1;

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
