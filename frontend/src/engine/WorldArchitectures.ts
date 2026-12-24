import * as THREE from 'three';
import { disposeObjectTree } from './disposeUtils';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ArtworkDetail, DestinationConfig, SeasonId } from '../types';
import {
  createClassicalFacadeTexture,
  fbm2,
} from './proceduralTextures';
import { RealWorldGisLayer, buildRealWorldGisLayer } from './RealWorldGisLoader';
import {
  RealisticFountainManager,
  RealisticTreeHandle,
  buildRealisticBotanicalTree,
  updateTreeSeason,
} from './BotanicalAndFountainEngine';
import {
  FloorDeck3D,
  LouvreFloorTag,
  WallBox3D,
  buildParis,
} from './LouvreAuthenticReplica';
import { buildShanghaiMetropolis, getShanghaiGroundHeight } from './ShanghaiMetropolis';
import { mountReal3DSculpture } from './LouvreMasterpieceCollection';

export interface WallBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

export interface IndoorZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  ceilingY: number;
}

export interface WorldSeat {
  id: string;
  x: number;
  y: number;
  z: number;
  seatHeight: number;
  heading: number;
  standX: number;
  standZ: number;
  label: string;
}

export interface BuiltWorldBiome {
  ensureExteriorLandmarks?: () => void;
  readonly nearbyPainting?: import('../types').CulturalHotspot;
  root: THREE.Group;
  setSkyReflection?: (sky: THREE.Texture, offset: number, cloud: number, rain: number) => void;
  visit?: (x: number, y: number, z: number, economy?: boolean) => void;
  waterDistance?: (x:number,z:number)=>number;
  findNearestSeat?: (x: number, y: number, z: number, maxDist?: number) => WorldSeat | null;
  notifyPedestrians?: (x: number, z: number, radius?: number) => void;
  pushOutOfPeople?: (x: number, z: number, y: number, r?: number) => { x: number; z: number };
  getGroundHeight: (x: number, z: number, currentY?: number) => number;
  getFloorTag: (x: number, z: number, currentY?: number) => LouvreFloorTag;
  resolveMovement: (
    prevX: number,
    prevZ: number,
    nextX: number,
    nextZ: number,
    radius?: number,
    currentY?: number
  ) => { x: number; z: number };
  getIndoorCeiling: (x: number, z: number, currentY?: number) => number | null;
  clipCameraRay: (focus: THREE.Vector3, desiredCam: THREE.Vector3) => THREE.Vector3;
  applySeason: (season: SeasonId) => void;
  updateDynamic: (
    dt: number,
    elapsed: number,
    nightFactor: number,
    twilightFactor: number,
    raining?: boolean
  ) => void;
  dispose: () => void;
}

const texLoader = new THREE.TextureLoader();
const gltfLoader = new GLTFLoader();

let cachedBirdAsset: Promise<{ scene: THREE.Group; clip: THREE.AnimationClip | null }> | null =
  null;
function loadSoaringBird(): Promise<{ scene: THREE.Group; clip: THREE.AnimationClip | null }> {
  if (cachedBirdAsset) return cachedBirdAsset;
  cachedBirdAsset = gltfLoader
    .loadAsync('./models/Flamingo.glb')
    .then((g) => ({ scene: g.scene, clip: g.animations[0] || null }));
  return cachedBirdAsset;
}

function createWayfindingSignTexture(
  lines: Array<{ title: string; sub: string; accent?: string }>
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#141923';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, 496, 176);

  lines.forEach((ln, idx) => {
    const yBase = 48 + idx * 54;
    ctx.fillStyle = ln.accent || '#f3cf7a';
    ctx.font = '700 22px "PingFang SC", "Helvetica Neue", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ln.title, 256, yBase);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 15px "PingFang SC", "Helvetica Neue", sans-serif';
    ctx.fillText(ln.sub, 256, yBase + 22);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function computeBiomeGroundHeight(
  biome: DestinationConfig['biomeType'],
  x: number,
  z: number
): number {
  if(biome==='parisian_plaza') return 0;
  if(biome==='shanghai_metropolis') return getShanghaiGroundHeight(x, z);
  if (biome === 'royal_garden') {
    // Hall of Mirrors interior parquet slab & Upper Palace Terrace
    if (Math.abs(x) <= 25.5 && z >= -23.8 && z <= -8.2) return 1.14;
    if (z < -4) return 1.1;
    if (z < 2) return ((2 - z) / 6) * 1.1;
    if (z > 36 && Math.abs(x) < 10) return -0.2;
    if (z > 36) return Math.max(-2.2, -(z - 36) * 0.35);
    return 0;
  }

  if (biome === 'aegean_cliff') {
    if (z > 28 && Math.abs(x) < 8) return -0.15;
    if (z > 24) return Math.max(-2.2, 1.4 - (z - 24) * 0.45);
    const terrace = Math.max(0, (18 - z) * 0.22) + Math.sin(x * 0.09) * 0.22;
    return Math.min(5.6, 1.4 + terrace);
  }

  if (biome === 'arctic_fjord') {
    if (Math.abs(x) < 3.6 && z >= 18 && z <= 32) return 0.15;
    if (z > 21) return Math.max(-2.2, -(z - 21) * 0.36);
    const ridge =
      Math.max(0, (-z - 10) * 0.32) + fbm2(x * 0.06 + 10, z * 0.06 + 10, 3) * 1.3 - 0.45;
    return Math.max(0.05, ridge);
  }

  if (biome === 'fuji_lake') {
    if (Math.abs(x - 8) < 3.5 && z >= 18 && z <= 27) return -0.1;
    if (z > 22) return Math.max(-2.2, -(z - 22) * 0.34);
    const hill = x < -6 && z < 14 ? Math.min(2.4, (-6 - x) * 0.16 + (14 - z) * 0.08) : 0;
    return hill + (fbm2(x * 0.07, z * 0.07, 2) - 0.5) * 0.25;
  }

  if (biome === 'desert_oasis') {
    if (z > 37) return Math.max(-2.2, -(z - 37) * 0.32);
    const dune =
      Math.sin(x * 0.075 + 0.5) * Math.cos(z * 0.07) * 0.72 +
      (fbm2(x * 0.05, z * 0.05, 3) - 0.5) * 0.85;
    const centerFlat = Math.min(1, Math.hypot(x, z - 12) / 18);
    return Math.max(0, dune * centerFlat);
  }

  if (Math.abs(x) < 4 && z >= 20 && z <= 31) return 0.15;
  if (z > 23) return Math.max(-2.2, -(z - 23) * 0.32);
  const h =
    (fbm2(x * 0.05 + 3.1, z * 0.05 + 8.7, 3) - 0.42) * 2.4 + Math.max(0, (-z - 6) * 0.22);
  return Math.max(0.05, h);
}

export function buildWorldBiome(dest: DestinationConfig): BuiltWorldBiome {
  if(dest.biomeType==='parisian_plaza') return buildParis();
  if(dest.biomeType==='shanghai_metropolis') return buildShanghaiMetropolis(dest);
  const root = new THREE.Group();
  const biome = dest.biomeType;

  const colliders: WallBox3D[] = [];
  const slabBoxes: WallBox3D[] = [];
  const indoorZones: IndoorZone[] = [];
  const floorDecks: FloorDeck3D[] = [];

  const addWall3D = (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    minY = -20,
    maxY = 40
  ) => {
    colliders.push({
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minZ: Math.min(minZ, maxZ),
      maxZ: Math.max(minZ, maxZ),
      minY: Math.min(minY, maxY),
      maxY: Math.max(minY, maxY),
    });
  };

  const addSlabBox3D = (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    minY: number,
    maxY: number
  ) => {
    slabBoxes.push({
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minZ: Math.min(minZ, maxZ),
      maxZ: Math.max(minZ, maxZ),
      minY: Math.min(minY, maxY),
      maxY: Math.max(minY, maxY),
    });
  };

  const addCollider = (minX: number, maxX: number, minZ: number, maxZ: number) => {
    addWall3D(minX, maxX, minZ, maxZ, -20, 40);
  };

  const addFloorDeck = (deck: FloorDeck3D) => {
    floorDecks.push(deck);
  };

  const addIndoorZone = (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    ceilingY: number
  ) => {
    indoorZones.push({ minX, maxX, minZ, maxZ, ceilingY });
  };

  const foliageMeshes: THREE.Mesh[] = [];
  const botanicalTrees: RealisticTreeHandle[] = [];
  const fountainMgr = new RealisticFountainManager();
  root.add(fountainMgr.group);

  const groundMatList: Array<{ mat: THREE.MeshStandardMaterial; baseColor: THREE.Color }> = [];
  const nightEmissives: Array<{
    mat: THREE.MeshStandardMaterial;
    color: THREE.Color;
    maxIntensity: number;
  }> = [];
  const nightLights: Array<{ light: THREE.PointLight; maxIntensity: number }> = [];
  let windmillSails: THREE.Group | null = null;
  let campfireFlame: THREE.Object3D | null = null;
  const waterBoats: Array<{
    mesh: THREE.Object3D;
    baseX: number;
    baseY: number;
    baseZ: number;
    ampX: number;
    speed: number;
    phase: number;
  }> = [];


  // Load real photographic PolyHaven 1K PBR ground, parquet, marble & ashlar limestone textures
  const cobbleDiff = texLoader.load('./textures/pbr/cobble_diff.jpg');
  cobbleDiff.colorSpace = THREE.SRGBColorSpace;
  const cobbleNor = texLoader.load('./textures/pbr/cobble_nor.jpg');
  [cobbleDiff, cobbleNor].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(30, 26);
  });

  const stoneDiff = texLoader.load('./textures/pbr/stone_diff.jpg');
  stoneDiff.colorSpace = THREE.SRGBColorSpace;
  const stoneNor = texLoader.load('./textures/pbr/stone_nor.jpg');
  [stoneDiff, stoneNor].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6, 4);
  });

  const limestoneDiff = texLoader.load('./textures/pbr/limestone_diff.jpg');
  limestoneDiff.colorSpace = THREE.SRGBColorSpace;
  const limestoneNor = texLoader.load('./textures/pbr/limestone_nor.jpg');
  [limestoneDiff, limestoneNor].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(5, 3);
  });

  const parquetDiff = texLoader.load('./textures/pbr/parquet_diff.jpg');
  parquetDiff.colorSpace = THREE.SRGBColorSpace;
  const parquetNor = texLoader.load('./textures/pbr/parquet_nor.jpg');
  [parquetDiff, parquetNor].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(7, 7);
  });

  const marbleDiff = texLoader.load('./textures/pbr/marble_diff.jpg');
  marbleDiff.colorSpace = THREE.SRGBColorSpace;
  marbleDiff.wrapS = marbleDiff.wrapT = THREE.RepeatWrapping;
  marbleDiff.repeat.set(14, 14);

  const needsSand = biome === 'desert_oasis' || biome === 'wilderness_coast';
  const sandDiff = needsSand ? texLoader.load('./textures/pbr/sand_diff.jpg') : null;
  if (sandDiff) {
    sandDiff.colorSpace = THREE.SRGBColorSpace;
    sandDiff.wrapS = sandDiff.wrapT = THREE.RepeatWrapping;
    sandDiff.repeat.set(20, 20);
  }

  const needsSnow = biome === 'arctic_fjord';
  const realSnowTex = needsSnow ? texLoader.load('./textures/pbr/snow_diff.jpg') : null;
  if (realSnowTex) {
    realSnowTex.colorSpace = THREE.SRGBColorSpace;
    realSnowTex.wrapS = realSnowTex.wrapT = THREE.RepeatWrapping;
    realSnowTex.repeat.set(20, 20);
  }

  const terrainGeo = new THREE.PlaneGeometry(148, 128, 96, 84);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const h =
      biome === 'royal_garden' && Math.abs(vx) <= 26 && vz >= -24 && vz <= -8
        ? 1.1
        : computeBiomeGroundHeight(biome, vx, vz);
    posAttr.setY(i, h);
  }
  terrainGeo.computeVertexNormals();

  let baseTerrainHex = '#b8b2a6';
  let terrainMap: THREE.Texture = cobbleDiff;
  let terrainNormal: THREE.Texture | null = cobbleNor;

  if (biome === 'royal_garden') {
    baseTerrainHex = '#a6bb88';
    terrainMap = marbleDiff;
    terrainNormal = stoneNor;
  } else if (biome === 'arctic_fjord') {
    baseTerrainHex = '#eef4fa';
    terrainMap = realSnowTex || marbleDiff;
    terrainNormal = stoneNor;
  } else if (biome === 'aegean_cliff') {
    baseTerrainHex = '#f4efe6';
    terrainMap = cobbleDiff;
    terrainNormal = cobbleNor;
  } else if (biome === 'fuji_lake') {
    baseTerrainHex = '#90b07a';
    terrainMap = cobbleDiff;
    terrainNormal = cobbleNor;
  } else if (biome === 'desert_oasis') {
    baseTerrainHex = '#e6be82';
    terrainMap = sandDiff || limestoneDiff;
    terrainNormal = stoneNor;
  } else {
    baseTerrainHex = '#b6c49a';
    terrainMap = sandDiff || cobbleDiff;
    terrainNormal = stoneNor;
  }

  const terrainMat = new THREE.MeshStandardMaterial({
    color: baseTerrainHex,
    map: terrainMap,
    normalMap: terrainNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.84,
    metalness: 0.04,
  });
  groundMatList.push({ mat: terrainMat, baseColor: new THREE.Color(baseTerrainHex) });

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  // Subtle Zoom-17 Real Satellite Aerial Ground Overlay (disabled for indoor-floor palace campuses so interior floors stay crisp!)
  const satOverlayMat = new THREE.MeshStandardMaterial({
    transparent: true,
    opacity: 0,
    roughness: 0.9,
    normalMap: terrainNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  if (biome !== 'royal_garden') {
    const satOverlayMesh = new THREE.Mesh(terrainGeo.clone(), satOverlayMat);
    satOverlayMesh.receiveShadow = true;
    root.add(satOverlayMesh);
  }

  // 2. Real-World Streaming GIS Digital Twin (34km AWS Real DEM Mountains + Esri Satellite + Distant City Skyline)
  const gisLayer: RealWorldGisLayer = buildRealWorldGisLayer(dest, (satTex) => {
    if (biome !== 'royal_garden') {
      satOverlayMat.map = satTex;
      satOverlayMat.opacity =
        biome === 'desert_oasis' || biome === 'wilderness_coast' ? 0.52 : 0.36;
      satOverlayMat.needsUpdate = true;
    }
  });
  root.add(gisLayer.group);

  // 3. Real Animated Soaring Birds gliding over the distant waterfront horizon (deferred 1.8s so first-frame boot is ultra-fast!)
  let biomeDisposed = false;
  const birdMixers: THREE.AnimationMixer[] = [];
  const birdFlock = new THREE.Group();
  root.add(birdFlock);
  const birdLoadTimer =
    typeof window !== 'undefined'
      ? window.setTimeout(() => {
          if (biomeDisposed) return;
          loadSoaringBird()
            .then(({ scene, clip }) => {
              if (biomeDisposed) return;
              for (let b = 0; b < 3; b++) {
                const bird = SkeletonUtils.clone(scene) as THREE.Group;
                bird.scale.setScalar(0.015);
                bird.position.set(-16 + b * 14, 18 + (b % 2) * 3, 55 + b * 6);
                bird.rotation.y = Math.PI * 0.5;
                birdFlock.add(bird);
                if (clip) {
                  const m = new THREE.AnimationMixer(bird);
                  const act = m.clipAction(clip);
                  act.time = b * 0.35;
                  act.play();
                  birdMixers.push(m);
                }
              }
            })
            .catch(() => {});
        }, 1800)
      : 0;

  // Helper: Classical Wrought-Iron Streetlamp
  const addLanternPost = (lx: number, lz: number, height = 3.8, warmHex = '#ffcf7d') => {
    const gy = computeBiomeGroundHeight(biome, lx, lz);
    const post = new THREE.Group();
    post.position.set(lx, gy, lz);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.095, height, 12),
      new THREE.MeshStandardMaterial({ color: '#1f252b', roughness: 0.35, metalness: 0.72 })
    );
    pole.position.y = height * 0.5;
    pole.castShadow = true;
    post.add(pole);

    const globeMat = new THREE.MeshStandardMaterial({
      color: '#fff8e7',
      emissive: new THREE.Color(warmHex),
      emissiveIntensity: 0.3,
      roughness: 0.15,
    });
    nightEmissives.push({ mat: globeMat, color: new THREE.Color(warmHex), maxIntensity: 2.5 });

    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 16), globeMat);
    globe.position.y = height + 0.14;
    post.add(globe);
    root.add(post);
    addCollider(lx - 0.24, lx + 0.24, lz - 0.24, lz + 0.24);
  };

  // Helper: Photorealistic Multi-Limb Veined Botanical Leaf-Spray Tree (with wind sway & trunk collider!)
  const isSakuraBiome = biome === 'fuji_lake';
  const addOrganicTree = (tx: number, tz: number, scale = 1, pine = false) => {
    const gy = computeBiomeGroundHeight(biome, tx, tz);
    if (gy < -0.3) return;
    const handle = buildRealisticBotanicalTree(
      tx,
      gy,
      tz,
      scale,
      pine,
      isSakuraBiome,
      dest.recommendedSeason,
      stoneNor
    );
    botanicalTrees.push(handle);
    root.add(handle.group);
    const rCol = 0.32 * scale;
    addCollider(tx - rCol, tx + rCol, tz - rCol, tz + rCol);
  };

  // Helper: Exact Axis-Aligned Rectangular Hipped Mansard Roof (zero diagonal skew, zero wing clipping!)
  const createAxisAlignedMansardMesh = (
    w: number,
    d: number,
    h: number,
    mat: THREE.Material
  ): THREE.Mesh => {
    const hw = w * 0.5;
    const hd = d * 0.5;
    const inset = Math.min(w, d) * 0.22;
    const tw = Math.max(0.4, hw - inset);
    const td = Math.max(0.4, hd - inset);

    const b0 = [-hw, 0, -hd];
    const b1 = [hw, 0, -hd];
    const b2 = [hw, 0, hd];
    const b3 = [-hw, 0, hd];
    const t0 = [-tw, h, -td];
    const t1 = [tw, h, -td];
    const t2 = [tw, h, td];
    const t3 = [-tw, h, td];

    const pos: number[] = [];
    const quad = (a: number[], b: number[], c: number[], e: number[]) => {
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      pos.push(a[0], a[1], a[2], c[0], c[1], c[2], e[0], e[1], e[2]);
    };
    // 4 sloped slate Mansard faces + flat zinc roof deck
    quad(b3, b2, t2, t3); // South
    quad(b1, b0, t0, t1); // North
    quad(b2, b1, t1, t2); // East
    quad(b0, b3, t3, t0); // West
    quad(t3, t2, t1, t0); // Top deck

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  // Helper: Museum Wall-Mounted Framed Masterpiece Painting (for interior museum walls ONLY!)
  const addWallMountedPainting = (
    parent: THREE.Object3D,
    px: number,
    py: number,
    pz: number,
    rotY: number,
    width: number,
    height: number,
    photoUrl: string,
    armoredGlass = false,
    artwork?: ArtworkDetail
  ) => {
    const g = new THREE.Group();
    g.position.set(px, py, pz);
    g.rotation.y = rotY;
    if (artwork) {
      g.userData.inspectArtwork = artwork;
    }

    const goldFrameMat = new THREE.MeshStandardMaterial({
      color: '#cfa349',
      roughness: 0.26,
      metalness: 0.82,
    });
    const outerFrame = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.28, height + 0.28, 0.12),
      goldFrameMat
    );
    outerFrame.castShadow = true;
    g.add(outerFrame);

    const innerMatte = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.1, height + 0.1, 0.14),
      new THREE.MeshStandardMaterial({ color: '#8f6b24', roughness: 0.35, metalness: 0.65 })
    );
    g.add(innerMatte);

    const tex = texLoader.load(photoUrl);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const canvasMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.38,
        metalness: 0.02,
      })
    );
    canvasMesh.position.z = 0.082;
    g.add(canvasMesh);

    if (armoredGlass) {
      const vitrine = new THREE.Mesh(
        new THREE.BoxGeometry(width + 0.5, height + 0.5, 0.24),
        new THREE.MeshPhysicalMaterial({
          color: '#e6f4ff',
          transparent: true,
          opacity: 0.18,
          depthWrite: false,
          roughness: 0.04,
          metalness: 0.05,
          clearcoat: 1.0,
          reflectivity: 0.9,
        })
      );
      vitrine.renderOrder = 3;
      vitrine.position.z = 0.12;
      g.add(vitrine);
    }

    parent.add(g);
  };

  // =========================================================================
  // 1:1 WALK-IN ARCHITECTURAL & INTERIOR REPLICAS
  // =========================================================================
  if (biome === 'royal_garden') {
    // =========================================================================
    // WALK-IN PALACE OF VERSAILLES (GALERIE DES GLACES + COUR DE MARBRE + GARDENS)
    // =========================================================================
    const gildedFacade = createClassicalFacadeTexture(true);

    const terraceMesh = new THREE.Mesh(
      new THREE.BoxGeometry(66, 1.2, 28),
      new THREE.MeshStandardMaterial({
        map: marbleDiff,
        normalMap: stoneNor,
        roughness: 0.28,
        metalness: 0.08,
      })
    );
    terraceMesh.position.set(0, 0.52, -16);
    terraceMesh.receiveShadow = true;
    root.add(terraceMesh);

    const palaceMat = new THREE.MeshStandardMaterial({
      color: '#eee1c6',
      map: gildedFacade,
      normalMap: limestoneNor,
      roughness: 0.54,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#e5b84b',
      roughness: 0.2,
      metalness: 0.88,
    });
    const mirrorMat = new THREE.MeshPhysicalMaterial({
      color: '#eef6ff',
      roughness: 0.015,
      metalness: 0.96,
      reflectivity: 1.0,
      clearcoat: 1.0,
    });
    const parquetMat = new THREE.MeshStandardMaterial({
      color: '#c89458',
      map: parquetDiff,
      normalMap: parquetNor,
      roughness: 0.34,
    });
    const glassWinMat = new THREE.MeshPhysicalMaterial({
      color: '#dff2ff',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      roughness: 0.05,
      clearcoat: 1.0,
      side: THREE.DoubleSide,
    });

    // Walk-In Hall of Mirrors Herringbone Parquet Floor (x in [-25, 25], z in [-23.5, -8.5], y = 1.15)
    const hallFloor = new THREE.Mesh(new THREE.PlaneGeometry(50, 15), parquetMat);
    hallFloor.rotation.x = -Math.PI / 2;
    hallFloor.position.set(0, 1.15, -16);
    hallFloor.receiveShadow = true;
    root.add(hallFloor);
    addIndoorZone(-24.8, 24.8, -23.4, -8.6, 9.4);

    // North Mirror Wall (z = -23.5) with Central Portal to Cour de Marbre (x in [-2.6, 2.6])
    for (const side of [-1, 1]) {
      const nWall = new THREE.Mesh(new THREE.BoxGeometry(22.4, 8.6, 0.9), palaceMat);
      nWall.position.set(side * 13.8, 5.4, -23.5);
      nWall.castShadow = true;
      root.add(nWall);
      addCollider(
        side < 0 ? -25 : 2.6,
        side < 0 ? -2.6 : 25,
        -23.95,
        -23.05
      );

      // South Garden Arched Window Facade (z = -8.5) with Central Walk-In Royal Garden Portal (x in [-2.8, 2.8])!
      const sBase = new THREE.Mesh(new THREE.BoxGeometry(22.2, 2.4, 0.8), palaceMat);
      sBase.position.set(side * 13.9, 8.5, -8.5);
      root.add(sBase);
      addCollider(
        side < 0 ? -25 : 2.8,
        side < 0 ? -2.8 : 25,
        -8.9,
        -8.1
      );
    }

    // East & West End Walls (Salon de la Guerre & Salon de la Paix)
    for (const side of [-1, 1]) {
      const endWall = new THREE.Mesh(new THREE.BoxGeometry(0.9, 8.6, 15.6), palaceMat);
      endWall.position.set(side * 25, 5.4, -16);
      endWall.castShadow = true;
      root.add(endWall);
      addCollider(side * 25 - 0.45, side * 25 + 0.45, -23.8, -8.2);
    }

    // 17 Rhythmic Venetian Mirror Arches (North interior wall) opposite 17 Arched Garden Windows (South wall)
    for (let i = -5; i <= 5; i++) {
      if (i === 0) continue; // Center bay is open walk-in Royal Portal!
      const mx = i * 4.3;

      // North Interior Venetian Mirror Arch + Gilded Pilasters
      const mirrorPane = new THREE.Mesh(new THREE.BoxGeometry(2.8, 6.0, 0.14), mirrorMat);
      mirrorPane.position.set(mx, 4.4, -22.95);
      root.add(mirrorPane);

      const goldArch = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.32, 0.24), goldMat);
      goldArch.position.set(mx, 7.55, -22.92);
      root.add(goldArch);

      // South Garden Facade Corinthian Columns & Arched Glass French Windows
      const winGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 5.9), glassWinMat);
      winGlass.renderOrder = 3;
      winGlass.position.set(mx, 4.35, -8.5);
      root.add(winGlass);

      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 7.8, 16), palaceMat);
      col.position.set(mx + (i > 0 ? 2.05 : -2.05), 5.0, -8.5);
      col.castShadow = true;
      root.add(col);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.38, 0.95), goldMat);
      cap.position.set(mx + (i > 0 ? 2.05 : -2.05), 8.9, -8.5);
      root.add(cap);
    }

    // Painted Le Brun Barrel-Vaulted Ceiling over Galerie des Glaces!
    const ceilingTex = texLoader.load('./artworks/hall_of_mirrors.jpg');
    ceilingTex.colorSpace = THREE.SRGBColorSpace;
    ceilingTex.wrapS = ceilingTex.wrapT = THREE.RepeatWrapping;
    ceilingTex.repeat.set(3, 1);

    const vault = new THREE.Mesh(
      new THREE.CylinderGeometry(7.6, 7.6, 50, 28, 1, true, 0, Math.PI),
      new THREE.MeshStandardMaterial({
        map: ceilingTex,
        color: '#f5dfb0',
        roughness: 0.36,
        metalness: 0.25,
        side: THREE.DoubleSide,
      })
    );
    vault.rotation.z = Math.PI / 2;
    vault.position.set(0, 8.8, -16);
    if (dest.hotspots[0]?.artwork) {
      vault.userData.inspectArtwork = dest.hotspots[0].artwork;
    }
    root.add(vault);

    // Royal Salon Paintings, Gilded Console Tables, Throne Dais & Classical Marble Statues inside Hall of Mirrors
    addWallMountedPainting(
      root,
      24.36,
      4.4,
      -16,
      -Math.PI / 2,
      3.6,
      2.5,
      './artworks/crown_louis_xv.jpg',
      false,
      {
        id: 'art-versailles-crown',
        title: '法兰西王室加冕王冠与太阳王徽章陈列',
        subtitle: '凡尔赛宫和平厅 (Salon de la Paix) 皇家礼器',
        artist: '路易十五宫廷御用珠宝匠洛朗·罗德斯',
        year: '1722 年',
        medium: '鎏金银胎 · 镶嵌彩色宝石与珍珠复刻冠冕',
        photoUrl: './artworks/crown_louis_xv.jpg',
        canvasStyle: 'hall_of_mirrors',
        description:
          '陈列于镜厅东端皇家沙龙的法国国王加冕冠冕，顶端镶嵌象征法兰西王权的百合花饰（Fleur-de-lis），见证了波旁王朝宫廷礼仪的极致奢华。',
        highlights: [
          '上方支持 1×–4× 放大拖拽检视冠冕宝石镶嵌工艺',
          '与镜厅穹顶勒布伦绘制的《路易十四亲政》共同构成太阳王权象征体系',
        ],
      }
    );
    addWallMountedPainting(
      root,
      -24.36,
      4.6,
      -16,
      Math.PI / 2,
      3.8,
      2.6,
      './artworks/diana_of_versailles.jpg',
      false,
      {
        id: 'art-versailles-diana',
        title: '凡尔赛的戴安娜像 (Diane de Versailles) 皇家典藏画卷',
        subtitle: '原由路易十四珍藏于凡尔赛镜厅，后移藏卢浮宫',
        artist: '古罗马帝国时期摹刻希腊原作',
        year: '公元 1–2 世纪',
        medium: '帕罗斯白大理石古典雕像档案图像',
        photoUrl: './artworks/diana_of_versailles.jpg',
        canvasStyle: 'hall_of_mirrors',
        description:
          '这尊著名的狩猎女神阿尔忒弥斯（罗马名戴安娜）曾是太阳王路易十四最钟爱的古典雕塑，长期陈列于凡尔赛宫大画廊，因此得名“凡尔赛的戴安娜”。',
        highlights: [
          '女神侧首伸手取箭、神鹿伴随脚畔的动态瞬间极具古典韵律',
          '1798年大革命后由凡尔赛宫正式迁入卢浮宫成为镇馆古典雕塑之一',
        ],
      }
    );

    const velvetMat = new THREE.MeshStandardMaterial({ color: '#8c1d2c', roughness: 0.72 });
    // Crimson-velvet & gold Sun-King ceremonial dais in West Salon
    const dais = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.28, 3.8), velvetMat);
    dais.position.set(-22.9, 1.29, -16);
    root.add(dais);
    const throneBack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.35, 1.35), goldMat);
    throneBack.position.set(-23.8, 2.55, -16);
    root.add(throneBack);
    const throneSeat = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 1.15), velvetMat);
    throneSeat.position.set(-23.35, 1.7, -16);
    root.add(throneSeat);
    addCollider(-24.4, -21.6, -17.9, -14.1);

    // Gilded Baroque marble-top console tables along north mirror piers
    for (const cx of [-15.1, -6.5, 6.5, 15.1]) {
      const consoleTop = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.12, 0.78),
        new THREE.MeshStandardMaterial({ map: marbleDiff, roughness: 0.22 })
      );
      consoleTop.position.set(cx, 2.08, -22.35);
      root.add(consoleTop);
      const apron = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.22, 0.68), goldMat);
      apron.position.set(cx, 1.92, -22.35);
      root.add(apron);
      for (const lx of [-0.9, 0.9]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.78, 10), goldMat);
        leg.position.set(cx + lx, 1.54, -22.15);
        root.add(leg);
      }
      addCollider(cx - 1.15, cx + 1.15, -22.85, -21.85);
    }

    // Classical 3D Marble Statues in Hall of Mirrors East & West Niches
    for (const [sx, glb, ry] of [
      [-21.2, './models/sculptures/venus_de_milo.glb', 0.6],
      [21.2, './models/sculptures/dancing_faun.glb', -0.6],
    ] as const) {
      const ped = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.92, 1.1), palaceMat);
      ped.position.set(sx, 1.61, -11.2);
      root.add(ped);
      mountReal3DSculpture({
        parent: root,
        glbUrl: glb,
        x: sx,
        pedestalTopY: 2.07,
        z: -11.2,
        rotY: ry,
        targetHeight: 2.05,
        delayMs: 140,
      });
      addCollider(sx - 0.65, sx + 0.65, -11.85, -10.55);
    }

    // Exterior Classical Rooftop Balustrade
    const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(51.2, 0.6, 16.2), palaceMat);
    roofDeck.position.set(0, 10.2, -16);
    root.add(roofDeck);

    // 2 Rows of Sparkling Bohemian Crystal Chandeliers inside the Hall of Mirrors
    const chandMat = new THREE.MeshStandardMaterial({
      color: '#fffbeb',
      emissive: new THREE.Color('#ffd166'),
      emissiveIntensity: 0.85,
      roughness: 0.1,
    });
    nightEmissives.push({ mat: chandMat, color: new THREE.Color('#ffd166'), maxIntensity: 2.8 });
    for (let c = -4; c <= 4; c++) {
      for (const rz of [-18.8, -13.2]) {
        const chand = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 12), chandMat);
        chand.scale.set(0.85, 1.45, 0.85);
        chand.position.set(c * 5.2, 7.9, rz);
        root.add(chand);
      }
    }

    const hallLight = new THREE.PointLight('#ffd67a', 2.4, 38);
    hallLight.position.set(0, 7.2, -16);
    root.add(hallLight);
    nightLights.push({ light: hallLight, maxIntensity: 5.2 });

    // Two Shimmering Carved Marble Water Parterre Basins (Parterres d'Eau) on the Upper Terrace!
    const marbleBasinMat = new THREE.MeshStandardMaterial({
      map: marbleDiff,
      normalMap: stoneNor,
      roughness: 0.32,
    });
    for (const side of [-1, 1]) {
      fountainMgr.addRectangularStoneBasin(side * 13.8, 1.1, -4.4, 13.4, 5.0, marbleBasinMat);
      addCollider(side * 13.8 - 6.8, side * 13.8 + 6.8, -7.0, -1.8);
    }

    // Manicured Le Nôtre Embroidery Boxwood Parterres & Topiary Conifers
    for (const side of [-1, 1]) {
      for (const pz of [9, 21]) {
        const hedge = new THREE.Mesh(
          new THREE.BoxGeometry(13, 0.65, 8.5),
          new THREE.MeshStandardMaterial({ color: '#3f7d44', roughness: 0.82 })
        );
        hedge.position.set(side * 13.5, 0.32, pz);
        hedge.castShadow = true;
        root.add(hedge);
        foliageMeshes.push(hedge);
        addCollider(side * 13.5 - 6.5, side * 13.5 + 6.5, pz - 4.25, pz + 4.25);

        addOrganicTree(side * 7.2, pz - 3.5, 0.88, true);
        addOrganicTree(side * 7.2, pz + 3.5, 0.88, true);
      }
    }

    // Gilded Latona Fountain at (0, 0, 10) & Apollo Chariot Fountain at (0, 0, 32) with Real Parabolic Water Arcs!
    fountainMgr.addCircularStoneBasin(0, 0, 10, 3.7, marbleBasinMat);
    const latonaTier = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.85, 1.05, 24), goldMat);
    latonaTier.position.set(0, 0.85, 10);
    latonaTier.castShadow = true;
    root.add(latonaTier);
    addCollider(-3.9, 3.9, 6.1, 13.9);
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      fountainMgr.addNozzle({
        x: Math.cos(ang) * 2.9,
        y: 0.38,
        z: 10 + Math.sin(ang) * 2.9,
        vx: -Math.cos(ang) * 1.15,
        vy: 5.8,
        vz: -Math.sin(ang) * 1.15,
        spread: 0.28,
      });
    }

    fountainMgr.addCircularStoneBasin(0, 0, 32, 5.7, marbleBasinMat);
    addCollider(-5.9, 5.9, 26.1, 37.9);

    // Real 3D Gilded-Bronze Apollo Sun Chariot & Surging Horses (replaces primitive sphere!)
    const chariotSocle = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.95, 0.72, 20),
      marbleBasinMat
    );
    chariotSocle.position.set(0, 0.36, 32);
    root.add(chariotSocle);

    mountReal3DSculpture({
      parent: root,
      glbUrl: './models/sculptures/dancing_faun.glb',
      x: 0,
      pedestalTopY: 0.72,
      z: 32.3,
      rotY: Math.PI,
      targetHeight: 2.35,
      overrideMaterial: goldMat,
      delayMs: 120,
    });
    for (const hx of [-1.25, 1.25]) {
      mountReal3DSculpture({
        parent: root,
        glbUrl: './models/sculptures/marly_horse.glb',
        x: hx,
        pedestalTopY: 0.55,
        z: 30.8,
        rotY: Math.PI + hx * 0.22,
        targetHeight: 2.25,
        overrideMaterial: goldMat,
        delayMs: 150,
      });
    }

    for (let a = 0; a < 10; a++) {
      const ang = (a / 10) * Math.PI * 2;
      fountainMgr.addNozzle({
        x: Math.cos(ang) * 2.2,
        y: 0.42,
        z: 32 + Math.sin(ang) * 2.2,
        vx: Math.cos(ang) * 1.55,
        vy: 7.4,
        vz: Math.sin(ang) * 1.55,
        spread: 0.38,
      });
    }
    fountainMgr.addNozzle({
      x: 0,
      y: 1.6,
      z: 32,
      vx: 0,
      vy: 8.6,
      vz: 0,
      spread: 0.45,
    });

    for (let tz = 4; tz <= 30; tz += 7) {
      addOrganicTree(-24, tz, 1.2);
      addOrganicTree(24, tz, 1.2);
    }

    // Medici Carved Marble Urns lining the Upper Palace Terrace Balustrade
    for (const ux of [-20, -10, -4.5, 4.5, 10, 20]) {
      const urnSocle = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.75, 0.66), marbleBasinMat);
      urnSocle.position.set(ux, 1.48, -7.7);
      root.add(urnSocle);
      const urnBody = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.18, 0.62, 14), goldMat);
      urnBody.position.set(ux, 2.16, -7.7);
      root.add(urnBody);
    }

    // Louis XIV Gilded Royal Gondola gliding smoothly across the Grand Canal
    const gondola = new THREE.Group();
    const gHull = new THREE.Mesh(
      new THREE.BoxGeometry(6.4, 0.55, 1.65),
      new THREE.MeshStandardMaterial({ color: '#3b1f14', roughness: 0.45 })
    );
    gHull.position.y = 0.25;
    gondola.add(gHull);
    const gProw = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.5, 8), goldMat);
    gProw.rotation.z = -Math.PI / 3;
    gProw.position.set(3.4, 0.75, 0);
    gondola.add(gProw);
    const gCanopy = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.15, 1.35), velvetMat);
    gCanopy.position.set(-0.3, 0.95, 0);
    gondola.add(gCanopy);
    const gCrown = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.14, 1.48), goldMat);
    gCrown.position.set(-0.3, 1.56, 0);
    gondola.add(gCrown);
    gondola.position.set(0, dest.waterLevel + 0.06, 44);
    root.add(gondola);
    waterBoats.push({
      mesh: gondola,
      baseX: 0,
      baseY: dest.waterLevel + 0.06,
      baseZ: 44,
      ampX: 18,
      speed: 0.18,
      phase: 0.4,
    });
  } else if (biome === 'arctic_fjord') {
    const winMat = new THREE.MeshStandardMaterial({
      color: '#ffe5a3',
      emissive: new THREE.Color('#ff9f1c'),
      emissiveIntensity: 0.9,
    });
    nightEmissives.push({ mat: winMat, color: new THREE.Color('#ff9f1c'), maxIntensity: 2.6 });

    const buildCabin = (cx: number, cz: number, rotY: number) => {
      const gy = computeBiomeGroundHeight(biome, cx, cz);
      const cg = new THREE.Group();
      cg.position.set(cx, gy, cz);
      cg.rotation.y = rotY;

      const timberRed = new THREE.MeshStandardMaterial({
        color: '#962829',
        normalMap: stoneNor,
        roughness: 0.72,
      });
      const whiteTrim = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 });

      const walls = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.3, 4.6), timberRed);
      walls.position.y = 1.65;
      walls.castShadow = true;
      cg.add(walls);

      // White Nordic corner trims & porch deck
      for (const sx of [-2.88, 2.88]) {
        for (const sz of [-2.28, 2.28]) {
          const trim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.32, 0.18), whiteTrim);
          trim.position.set(sx, 1.66, sz);
          cg.add(trim);
        }
      }

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(4.6, 2.3, 4),
        new THREE.MeshStandardMaterial({ map: realSnowTex || marbleDiff, roughness: 0.75 })
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 4.35;
      cg.add(roof);

      for (const wx of [-1.45, 1.45]) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.12, 0.08), whiteTrim);
        frame.position.set(wx, 1.75, 2.3);
        cg.add(frame);
        const win = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), winMat);
        win.position.set(wx, 1.75, 2.36);
        cg.add(win);
      }
      root.add(cg);
      addCollider(cx - 3.1, cx + 3.1, cz - 2.6, cz + 2.6);
    };
    buildCabin(15, 6, -0.38);
    buildCabin(23, 11, -0.62);
    buildCabin(10, 14, -0.25);

    // Iconic Tromsø Arctic Cathedral (Ishavskatedralen): 11 Cascading White Triangular Concrete Prisms + Glowing Stained-Glass Wall!
    const catY = computeBiomeGroundHeight(biome, -2, -12);
    const cathedral = new THREE.Group();
    cathedral.position.set(-2, catY, -12);
    const catWhiteMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.36,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const stainedGlassMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 0.85,
      roughness: 0.16,
    });
    nightEmissives.push({
      mat: stainedGlassMat,
      color: new THREE.Color('#38bdf8'),
      maxIntensity: 2.8,
    });

    const catPlinth = new THREE.Mesh(
      new THREE.BoxGeometry(9.6, 0.8, 12.6),
      new THREE.MeshStandardMaterial({ map: stoneDiff, normalMap: stoneNor, roughness: 0.65 })
    );
    catPlinth.position.set(0, 0.35, -0.4);
    cathedral.add(catPlinth);

    for (let i = 0; i < 11; i++) {
      const frac = i / 10;
      const halfW = 4.3 - frac * 1.45;
      const apexH = 9.4 - frac * 3.9;
      const zCenter = 5.1 - i * 1.04;
      const depth = 0.86;
      const triShape = new THREE.Shape();
      triShape.moveTo(-halfW, 0);
      triShape.lineTo(halfW, 0);
      triShape.lineTo(0, apexH);
      triShape.closePath();
      const hole = new THREE.Path();
      const inset = 0.34;
      hole.moveTo(-(halfW - inset * 1.2), 0.02);
      hole.lineTo(halfW - inset * 1.2, 0.02);
      hole.lineTo(0, Math.max(1.2, apexH - inset * 1.8));
      hole.closePath();
      triShape.holes.push(hole);

      const prismGeo = new THREE.ExtrudeGeometry(triShape, { depth, bevelEnabled: false });
      const prism = new THREE.Mesh(prismGeo, catWhiteMat);
      prism.position.set(0, 0.7, zCenter - depth * 0.5);
      prism.castShadow = true;
      prism.receiveShadow = true;
      cathedral.add(prism);

      // Vertical ice-blue light slit between adjacent triangular shells
      if (i < 10) {
        const slitGeo = new THREE.ConeGeometry(halfW * 0.92, apexH * 0.94, 3);
        const slit = new THREE.Mesh(slitGeo, stainedGlassMat);
        slit.scale.set(1, 1, 0.05);
        slit.position.set(0, 0.7 + apexH * 0.46, zCenter - 0.52);
        cathedral.add(slit);
      }
    }

    // Monumental Front Stained-Glass Mosaic Triangle & Stark White Cross Frame
    const frontGlassShape = new THREE.Shape();
    frontGlassShape.moveTo(-3.8, 0);
    frontGlassShape.lineTo(3.8, 0);
    frontGlassShape.lineTo(0, 8.6);
    frontGlassShape.closePath();
    const frontGlass = new THREE.Mesh(new THREE.ShapeGeometry(frontGlassShape), stainedGlassMat);
    frontGlass.position.set(0, 0.72, 5.56);
    cathedral.add(frontGlass);

    const crossVert = new THREE.Mesh(new THREE.BoxGeometry(0.32, 8.8, 0.38), catWhiteMat);
    crossVert.position.set(0, 5.1, 5.72);
    cathedral.add(crossVert);
    const crossHoriz = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.32, 0.38), catWhiteMat);
    crossHoriz.position.set(0, 3.8, 5.72);
    cathedral.add(crossHoriz);

    const catLight = new THREE.PointLight('#67e8f9', 2.2, 22);
    catLight.position.set(-2, catY + 4.5, -5.5);
    root.add(catLight);
    nightLights.push({ light: catLight, maxIntensity: 4.0 });
    root.add(cathedral);
    addCollider(-6.6, 2.6, -18.3, -6.3);

    // Moored Nordic Wooden Arctic Trawler gently bobbing beside the Fjord Pier
    const trawler = new THREE.Group();
    const tHull = new THREE.Mesh(
      new THREE.BoxGeometry(5.4, 0.9, 2.1),
      new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.55 })
    );
    tHull.position.y = 0.35;
    trawler.add(tHull);
    const tCabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 1.35, 1.6),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 })
    );
    tCabin.position.set(0.5, 1.25, 0);
    trawler.add(tCabin);
    const tCabinWin = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.45, 1.66), winMat);
    tCabinWin.position.set(0.5, 1.45, 0);
    trawler.add(tCabinWin);
    const tMast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.07, 3.2, 8),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1' })
    );
    tMast.position.set(-0.9, 1.9, 0);
    trawler.add(tMast);
    trawler.position.set(6.2, dest.waterLevel + 0.08, 28.5);
    root.add(trawler);
    waterBoats.push({
      mesh: trawler,
      baseX: 6.2,
      baseY: dest.waterLevel + 0.08,
      baseZ: 28.5,
      ampX: 0.35,
      speed: 0.6,
      phase: 1.1,
    });

    const obsY = computeBiomeGroundHeight(biome, -16, 4);
    const obsGroup = new THREE.Group();
    obsGroup.position.set(-16, obsY, 4);
    const obsBase = new THREE.Mesh(
      new THREE.CylinderGeometry(3.6, 3.8, 3.2, 24),
      new THREE.MeshStandardMaterial({ map: stoneDiff, normalMap: stoneNor, roughness: 0.55 })
    );
    obsBase.position.y = 1.6;
    obsGroup.add(obsBase);
    const obsDome = new THREE.Mesh(
      new THREE.SphereGeometry(3.55, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.22, metalness: 0.7 })
    );
    obsDome.position.y = 3.15;
    obsGroup.add(obsDome);
    root.add(obsGroup);
    addCollider(-19.8, -12.2, 0.2, 7.8);

    const pier = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 0.32, 15),
      new THREE.MeshStandardMaterial({ color: '#6f4e37', normalMap: stoneNor, roughness: 0.8 })
    );
    pier.position.set(0, 0.0, 25);
    root.add(pier);

    const fireGroup = new THREE.Group();
    fireGroup.position.set(0, 0.18, 19.5);
    for (let l = 0; l < 5; l++) {
      const log = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, 1.2, 10),
        new THREE.MeshStandardMaterial({ color: '#4a3222', roughness: 0.9 })
      );
      log.rotation.z = Math.PI / 2;
      log.rotation.y = (l / 5) * Math.PI;
      fireGroup.add(log);
    }
    const flameCluster = new THREE.Group();
    const emberBed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.5, 0.14, 14),
      new THREE.MeshBasicMaterial({ color: '#ea580c' })
    );
    emberBed.position.y = 0.08;
    flameCluster.add(emberBed);
    const outerFlameMat = new THREE.MeshBasicMaterial({
      color: '#ff7a18',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const innerFlameMat = new THREE.MeshBasicMaterial({
      color: '#fef08a',
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    for (const [fx, fz, sc, rotZ] of [
      [0, 0, 1.0, 0],
      [-0.14, 0.08, 0.72, 0.18],
      [0.15, -0.07, 0.68, -0.16],
      [0.04, 0.14, 0.62, 0.12],
    ] as const) {
      const outerTongue = new THREE.Mesh(new THREE.ConeGeometry(0.28 * sc, 0.95 * sc, 10), outerFlameMat);
      outerTongue.position.set(fx, 0.46 * sc, fz);
      outerTongue.rotation.z = rotZ;
      flameCluster.add(outerTongue);
    }
    const coreTongue = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.64, 10), innerFlameMat);
    coreTongue.position.y = 0.34;
    flameCluster.add(coreTongue);
    campfireFlame = flameCluster;
    fireGroup.add(flameCluster);

    const fireLight = new THREE.PointLight('#ff8c2b', 2.6, 24);
    fireLight.position.set(0, 1.4, 19.5);
    root.add(fireLight);
    nightLights.push({ light: fireLight, maxIntensity: 3.8 });
    root.add(fireGroup);

    for (const [tx, tz] of [
      [-8, -4],
      [-24, 10],
      [9, -5],
      [25, -2],
      [-18, -8],
    ]) {
      addOrganicTree(tx, tz, 1.15, true);
    }
  } else if (biome === 'aegean_cliff') {
    const whitePlaster = new THREE.MeshStandardMaterial({
      color: '#fbfaf8',
      normalMap: stoneNor,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.52,
    });
    const cobaltDome = new THREE.MeshStandardMaterial({
      color: '#0e4fb5',
      roughness: 0.22,
      metalness: 0.16,
    });
    const warmWin = new THREE.MeshStandardMaterial({
      color: '#ffe29a',
      emissive: new THREE.Color('#ffaa33'),
      emissiveIntensity: 0.4,
    });
    nightEmissives.push({ mat: warmWin, color: new THREE.Color('#ffaa33'), maxIntensity: 2.3 });

    const addCycladicChurch = (
      hx: number,
      hz: number,
      w: number,
      h: number,
      d: number,
      withBelfry = false
    ) => {
      const gy = computeBiomeGroundHeight(biome, hx, hz);
      const g = new THREE.Group();
      g.position.set(hx, gy, hz);
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), whitePlaster);
      box.position.y = h * 0.5;
      box.castShadow = true;
      box.receiveShadow = true;
      g.add(box);

      // Barrel-vaulted Cycladic roof ridge
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(w * 0.36, w * 0.36, d * 0.94, 20, 1, false, 0, Math.PI),
        whitePlaster
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.rotation.z = Math.PI / 2;
      barrel.rotation.y = Math.PI / 2;
      barrel.position.y = h;
      g.add(barrel);

      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(w * 0.35, w * 0.37, 1.15, 24),
        whitePlaster
      );
      drum.position.y = h + 0.55;
      g.add(drum);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(w * 0.36, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
        cobaltDome
      );
      dome.position.y = h + 1.1;
      g.add(dome);

      // White cross finial atop cobalt dome
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.65, 0.08), whitePlaster);
      crossV.position.y = h + 1.1 + w * 0.36 + 0.25;
      g.add(crossV);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.08), whitePlaster);
      crossH.position.y = h + 1.1 + w * 0.36 + 0.32;
      g.add(crossH);

      if (withBelfry) {
        // Famous 3-bell Oia Kampanario bell-wall with 3 sculpted bronze bells
        const belfry = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.35, 0.36), whitePlaster);
        belfry.position.set(w * 0.32, h + 1.1, d * 0.48);
        g.add(belfry);
        const bronzeBellMat = new THREE.MeshStandardMaterial({
          color: '#b8863b',
          roughness: 0.3,
          metalness: 0.82,
        });
        for (const bx of [-0.72, 0, 0.72]) {
          const bell = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 12), bronzeBellMat);
          bell.position.set(w * 0.32 + bx, h + 1.15, d * 0.48 + 0.22);
          g.add(bell);
        }
      }

      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.15), warmWin);
      win.position.set(0, h * 0.5, d * 0.5 + 0.03);
      g.add(win);
      root.add(g);
      addCollider(hx - w * 0.52, hx + w * 0.52, hz - d * 0.52, hz + d * 0.52);
    };

    addCycladicChurch(-10.5, 2, 6.2, 4.4, 5.6, true);
    addCycladicChurch(-4.5, 6, 4.8, 3.8, 4.6, false);
    addCycladicChurch(-15.5, 7, 4.5, 3.6, 4.4, false);

    const wy = computeBiomeGroundHeight(biome, 15, 6);
    const mill = new THREE.Group();
    mill.position.set(15, wy, 6);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.4, 5.6, 24), whitePlaster);
    tower.position.y = 2.8;
    tower.castShadow = true;
    mill.add(tower);
    const thatch = new THREE.Mesh(
      new THREE.ConeGeometry(2.05, 1.8, 24),
      new THREE.MeshStandardMaterial({ color: '#b08954', roughness: 0.9 })
    );
    thatch.position.y = 6.5;
    mill.add(thatch);

    windmillSails = new THREE.Group();
    windmillSails.position.set(0, 4.8, 2.15);
    for (let s = 0; s < 6; s++) {
      const spoke = new THREE.Group();
      spoke.rotation.z = (s / 6) * Math.PI * 2;
      const spar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 3.8, 8),
        new THREE.MeshStandardMaterial({ color: '#6b4f35' })
      );
      spar.position.y = 1.9;
      spoke.add(spar);
      const sail = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 2.6),
        new THREE.MeshStandardMaterial({ color: '#ffffff', side: THREE.DoubleSide })
      );
      sail.position.set(0.45, 2.2, 0.02);
      spoke.add(sail);
      windmillSails.add(spoke);
    }
    mill.add(windmillSails);
    root.add(mill);
    addCollider(12.5, 17.5, 3.5, 8.5);

    for (const lx of [-12, -3, 6, 13]) {
      addLanternPost(lx, 15, 2.8);
    }

    // Cascading Cycladic Arched Cave-Houses (Yposkafa) with Cobalt Doors & Magenta Bougainvillea Pergolas!
    const bougainvilleaMat = new THREE.MeshStandardMaterial({
      color: '#db2777',
      roughness: 0.72,
    });
    const terracottaMat = new THREE.MeshStandardMaterial({
      color: '#c26a4a',
      roughness: 0.68,
    });
    const addCaveHouse = (cx: number, cz: number, rotY = 0) => {
      const gy = computeBiomeGroundHeight(biome, cx, cz);
      const cg = new THREE.Group();
      cg.position.set(cx, gy, cz);
      cg.rotation.y = rotY;
      const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.7, 3.8), whitePlaster);
      body.position.y = 1.35;
      body.castShadow = true;
      cg.add(body);
      const vaultRoof = new THREE.Mesh(
        new THREE.CylinderGeometry(2.2, 2.2, 3.76, 18, 1, false, 0, Math.PI),
        whitePlaster
      );
      vaultRoof.rotation.set(Math.PI / 2, Math.PI / 2, Math.PI / 2);
      vaultRoof.position.y = 2.7;
      cg.add(vaultRoof);

      // Cobalt-blue arched doorway & shuttered window
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.85, 0.08), cobaltDome);
      door.position.set(-0.65, 0.94, 1.92);
      cg.add(door);
      const glowWin = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.92, 0.08), warmWin);
      glowWin.position.set(0.95, 1.42, 1.92);
      cg.add(glowWin);

      // Bougainvillea cascade over front pergola + terracotta amphora jar
      const flowers = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8), bougainvilleaMat);
      flowers.scale.set(1.8, 0.55, 0.95);
      flowers.position.set(0.2, 2.65, 2.05);
      cg.add(flowers);
      const amphora = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.62, 12), terracottaMat);
      amphora.position.set(-1.6, 0.31, 2.15);
      cg.add(amphora);

      root.add(cg);
      addCollider(cx - 2.35, cx + 2.35, cz - 2.05, cz + 2.05);
    };
    addCaveHouse(4.2, 1.8, -0.15);
    addCaveHouse(9.6, -1.6, -0.28);
    addCaveHouse(-19.5, 1.4, 0.24);

    // Caldera Cliffside Sunset Cafe Tables overlooking the Aegean Sea
    for (const tx of [-1.2, 2.8, 6.8]) {
      const ty = computeBiomeGroundHeight(biome, tx, 12.6);
      const tbl = new THREE.Group();
      tbl.position.set(tx, ty, 12.6);
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.09, 0.74, 10),
        cobaltDome
      );
      stem.position.y = 0.37;
      tbl.add(stem);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.06, 18), whitePlaster);
      top.position.y = 0.75;
      tbl.add(top);
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 10), warmWin);
      candle.position.y = 0.85;
      tbl.add(candle);
      root.add(tbl);
      addCollider(tx - 0.58, tx + 0.58, 12.02, 13.18);
    }

    // White-Sailed Aegean Yacht gliding across the Santorini Caldera
    const yacht = new THREE.Group();
    const yHull = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.75, 2.3), whitePlaster);
    yHull.position.y = 0.32;
    yacht.add(yHull);
    const yStripe = new THREE.Mesh(new THREE.BoxGeometry(7.25, 0.16, 2.34), cobaltDome);
    yStripe.position.y = 0.52;
    yacht.add(yStripe);
    const yMast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.07, 6.6, 8),
      whitePlaster
    );
    yMast.position.set(0.4, 3.6, 0);
    yacht.add(yMast);
    const mainSailShape = new THREE.Shape();
    mainSailShape.moveTo(0, 0);
    mainSailShape.lineTo(-2.9, 0);
    mainSailShape.lineTo(0, 5.4);
    mainSailShape.closePath();
    const mainSail = new THREE.Mesh(
      new THREE.ShapeGeometry(mainSailShape),
      new THREE.MeshStandardMaterial({ color: '#fffdf9', side: THREE.DoubleSide, roughness: 0.45 })
    );
    mainSail.position.set(0.35, 0.95, 0);
    yacht.add(mainSail);
    yacht.position.set(-4, dest.waterLevel + 0.08, 39);
    root.add(yacht);
    waterBoats.push({
      mesh: yacht,
      baseX: -2,
      baseY: dest.waterLevel + 0.08,
      baseZ: 39,
      ampX: 20,
      speed: 0.16,
      phase: 2.0,
    });
  } else if (biome === 'fuji_lake') {
    const py = computeBiomeGroundHeight(biome, -14, 6);
    const pagoda = new THREE.Group();
    pagoda.position.set(-14, py, 6);
    const vermilion = new THREE.MeshStandardMaterial({
      color: '#b8262b',
      normalMap: stoneNor,
      roughness: 0.4,
    });
    const darkTile = new THREE.MeshStandardMaterial({ color: '#222830', roughness: 0.48 });
    const stoneBase = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.85, 5.6),
      new THREE.MeshStandardMaterial({ map: stoneDiff, normalMap: stoneNor, roughness: 0.75 })
    );
    stoneBase.position.y = 0.425;
    pagoda.add(stoneBase);

    for (let tier = 0; tier < 5; tier++) {
      const s = 1 - tier * 0.115;
      const yBase = 0.85 + tier * 2.38;
      const core = new THREE.Mesh(new THREE.BoxGeometry(3.8 * s, 2.05, 3.8 * s), vermilion);
      core.position.y = yBase + 1.02;
      core.castShadow = true;
      pagoda.add(core);

      // Balcony railing (Kouran) & Dougong bracket band
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(4.35 * s, 0.28, 4.35 * s),
        vermilion
      );
      rail.position.y = yBase + 0.16;
      pagoda.add(rail);

      const eave = new THREE.Mesh(
        new THREE.CylinderGeometry(2.1 * s, 4.3 * s, 0.85, 4),
        darkTile
      );
      eave.rotation.y = Math.PI / 4;
      eave.position.y = yBase + 2.28;
      eave.castShadow = true;
      pagoda.add(eave);
    }
    const sorin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.18, 2.8, 12),
      new THREE.MeshStandardMaterial({ color: '#e6b84c', metalness: 0.88, roughness: 0.2 })
    );
    sorin.position.y = 0.85 + 5 * 2.38 + 1.3;
    pagoda.add(sorin);
    root.add(pagoda);
    addCollider(-16.8, -11.2, 3.2, 8.8);

    const torii = new THREE.Group();
    torii.position.set(8, -0.4, 25.5);
    for (const sx of [-2.1, 2.1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 5.2, 16), vermilion);
      col.position.set(sx, 2.6, 0);
      col.castShadow = true;
      torii.add(col);
    }
    const kasagi = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.36, 0.54), darkTile);
    kasagi.position.y = 5.25;
    torii.add(kasagi);
    const shimaki = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.28, 0.42), vermilion);
    shimaki.position.y = 4.95;
    torii.add(shimaki);
    const nuki = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.24, 0.28), vermilion);
    nuki.position.y = 3.95;
    torii.add(nuki);
    root.add(torii);

    for (const [tx, tz, ts] of [
      [-22, 14, 1.15],
      [-18, 18, 1.0],
      [-9, 17, 1.1],
      [-4, 19, 0.95],
      [15, 17, 1.15],
      [21, 14, 1.05],
      [24, 19, 1.0],
      [-24, 2, 1.2],
      [18, 5, 1.1],
      [6, 8, 1.0],
      [-5, 4, 1.05],
      [12, -4, 1.15],
    ]) {
      addOrganicTree(tx, tz, ts, false);
    }
    for (const lx of [-6, 2, 13]) {
      addLanternPost(lx, 20, 2.4);
    }

    // Traditional Japanese Lakeside Shoji Tea Pavilion (数寄屋造望岳茶亭)
    const hinokiMat = new THREE.MeshStandardMaterial({ color: '#7a5230', roughness: 0.68 });
    const shojiMat = new THREE.MeshStandardMaterial({
      color: '#fff6dc',
      emissive: new THREE.Color('#ffb74d'),
      emissiveIntensity: 0.55,
      roughness: 0.4,
    });
    nightEmissives.push({ mat: shojiMat, color: new THREE.Color('#ffb74d'), maxIntensity: 2.2 });

    const teaY = computeBiomeGroundHeight(biome, 17, 10);
    const teaHouse = new THREE.Group();
    teaHouse.position.set(17, teaY, 10);
    teaHouse.rotation.y = -0.32;

    const engawa = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.46, 5.2), hinokiMat);
    engawa.position.y = 0.23;
    engawa.castShadow = true;
    teaHouse.add(engawa);

    // Glowing Washi Shoji core + corner cedar posts
    const shojiCore = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.45, 3.2), shojiMat);
    shojiCore.position.set(0, 1.68, -0.3);
    teaHouse.add(shojiCore);
    for (const px of [-2.85, 2.85]) {
      for (const pz of [-2.25, 2.25]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.65, 0.18), hinokiMat);
        post.position.set(px, 1.76, pz);
        teaHouse.add(post);
      }
    }
    // Red-cloth outdoor tea bench (野点席) facing Lake Kawaguchi & Mt. Fuji
    const teaBench = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 0.72), vermilion);
    teaBench.position.set(0, 0.66, 1.85);
    teaHouse.add(teaBench);

    // Irimoya Dark Kawara-Tile Roof
    const teaRoof = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 4.9, 1.55, 4), darkTile);
    teaRoof.rotation.y = Math.PI / 4;
    teaRoof.position.y = 3.72;
    teaRoof.castShadow = true;
    teaHouse.add(teaRoof);

    // Framed Clickable Hokusai Ukiyo-e Scroll mounted on the Tea Pavilion front Tokonoma wall
    const fujiArt = dest.hotspots.find((h) => h.artwork)?.artwork;
    addWallMountedPainting(
      teaHouse,
      0,
      1.78,
      1.36,
      0,
      1.45,
      0.98,
      './artworks/red_fuji.jpg',
      false,
      fujiArt
    );

    root.add(teaHouse);
    addCollider(13.8, 20.2, 7.3, 12.7);

    // Curved Vermilion Taiko Drum Bridge (朱漆太鼓桥) along the Lakeside Promenade
    const bridgeY = computeBiomeGroundHeight(biome, -2, 19.2);
    const drumBridge = new THREE.Group();
    drumBridge.position.set(-2, bridgeY, 19.2);
    for (let seg = -4; seg <= 4; seg++) {
      const u = seg / 4;
      const archY = Math.cos(u * Math.PI * 0.46) * 0.72;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 2.2), hinokiMat);
      plank.position.set(seg * 0.66, archY, 0);
      plank.rotation.z = -Math.sin(u * Math.PI * 0.46) * 0.26;
      drumBridge.add(plank);
      for (const rz of [-1.02, 1.02]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.78, 0.1), vermilion);
        post.position.set(seg * 0.66, archY + 0.42, rz);
        drumBridge.add(post);
      }
    }
    for (const rz of [-1.02, 1.02]) {
      const topRail = new THREE.Mesh(
        new THREE.TorusGeometry(3.5, 0.06, 8, 20, Math.PI * 0.56),
        vermilion
      );
      topRail.rotation.z = Math.PI * 0.22;
      topRail.position.set(0, -1.92, rz);
      drumBridge.add(topRail);
    }
    root.add(drumBridge);

    // Carved Granite Toro Stone Lanterns (石灯笼) lining the Sakura Path
    const toroStoneMat = new THREE.MeshStandardMaterial({
      map: stoneDiff,
      normalMap: stoneNor,
      roughness: 0.78,
    });
    for (const [lx, lz] of [
      [-11, 15.5],
      [-6.5, 17.5],
      [2.5, 18.2],
      [11.5, 16.5],
    ]) {
      const ly = computeBiomeGroundHeight(biome, lx, lz);
      const toro = new THREE.Group();
      toro.position.set(lx, ly, lz);
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.95, 8), toroStoneMat);
      ped.position.y = 0.48;
      toro.add(ped);
      const firebox = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), shojiMat);
      firebox.position.y = 1.15;
      toro.add(firebox);
      const kasa = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.34, 6), toroStoneMat);
      kasa.position.y = 1.5;
      toro.add(kasa);
      root.add(toro);
      addCollider(lx - 0.32, lx + 0.32, lz - 0.32, lz + 0.32);
    }

    // Traditional Wooden Rowboat (和船) drifting peacefully on Lake Kawaguchi
    const wasen = new THREE.Group();
    const wHull = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.42, 1.3), hinokiMat);
    wHull.position.y = 0.2;
    wasen.add(wHull);
    const wLantern = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), shojiMat);
    wLantern.position.set(2.1, 0.75, 0);
    wasen.add(wLantern);
    wasen.position.set(-4, dest.waterLevel + 0.05, 31);
    root.add(wasen);
    waterBoats.push({
      mesh: wasen,
      baseX: -3,
      baseY: dest.waterLevel + 0.05,
      baseZ: 31,
      ampX: 11,
      speed: 0.14,
      phase: 0.7,
    });
  } else if (biome === 'desert_oasis') {
    const limestoneMat = new THREE.MeshStandardMaterial({
      color: '#dfc088',
      map: limestoneDiff,
      normalMap: limestoneNor,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.84,
    });
    const casingMat = new THREE.MeshStandardMaterial({
      map: marbleDiff,
      color: '#f2e6cf',
      normalMap: limestoneNor,
      roughness: 0.5,
    });

    const graniteChamberMat = new THREE.MeshStandardMaterial({
      color: '#8f5d52',
      map: marbleDiff,
      normalMap: limestoneNor,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.38,
      metalness: 0.1,
    });
    const goldEgyptMat = new THREE.MeshStandardMaterial({
      color: '#dfb14b',
      roughness: 0.24,
      metalness: 0.86,
    });

    // Stepped Limestone Courses Pyramid Helper (with optional Walk-In South Chevron Portal & King's Chamber!)
    const buildSteppedGizaPyramid = (
      px: number,
      pz: number,
      baseW: number,
      totalH: number,
      tiers: number,
      hasTuraApexCap: boolean,
      walkInInterior = false
    ) => {
      const pg = new THREE.Group();
      pg.position.set(px, 0, pz);
      const tierH = totalH / tiers;
      for (let t = 0; t < tiers; t++) {
        const frac = 1 - t / tiers;
        const w = baseW * frac;
        const isCap = hasTuraApexCap && t >= tiers * 0.72;
        const mat = isCap ? casingMat : limestoneMat;
        const yCenter = t * tierH + tierH * 0.5;

        if (walkInInterior && t < 8) {
          // Carve open the interior King's Chamber hollow up to y=8.1m (above 6.9m granite ceiling beams),
          // and keep the 3.4m-wide South Entrance Portal open on tiers 0..4!
          const portalHalf = 1.72;
          const backDepth = Math.max(4.0, w - 4.5);
          const northBlock = new THREE.Mesh(
            new THREE.BoxGeometry(w, tierH * 1.02, 5.2),
            mat
          );
          northBlock.position.set(0, yCenter, -w * 0.5 + 2.6);
          pg.add(northBlock);

          for (const side of [-1, 1]) {
            const sideW = Math.max(1.8, (w - 9.4) * 0.5);
            const flank = new THREE.Mesh(
              new THREE.BoxGeometry(sideW, tierH * 1.02, backDepth),
              mat
            );
            flank.position.set(side * (w * 0.5 - sideW * 0.5), yCenter, 0);
            flank.castShadow = true;
            pg.add(flank);
          }

          if (t < 5) {
            for (const side of [-1, 1]) {
              const southFlankW = Math.max(1.5, w * 0.5 - portalHalf);
              const southFlank = new THREE.Mesh(
                new THREE.BoxGeometry(southFlankW, tierH * 1.02, 4.6),
                mat
              );
              southFlank.position.set(
                side * (portalHalf + southFlankW * 0.5),
                yCenter,
                w * 0.5 - 2.3
              );
              southFlank.castShadow = true;
              pg.add(southFlank);
            }
          } else {
            const southLintel = new THREE.Mesh(
              new THREE.BoxGeometry(w, tierH * 1.02, 5.2),
              mat
            );
            southLintel.position.set(0, yCenter, w * 0.5 - 2.6);
            southLintel.castShadow = true;
            pg.add(southLintel);
          }
        } else {
          const slab = new THREE.Mesh(
            new THREE.BoxGeometry(w, tierH * 1.02, w),
            mat
          );
          slab.position.y = yCenter;
          slab.castShadow = true;
          slab.receiveShadow = true;
          pg.add(slab);
        }
      }

      if (walkInInterior) {
        // Monumental Al-Ma'mun / Original Megalithic Chevron Relieving Gable Stones above South Portal (z = pz + baseW*0.5)
        const portalZ = baseW * 0.5 - 0.15;
        for (const side of [-1, 1]) {
          const chevron = new THREE.Mesh(
            new THREE.BoxGeometry(2.7, 0.72, 1.35),
            casingMat
          );
          chevron.position.set(side * 0.96, 5.45, portalZ);
          chevron.rotation.z = -side * 0.54;
          pg.add(chevron);
        }

        // Bilingual Wayfinding Sign beside the Great Pyramid Entrance
        const signTex = createWayfindingSignTexture([
          { title: '胡夫大金字塔 · 步入式墓室入口', sub: 'GREAT PYRAMID · GRAND GALLERY & KING’S CHAMBER' },
          { title: '↑ 沿火把大甬道直入红花岗岩国王墓室', sub: '石棺与星象铭碑支持直接点击鉴赏' },
        ]);
        const signPost = new THREE.Mesh(
          new THREE.BoxGeometry(2.2, 0.85, 0.1),
          new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.35 })
        );
        signPost.position.set(3.2, 1.45, portalZ + 1.15);
        pg.add(signPost);

        // Interior Ascending Grand Gallery & Aswan Red Granite King's Chamber (local z: +16.2 -> -4.2)
        const outerGroundY = computeBiomeGroundHeight(biome, px, pz + 17.0);
        const chamberY = 1.65;

        // Ramp floor mesh (local z: 16.5 -> 4.0)
        const rampLen = 12.6;
        const rampRise = chamberY - outerGroundY;
        const rampMesh = new THREE.Mesh(
          new THREE.BoxGeometry(3.4, 0.24, rampLen),
          graniteChamberMat
        );
        rampMesh.position.set(0, (outerGroundY + chamberY) * 0.5 - 0.1, 10.25);
        rampMesh.rotation.x = Math.atan2(rampRise, rampLen);
        pg.add(rampMesh);

        // Corridor granite walls & corbelled ceiling ribs
        for (const side of [-1, 1]) {
          const cWall = new THREE.Mesh(
            new THREE.BoxGeometry(0.45, 5.4, 13.0),
            graniteChamberMat
          );
          cWall.position.set(side * 1.85, 2.8, 10.2);
          pg.add(cWall);
        }

        // King's Chamber polished Red Granite Floor, Walls & 5-Beam Megalithic Ceiling (local x in [-4.5, 4.5], z in [-4.5, 4.0])
        const chamberFloor = new THREE.Mesh(
          new THREE.BoxGeometry(9.2, 0.24, 8.8),
          graniteChamberMat
        );
        chamberFloor.position.set(0, chamberY - 0.12, -0.2);
        pg.add(chamberFloor);

        const chamberBackWall = new THREE.Mesh(
          new THREE.BoxGeometry(9.4, 5.6, 0.5),
          graniteChamberMat
        );
        chamberBackWall.position.set(0, chamberY + 2.7, -4.5);
        pg.add(chamberBackWall);

        for (const side of [-1, 1]) {
          const chamberSideWall = new THREE.Mesh(
            new THREE.BoxGeometry(0.5, 5.6, 9.0),
            graniteChamberMat
          );
          chamberSideWall.position.set(side * 4.55, chamberY + 2.7, -0.2);
          pg.add(chamberSideWall);

          const southJamb = new THREE.Mesh(
            new THREE.BoxGeometry(2.85, 5.6, 0.5),
            graniteChamberMat
          );
          southJamb.position.set(side * 3.12, chamberY + 2.7, 4.05);
          pg.add(southJamb);
        }

        // 5 Monolithic Aswan Granite Ceiling Beams
        for (let b = 0; b < 5; b++) {
          const beam = new THREE.Mesh(
            new THREE.BoxGeometry(9.4, 0.65, 1.62),
            graniteChamberMat
          );
          beam.position.set(0, chamberY + 5.35, -3.5 + b * 1.75);
          pg.add(beam);
        }

        // Warm Fire Braziers lighting the Grand Gallery & King's Chamber
        const flameMat = new THREE.MeshStandardMaterial({
          color: '#ffd166',
          emissive: new THREE.Color('#ff8c1a'),
          emissiveIntensity: 2.2,
          roughness: 0.2,
        });
        for (const [bx, by, bz] of [
          [-1.3, outerGroundY + 0.9, 13.0],
          [1.3, outerGroundY + 1.35, 7.2],
          [-3.7, chamberY + 1.1, 2.8],
          [3.7, chamberY + 1.1, 2.8],
          [-3.7, chamberY + 1.1, -3.4],
          [3.7, chamberY + 1.1, -3.4],
        ]) {
          const stand = new THREE.Mesh(
            new THREE.CylinderGeometry(0.22, 0.14, 0.95, 10),
            goldEgyptMat
          );
          stand.position.set(bx, by - 0.5, bz);
          pg.add(stand);
          const ember = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 10), flameMat);
          ember.position.set(bx, by + 0.14, bz);
          pg.add(ember);
        }

        const galleryTorch = new THREE.PointLight('#ff9f40', 2.8, 18);
        galleryTorch.position.set(px, chamberY + 2.4, pz + 8.5);
        root.add(galleryTorch);
        const chamberTorch = new THREE.PointLight('#ffb04f', 4.2, 22);
        chamberTorch.position.set(px, chamberY + 3.6, pz - 0.5);
        root.add(chamberTorch);

        // Khufu's Monolithic Red Granite Sarcophagus (Raycast-Clickable!)
        const chamberArt = dest.hotspots.find((h) => h.id === 'giza-kings-chamber')?.artwork;
        const sarcophagus = new THREE.Group();
        sarcophagus.position.set(0, chamberY, -1.2);
        if (chamberArt) {
          sarcophagus.userData.inspectArtwork = chamberArt;
        }
        const cofferBase = new THREE.Mesh(
          new THREE.BoxGeometry(1.18, 0.98, 2.38),
          graniteChamberMat
        );
        cofferBase.position.y = 0.49;
        cofferBase.castShadow = true;
        sarcophagus.add(cofferBase);
        const cofferRim = new THREE.Mesh(
          new THREE.BoxGeometry(1.26, 0.1, 2.46),
          goldEgyptMat
        );
        cofferRim.position.y = 0.99;
        sarcophagus.add(cofferRim);
        pg.add(sarcophagus);

        // Royal Golden Pharaoh Altar & Star-Alignment Relief on North Wall (Raycast-Clickable!)
        const starArt = dest.hotspots.find((h) => h.id === 'giza-khufu')?.artwork;
        const altar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.05, 0.95), graniteChamberMat);
        altar.position.set(0, chamberY + 0.52, -3.65);
        if (starArt) altar.userData.inspectArtwork = starArt;
        pg.add(altar);
        mountReal3DSculpture({
          parent: pg,
          glbUrl: './models/sculptures/nefertiti_bust.glb',
          x: 0,
          pedestalTopY: chamberY + 1.05,
          z: -3.65,
          rotY: 0,
          targetHeight: 1.25,
          overrideMaterial: goldEgyptMat,
          delayMs: 140,
          artwork: starArt,
        });

        // Register Walkable 3D Floor Decks & Split Hollow Colliders for Khufu
        addFloorDeck({
          minX: px - 1.7,
          maxX: px + 1.7,
          minZ: pz + 4.0,
          maxZ: pz + 16.8,
          getY: (_x, z) => {
            const t = THREE.MathUtils.clamp((pz + 16.6 - z) / 12.6, 0, 1);
            return THREE.MathUtils.lerp(outerGroundY, chamberY, t);
          },
          ceilingY: 6.4,
          floorTag: '0F',
        });
        addFloorDeck({
          minX: px - 4.35,
          maxX: px + 4.35,
          minZ: pz - 4.3,
          maxZ: pz + 4.05,
          getY: () => chamberY,
          ceilingY: chamberY + 5.1,
          floorTag: '0F',
        });
        addIndoorZone(px - 4.4, px + 4.4, pz - 4.4, pz + 16.4, chamberY + 5.1);

        // Outer & inner colliders leaving the South Portal -> Corridor -> King's Chamber completely open!
        const half = baseW * 0.48;
        addCollider(px - half, px - 4.4, pz - half, pz + half); // West pyramid mass
        addCollider(px + 4.4, px + half, pz - half, pz + half); // East pyramid mass
        addCollider(px - 4.5, px + 4.5, pz - half, pz - 4.25); // North mass behind chamber
        addCollider(px - 4.5, px - 1.68, pz + 4.0, pz + half); // South-west corridor wall
        addCollider(px + 1.68, px + 4.5, pz + 4.0, pz + half); // South-east corridor wall
        addCollider(px - 0.72, px + 0.72, pz - 2.5, pz - 0.1); // Sarcophagus plinth collider
      } else {
        addCollider(px - baseW * 0.48, px + baseW * 0.48, pz - baseW * 0.48, pz + baseW * 0.48);
      }

      root.add(pg);
    };

    buildSteppedGizaPyramid(-18, -16, 33, 22.5, 22, false, true); // Walk-In Great Pyramid of Khufu!
    buildSteppedGizaPyramid(17, -25, 29, 20.4, 20, true, false); // Khafre with Tura Limestone Crown!
    buildSteppedGizaPyramid(37, -10, 16.5, 11.6, 14, false, false); // Menkaure

    const sy = computeBiomeGroundHeight(biome, 14, 12);
    const sphinx = new THREE.Group();
    sphinx.position.set(14, sy, 12);
    sphinx.rotation.y = Math.PI / 2;
    const lionBody = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.2, 10.5), limestoneMat);
    lionBody.position.y = 1.6;
    lionBody.castShadow = true;
    sphinx.add(lionBody);
    for (const px of [-1.4, 1.4]) {
      const paw = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 4.4), limestoneMat);
      paw.position.set(px, 0.55, 6.8);
      sphinx.add(paw);
    }
    // Real 3D Scanned Royal Egyptian Pharaoh Head carved in weathered Giza limestone
    mountReal3DSculpture({
      parent: sphinx,
      glbUrl: './models/sculptures/nefertiti_bust.glb',
      x: 0,
      pedestalTopY: 3.05,
      z: 3.8,
      rotY: 0,
      targetHeight: 3.3,
      overrideMaterial: limestoneMat,
      delayMs: 120,
    });
    root.add(sphinx);
    addCollider(8, 22, 9.5, 14.5);

    for (const px of [-18, -10, -3, 8, 18, 25]) {
      addOrganicTree(px, 34, 1.1, false);
    }
    for (const tx of [-8, 4, 16]) {
      addLanternPost(tx, 26, 2.6, '#ff9f43');
    }

    // Sphinx Valley Temple Megalithic Aswan Granite Colonnade (Open walkable pillars!)
    for (const gx of [1.5, 5.5]) {
      for (const gz of [14, 18.2, 22.4]) {
        const py = computeBiomeGroundHeight(biome, gx, gz);
        const pillar = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 4.4, 0.95),
          graniteChamberMat
        );
        pillar.position.set(gx, py + 2.2, gz);
        pillar.castShadow = true;
        root.add(pillar);
        addCollider(gx - 0.55, gx + 0.55, gz - 0.55, gz + 0.55);
      }
      const lintelY = computeBiomeGroundHeight(biome, gx, 18.2) + 4.55;
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.72, 9.6), graniteChamberMat);
      lintel.position.set(gx, lintelY, 18.2);
      lintel.castShadow = true;
      root.add(lintel);
    }

    // Traditional Nile White-Sailed Wooden Felucca gliding along the Oasis Riverbank
    const felucca = new THREE.Group();
    const fHull = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 0.65, 2.0),
      new THREE.MeshStandardMaterial({ color: '#6f472b', roughness: 0.7 })
    );
    fHull.position.y = 0.28;
    felucca.add(fHull);
    const fMast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.08, 6.2, 8),
      new THREE.MeshStandardMaterial({ color: '#5c3a21' })
    );
    fMast.position.set(0.3, 3.3, 0);
    felucca.add(fMast);
    const lateenShape = new THREE.Shape();
    lateenShape.moveTo(-3.1, 0.2);
    lateenShape.lineTo(2.6, 1.1);
    lateenShape.lineTo(1.2, 5.8);
    lateenShape.closePath();
    const lateenSail = new THREE.Mesh(
      new THREE.ShapeGeometry(lateenShape),
      new THREE.MeshStandardMaterial({ color: '#fbf6ec', side: THREE.DoubleSide, roughness: 0.6 })
    );
    lateenSail.position.set(0, 0.6, 0);
    felucca.add(lateenSail);
    felucca.position.set(0, dest.waterLevel + 0.06, 44);
    root.add(felucca);
    waterBoats.push({
      mesh: felucca,
      baseX: 2,
      baseY: dest.waterLevel + 0.06,
      baseZ: 44,
      ampX: 22,
      speed: 0.15,
      phase: 1.5,
    });
  } else {
    const pier = new THREE.Mesh(
      new THREE.BoxGeometry(7, 0.32, 12),
      new THREE.MeshStandardMaterial({ color: '#7a5638', normalMap: stoneNor, roughness: 0.8 })
    );
    pier.position.set(0, 0.0, 25.5);
    root.add(pier);

    campfireFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 1.05, 12),
      new THREE.MeshBasicMaterial({ color: '#ff851b' })
    );
    campfireFlame.position.set(0, 0.65, 20.5);
    root.add(campfireFlame);

    const fireLight = new THREE.PointLight('#ff8c2b', 2.4, 20);
    fireLight.position.set(0, 1.4, 20.5);
    root.add(fireLight);
    nightLights.push({ light: fireLight, maxIntensity: 3.5 });

    for (const [tx, tz, sc] of [
      [-16, 8, 1.15],
      [-10, -4, 1.25],
      [12, 6, 1.1],
      [20, -2, 1.2],
      [-22, -10, 1.3],
      [16, 14, 1.0],
      [-12, 16, 1.05],
    ]) {
      addOrganicTree(tx, tz, sc, false);
    }
  }

  fountainMgr.finalize();

  // Multi-Story 3D Floor Deck Resolver (supports B1 y=-4.5m <-> 0F y=0.0m <-> 1F y=+4.8m & walkable staircases!)
  const resolveActiveDeck = (
    x: number,
    z: number,
    currentY = 0
  ): { y: number; ceilingY: number | null; floorTag: LouvreFloorTag } | null => {
    if (floorDecks.length === 0) return null;
    let bestReachable: { y: number; ceilingY: number | null; floorTag: LouvreFloorTag } | null =
      null;
    let lowestContaining: { y: number; ceilingY: number | null; floorTag: LouvreFloorTag } | null =
      null;

    for (let i = 0; i < floorDecks.length; i++) {
      const d = floorDecks[i];
      if (x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ) {
        const dy = d.getY(x, z);
        if (!lowestContaining || dy < lowestContaining.y) {
          lowestContaining = { y: dy, ceilingY: d.ceilingY, floorTag: d.floorTag };
        }
        // Step-up threshold 1.18m easily climbs any stair step while preventing snapping upward 4.5m through ceilings!
        if (dy <= currentY + 1.18) {
          if (!bestReachable || dy > bestReachable.y) {
            bestReachable = { y: dy, ceilingY: d.ceilingY, floorTag: d.floorTag };
          }
        }
      }
    }
    return bestReachable || lowestContaining;
  };

  const getGroundHeight = (x: number, z: number, currentY = 0): number => {
    const deck = resolveActiveDeck(x, z, currentY);
    if (deck) return deck.y;
    return computeBiomeGroundHeight(biome, x, z);
  };

  const getFloorTag = (x: number, z: number, currentY = 0): LouvreFloorTag => {
    const deck = resolveActiveDeck(x, z, currentY);
    if (deck) return deck.floorTag;
    if (currentY < -1.8) return 'B1';
    if (currentY > 2.4) return '1F';
    return '0F';
  };

  // Bulletproof 3D Height-Aware Circle-vs-AABB Minimum Translation Vector (MTV) Push-Out + Swept Sub-Stepping!
  const pushCircleOutOfColliders = (
    cx: number,
    cz: number,
    r: number,
    curY = 0
  ): { x: number; z: number } => {
    let x = cx;
    let z = cz;
    for (let pass = 0; pass < 3; pass++) {
      let anyHit = false;
      for (let i = 0; i < colliders.length; i++) {
        const b = colliders[i];
        // Ignore walls on different floors (below ankle step-up curY+0.32 or above head curY+1.65)
        if (b.maxY <= curY + 0.32 || b.minY >= curY + 1.65) continue;

        const closestX = Math.max(b.minX, Math.min(x, b.maxX));
        const closestZ = Math.max(b.minZ, Math.min(z, b.maxZ));
        const dx = x - closestX;
        const dz = z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < r * r) {
          anyHit = true;
          if (distSq > 1e-7) {
            const dist = Math.sqrt(distSq);
            const push = r - dist + 0.002;
            x += (dx / dist) * push;
            z += (dz / dist) * push;
          } else {
            const penLeft = x - b.minX;
            const penRight = b.maxX - x;
            const penTop = z - b.minZ;
            const penBot = b.maxZ - z;
            const minPen = Math.min(penLeft, penRight, penTop, penBot);
            if (minPen === penLeft) x = b.minX - r - 0.002;
            else if (minPen === penRight) x = b.maxX + r + 0.002;
            else if (minPen === penTop) z = b.minZ - r - 0.002;
            else z = b.maxZ + r + 0.002;
          }
        }
      }
      if (!anyHit) break;
    }
    return { x, z };
  };

  const overlapsAnyWallAtY = (x: number, y: number, z: number, r: number): boolean => {
    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      if (y < b.minY - 0.12 || y > b.maxY + 0.12) continue;
      const closestX = Math.max(b.minX, Math.min(x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(z, b.maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      if (dx * dx + dz * dz < r * r) return true;
    }
    for (let i = 0; i < slabBoxes.length; i++) {
      const sb = slabBoxes[i];
      if (y < sb.minY - 0.22 || y > sb.maxY + 0.22) continue;
      if (x >= sb.minX - 0.2 && x <= sb.maxX + 0.2 && z >= sb.minZ - 0.2 && z <= sb.maxZ + 0.2) {
        return true;
      }
    }
    return false;
  };

  const resolveMovement = (
    prevX: number,
    prevZ: number,
    nextX: number,
    nextZ: number,
    radius = 0.48,
    currentY = 0
  ): { x: number; z: number } => {
    const totalMove = Math.hypot(nextX - prevX, nextZ - prevZ);
    const subSteps = Math.max(1, Math.ceil(totalMove / 0.12));
    const stepDX = (nextX - prevX) / subSteps;
    const stepDZ = (nextZ - prevZ) / subSteps;
    let curX = prevX;
    let curZ = prevZ;
    let stepY = currentY;
    for (let s = 1; s <= subSteps; s++) {
      const pushed = pushCircleOutOfColliders(curX + stepDX, curZ + stepDZ, radius, stepY);
      curX = pushed.x;
      curZ = pushed.z;
      stepY = getGroundHeight(curX, curZ, stepY);
    }
    return { x: curX, z: curZ };
  };

  const getIndoorCeiling = (x: number, z: number, currentY = 0): number | null => {
    const deck = resolveActiveDeck(x, z, currentY);
    if (deck) return deck.ceilingY;
    for (let i = 0; i < indoorZones.length; i++) {
      const iz = indoorZones[i];
      if (x >= iz.minX && x <= iz.maxX && z >= iz.minZ && z <= iz.maxZ) {
        return iz.ceilingY;
      }
    }
    return null;
  };

  const clipCameraRay = (focus: THREE.Vector3, desiredCam: THREE.Vector3): THREE.Vector3 => {
    const out = desiredCam.clone();
    const approxFootY = focus.y - 1.38;
    const playerCeiling = getIndoorCeiling(focus.x, focus.z, approxFootY);

    // Fine 28-step 3D ray march from player shoulder -> desiredCam across multi-story floors & walls!
    const steps = 28;
    for (let s = 2; s <= steps; s++) {
      const t = s / steps;
      const sx = focus.x + (desiredCam.x - focus.x) * t;
      const sy = focus.y + (desiredCam.y - focus.y) * t;
      const sz = focus.z + (desiredCam.z - focus.z) * t;

      const hitWall = overlapsAnyWallAtY(sx, sy, sz, 0.36);
      const stepCeiling = getIndoorCeiling(sx, sz, approxFootY);
      const hitRoof =
        playerCeiling !== null &&
        ((approxFootY > -0.5 && stepCeiling === null) || sy > playerCeiling - 0.5);

      if (hitWall || hitRoof) {
        const hitT = s / steps;
        const safeT = Math.max(0.05, Math.min(hitT - 0.04, (s - 1.4) / steps));
        out.set(
          focus.x + (desiredCam.x - focus.x) * safeT,
          focus.y + (desiredCam.y - focus.y) * safeT,
          focus.z + (desiredCam.z - focus.z) * safeT
        );
        break;
      }
    }

    const camPushed = pushCircleOutOfColliders(out.x, out.z, 0.36, out.y - 0.9);
    out.x = camPushed.x;
    out.z = camPushed.z;

    const camFloorY = getGroundHeight(out.x, out.z, approxFootY);
    out.y = Math.max(out.y, camFloorY + 0.36);
    if (playerCeiling !== null) {
      out.y = Math.min(out.y, playerCeiling - 0.48);
    }
    return out;
  };

  const applySeason = (season: SeasonId) => {
    const leafColors: Record<SeasonId, string> = {
      spring: biome === 'fuji_lake' ? '#f6a6b8' : '#65b869',
      summer: '#37823e',
      autumn: '#db6828',
      winter: '#eaf2f8',
    };
    const col = new THREE.Color(leafColors[season]);
    foliageMeshes.forEach((m) => {
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.color.copy(col);
    });
    botanicalTrees.forEach((tree) => updateTreeSeason(tree, season));

    for (const g of groundMatList) {
      if (season === 'winter' && biome !== 'desert_oasis') {
        g.mat.color.copy(g.baseColor).lerp(new THREE.Color('#f1f6fb'), 0.72);
      } else if (season === 'autumn') {
        g.mat.color.copy(g.baseColor).lerp(new THREE.Color('#c89656'), 0.2);
      } else if (season === 'spring') {
        g.mat.color.copy(g.baseColor).lerp(new THREE.Color('#95bd80'), 0.14);
      } else {
        g.mat.color.copy(g.baseColor);
      }
    }
  };

  applySeason(dest.recommendedSeason);

  const updateDynamic = (
    dt: number,
    elapsed: number,
    nightFactor: number,
    twilightFactor: number
  ) => {
    const glowAmt = Math.max(nightFactor, twilightFactor * 0.65);
    for (const item of nightEmissives) {
      item.mat.emissiveIntensity = 0.25 + glowAmt * item.maxIntensity;
    }
    for (const nl of nightLights) {
      nl.light.intensity = 0.6 + glowAmt * nl.maxIntensity;
    }

    // Update Newtonian water fountain droplets, normal-mapped pool ripples & splash rings
    fountainMgr.update(dt, elapsed);


    // Gentle botanical breeze rustling across tree canopies
    for (let i = 0; i < botanicalTrees.length; i++) {
      const tr = botanicalTrees[i];
      tr.canopyGroup.rotation.z = Math.sin(elapsed * 1.35 + tr.phaseOffset) * 0.024;
      tr.canopyGroup.rotation.x = Math.cos(elapsed * 1.05 + tr.phaseOffset * 0.7) * 0.018;
    }

    if (windmillSails) {
      windmillSails.rotation.z += dt * 0.65;
    }
    if (campfireFlame) {
      campfireFlame.scale.set(
        1 + Math.sin(elapsed * 11) * 0.12,
        0.92 + Math.cos(elapsed * 14) * 0.16,
        1 + Math.cos(elapsed * 9) * 0.12
      );
    }

    for (let b = 0; b < waterBoats.length; b++) {
      const wb = waterBoats[b];
      const t = elapsed * wb.speed + wb.phase;
      wb.mesh.position.x = wb.baseX + Math.sin(t) * wb.ampX;
      wb.mesh.position.y = wb.baseY + Math.sin(elapsed * 1.6 + wb.phase) * 0.05;
      wb.mesh.rotation.z = Math.sin(elapsed * 1.3 + wb.phase) * 0.025;
      if (wb.ampX > 2) {
        wb.mesh.rotation.y = Math.cos(t) >= 0 ? 0 : Math.PI;
      }
    }

    gisLayer.updateNightWindows(nightFactor);

    birdMixers.forEach((m) => m.update(dt));
    birdFlock.children.forEach((bird, idx) => {
      bird.position.x += dt * 2.2;
      bird.position.y = 18 + Math.sin(elapsed * 0.9 + idx) * 1.2;
      if (bird.position.x > 46) bird.position.x = -46;
    });
  };

  const dispose = () => {
    biomeDisposed = true;
    if (birdLoadTimer) clearTimeout(birdLoadTimer);
    for (const m of birdMixers) {
      m.stopAllAction();
      m.uncacheRoot(m.getRoot());
    }
    gisLayer.dispose();
    fountainMgr.dispose();
    disposeObjectTree(root);
    [
      cobbleDiff,
      cobbleNor,
      stoneDiff,
      stoneNor,
      limestoneDiff,
      limestoneNor,
      parquetDiff,
      parquetNor,
      marbleDiff,
      sandDiff,
      realSnowTex,
    ].forEach((t) => {
      if (t) t.dispose();
    });
  };

  return {
    root,
    getGroundHeight,
    getFloorTag,
    resolveMovement,
    getIndoorCeiling,
    clipCameraRay,
    applySeason,
    updateDynamic,
    dispose,
  };
}
