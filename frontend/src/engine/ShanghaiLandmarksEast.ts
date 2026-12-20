import * as T from 'three';
import { DISNEY_POS, ORIENTAL_PEARL_POS } from '../data/shanghai';
import { WallBox3D } from './LouvreAuthenticReplica';
import { Batch, stone } from './ParisGeometry';

export interface BuiltShanghaiEast {
  group: T.Group;
  update(dt: number, elapsed: number, nightFactor: number, twilightFactor: number): void;
  dispose(): void;
}

function makeSkyscraperCurtainTexture(
  baseHex: string,
  litHex: string,
  cols = 24,
  rows = 64
): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 512);

  const cw = 256 / cols;
  const rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const bandLit = (r * 7) % 11 !== 0;
    for (let k = 0; k < cols; k++) {
      const seed = Math.sin(r * 19.31 + k * 7.13) * 43758.5453;
      const frac = seed - Math.floor(seed);
      if (bandLit && frac > 0.34) {
        ctx.fillStyle = litHex;
        ctx.globalAlpha = 0.45 + frac * 0.55;
        ctx.fillRect(k * cw + 1.2, r * rh + 1.2, Math.max(1.5, cw - 2.4), Math.max(2, rh - 2.4));
      }
    }
  }
  ctx.globalAlpha = 1;
  // Crisp mullion grid
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.48)';
  ctx.lineWidth = 1;
  for (let k = 0; k <= cols; k++) {
    ctx.beginPath();
    ctx.moveTo(k * cw, 0);
    ctx.lineTo(k * cw, 512);
    ctx.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return tex;
}

function makePearlSphereTexture(): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#fbcfe8');
  grad.addColorStop(0.24, '#e11d74');
  grad.addColorStop(0.5, '#be185d');
  grad.addColorStop(0.76, '#e11d74');
  grad.addColorStop(1, '#f9a8d4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Geodesic metallic triangular & diamond panel seams
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 1.4;
  const stepX = 32;
  const stepY = 25.6;
  for (let y = 0; y <= 256; y += stepY) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  for (let x = -256; x <= 512; x += stepX) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 160, 256);
    ctx.moveTo(x + 160, 0);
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

  // Golden gothic arch tracery & starburst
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

  // Hexagonal / Grid circuit cells + glowing cyan veins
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
  group.name = 'shanghai-pudong-and-disneyland';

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
  // 1. 东方明珠广播电视塔 (ORIENTAL PEARL TOWER — 468m + 259m GLASS SKYWALK!)
  // =========================================================================
  const pearlGroup = new T.Group();
  pearlGroup.position.set(ORIENTAL_PEARL_POS.x, 0, ORIENTAL_PEARL_POS.z);
  group.add(pearlGroup);

  const concreteMat = trackMat(stone('#e2e5ec', 0.58, 0.08));
  const darkSteelMat = trackMat(stone('#334155', 0.35, 0.72));
  const brightSteelMat = trackMat(stone('#cbd5e1', 0.24, 0.85));
  const podiumGraniteMat = trackMat(stone('#d6d0c4', 0.72, 0.05));

  const pearlTex = makePearlSphereTexture();
  disposables.push(pearlTex);
  const pearlSphereMat = trackMat(
    new T.MeshStandardMaterial({
      map: pearlTex,
      color: '#ffffff',
      roughness: 0.26,
      metalness: 0.48,
      emissive: new T.Color('#be185d'),
      emissiveMap: pearlTex,
      emissiveIntensity: 0.22,
    })
  );

  const neonMagentaMat = trackMat(
    new T.MeshStandardMaterial({
      color: '#fb7185',
      emissive: new T.Color('#f43f5e'),
      emissiveIntensity: 0.9,
      roughness: 0.2,
    })
  );
  const neonCyanMat = trackMat(
    new T.MeshStandardMaterial({
      color: '#67e8f9',
      emissive: new T.Color('#06b6d4'),
      emissiveIntensity: 0.85,
      roughness: 0.2,
    })
  );
  const strobeBeaconMat = trackMat(
    new T.MeshBasicMaterial({
      color: '#ff2a55',
    })
  );

  // 1a. Circular Tiered Granite Podium (R = 36m at y = 1.8m, outer step aprons to R = 43m)
  for (let tier = 0; tier < 4; tier++) {
    const r = 42.5 - tier * 2.1;
    const h = 0.45 * (tier + 1);
    const disc = new T.Mesh(trackGeo(new T.CylinderGeometry(r, r + 0.4, h, 48)), podiumGraniteMat);
    disc.position.y = h * 0.5;
    disc.receiveShadow = true;
    pearlGroup.add(disc);
  }

  // Glowing Elevator Boarding Portal Ring at ground center (235, 1.84, -15)
  const portalRing = new T.Mesh(
    trackGeo(new T.RingGeometry(2.1, 2.75, 40)),
    neonCyanMat
  );
  portalRing.rotation.x = -Math.PI / 2;
  portalRing.position.set(0, ORIENTAL_PEARL_POS.podiumY + 0.05, 0);
  pearlGroup.add(portalRing);

  const elevatorShaftGlassMat = trackMat(
    new T.MeshPhysicalMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.28,
      roughness: 0.08,
      metalness: 0.1,
    })
  );
  const centralGlassShaft = new T.Mesh(
    trackGeo(new T.CylinderGeometry(3.2, 3.2, 268, 20, 1, true)),
    elevatorShaftGlassMat
  );
  centralGlassShaft.position.y = 135;
  pearlGroup.add(centralGlassShaft);

  // Animated High-Speed Sightseeing Glass Elevator Cab
  const elevatorCab = new T.Mesh(
    trackGeo(new T.CylinderGeometry(2.5, 2.5, 4.6, 16)),
    neonCyanMat
  );
  elevatorCab.position.y = 12;
  pearlGroup.add(elevatorCab);

  // 1b. Three Vertical 8.4m Main Concrete Columns + Horizontal Connecting Ring Girders
  const pearlBatch = new Batch();
  const colRadius = 10.6;
  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3 + Math.PI / 6;
    const cx = Math.cos(ang) * colRadius;
    const cz = Math.sin(ang) * colRadius;
    pearlBatch.column(concreteMat, cx, 170, cz, 7.6, 336);

    // Ground collision around each of the 3 vertical columns (leaving central elevator portal wide open!)
    const wx = ORIENTAL_PEARL_POS.x + cx;
    const wz = ORIENTAL_PEARL_POS.z + cz;
    walls.push({
      minX: wx - 4.1,
      maxX: wx + 4.1,
      minZ: wz - 4.1,
      maxZ: wz + 4.1,
      minY: -1,
      maxY: 16,
    });
  }

  // Three Giant 7m-Diameter Diagonal Support Struts (anchored at R=53m, meeting core at R=12m, y=78m)
  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3 + Math.PI / 2;
    const footX = Math.cos(ang) * 53;
    const footZ = Math.sin(ang) * 53;
    const topX = Math.cos(ang) * 12;
    const topZ = Math.sin(ang) * 12;
    pearlBatch.beam(
      concreteMat,
      new T.Vector3(footX, 0, footZ),
      new T.Vector3(topX, 78, topZ),
      6.6
    );
    // Ground footing pedestal & collision box
    pearlBatch.column(podiumGraniteMat, footX, 2.2, footZ, 10.5, 4.4);
    const wfx = ORIENTAL_PEARL_POS.x + footX;
    const wfz = ORIENTAL_PEARL_POS.z + footZ;
    walls.push({
      minX: wfx - 5.4,
      maxX: wfx + 5.4,
      minZ: wfz - 5.4,
      maxZ: wfz + 5.4,
      minY: -1,
      maxY: 10,
    });
  }

  // Horizontal structural ring girders tying the 3 main columns together
  for (let y = 26; y <= 326; y += 22) {
    if ((y > 74 && y < 122) || (y > 252 && y < 296)) continue;
    const ring = new T.Mesh(
      trackGeo(new T.TorusGeometry(colRadius, 1.85, 10, 32)),
      concreteMat
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    pearlGroup.add(ring);
  }
  pearlBatch.finish(pearlGroup, true);

  // 1c. Lower Sphere (diameter 50m -> R=25m @ y=98m), 5 Middle Pearls, Upper Sphere (R=22.5m @ y=274m), Space Capsule (R=8.8m @ y=350m)
  const lowerSphere = new T.Mesh(trackGeo(new T.SphereGeometry(25, 40, 28)), pearlSphereMat);
  lowerSphere.position.y = 98;
  pearlGroup.add(lowerSphere);

  const lowerLedBand = new T.Mesh(trackGeo(new T.TorusGeometry(25.3, 0.65, 10, 48)), neonCyanMat);
  lowerLedBand.rotation.x = Math.PI / 2;
  lowerLedBand.position.y = 98;
  pearlGroup.add(lowerLedBand);

  const middlePearlYs = [138, 162, 186, 210, 233];
  middlePearlYs.forEach((py, idx) => {
    const ang = idx * 1.15;
    const px = Math.cos(ang) * 4.2;
    const pz = Math.sin(ang) * 4.2;
    const sm = new T.Mesh(trackGeo(new T.SphereGeometry(7.2, 24, 18)), pearlSphereMat);
    sm.position.set(px, py, pz);
    pearlGroup.add(sm);

    const halo = new T.Mesh(
      trackGeo(new T.TorusGeometry(7.4, 0.28, 8, 28)),
      idx % 2 === 0 ? neonMagentaMat : neonCyanMat
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.set(px, py, pz);
    pearlGroup.add(halo);
  });

  const upperSphere = new T.Mesh(trackGeo(new T.SphereGeometry(22.5, 40, 28)), pearlSphereMat);
  upperSphere.position.y = 274.5;
  pearlGroup.add(upperSphere);

  const upperLedBand = new T.Mesh(trackGeo(new T.TorusGeometry(22.8, 0.6, 10, 48)), neonMagentaMat);
  upperLedBand.rotation.x = Math.PI / 2;
  upperLedBand.position.y = 274.5;
  pearlGroup.add(upperLedBand);

  // 1d. ★ 259m WALKABLE 360° TRANSPARENT GLASS SKYWALK (全透明悬空观光廊!) ★
  const skyY = ORIENTAL_PEARL_POS.skywalkY;
  const inR = ORIENTAL_PEARL_POS.skywalkInnerR - 0.3; // 15.5m
  const outR = ORIENTAL_PEARL_POS.skywalkOuterR + 0.35; // 22.75m

  // Crystal-clear structural laminated glass floor so players see 259m straight down to the Huangpu River!
  const skywalkGlassFloorMat = trackMat(
    new T.MeshPhysicalMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: 0.32,
      roughness: 0.06,
      metalness: 0.12,
      side: T.DoubleSide,
      depthWrite: false,
    })
  );
  const glassFloor = new T.Mesh(
    trackGeo(new T.RingGeometry(inR, outR, 64, 2)),
    skywalkGlassFloorMat
  );
  glassFloor.rotation.x = -Math.PI / 2;
  glassFloor.position.y = skyY - 0.02;
  pearlGroup.add(glassFloor);

  // Radial structural steel glass-frame ribs & outer/inner steel rings (gives unmistakable depth cue when looking down!)
  const skywalkFrameBatch = new Batch();
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI * 2) / 32;
    const p0 = new T.Vector3(Math.cos(a) * inR, skyY - 0.08, Math.sin(a) * inR);
    const p1 = new T.Vector3(Math.cos(a) * outR, skyY - 0.08, Math.sin(a) * outR);
    skywalkFrameBatch.beam(darkSteelMat, p0, p1, 0.16);
    // Vertical glass railing mullions around outer perimeter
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

  // Mid-ring steel seam + outer brushed stainless-steel safety handrail
  for (const [r, yOff, rad, mat] of [
    [inR, skyY - 0.06, 0.14, darkSteelMat],
    [(inR + outR) * 0.5, skyY - 0.06, 0.08, darkSteelMat],
    [outR, skyY - 0.06, 0.18, darkSteelMat],
    [outR, skyY + 1.42, 0.075, brightSteelMat],
    [outR, skyY + 3.45, 0.18, brightSteelMat],
  ] as const) {
    const torus = new T.Mesh(trackGeo(new T.TorusGeometry(r, rad, 10, 64)), mat);
    torus.rotation.x = Math.PI / 2;
    torus.position.y = yOff;
    pearlGroup.add(torus);
  }

  // Curved outer safety glass parapet wall (1.42m tall) & inner observation core cylinder
  const parapetGlass = new T.Mesh(
    trackGeo(new T.CylinderGeometry(outR, outR, 1.42, 64, 1, true)),
    skywalkGlassFloorMat
  );
  parapetGlass.position.y = skyY + 0.71;
  pearlGroup.add(parapetGlass);

  const innerCoreWall = new T.Mesh(
    trackGeo(new T.CylinderGeometry(inR, inR, 3.6, 48)),
    concreteMat
  );
  innerCoreWall.position.y = skyY + 1.75;
  pearlGroup.add(innerCoreWall);

  // Overhead canopy soffit connecting skywalk to the Upper Sphere belly + warm LED rim
  const skywalkCeiling = new T.Mesh(
    trackGeo(new T.RingGeometry(inR, outR + 0.3, 64)),
    concreteMat
  );
  skywalkCeiling.rotation.x = Math.PI / 2;
  skywalkCeiling.position.y = skyY + 3.5;
  pearlGroup.add(skywalkCeiling);

  const skywalkRimLed = new T.Mesh(
    trackGeo(new T.TorusGeometry(outR + 0.12, 0.14, 8, 64)),
    neonCyanMat
  );
  skywalkRimLed.rotation.x = Math.PI / 2;
  skywalkRimLed.position.y = skyY - 0.12;
  pearlGroup.add(skywalkRimLed);

  // 1e. Space Capsule (y = 350m) + Tapered 468m Broadcast Antenna Spire & Aviation Strobe
  const spaceCapsule = new T.Mesh(trackGeo(new T.SphereGeometry(8.8, 28, 20)), pearlSphereMat);
  spaceCapsule.position.y = 350;
  pearlGroup.add(spaceCapsule);

  const capsuleRing = new T.Mesh(trackGeo(new T.TorusGeometry(9.1, 0.36, 8, 32)), neonCyanMat);
  capsuleRing.rotation.x = Math.PI / 2;
  capsuleRing.position.y = 350;
  pearlGroup.add(capsuleRing);

  const antennaBase = new T.Mesh(
    trackGeo(new T.CylinderGeometry(1.8, 4.2, 46, 16)),
    concreteMat
  );
  antennaBase.position.y = 378;
  pearlGroup.add(antennaBase);

  const antennaMast = new T.Mesh(
    trackGeo(new T.CylinderGeometry(0.28, 1.7, 67, 12)),
    brightSteelMat
  );
  antennaMast.position.y = 434.5;
  pearlGroup.add(antennaMast);

  const aviationBeacon = new T.Mesh(
    trackGeo(new T.SphereGeometry(1.15, 12, 10)),
    strobeBeaconMat
  );
  aviationBeacon.position.y = 468.2;
  pearlGroup.add(aviationBeacon);

  // =========================================================================
  // 2. 陆家嘴摩天三件套天际线 (SHANGHAI TOWER 632m · SWFC 492m · JINMAO 420m)
  // =========================================================================
  const shTowerTex = makeSkyscraperCurtainTexture('#16324f', '#7dd3fc', 28, 72);
  const swfcTex = makeSkyscraperCurtainTexture('#13294b', '#bae6fd', 24, 68);
  const jinmaoTex = makeSkyscraperCurtainTexture('#1f2937', '#fde68a', 20, 60);
  disposables.push(shTowerTex, swfcTex, jinmaoTex);

  const shTowerMat = trackMat(
    new T.MeshStandardMaterial({
      map: shTowerTex,
      roughness: 0.18,
      metalness: 0.72,
      emissive: new T.Color('#38bdf8'),
      emissiveMap: shTowerTex,
      emissiveIntensity: 0.25,
    })
  );
  const swfcMat = trackMat(
    new T.MeshStandardMaterial({
      map: swfcTex,
      roughness: 0.16,
      metalness: 0.78,
      emissive: new T.Color('#60a5fa'),
      emissiveMap: swfcTex,
      emissiveIntensity: 0.25,
    })
  );
  const jinmaoMat = trackMat(
    new T.MeshStandardMaterial({
      map: jinmaoTex,
      roughness: 0.24,
      metalness: 0.68,
      emissive: new T.Color('#fbbf24'),
      emissiveMap: jinmaoTex,
      emissiveIntensity: 0.28,
    })
  );

  // 2a. Shanghai Tower (上海中心大厦 — 120° helical twisting glass tiers, 520m visual crown at (362, 92))
  const shTowerGroup = new T.Group();
  shTowerGroup.position.set(362, 0, 92);
  group.add(shTowerGroup);
  const shTiers = 16;
  const shTotalH = 520;
  for (let i = 0; i < shTiers; i++) {
    const t = i / shTiers;
    const h = shTotalH / shTiers;
    const r0 = 28 * (1 - t * 0.48);
    const r1 = 28 * (1 - ((i + 1) / shTiers) * 0.48);
    const seg = new T.Mesh(trackGeo(new T.CylinderGeometry(r1, r0, h + 0.4, 7)), shTowerMat);
    seg.position.y = i * h + h * 0.5;
    seg.rotation.y = t * ((120 * Math.PI) / 180);
    shTowerGroup.add(seg);
  }
  const shCrownLed = new T.Mesh(trackGeo(new T.TorusGeometry(14.8, 0.55, 8, 28)), neonCyanMat);
  shCrownLed.rotation.x = Math.PI / 2;
  shCrownLed.position.y = shTotalH;
  shTowerGroup.add(shCrownLed);
  walls.push({ minX: 332, maxX: 392, minZ: 62, maxZ: 122, minY: -1, maxY: 40 });

  // 2b. Shanghai World Financial Center (环球金融中心 — Iconic open trapezoidal sky-portal crown at (382, -32))
  const swfcGroup = new T.Group();
  swfcGroup.position.set(382, 0, -32);
  swfcGroup.rotation.y = 0.28;
  group.add(swfcGroup);
  const swfcBody = new T.Mesh(trackGeo(new T.BoxGeometry(44, 348, 36)), swfcMat);
  swfcBody.position.y = 174;
  swfcGroup.add(swfcBody);
  // Left & right blade pillars around the famous open trapezoid portal (y = 348..412m) + top bridge bar (y = 412..426m)
  const swfcLeftPillar = new T.Mesh(trackGeo(new T.BoxGeometry(10.5, 64, 18)), swfcMat);
  swfcLeftPillar.position.set(-16.5, 380, 0);
  const swfcRightPillar = new T.Mesh(trackGeo(new T.BoxGeometry(10.5, 64, 18)), swfcMat);
  swfcRightPillar.position.set(16.5, 380, 0);
  const swfcTopBridge = new T.Mesh(trackGeo(new T.BoxGeometry(44, 14, 18)), swfcMat);
  swfcTopBridge.position.set(0, 419, 0);
  const swfcPortalTrim = new T.Mesh(trackGeo(new T.BoxGeometry(24, 1.4, 18.6)), neonCyanMat);
  swfcPortalTrim.position.set(0, 411.5, 0);
  swfcGroup.add(swfcLeftPillar, swfcRightPillar, swfcTopBridge, swfcPortalTrim);
  walls.push({ minX: 356, maxX: 408, minZ: -58, maxZ: -6, minY: -1, maxY: 40 });

  // 2c. Jinmao Tower (金茂大厦 — 13-tier Chinese pagoda Art-Deco setbacks + glowing spire at (334, -96))
  const jinmaoGroup = new T.Group();
  jinmaoGroup.position.set(334, 0, -96);
  group.add(jinmaoGroup);
  let jmY = 0;
  for (let tier = 0; tier < 10; tier++) {
    const h = 38 - tier * 1.9;
    const w = 38 * Math.pow(0.91, tier);
    const blk = new T.Mesh(trackGeo(new T.BoxGeometry(w, h, w)), jinmaoMat);
    blk.position.y = jmY + h * 0.5;
    jinmaoGroup.add(blk);
    const lattice = new T.Mesh(
      trackGeo(new T.BoxGeometry(w + 1.1, 1.1, w + 1.1)),
      brightSteelMat
    );
    lattice.position.y = jmY + h;
    jinmaoGroup.add(lattice);
    jmY += h;
  }
  const jmSpire = new T.Mesh(trackGeo(new T.ConeGeometry(5.5, 56, 8)), brightSteelMat);
  jmSpire.position.y = jmY + 28;
  jinmaoGroup.add(jmSpire);
  walls.push({ minX: 312, maxX: 356, minZ: -118, maxZ: -74, minY: -1, maxY: 40 });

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

  // 3a. Mickey Floral Welcome Parterre & Archway (X = 568, Z = 0)
  const mickeySlope = new T.Group();
  mickeySlope.position.set(DISNEY_POS.mickeyPlazaX, 0.15, DISNEY_POS.mickeyPlazaZ);
  mickeySlope.rotation.z = 0.26; // Tilted toward guests arriving from west
  disneyGroup.add(mickeySlope);

  const lawnMat = trackMat(stone('#2e7d32', 0.88));
  const floralRedMat = trackMat(stone('#dc2626', 0.82));
  const floralCreamMat = trackMat(stone('#fef3c7', 0.8));

  const mound = new T.Mesh(trackGeo(new T.CylinderGeometry(11, 12.5, 1.4, 32)), lawnMat);
  mound.position.y = 0.7;
  mickeySlope.add(mound);
  // Mickey floral face & twin ears inlaid on the sloped lawn
  const faceDisc = new T.Mesh(trackGeo(new T.CylinderGeometry(4.4, 4.4, 0.22, 24)), floralCreamMat);
  faceDisc.position.set(0, 1.45, 0);
  const earL = new T.Mesh(trackGeo(new T.CylinderGeometry(2.7, 2.7, 0.24, 20)), floralRedMat);
  earL.position.set(-3.4, 1.46, -3.6);
  const earR = new T.Mesh(trackGeo(new T.CylinderGeometry(2.7, 2.7, 0.24, 20)), floralRedMat);
  earR.position.set(3.4, 1.46, -3.6);
  mickeySlope.add(faceDisc, earL, earR);
  walls.push({
    minX: DISNEY_POS.mickeyPlazaX - 11.5,
    maxX: DISNEY_POS.mickeyPlazaX + 11.5,
    minZ: DISNEY_POS.mickeyPlazaZ - 11.5,
    maxZ: DISNEY_POS.mickeyPlazaZ + 11.5,
    minY: -1,
    maxY: 4,
  });

  // 3b. Fantasia Carousel (幻想曲旋转木马 — Rotating Canopy & 16 Bobbing Carousel Horses at (638, 68))
  const carouselBase = new T.Group();
  carouselBase.position.set(DISNEY_POS.carouselX, 0.15, DISNEY_POS.carouselZ);
  disneyGroup.add(carouselBase);

  const carouselPlinth = new T.Mesh(
    trackGeo(new T.CylinderGeometry(11.2, 12.2, 0.85, 36)),
    podiumGraniteMat
  );
  carouselPlinth.position.y = 0.42;
  carouselBase.add(carouselPlinth);

  const carouselRoof = new T.Mesh(
    trackGeo(new T.ConeGeometry(11.8, 5.4, 32)),
    royalBlueRoofMat
  );
  carouselRoof.position.y = 8.4;
  const carouselCrownTrim = new T.Mesh(
    trackGeo(new T.TorusGeometry(11.5, 0.35, 10, 36)),
    warmCarnivalMat
  );
  carouselCrownTrim.rotation.x = Math.PI / 2;
  carouselCrownTrim.position.y = 5.75;
  const carouselFinial = new T.Mesh(trackGeo(new T.SphereGeometry(0.95, 16, 12)), goldFinialMat);
  carouselFinial.position.y = 11.3;
  carouselBase.add(carouselRoof, carouselCrownTrim, carouselFinial);

  const carouselSpinner = new T.Group();
  carouselSpinner.position.y = 0.85;
  carouselBase.add(carouselSpinner);

  const centerMirrorColumn = new T.Mesh(
    trackGeo(new T.CylinderGeometry(2.2, 2.5, 4.9, 20)),
    goldFinialMat
  );
  centerMirrorColumn.position.y = 2.45;
  carouselSpinner.add(centerMirrorColumn);

  const carouselHorses: Array<{ mesh: T.Group; baseR: number; ang: number; phase: number }> = [];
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
    // Face tangent to rotation direction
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
    carouselHorses.push({ mesh: horse, baseR: r, ang, phase: i * 0.78 });
  }
  walls.push({
    minX: DISNEY_POS.carouselX - 11.4,
    maxX: DISNEY_POS.carouselX + 11.4,
    minZ: DISNEY_POS.carouselZ - 11.4,
    maxZ: DISNEY_POS.carouselZ + 11.4,
    minY: -1,
    maxY: 8,
  });

  // 3c. ★ ENCHANTED STORYBOOK CASTLE (奇幻童话城堡 — 60m Tall + Walk-In Royal Mosaic Rotunda!) ★
  const cx = DISNEY_POS.castleX;
  const cz = DISNEY_POS.castleZ;
  const cy = DISNEY_POS.castleFloorY; // 1.5m island terrace above -1.35m moat
  const castleGroup = new T.Group();
  castleGroup.position.set(cx, 0, cz);
  disneyGroup.add(castleGroup);

  const castleBatch = new Batch();

  // Castle Island Granite Foundation (68m × 62m rising out of the mirror-water moat from y=-3.2m to y=1.5m)
  castleBatch.box(podiumGraniteMat, 0, -0.85, 0, 66, 4.7, 60);
  // White Marble Royal Bridge across the South Moat (local z = +30 .. +58, width 14m)
  castleBatch.box(castleWallMat, 0, 0.4, 44, 14.5, 2.2, 28);
  // Bridge stone balustrades & golden lantern posts
  for (const side of [-1, 1]) {
    castleBatch.box(castleWallMat, side * 7.0, cy + 0.55, 43, 0.7, 1.1, 26);
    for (let bz = 32; bz <= 54; bz += 7.3) {
      castleBatch.column(castleWallMat, side * 7.0, cy + 1.4, bz, 0.85, 1.8);
      castleBatch.box(warmCarnivalMat, side * 7.0, cy + 2.5, bz, 0.46, 0.56, 0.46);
    }
  }

  // Walk-In Royal Rotunda Walls (local x ∈ [-14, +14], z ∈ [-14, +14], floor at cy=1.5m)
  // Front South Wall (z = +13) split left/right leaving an 8.4m-wide × 9.5m-tall Grand Entrance Archway!
  castleBatch.box(castleWallMat, -9.8, cy + 7.5, 13, 9.6, 15, 2.6);
  castleBatch.box(castleWallMat, 9.8, cy + 7.5, 13, 9.6, 15, 2.6);
  castleBatch.box(castleWallMat, 0, cy + 12.2, 13, 10.4, 5.6, 2.8); // Upper lintel over portal
  castleBatch.box(goldFinialMat, 0, cy + 9.6, 14.4, 9.2, 0.75, 0.6); // Gilded portal crown molding
  // Gilded Gothic Entrance Arch & Royal Rose Medallion + Flanking Lancet Windows on South Facade
  const portalArch = new T.Mesh(
    trackGeo(new T.TorusGeometry(4.3, 0.42, 10, 28, Math.PI)),
    goldFinialMat
  );
  portalArch.position.set(0, cy + 9.4, 14.35);
  const roseMedallion = new T.Mesh(
    trackGeo(new T.CircleGeometry(2.3, 24)),
    royalBlueRoofMat
  );
  roseMedallion.position.set(0, cy + 17.5, 7.15);
  const roseRim = new T.Mesh(trackGeo(new T.TorusGeometry(2.35, 0.22, 8, 28)), goldFinialMat);
  roseRim.position.set(0, cy + 17.5, 7.2);
  castleGroup.add(portalArch, roseMedallion, roseRim);
  // Gilded crenellation trim bands & side lancet windows
  castleBatch.box(goldFinialMat, 0, cy + 15.1, 13.2, 28.8, 0.55, 2.9);
  castleBatch.box(goldFinialMat, 0, cy + 26.6, -2, 20.6, 0.55, 18.6);
  for (const lx of [-9.8, 9.8]) {
    castleBatch.box(royalBlueRoofMat, lx, cy + 8.6, 14.38, 2.1, 5.2, 0.16);
    castleBatch.box(goldFinialMat, lx, cy + 11.3, 14.42, 2.4, 0.35, 0.22);
  }

  // North Rear Keep Wall (z = -13, solid)
  castleBatch.box(castleWallMat, 0, cy + 9.5, -13, 28.6, 19, 2.8);
  // West & East Side Walls (x = ±13) with open 6.4m-wide side loggia archways!
  for (const sx of [-13, 13]) {
    castleBatch.box(castleWallMat, sx, cy + 7.5, -8.8, 2.6, 15, 9.6);
    castleBatch.box(castleWallMat, sx, cy + 7.5, 8.8, 2.6, 15, 9.6);
    castleBatch.box(castleWallMat, sx, cy + 12.2, 0, 2.6, 5.6, 8.4);
  }

  // Accurate 3D Collision WallBoxes for the Castle Keep (leaving South Entrance & East/West Loggias completely walkable!)
  // South-left & South-right piers
  walls.push(
    { minX: cx - 14.8, maxX: cx - 4.4, minZ: cz + 11.4, maxZ: cz + 14.6, minY: 0, maxY: 18 },
    { minX: cx + 4.4, maxX: cx + 14.8, minZ: cz + 11.4, maxZ: cz + 14.6, minY: 0, maxY: 18 },
    // North rear wall
    { minX: cx - 14.8, maxX: cx + 14.8, minZ: cz - 14.6, maxZ: cz - 11.4, minY: 0, maxY: 22 },
    // West north/south piers
    { minX: cx - 14.6, maxX: cx - 11.4, minZ: cz - 14.2, maxZ: cz - 3.6, minY: 0, maxY: 18 },
    { minX: cx - 14.6, maxX: cx - 11.4, minZ: cz + 3.6, maxZ: cz + 14.2, minY: 0, maxY: 18 },
    // East north/south piers
    { minX: cx + 11.4, maxX: cx + 14.6, minZ: cz - 14.2, maxZ: cz - 3.6, minY: 0, maxY: 18 },
    { minX: cx + 11.4, maxX: cx + 14.6, minZ: cz + 3.6, maxZ: cz + 14.2, minY: 0, maxY: 18 },
    // Bridge side balustrades
    { minX: cx - 7.6, maxX: cx - 6.4, minZ: cz + 29, maxZ: cz + 57, minY: 0, maxY: 4 },
    { minX: cx + 6.4, maxX: cx + 7.6, minZ: cz + 29, maxZ: cz + 57, minY: 0, maxY: 4 }
  );

  // Upper Tiered Bavarian Keep Setbacks & Multi-Tower Cluster reaching 60.0m!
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
    // Battlement corbel ring
    castleBatch.column(castleWallMat, tx, baseY + shaftH + 0.45, tz, radius * 2.22, 0.9);
    const spire = new T.Mesh(
      trackGeo(new T.ConeGeometry(radius * 1.18, spireH, 16)),
      royalBlueRoofMat
    );
    spire.position.set(tx, baseY + shaftH + 0.9 + spireH * 0.5, tz);
    spire.castShadow = true;
    castleGroup.add(spire);

    // 24K Gilded Chinese Peony / Lotus Finial Crown!
    const finialStem = new T.Mesh(
      trackGeo(new T.CylinderGeometry(0.08, 0.14, 2.2, 8)),
      goldFinialMat
    );
    finialStem.position.set(tx, baseY + shaftH + 0.9 + spireH + 1.0, tz);
    const peonyOrb = new T.Mesh(
      trackGeo(new T.SphereGeometry(Math.max(0.32, radius * 0.18), 12, 10)),
      goldFinialMat
    );
    peonyOrb.position.set(tx, baseY + shaftH + 0.9 + spireH + 2.1, tz);
    castleGroup.add(finialStem, peonyOrb);
  };

  // Grand 60m Sovereign Peony Main Tower + 10 Asymmetric Fairy-Tale Flanking Turrets!
  addCastleTurret(0, -4, cy + 33, 4.1, 11.5, 13.0); // Apex reaches 1.5 + 33 + 11.5 + 0.9 + 13.0 + 2.1 = 62.0m!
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

  // Walk-In Royal Rotunda Interior Masterpieces:
  // 1) Compass-Star Marble Floor Medallion
  const rotundaFloor = new T.Mesh(
    trackGeo(new T.CylinderGeometry(11.6, 11.6, 0.08, 32)),
    trackMat(stone('#f5ebe0', 0.32, 0.06))
  );
  rotundaFloor.position.set(0, cy + 0.04, 0);
  const goldCompassRing = new T.Mesh(
    trackGeo(new T.RingGeometry(4.2, 4.75, 32)),
    goldFinialMat
  );
  goldCompassRing.rotation.x = -Math.PI / 2;
  goldCompassRing.position.set(0, cy + 0.09, 0);
  castleGroup.add(rotundaFloor, goldCompassRing);

  // 2) Four Illuminated Four-Seasons Princess Mosaic Murals inside the Royal Rotunda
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

  // 3) Suspended Royal Crystal & Gold Chandelier + Illuminated Golden Storybook Centerpiece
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

  // Golden Storybook Plinth at (0, cy, -3.5)
  const bookPedestal = new T.Mesh(
    trackGeo(new T.CylinderGeometry(1.05, 1.35, 1.15, 16)),
    goldFinialMat
  );
  bookPedestal.position.set(0, cy + 0.58, -3.5);
  const openBook = new T.Mesh(
    trackGeo(new T.BoxGeometry(1.35, 0.18, 0.95)),
    warmCarnivalMat
  );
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

  // 3d. ★ NIGHTTIME CASTLE FIREWORKS ("奇梦之光幻影烟花秀" — 3D Multi-Shell Aerial Particle Bursts!) ★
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
      size: 2.6,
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

  // 3e. ★ TOMORROWLAND · TRON LIGHTCYCLE POWER RUN (明日世界 · 创极速光轮流光穹顶与高速光轮!) ★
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

  // Elevated Futuristic Tomorrowland Upper Plaza (y = 2.2m) + Sweeping Approach Ramp
  const tronBatch = new Batch();
  tronBatch.box(tronFloorMat, -8, 1.1, 0, 84, 2.2, 66);
  // Approach ramp on West side (local x = -72 .. -50 -> world x = 776 .. 798)
  for (let s = 0; s < 11; s++) {
    const rx = -71 + s * 2.0;
    const rh = ((s + 1) / 11) * 2.2;
    tronBatch.box(tronFloorMat, rx, rh * 0.5, 0, 2.2, rh, 20);
  }

  // Parametric Undulating Semi-Transparent TRON Wave Canopy (length 92m along X, width 44m along Z)
  const segU = 42;
  const segV = 18;
  const canopyVerts: number[] = [];
  const canopyUvs: number[] = [];
  const canopyIndices: number[] = [];

  const evalCanopy = (u: number, v: number): [number, number, number] => {
    // u ∈ [0, 1] along spine x ∈ [-44, +48], v ∈ [-1, 1] across arch span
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
  const canopyMesh = new T.Mesh(canopyGeo, tronCanopyMat);
  tronGroup.add(canopyMesh);

  // Curved White Steel Structural Arch Ribs supporting the TRON Canopy
  for (let rIdx = 0; rIdx <= 12; rIdx++) {
    const u = rIdx / 12;
    for (let iv = 0; iv < 10; iv++) {
      const v0 = (iv / 10) * 2 - 1;
      const v1 = ((iv + 1) / 10) * 2 - 1;
      const p0 = new T.Vector3(...evalCanopy(u, v0));
      const p1 = new T.Vector3(...evalCanopy(u, v1));
      tronBatch.beam(tronRibMat, p0, p1, 0.42);
    }
    // Outer anchor struts down to the 2.2m terrace
    for (const side of [-1, 1]) {
      const edge = new T.Vector3(...evalCanopy(u, side));
      const foot = new T.Vector3(edge.x, 2.2, edge.z + side * 1.8);
      tronBatch.beam(tronRibMat, foot, edge, 0.48);
    }
  }
  tronBatch.finish(tronGroup, true);

  // Elevated Banked Launch Coaster Track + 3 High-Speed Streaking Neon Lightcycles!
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
  const coasterTrack = new T.Mesh(
    trackGeo(new T.TubeGeometry(trackCurve, 96, 0.36, 8, true)),
    darkSteelMat
  );
  const coasterNeonRail = new T.Mesh(
    trackGeo(new T.TubeGeometry(trackCurve, 96, 0.14, 6, true)),
    neonCyanMat
  );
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

      // 1. Oriental Pearl Sightseeing Elevator, Sphere Neon & 468m Aviation Strobe
      const elevPhase = (Math.sin(elapsed * 0.32) + 1) * 0.5;
      elevatorCab.position.y = 4 + elevPhase * 255;
      pearlSphereMat.emissiveIntensity = 0.18 + glow * 0.92;
      neonMagentaMat.emissiveIntensity = 0.55 + glow * 1.65;
      neonCyanMat.emissiveIntensity = 0.55 + glow * 1.65;
      aviationBeacon.visible = Math.sin(elapsed * 5.2) > -0.15;

      // 2. Lujiazui Trio Night Curtain Walls
      shTowerMat.emissiveIntensity = 0.12 + glow * 0.95;
      swfcMat.emissiveIntensity = 0.12 + glow * 0.9;
      jinmaoMat.emissiveIntensity = 0.14 + glow * 1.05;

      // 3. Fantasia Carousel Rotation & Gentle Horse Bobbing
      carouselSpinner.rotation.y = elapsed * 0.42;
      for (const h of carouselHorses) {
        h.mesh.position.y = 1.85 + Math.sin(elapsed * 2.3 + h.phase) * 0.38;
      }
      warmCarnivalMat.emissiveIntensity = 0.45 + glow * 1.4;

      // 4. Enchanted Storybook Castle Projection Uplighting & 3D Fireworks Spectacular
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
            // Smooth air-drag burst + gravity droop
            const burstT = Math.min(2.4, localT);
            const drag = 1 - Math.exp(-burstT * 1.7);
            const px = cx0 + dir.x * drag * 1.35;
            const py = cy0 + dir.y * drag * 1.35 - 3.6 * burstT * burstT;
            const pz = cz0 + dir.z * drag * 1.35;
            posAttr.setXYZ(idx, px, py, pz);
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

      // 5. TRON Lightcycle Power Run Canopy Energy Pulse & Racing Lightcycles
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
