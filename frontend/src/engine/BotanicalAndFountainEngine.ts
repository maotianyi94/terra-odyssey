import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SeasonId } from '../types';

/**
 * High-resolution 512x512 alpha-cutout botanical leaf-spray & pine-needle cluster textures
 * Eliminates sphere/cone "lollipop" trees completely: renders hundreds of veined leaves with dappled shadows.
 */
const cachedLeafTextures: Partial<Record<string, THREE.CanvasTexture>> = {};

function createBotanicalLeafSprayTexture(
  season: SeasonId,
  isPine: boolean,
  isSakuraBiome: boolean
): THREE.CanvasTexture {
  const key = `${season}_${isPine ? 'pine' : 'broad'}_${isSakuraBiome ? 'sakura' : 'std'}`;
  if (cachedLeafTextures[key]) return cachedLeafTextures[key]!;

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Deterministic pseudo-random helper for crisp botanical arrangement
  let seed = 1337 + key.length * 97;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // 1. Woody central twig & sub-petioles
  ctx.strokeStyle = season === 'winter' && !isPine ? '#6d5c50' : '#4a3525';
  ctx.lineCap = 'round';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(256, 496);
  ctx.quadraticCurveTo(250, 310, 258, 72);
  ctx.stroke();

  const subBranches: Array<[number, number, number, number]> = [
    [254, 420, 130, 310],
    [255, 405, 382, 296],
    [253, 330, 108, 205],
    [255, 315, 404, 196],
    [256, 235, 148, 120],
    [257, 225, 366, 114],
    [257, 150, 200, 58],
    [258, 145, 315, 56],
  ];
  ctx.lineWidth = 3.5;
  for (const [x0, y0, x1, y1] of subBranches) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) * 0.5, y0 - 22, x1, y1);
    ctx.stroke();
  }

  if (isPine) {
    // Realistic needle fascicles radiating along spruce/pine boughs
    const palettes =
      season === 'winter'
        ? ['#234933', '#2e5c41', '#407356', '#dce8f2', '#f4f9fd']
        : ['#1e4629', '#2b5d34', '#39733f', '#4a884c'];

    for (let i = 0; i < 420; i++) {
      const br = subBranches[i % subBranches.length];
      const t = rand();
      const bx = br[0] + (br[2] - br[0]) * t + (rand() - 0.5) * 28;
      const by = br[1] + (br[3] - br[1]) * t + (rand() - 0.5) * 28;
      const ang = Math.atan2(br[3] - br[1], br[2] - br[0]) + (rand() - 0.5) * 1.65;
      const len = 26 + rand() * 34;

      ctx.strokeStyle = palettes[Math.floor(rand() * palettes.length)];
      ctx.lineWidth = 2.4 + rand() * 1.4;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(ang) * len, by + Math.sin(ang) * len);
      ctx.stroke();
    }
  } else {
    // Broadleaf / Cherry Blossom / Autumn Maple-Chestnut botanical leaves with midrib veins!
    let palette: string[];
    if (season === 'spring' && isSakuraBiome) {
      palette = ['#f9a8c0', '#fbcfe8', '#f472b6', '#fde2ec', '#74a857'];
    } else if (season === 'spring') {
      palette = ['#4d9244', '#65b354', '#7bc965', '#3d7a38', '#8fd674'];
    } else if (season === 'summer') {
      palette = ['#275c2a', '#347436', '#438b41', '#569f4e', '#1f4b23'];
    } else if (season === 'autumn') {
      palette = ['#b83b1d', '#d95f18', '#e68a1e', '#c93022', '#e9b035', '#7c3f1c'];
    } else {
      // Winter frosted foliage & snow-dusted leaves
      palette = ['#6c7d75', '#8ca098', '#cfdce4', '#e8f1f7', '#53645c'];
    }

    // Draw 135 individual veined botanical leaves from inner shaded layer to outer sunlit layer
    for (let i = 0; i < 135; i++) {
      const br = subBranches[i % subBranches.length];
      const t = 0.12 + rand() * 0.92;
      const lx = br[0] + (br[2] - br[0]) * t + (rand() - 0.5) * 58;
      const ly = br[1] + (br[3] - br[1]) * t + (rand() - 0.5) * 54;
      const ang = Math.atan2(br[3] - br[1], br[2] - br[0]) + (rand() - 0.5) * 1.7;
      const leafLen = 30 + rand() * 26;
      const leafWid = leafLen * (0.44 + rand() * 0.16);

      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang);

      const baseCol = palette[Math.floor(rand() * palette.length)];
      ctx.fillStyle = baseCol;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(leafLen * 0.3, -leafWid, leafLen * 0.78, -leafWid * 0.8, leafLen, 0);
      ctx.bezierCurveTo(leafLen * 0.78, leafWid * 0.8, leafLen * 0.3, leafWid, 0, 0);
      ctx.fill();

      // Subtle darker edge & lighter midrib vein for natural 3D leaf relief
      ctx.strokeStyle = 'rgba(20, 30, 15, 0.24)';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(2, 0);
      ctx.lineTo(leafLen * 0.82, 0);
      ctx.stroke();

      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedLeafTextures[key] = tex;
  return tex;
}

export interface RealisticTreeHandle {
  group: THREE.Group;
  canopyGroup: THREE.Group;
  isPine: boolean;
  isSakuraBiome: boolean;
  foliageMat: THREE.MeshStandardMaterial;
  phaseOffset: number;
}

/**
 * Builds a realistic multi-limbed 3D botanical tree with root flare, forked bark branches,
 * outward-normal shaded alpha-cutout leaf sprays, shadow casting, and wind sway.
 */
export function buildRealisticBotanicalTree(
  x: number,
  y: number,
  z: number,
  scale: number,
  isPine: boolean,
  isSakuraBiome: boolean,
  initialSeason: SeasonId,
  barkNormalMap: THREE.Texture | null
): RealisticTreeHandle {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  let seed = Math.abs(Math.round(x * 73 + z * 139)) + 17;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const barkMat = new THREE.MeshStandardMaterial({
    color: isPine ? '#453224' : '#533e2e',
    normalMap: barkNormalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.92,
    metalness: 0.02,
  });

  const woodParts: THREE.BufferGeometry[] = [];
  const addLimbSegment = (
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    r0: number,
    r1: number,
    radialSegs = 9
  ) => {
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    if (len < 0.02) return;
    const cyl = new THREE.CylinderGeometry(r1, r0, len, radialSegs, 1);
    const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.clone().normalize()
    );
    const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1));
    cyl.applyMatrix4(m);
    woodParts.push(cyl);
  };

  const branchTips: THREE.Vector3[] = [];

  if (isPine) {
    // Tall tapered conifer trunk with whorled horizontal boughs
    const topY = 4.9 * scale;
    addLimbSegment(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, topY, 0),
      0.22 * scale,
      0.04 * scale,
      10
    );
    for (let tier = 0; tier < 6; tier++) {
      const ty = (1.15 + tier * 0.62) * scale;
      const tierRad = (1.55 - tier * 0.21) * scale;
      const boughs = 5;
      for (let b = 0; b < boughs; b++) {
        const ang = (b / boughs) * Math.PI * 2 + tier * 0.65;
        const p0 = new THREE.Vector3(0, ty, 0);
        const p1 = new THREE.Vector3(
          Math.cos(ang) * tierRad,
          ty - 0.16 * scale,
          Math.sin(ang) * tierRad
        );
        addLimbSegment(p0, p1, 0.055 * scale, 0.018 * scale, 6);
        branchTips.push(p1);
        branchTips.push(new THREE.Vector3().lerpVectors(p0, p1, 0.58));
      }
    }
    branchTips.push(new THREE.Vector3(0, topY, 0));
  } else {
    // Natural flared trunk splitting into primary & secondary limbs
    const trunkMid = new THREE.Vector3(
      (rand() - 0.5) * 0.14 * scale,
      1.15 * scale,
      (rand() - 0.5) * 0.14 * scale
    );
    const trunkFork = new THREE.Vector3(
      trunkMid.x * 1.3,
      2.05 * scale,
      trunkMid.z * 1.3
    );

    // Flared root collar + main trunk
    addLimbSegment(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.35 * scale, 0), 0.29 * scale, 0.21 * scale, 10);
    addLimbSegment(new THREE.Vector3(0, 0.32 * scale, 0), trunkMid, 0.21 * scale, 0.17 * scale, 10);
    addLimbSegment(trunkMid, trunkFork, 0.17 * scale, 0.135 * scale, 9);

    const nPrimary = 5;
    for (let i = 0; i < nPrimary; i++) {
      const az = (i / nPrimary) * Math.PI * 2 + (rand() - 0.5) * 0.45;
      const spread = (1.05 + rand() * 0.45) * scale;
      const limbEnd = new THREE.Vector3(
        trunkFork.x + Math.cos(az) * spread,
        (2.85 + rand() * 0.55) * scale,
        trunkFork.z + Math.sin(az) * spread
      );
      addLimbSegment(trunkFork, limbEnd, 0.11 * scale, 0.055 * scale, 8);
      // Add inner & mid-bough foliage anchors so canopy interior is lush and full (zero bare Y-fork!)
      branchTips.push(new THREE.Vector3().lerpVectors(trunkFork, limbEnd, 0.45));
      branchTips.push(new THREE.Vector3().lerpVectors(trunkFork, limbEnd, 0.75));
      branchTips.push(limbEnd);

      // 2 secondary twigs per primary limb
      for (let sub = -1; sub <= 1; sub += 2) {
        const subAz = az + sub * (0.48 + rand() * 0.25);
        const twigLen = (0.72 + rand() * 0.35) * scale;
        const twigEnd = new THREE.Vector3(
          limbEnd.x + Math.cos(subAz) * twigLen,
          limbEnd.y + (0.42 + rand() * 0.38) * scale,
          limbEnd.z + Math.sin(subAz) * twigLen
        );
        addLimbSegment(limbEnd, twigEnd, 0.05 * scale, 0.022 * scale, 6);
        branchTips.push(twigEnd);
      }
    }
    // Crown apex & central core foliage anchors
    const crownTop = new THREE.Vector3(0, 3.65 * scale, 0);
    addLimbSegment(trunkFork, crownTop, 0.085 * scale, 0.03 * scale, 7);
    branchTips.push(new THREE.Vector3(0, 2.55 * scale, 0));
    branchTips.push(new THREE.Vector3(0, 3.1 * scale, 0));
    branchTips.push(crownTop);
  }

  const mergedWood = mergeGeometries(woodParts, false);
  woodParts.forEach((g) => g.dispose());
  if (mergedWood) {
    const trunkMesh = new THREE.Mesh(mergedWood, barkMat);
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;
    group.add(trunkMesh);
  }

  // Build crossed botanical leaf-spray cards around all branch tips with spherical crown normals!
  const canopyCenter = new THREE.Vector3(0, (isPine ? 2.7 : 2.85) * scale, 0);
  const sprayParts: THREE.BufferGeometry[] = [];
  const cardSize = (isPine ? 1.25 : 1.62) * scale;

  for (let i = 0; i < branchTips.length; i++) {
    const tip = branchTips[i];
    const cardsPerTip = isPine ? 3 : 4;
    for (let c = 0; c < cardsPerTip; c++) {
      const plane = new THREE.PlaneGeometry(cardSize, cardSize, 2, 2);
      // Slight natural leaf-spray curvature
      const pAttr = plane.attributes.position;
      for (let v = 0; v < pAttr.count; v++) {
        const px = pAttr.getX(v);
        const py = pAttr.getY(v);
        pAttr.setZ(v, -(px * px + py * py) * 0.16);
      }

      const rotY = (c / cardsPerTip) * Math.PI + rand() * 0.8;
      const rotX = isPine ? 0.55 + (rand() - 0.5) * 0.3 : (rand() - 0.5) * 0.85;
      const rotZ = (rand() - 0.5) * 0.5;
      const euler = new THREE.Euler(rotX, rotY, rotZ);
      const offset = new THREE.Vector3(
        (rand() - 0.5) * 0.28 * scale,
        (rand() - 0.35) * 0.24 * scale,
        (rand() - 0.5) * 0.28 * scale
      );
      const pos = tip.clone().add(offset);
      const mat4 = new THREE.Matrix4().compose(
        pos,
        new THREE.Quaternion().setFromEuler(euler),
        new THREE.Vector3(1, 1, 1)
      );
      plane.applyMatrix4(mat4);

      // Override vertex normals to point radially outward from canopy crown center -> smooth volumetric sun lighting!
      const vPos = plane.attributes.position;
      const vNor = plane.attributes.normal;
      const tmp = new THREE.Vector3();
      for (let v = 0; v < vPos.count; v++) {
        tmp
          .set(vPos.getX(v), vPos.getY(v), vPos.getZ(v))
          .sub(canopyCenter)
          .normalize();
        // Bias slightly upward so sky hemisphere light illuminates upper crown naturally
        tmp.y = Math.max(0.15, tmp.y + 0.25);
        tmp.normalize();
        vNor.setXYZ(v, tmp.x, tmp.y, tmp.z);
      }
      sprayParts.push(plane);
    }
  }

  const foliageMat = new THREE.MeshStandardMaterial({
    map: createBotanicalLeafSprayTexture(initialSeason, isPine, isSakuraBiome),
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 0.76,
    metalness: 0.02,
  });

  const canopyGroup = new THREE.Group();
  canopyGroup.position.set(0, 2.2 * scale, 0);
  const mergedSprays = mergeGeometries(sprayParts, false);
  sprayParts.forEach((g) => g.dispose());
  if (mergedSprays) {
    // Translate geometry relative to canopyGroup pivot for gentle wind sway
    mergedSprays.translate(0, -2.2 * scale, 0);
    const canopyMesh = new THREE.Mesh(mergedSprays, foliageMat);
    canopyMesh.castShadow = true;
    canopyMesh.receiveShadow = true;
    canopyGroup.add(canopyMesh);
  }
  group.add(canopyGroup);

  return {
    group,
    canopyGroup,
    isPine,
    isSakuraBiome,
    foliageMat,
    phaseOffset: rand() * Math.PI * 2,
  };
}

export function updateTreeSeason(tree: RealisticTreeHandle, season: SeasonId): void {
  tree.foliageMat.map = createBotanicalLeafSprayTexture(
    season,
    tree.isPine,
    tree.isSakuraBiome
  );
  tree.foliageMat.needsUpdate = true;
}

/**
 * Realistic Physics-Based Parabolic Droplet & Mist Fountain System
 * Replaces static cones with Newtonian gravity water arcs, glistening mist sprites,
 * bronze nozzle heads, stone curbing, normal-mapped water ripples, and expanding splash rings.
 */
let cachedDropletSprite: THREE.CanvasTexture | null = null;
function getWaterDropletSprite(): THREE.CanvasTexture {
  if (cachedDropletSprite) return cachedDropletSprite;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(28, 26, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  g.addColorStop(0.35, 'rgba(218, 244, 255, 0.78)');
  g.addColorStop(0.72, 'rgba(165, 224, 252, 0.26)');
  g.addColorStop(1, 'rgba(165, 224, 252, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  cachedDropletSprite = new THREE.CanvasTexture(c);
  return cachedDropletSprite;
}

let cachedRippleTex: THREE.CanvasTexture | null = null;
function getSplashRippleTexture(): THREE.CanvasTexture {
  if (cachedRippleTex) return cachedRippleTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  for (const [r, alpha, lw] of [
    [54, 0.55, 3.5],
    [36, 0.35, 2.5],
    [18, 0.25, 2.0],
  ]) {
    ctx.strokeStyle = `rgba(230, 248, 255, ${alpha})`;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(64, 64, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  cachedRippleTex = new THREE.CanvasTexture(c);
  return cachedRippleTex;
}

export interface FountainNozzleSpec {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spread: number;
}

interface DropletParticle {
  nozzleIdx: number;
  age: number;
  life: number;
  x0: number;
  y0: number;
  z0: number;
  vx: number;
  vy: number;
  vz: number;
}

export class RealisticFountainManager {
  public group = new THREE.Group();
  private nozzles: FountainNozzleSpec[] = [];
  private droplets: DropletParticle[] = [];
  private positions: Float32Array = new Float32Array(0);
  private pointsGeo: THREE.BufferGeometry | null = null;
  private waterMats: THREE.MeshPhysicalMaterial[] = [];
  private rippleRings: Array<{ mesh: THREE.Mesh; phase: number; baseX: number; baseZ: number }> = [];
  private waterNormalTex: THREE.Texture;

  constructor() {
    this.waterNormalTex = new THREE.TextureLoader().load('./textures/waternormals.jpg');
    this.waterNormalTex.wrapS = this.waterNormalTex.wrapT = THREE.RepeatWrapping;
    this.waterNormalTex.repeat.set(4, 4);
  }

  /**
   * Adds a carved stone rectangular reflecting basin with raised granite coping curbs & animated normal-mapped water.
   */
  public addRectangularStoneBasin(
    cx: number,
    yBase: number,
    cz: number,
    width: number,
    depth: number,
    stoneMat: THREE.Material
  ): void {
    const rimH = 0.42;
    const rimT = 0.46;

    // 4 Carved Stone Curbing Walls
    const nRim = new THREE.Mesh(new THREE.BoxGeometry(width, rimH, rimT), stoneMat);
    nRim.position.set(cx, yBase + rimH * 0.5, cz - depth * 0.5 + rimT * 0.5);
    const sRim = new THREE.Mesh(new THREE.BoxGeometry(width, rimH, rimT), stoneMat);
    sRim.position.set(cx, yBase + rimH * 0.5, cz + depth * 0.5 - rimT * 0.5);
    const wRim = new THREE.Mesh(new THREE.BoxGeometry(rimT, rimH, depth - rimT * 2), stoneMat);
    wRim.position.set(cx - width * 0.5 + rimT * 0.5, yBase + rimH * 0.5, cz);
    const eRim = new THREE.Mesh(new THREE.BoxGeometry(rimT, rimH, depth - rimT * 2), stoneMat);
    eRim.position.set(cx + width * 0.5 - rimT * 0.5, yBase + rimH * 0.5, cz);

    [nRim, sRim, wRim, eRim].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
      this.group.add(m);
    });

    // Dark Granite Basin Floor
    const basinFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(width - rimT * 1.6, depth - rimT * 1.6),
      new THREE.MeshStandardMaterial({ color: '#0c2233', roughness: 0.6 })
    );
    basinFloor.rotation.x = -Math.PI / 2;
    basinFloor.position.set(cx, yBase + 0.08, cz);
    this.group.add(basinFloor);

    // Animated Normal-Mapped Reflective Water Sheet
    const wMat = new THREE.MeshPhysicalMaterial({
      color: '#144b6b',
      normalMap: this.waterNormalTex,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.05,
      metalness: 0.15,
      reflectivity: 0.95,
      clearcoat: 1.0,
      clearcoatNormalMap: this.waterNormalTex,
      transparent: true,
      opacity: 0.88,
    });
    this.waterMats.push(wMat);

    const waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width - rimT * 1.6, depth - rimT * 1.6),
      wMat
    );
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(cx, yBase + 0.31, cz);
    waterMesh.receiveShadow = true;
    this.group.add(waterMesh);
  }

  /**
   * Adds a carved circular marble fountain basin with animated normal-mapped water.
   */
  public addCircularStoneBasin(
    cx: number,
    yBase: number,
    cz: number,
    radius: number,
    stoneMat: THREE.Material
  ): void {
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.28, 14, 40),
      stoneMat
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(cx, yBase + 0.3, cz);
    rim.castShadow = true;
    rim.receiveShadow = true;
    this.group.add(rim);

    const floorDisk = new THREE.Mesh(
      new THREE.CircleGeometry(radius - 0.15, 36),
      new THREE.MeshStandardMaterial({ color: '#0e2d42', roughness: 0.65 })
    );
    floorDisk.rotation.x = -Math.PI / 2;
    floorDisk.position.set(cx, yBase + 0.08, cz);
    this.group.add(floorDisk);

    const wMat = new THREE.MeshPhysicalMaterial({
      color: '#17577a',
      normalMap: this.waterNormalTex,
      normalScale: new THREE.Vector2(0.48, 0.48),
      roughness: 0.05,
      metalness: 0.14,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.88,
    });
    this.waterMats.push(wMat);

    const waterDisk = new THREE.Mesh(new THREE.CircleGeometry(radius - 0.12, 36), wMat);
    waterDisk.rotation.x = -Math.PI / 2;
    waterDisk.position.set(cx, yBase + 0.34, cz);
    this.group.add(waterDisk);
  }

  public addNozzle(spec: FountainNozzleSpec): void {
    this.nozzles.push(spec);

    // Sculpted bronze nozzle head at water surface
    const nozzleHead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.11, 0.22, 10),
      new THREE.MeshStandardMaterial({ color: '#5c4b37', metalness: 0.82, roughness: 0.28 })
    );
    nozzleHead.position.set(spec.x, spec.y - 0.04, spec.z);
    this.group.add(nozzleHead);

    // Expanding splash ripple ring where the parabolic jet lands!
    const g = 9.4;
    const tFlight = (spec.vy + Math.sqrt(spec.vy * spec.vy + 2 * g * 0.05)) / g;
    const splashX = spec.x + spec.vx * tFlight;
    const splashZ = spec.z + spec.vz * tFlight;

    for (let r = 0; r < 2; r++) {
      const ripple = new THREE.Mesh(
        new THREE.PlaneGeometry(1.15, 1.15),
        new THREE.MeshBasicMaterial({
          map: getSplashRippleTexture(),
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        })
      );
      ripple.rotation.x = -Math.PI / 2;
      ripple.position.set(splashX, spec.y + 0.02, splashZ);
      this.group.add(ripple);
      this.rippleRings.push({
        mesh: ripple,
        phase: (this.nozzles.length * 0.37 + r * 0.5) % 1,
        baseX: splashX,
        baseZ: splashZ,
      });
    }
  }

  public finalize(): void {
    if (this.nozzles.length === 0) return;
    const dropletsPerNozzle = 56;
    const total = this.nozzles.length * dropletsPerNozzle;
    this.positions = new Float32Array(total * 3);
    this.droplets = [];

    for (let n = 0; n < this.nozzles.length; n++) {
      const nz = this.nozzles[n];
      for (let i = 0; i < dropletsPerNozzle; i++) {
        const p: DropletParticle = {
          nozzleIdx: n,
          age: (i / dropletsPerNozzle) * 1.15,
          life: 0.95 + Math.random() * 0.35,
          x0: nz.x,
          y0: nz.y,
          z0: nz.z,
          vx: 0,
          vy: 0,
          vz: 0,
        };
        this.respawnDroplet(p, p.age);
        this.droplets.push(p);
      }
    }

    this.pointsGeo = new THREE.BufferGeometry();
    this.pointsGeo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));

    const pointsMat = new THREE.PointsMaterial({
      size: 0.24,
      map: getWaterDropletSprite(),
      color: '#eef9ff',
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    const pts = new THREE.Points(this.pointsGeo, pointsMat);
    pts.frustumCulled = false;
    this.group.add(pts);
  }

  private respawnDroplet(p: DropletParticle, initialAge = 0): void {
    const nz = this.nozzles[p.nozzleIdx];
    p.age = initialAge;
    p.x0 = nz.x + (Math.random() - 0.5) * 0.06;
    p.y0 = nz.y;
    p.z0 = nz.z + (Math.random() - 0.5) * 0.06;
    p.vx = nz.vx + (Math.random() - 0.5) * nz.spread;
    p.vy = nz.vy * (0.9 + Math.random() * 0.2);
    p.vz = nz.vz + (Math.random() - 0.5) * nz.spread;
    const g = 9.4;
    p.life = Math.max(0.45, (2 * p.vy) / g + 0.05);
  }

  public update(dt: number, elapsed: number): void {
    // Animate scrolling water ripples inside fountain basins
    this.waterNormalTex.offset.x = (elapsed * 0.045) % 1;
    this.waterNormalTex.offset.y = (elapsed * 0.032) % 1;

    // Animate expanding concentric splash rings
    for (let i = 0; i < this.rippleRings.length; i++) {
      const rr = this.rippleRings[i];
      const t = (elapsed * 0.95 + rr.phase) % 1;
      const sc = 0.35 + t * 1.35;
      rr.mesh.scale.set(sc, sc, 1);
      (rr.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.55;
    }

    if (!this.pointsGeo || this.droplets.length === 0) return;

    const g = 9.4;
    for (let i = 0; i < this.droplets.length; i++) {
      const p = this.droplets[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.respawnDroplet(p, 0);
      }
      const t = p.age;
      const x = p.x0 + p.vx * t;
      const y = Math.max(p.y0 - 0.05, p.y0 + p.vy * t - 0.5 * g * t * t);
      const z = p.z0 + p.vz * t;
      this.positions[i * 3] = x;
      this.positions[i * 3 + 1] = y;
      this.positions[i * 3 + 2] = z;
    }
    this.pointsGeo.attributes.position.needsUpdate = true;
  }

  public dispose(): void {
    this.waterNormalTex.dispose();
    this.waterMats.forEach((m) => m.dispose());
    if (this.pointsGeo) this.pointsGeo.dispose();
  }
}
