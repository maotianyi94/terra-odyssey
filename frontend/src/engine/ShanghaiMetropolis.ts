import * as T from 'three';
import { disposeObjectTree } from './disposeUtils';
import {
  DISNEY_POS,
  ORIENTAL_PEARL_POS,
  SHANGHAI_BOUNDS,
  SHANGHAI_RIVER,
  XINTIANDI_POS,
  huangpuBoatTransform,
} from '../data/shanghai';
import { DestinationConfig, SeasonId } from '../types';
import {
  RealisticFountainManager,
  RealisticTreeHandle,
  buildRealisticBotanicalTree,
  updateTreeSeason,
} from './BotanicalAndFountainEngine';
import { LouvreFloorTag, WallBox3D } from './LouvreAuthenticReplica';
import { Batch, floor, stone, tile } from './ParisGeometry';
import { BuiltSeineBoat, buildSeineBoat } from './SeineBoat';
import { BuiltShanghaiBundWest, buildShanghaiBundWest, getWaibaiduDeckHeight } from './ShanghaiBundWest';
import { BuiltShanghaiEast, buildShanghaiEast } from './ShanghaiLandmarksEast';
import {
  createShanghaiBrickMaterial,
  createShanghaiPavingMaterial,
  createShanghaiRoofMaterial,
} from './ShanghaiShaders';
import type { BuiltWorldBiome, IndoorZone, WorldSeat } from './WorldArchitectures';

/** Builds a pitched gable roof prism (ridge along Z, sloped eaves along ±X) for authentic Shanghai Shikumen townhouses! */
function createGableRoofGeometry(widthX: number, ridgeH: number, lengthZ: number): T.BufferGeometry {
  const hw = widthX * 0.5;
  const hl = lengthZ * 0.5;
  // 6 vertices: front/back eave-left, eave-right, ridge
  const v = [
    -hw, 0, -hl,   hw, 0, -hl,   0, ridgeH, -hl,
    -hw, 0,  hl,   hw, 0,  hl,   0, ridgeH,  hl,
  ];
  const idx = [
    0, 3, 5,  0, 5, 2, // West slope
    1, 2, 5,  1, 5, 4, // East slope
    0, 2, 1,           // North gable triangle
    3, 4, 5,           // South gable triangle
    0, 1, 4,  0, 4, 3, // Underside soffit
  ];
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Builds a crisp carved triangular classical Shikumen stone lintel pediment facing along ±X! */
function createShikumenPedimentGeometry(depthX: number, halfW: number, height: number): T.BufferGeometry {
  const hd = depthX * 0.5;
  const v = [
    -hd, 0, -halfW,   -hd, 0, halfW,   -hd, height, 0,
     hd, 0, -halfW,    hd, 0, halfW,    hd, height, 0,
  ];
  const idx = [
    3, 4, 5,           // +X face
    0, 2, 1,           // -X face
    0, 3, 5,  0, 5, 2, // North roof slope
    1, 2, 5,  1, 5, 4, // South roof slope
    0, 1, 4,  0, 4, 3, // Bottom soffit
  ];
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function makeShikumenBrickTexture(): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 16;
  const rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const isRedBand = r === 3 || r === 4 || r === 11 || r === 12;
    const offset = (r % 2) * 16;
    for (let col = -1; col < 9; col++) {
      const x = col * 32 + offset;
      const jitter = ((r * 7 + col * 13) % 14) - 7;
      if (isRedBand) {
        ctx.fillStyle = `rgb(${168 + jitter}, ${74 + Math.floor(jitter * 0.5)}, ${58 + Math.floor(jitter * 0.4)})`;
      } else {
        const g = 88 + jitter;
        ctx.fillStyle = `rgb(${g - 4}, ${g + 2}, ${g + 10})`;
      }
      ctx.fillRect(x + 1.2, r * rh + 1.2, 29.6, rh - 2.4);
    }
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(3, 2.5);
  return tex;
}

/**
 * Exact ground elevation across 380m Huangpu River, Bund Promenade, Waibaidu Bridge over Suzhou Creek,
 * North Cross-River Arch Bridge, Xintiandi Shikumen, Oriental Pearl 259m Skywalk, and Shanghai Disneyland.
 */
export function getShanghaiGroundHeight(x: number, z: number, currentY = 0): number {
  // 1. 东方明珠 259m 全透明悬空观光廊
  if (currentY > 160) {
    const distPearl = Math.hypot(x - ORIENTAL_PEARL_POS.x, z - ORIENTAL_PEARL_POS.z);
    if (distPearl <= ORIENTAL_PEARL_POS.skywalkOuterR + 1.6) {
      return ORIENTAL_PEARL_POS.skywalkY;
    }
  }

  // 2. 北侧跨黄浦江景观钢拱大桥 (Z ∈ [-321, -303], X ∈ [-214, +214])
  if (z >= -321 && z <= -303 && x >= -214 && x <= 214) {
    if (x < -190) return 0.6 + ((x + 214) / 24) * 2.6;
    if (x > 190) return 0.55 + ((214 - x) / 24) * 2.65;
    const u = (x + 190) / 380;
    return 3.2 + Math.sin(u * Math.PI) * 2.4;
  }

  // 3. 黄浦江 380m 宽主航道河床 (X ∈ (-190, +190))
  if (x > SHANGHAI_RIVER.westBankX && x < SHANGHAI_RIVER.eastBankX) {
    return -3.6;
  }

  // 4. 苏州河口与百年外白渡桥 (Suzhou Creek Z ∈ (-210, -186) & Waibaidu Bridge X ∈ [-225.5, -206.5])
  if (x <= SHANGHAI_RIVER.westBankX && z >= -218 && z <= -178) {
    if (x >= -225.5 && x <= -206.5) {
      return getWaibaiduDeckHeight(z);
    }
    if (z > -210 && z < -186) {
      return -3.4; // Suzhou Creek water channel
    }
  }

  // 5. 浦西 · 外滩亲水花岗岩观景长廊与台阶 (X ∈ [-220, -190], Z ∈ [-184, +285])
  if (x >= -220 && x <= -190 && z >= -184 && z <= 285) {
    if (x >= -214) return 1.85;
    const rampT = (x - -220) / 6;
    return 0.08 + rampT * 1.77;
  }
  if (x >= -214 && x <= -190 && (z < -210 || z > 285)) {
    return 0.6;
  }

  // 6. 浦西 · 新天地「屋里厢」石库门天井客堂间门槛
  const xtdX = XINTIANDI_POS.x; // -418
  if (x >= xtdX - 47 && x <= xtdX - 15.5 && z >= 87.5 && z <= 116.5) {
    return 0.16;
  }

  // 7. 浦东 · 东方明珠环形高台底座与台阶 (R <= 40.5m)
  const dPearl = Math.hypot(x - ORIENTAL_PEARL_POS.x, z - ORIENTAL_PEARL_POS.z);
  if (dPearl <= 40.5) {
    if (dPearl <= 34.2) return ORIENTAL_PEARL_POS.podiumY;
    const t = (40.5 - dPearl) / 6.3;
    return 0.35 + t * (ORIENTAL_PEARL_POS.podiumY - 0.35);
  }

  // 8. 上海迪士尼 · 奇幻童话城堡护城河、白玉石桥与皇家穹顶大厅岛台
  const dcx = x - DISNEY_POS.castleX;
  const dcz = z - DISNEY_POS.castleZ;
  if (Math.abs(dcx) <= 7.2 && dcz >= 28 && dcz <= 60) {
    if (dcz <= 50) return DISNEY_POS.castleFloorY;
    const bt = (60 - dcz) / 10;
    return 0.15 + bt * (DISNEY_POS.castleFloorY - 0.15);
  }
  if (Math.abs(dcx) <= 33 && Math.abs(dcz) <= 30) {
    return DISNEY_POS.castleFloorY;
  }
  if (Math.abs(dcx) < 48 && dcz > -44 && dcz < 48) {
    return -3.2;
  }

  // 9. 上海迪士尼 · 明日世界创极速光轮高架广场与坡道
  const dtx = x - DISNEY_POS.tronX;
  const dtz = z - DISNEY_POS.tronZ;
  if (dtx >= -50 && dtx <= 36 && Math.abs(dtz) <= 33) {
    return DISNEY_POS.tronPlazaY;
  }
  if (dtx >= -73 && dtx < -50 && Math.abs(dtz) <= 10.5) {
    const rt = (dtx - -73) / 23;
    return 0.15 + rt * (DISNEY_POS.tronPlazaY - 0.15);
  }

  // 10. 浦东陆家嘴滨江大道台地 vs 浦西街区地面
  if (x >= SHANGHAI_RIVER.eastBankX) {
    if (x <= 228) return 0.55;
    if (x <= 236) return 0.55 - ((x - 228) / 8) * 0.4;
    return 0.15;
  }
  return 0.06;
}

export function buildShanghaiMetropolis(_dest: DestinationConfig): BuiltWorldBiome {
  const root = new T.Group();
  root.name = 'shanghai-metropolis-biome';

  const walls: WallBox3D[] = [];
  const xtdX = XINTIANDI_POS.x; // -418
  const indoorZones: Array<IndoorZone & { minY: number }> = [
    // 新天地「屋里厢」石库门客堂间室内区
    {
      minX: xtdX - 46.5,
      maxX: xtdX - 24.5,
      minZ: 88.5,
      maxZ: 115.5,
      minY: -0.5,
      ceilingY: 5.2,
    },
    // 上海迪士尼「奇幻童话城堡 · 迎宾阁皇家穹顶大厅」室内区
    {
      minX: DISNEY_POS.castleX - 12.8,
      maxX: DISNEY_POS.castleX + 12.8,
      minZ: DISNEY_POS.castleZ - 12.8,
      maxZ: DISNEY_POS.castleZ + 12.8,
      minY: 0.5,
      ceilingY: 18.0,
    },
  ];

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
  // 1. 远景都市地平线、浦东陆家嘴滨江大道与两岸防洪岸壁
  // =========================================================================
  const stoneDiff = tile('limestone_diff', 0.14);
  const stoneNor = tile('limestone_nor', 0.14);
  const parquetDiff = tile('parquet_diff', 0.45);
  disposables.push(stoneDiff, stoneNor, parquetDiff);

  const horizonCityMat = trackMat(stone('#171f2c', 0.92, 0.04));
  // Far Puxi West of X = -190 & Far Pudong East of X = +190 (keeps 380m Huangpu River ribbon clean to horizon from 259m Skywalk!)
  floor(root, horizonCityMat, -4190, -0.32, 0, 8000, 16000);
  floor(root, horizonCityMat, 4190, -0.32, 430, 8000, 15000);
  floor(root, horizonCityMat, 4190, -0.32, -7920, 8000, 15660);

  const pudongPavingMat = trackMat(
    createShanghaiPavingMaterial({
      color: '#cfd6df',
      tileW: 1.8,
      tileH: 1.2,
      groutDark: 0.22,
      roughness: 0.78,
      cacheKey: 'pudong-paving',
    })
  );
  const bundGraniteMat = trackMat(
    createShanghaiPavingMaterial({
      color: '#ddd5c7',
      tileW: 1.45,
      tileH: 0.95,
      groutDark: 0.24,
      roughness: 0.72,
      cacheKey: 'metro-granite',
    })
  );
  const lawnGroundMat = trackMat(stone('#346e42', 0.92, 0.0));
  const castIronMat = trackMat(stone('#1e293b', 0.42, 0.74));
  const steelRailMat = trackMat(stone('#94a3b8', 0.28, 0.84));
  const warmLampMat = trackMat(
    new T.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: new T.Color('#fbbf24'),
      emissiveIntensity: 0.75,
      roughness: 0.2,
    })
  );

  // Pudong Ground Slabs split cleanly around Disney Castle Moat (X ∈ [997, 1093], Z ∈ [-89, +3])
  floor(root, pudongPavingMat, 593.5, 0.15, 0, 807, 760); // X: 190 .. 997
  floor(root, pudongPavingMat, 1186.5, 0.15, 0, 187, 760); // X: 1093 .. 1280
  floor(root, pudongPavingMat, 1045, 0.15, -234.5, 96, 291); // North of Castle Moat
  floor(root, pudongPavingMat, 1045, 0.15, 191.5, 96, 377); // South of Castle Moat

  // Lujiazui Central Park Greens & Disney Boulevard
  floor(root, lawnGroundMat, 365, 0.165, -92, 120, 120);
  floor(root, lawnGroundMat, 435, 0.165, 45, 95, 110);

  // Pudong Lujiazui Riverside Promenade (X ∈ [190, 228], top y = 0.55m, descending to y = -3.8m)
  const pudongQuayBatch = new Batch();
  pudongQuayBatch.box(pudongPavingMat, 209, -1.625, 0, 38, 4.35, 760);
  for (let z = -345; z <= 345; z += 20) {
    if (z > -323 && z < -301) continue; // Open for North Cross-River Bridge!
    pudongQuayBatch.column(castIronMat, 192.2, 2.5, z, 0.2, 3.9);
    pudongQuayBatch.box(warmLampMat, 192.2, 4.55, z, 0.48, 0.48, 0.48);
  }
  pudongQuayBatch.box(steelRailMat, 190.5, 1.5, -352, 0.18, 0.12, 58);
  pudongQuayBatch.box(steelRailMat, 190.5, 1.5, 30, 0.18, 0.12, 660);
  // Pudong Riverfront Park Raised Planters
  for (let z = -240; z <= 240; z += 36) {
    pudongQuayBatch.box(bundGraniteMat, 218, 0.8, z, 5.2, 0.5, 16);
    pudongQuayBatch.box(lawnGroundMat, 218, 1.08, z, 4.6, 0.1, 15.4);
  }
  pudongQuayBatch.finish(root, true);

  // Pudong Riverbank Safety Parapets (open at North Cross-River Bridge Z ∈ [-322, -302])
  walls.push(
    { minX: 189.6, maxX: 191.2, minZ: -302, maxZ: 360, minY: -2, maxY: 6 },
    { minX: 189.6, maxX: 191.2, minZ: -380, maxZ: -322, minY: -2, maxY: 6 }
  );

  // =========================================================================
  // 2. 浦西外滩 1–33 号万国建筑群 + 苏州河外白渡桥 + 二线天际线
  // =========================================================================
  const bundWest: BuiltShanghaiBundWest = buildShanghaiBundWest(walls);
  root.add(bundWest.group);

  // =========================================================================
  // 3. 上海新天地 · 石库门弄堂与可步入「屋里厢」天井客堂间 (X = -418, REBUILT FROM real_xintiandi.jpg!)
  // =========================================================================
  const xtdGroup = new T.Group();
  xtdGroup.name = 'shanghai-xintiandi-shikumen';
  root.add(xtdGroup);

  const xtdNightU = { value: 0 };
  // Authentic weathered Shanghai grey-blue Qing brick + subtle warm red-brick bands & cream mortar (world-meter scale!)
  const shikumenBrickMat = trackMat(
    createShanghaiBrickMaterial({
      baseHex: '#5e656f',
      mortarHex: '#d2ccc1',
      bandHex: '#9a4f3d',
      bandPeriod: 16,
      brickW: 0.26,
      brickH: 0.088,
      cacheKey: 'xtd-qing-brick',
    })
  );
  const quoinStoneMat = trackMat(
    createShanghaiPavingMaterial({
      color: '#e2dacb',
      tileW: 0.9,
      tileH: 0.45,
      groutDark: 0.22,
      roughness: 0.72,
      cacheKey: 'xtd-quoin-limestone',
    })
  );
  const roofTileMat = trackMat(
    createShanghaiRoofMaterial({
      baseHex: '#353e4a',
      ribHex: '#1f252e',
      scale: 1.35,
      roughness: 0.72,
      metalness: 0.08,
      mode: 'clay_tile',
      nightU: xtdNightU,
      cacheKey: 'xtd-clay-tile',
    })
  );
  const darkWoodMat = trackMat(stone('#261d17', 0.48, 0.12));
  const frenchWindowGlassMat = trackMat(
    new T.MeshStandardMaterial({
      color: '#1b2633',
      roughness: 0.14,
      metalness: 0.35,
      emissive: new T.Color('#fbbf24'),
      emissiveIntensity: 0.04,
    })
  );
  const vineFoliageMat = trackMat(stone('#2d5e31', 0.88, 0.02));
  const vineBloomMat = trackMat(stone('#c24163', 0.82, 0.02));
  const lacquerDoorMat = trackMat(stone('#16181c', 0.28, 0.16));
  const brassKnockerMat = trackMat(
    new T.MeshStandardMaterial({
      color: '#eab308',
      roughness: 0.24,
      metalness: 0.88,
    })
  );
  const rosewoodMat = trackMat(stone('#4a1c17', 0.36, 0.08));
  const parasolRedMat = trackMat(stone('#881337', 0.78, 0.02));
  const parasolCreamMat = trackMat(stone('#f5f0e1', 0.8, 0.02));
  const darkGraniteBasinMat = trackMat(
    createShanghaiPavingMaterial({
      color: '#464d56',
      tileW: 1.0,
      tileH: 0.6,
      groutDark: 0.25,
      roughness: 0.58,
      cacheKey: 'xtd-fountain-granite',
    })
  );
  const bronzeSculptureMat = trackMat(stone('#4d3e2b', 0.32, 0.82));

  const xtdBatch = new Batch();
  const xtdSeats: WorldSeat[] = [];
  const pedimentGeo = trackGeo(createShikumenPedimentGeometry(0.54, 1.88, 1.08));
  const brassRingGeo = trackGeo(new T.TorusGeometry(0.12, 0.026, 8, 16));
  const vineLeafGeo = trackGeo(new T.DodecahedronGeometry(1, 0));

  /** Authentic carved limestone Shikumen gate (石库门门头) with properly oriented classical triangular pediment & brass ring knockers! */
  const addShikumenGate = (
    gx: number,
    gz: number,
    facingEast: boolean,
    isOpenWalkIn = false
  ) => {
    const dir = facingEast ? 1 : -1;
    // Carved limestone jambs + moulded base plinths + frieze lintel + cornice
    xtdBatch.box(quoinStoneMat, gx, 1.82, gz - 1.48, 0.52, 3.64, 0.48);
    xtdBatch.box(quoinStoneMat, gx, 1.82, gz + 1.48, 0.52, 3.64, 0.48);
    xtdBatch.box(quoinStoneMat, gx + dir * 0.05, 0.38, gz - 1.48, 0.64, 0.76, 0.6);
    xtdBatch.box(quoinStoneMat, gx + dir * 0.05, 0.38, gz + 1.48, 0.64, 0.76, 0.6);
    xtdBatch.box(quoinStoneMat, gx + dir * 0.06, 3.82, gz, 0.62, 0.56, 3.72);
    xtdBatch.box(quoinStoneMat, gx + dir * 0.14, 4.18, gz, 0.78, 0.22, 3.96);

    // Properly oriented classical triangular stone pediment facing outward along ±X!
    const pediment = new T.Mesh(pedimentGeo, quoinStoneMat);
    pediment.position.set(gx + dir * 0.08, 4.28, gz);
    xtdGroup.add(pediment);

    if (isOpenWalkIn) {
      xtdBatch.box(lacquerDoorMat, gx - 0.65, 1.72, gz - 1.18, 1.2, 3.25, 0.12);
      xtdBatch.box(lacquerDoorMat, gx - 0.65, 1.72, gz + 1.18, 1.2, 3.25, 0.12);
    } else {
      xtdBatch.box(lacquerDoorMat, gx - dir * 0.04, 1.72, gz - 0.62, 0.14, 3.26, 1.18);
      xtdBatch.box(lacquerDoorMat, gx - dir * 0.04, 1.72, gz + 0.62, 0.14, 3.26, 1.18);
      xtdBatch.box(darkWoodMat, gx + dir * 0.03, 1.72, gz, 0.08, 3.28, 0.08);
      // Gleaming brass lion-ring door knockers (铜环)
      for (const kz of [-0.32, 0.32]) {
        const knocker = new T.Mesh(brassRingGeo, brassKnockerMat);
        knocker.rotation.y = Math.PI / 2;
        knocker.position.set(gx + dir * 0.1, 1.65, gz + kz);
        xtdGroup.add(knocker);
      }
    }
  };

  /** 3D recessed multi-pane dark-frame French casement window with limestone sill, lintel & open louvered shutters (real_xintiandi.jpg!) */
  const addShikumenWindow = (
    wx: number,
    wy: number,
    wz: number,
    facingEast: boolean,
    w = 1.65,
    h = 2.25,
    withBalcony = false
  ) => {
    const dir = facingEast ? 1 : -1;
    // Limestone sill & carved lintel
    xtdBatch.box(quoinStoneMat, wx + dir * 0.14, wy - h * 0.5 - 0.11, wz, 0.38, 0.22, w + 0.42);
    xtdBatch.box(quoinStoneMat, wx + dir * 0.12, wy + h * 0.5 + 0.14, wz, 0.34, 0.28, w + 0.36);
    // Dark wood frame & recessed reflective glass (glass proud of backing so panes & muntins read crisply!)
    xtdBatch.box(darkWoodMat, wx + dir * 0.02, wy, wz, 0.1, h + 0.08, w + 0.12);
    xtdBatch.box(frenchWindowGlassMat, wx + dir * 0.08, wy, wz, 0.08, h - 0.16, w - 0.14);
    // French casement muntin grid (center mullion + 2 transoms)
    xtdBatch.box(darkWoodMat, wx + dir * 0.13, wy, wz, 0.05, h - 0.1, 0.07);
    xtdBatch.box(darkWoodMat, wx + dir * 0.13, wy + h * 0.16, wz, 0.05, 0.06, w - 0.1);
    xtdBatch.box(darkWoodMat, wx + dir * 0.13, wy - h * 0.16, wz, 0.05, 0.06, w - 0.1);
    // Flanking dark louvered shutters
    for (const ss of [-1, 1]) {
      xtdBatch.box(darkWoodMat, wx + dir * 0.11, wy, wz + ss * (w * 0.5 + 0.26), 0.07, h - 0.06, 0.44);
    }

    // Cantilevered stone-balustrade balcony overflowing with organic cascading ivy tufts (real_xintiandi.jpg!)
    if (withBalcony) {
      const bx = wx + dir * 0.68;
      const by = wy - h * 0.5 - 0.14;
      const bw = w + 1.5;
      // Stone slab + 3 carved stone corbels
      xtdBatch.box(quoinStoneMat, bx, by, wz, 1.35, 0.24, bw);
      for (const cz of [-bw * 0.36, 0, bw * 0.36]) {
        xtdBatch.box(quoinStoneMat, wx + dir * 0.42, by - 0.3, wz + cz, 0.85, 0.42, 0.26);
      }
      // Stone balustrade coping rail & balusters
      xtdBatch.box(quoinStoneMat, wx + dir * 1.24, by + 0.98, wz, 0.22, 0.16, bw);
      xtdBatch.box(quoinStoneMat, bx, by + 0.98, wz - bw * 0.5 + 0.1, 1.25, 0.16, 0.2);
      xtdBatch.box(quoinStoneMat, bx, by + 0.98, wz + bw * 0.5 - 0.1, 1.25, 0.16, 0.2);
      for (let k = -3; k <= 3; k++) {
        xtdBatch.column(quoinStoneMat, wx + dir * 1.24, by + 0.52, wz + k * (bw * 0.135), 0.14, 0.8);
      }
      // Organic clustered rounded foliage tufts & blooms spilling gently along the stone balustrade (NO blocky boxes!)
      for (let k = -4; k <= 4; k++) {
        const tz = wz + k * (bw * 0.095);
        const rLeaf = 0.16 + ((Math.abs(k) * 7) % 3) * 0.045;
        const tuft = new T.Mesh(vineLeafGeo, vineFoliageMat);
        tuft.position.set(wx + dir * (1.28 + (k % 2) * 0.08), by + 1.04 - (Math.abs(k) % 2) * 0.14, tz);
        tuft.scale.set(rLeaf, rLeaf * 0.95, rLeaf * 1.2);
        xtdGroup.add(tuft);
        if (k % 3 === 0) {
          const drop = new T.Mesh(vineLeafGeo, vineFoliageMat);
          drop.position.set(wx + dir * 1.36, by + 0.72, tz + 0.08);
          drop.scale.set(0.14, 0.24, 0.16);
          xtdGroup.add(drop);
        }
        if (Math.abs(k) === 2) {
          const bloom = new T.Mesh(vineLeafGeo, vineBloomMat);
          bloom.position.set(wx + dir * 1.34, by + 1.12, tz);
          bloom.scale.set(0.11, 0.1, 0.12);
          xtdGroup.add(bloom);
        }
      }
    }
  };

  /** Adds alternating cream limestone corner quoins (隅石) and stepped horse-head firewall (马头墙) to a Shikumen townhouse. */
  const decorateShikumenBlock = (
    cx: number,
    cz: number,
    depthX: number,
    lengthZ: number,
    wallH: number,
    faceEast: boolean
  ) => {
    const dir = faceEast ? 1 : -1;
    const fx = cx + dir * (depthX * 0.5);
    // Rusticated limestone ground plinth + horizontal stringcourse belt between 1F & 2F
    xtdBatch.box(quoinStoneMat, cx, 0.55, cz, depthX + 0.25, 1.1, lengthZ + 0.25);
    xtdBatch.box(quoinStoneMat, fx + dir * 0.06, 4.72, cz, 0.26, 0.32, lengthZ + 0.22);
    // Overhanging dark timber eaves cornice
    xtdBatch.box(darkWoodMat, cx, wallH - 0.08, cz, depthX + 1.1, 0.34, lengthZ + 0.5);

    // Alternating limestone corner quoins on both facade corners (signature Xintiandi look!)
    for (const sz of [-1, 1]) {
      const qz = cz + sz * (lengthZ * 0.5 - 0.28);
      for (let qy = 1.25; qy < wallH - 0.5; qy += 0.62) {
        const longTooth = Math.round(qy * 1.6) % 2 === 0;
        xtdBatch.box(
          quoinStoneMat,
          fx + dir * 0.05,
          qy,
          qz - sz * (longTooth ? 0.16 : 0.02),
          0.26,
          0.46,
          longTooth ? 0.92 : 0.56
        );
      }
      // 3-Stepped Shanghai Horse-Head Gable Firewall (马头墙) at North & South party walls!
      const gz = cz + sz * (lengthZ * 0.5 + 0.12);
      xtdBatch.box(shikumenBrickMat, cx, wallH + 1.15, gz, depthX + 0.3, 2.3, 0.48);
      xtdBatch.box(shikumenBrickMat, cx, wallH + 2.85, gz, depthX * 0.66, 1.6, 0.48);
      xtdBatch.box(shikumenBrickMat, cx, wallH + 4.15, gz, depthX * 0.34, 1.2, 0.48);
      // Dark clay coping caps atop each horse-head step
      xtdBatch.box(roofTileMat, cx, wallH + 2.36, gz, depthX + 0.5, 0.18, 0.68);
      xtdBatch.box(roofTileMat, cx, wallH + 3.72, gz, depthX * 0.68, 0.18, 0.68);
      xtdBatch.box(roofTileMat, cx, wallH + 4.82, gz, depthX * 0.38, 0.18, 0.68);
    }

    // Authentic pitched clay-tile gable roof + roof ridge beam + rooftop dormer!
    const roof = new T.Mesh(
      trackGeo(createGableRoofGeometry(depthX + 1.4, 4.4, lengthZ + 0.15)),
      roofTileMat
    );
    roof.position.set(cx, wallH + 0.04, cz);
    roof.castShadow = true;
    xtdGroup.add(roof);
    xtdBatch.box(quoinStoneMat, cx, wallH + 4.48, cz, 0.34, 0.28, lengthZ + 0.2);

    // Rooftop skylight dormer facing the lane
    xtdBatch.box(shikumenBrickMat, fx - dir * 2.4, wallH + 1.55, cz, 2.2, 1.8, 2.6);
    xtdBatch.box(frenchWindowGlassMat, fx - dir * 1.25, wallH + 1.5, cz, 0.12, 1.25, 1.5);
    xtdBatch.box(roofTileMat, fx - dir * 2.4, wallH + 2.62, cz, 2.6, 0.35, 3.0);
  };

  // East Row of Xintiandi Shikumen Townhouses (xtdX + 28 = -390, facing West into the lane)
  for (const bz of [48, 82, 124, 158]) {
    const rowX = xtdX + 28;
    const faceX = rowX - 11.0;
    xtdBatch.box(shikumenBrickMat, rowX, 4.6, bz, 22, 9.2, 24);
    decorateShikumenBlock(rowX, bz, 22, 24, 9.2, false);

    // Two Shikumen portals + ground-floor café display windows
    addShikumenGate(faceX - 0.1, bz - 5.5, false, false);
    addShikumenGate(faceX - 0.1, bz + 5.5, false, false);
    addShikumenWindow(faceX, 2.35, bz, false, 2.1, 2.5, false);
    addShikumenWindow(faceX, 2.35, bz - 9.8, false, 1.5, 2.3, false);
    addShikumenWindow(faceX, 2.35, bz + 9.8, false, 1.5, 2.3, false);

    // 2F Multi-pane French casement windows + cantilevered vine balconies!
    addShikumenWindow(faceX, 6.95, bz - 5.5, false, 1.8, 2.35, true);
    addShikumenWindow(faceX, 6.95, bz, false, 1.65, 2.25, false);
    addShikumenWindow(faceX, 6.95, bz + 5.5, false, 1.8, 2.35, true);
    addShikumenWindow(faceX, 6.95, bz - 9.6, false, 1.45, 2.1, false);
    addShikumenWindow(faceX, 6.95, bz + 9.6, false, 1.45, 2.1, false);

    walls.push({
      minX: rowX - 11.6,
      maxX: rowX + 11.5,
      minZ: bz - 12.4,
      maxZ: bz + 12.4,
      minY: -1,
      maxY: 12,
    });
  }

  // West Row North & South Townhouses (xtdX - 31 = -449, facing East into the lane)
  for (const bz of [54, 150]) {
    const rowX = xtdX - 31;
    const faceX = rowX + 14.0;
    xtdBatch.box(shikumenBrickMat, rowX, 4.6, bz, 28, 9.2, 26);
    decorateShikumenBlock(rowX, bz, 28, 26, 9.2, true);

    addShikumenGate(faceX + 0.1, bz - 6, true, false);
    addShikumenGate(faceX + 0.1, bz + 6, true, false);
    addShikumenWindow(faceX, 2.35, bz, true, 2.2, 2.5, false);
    addShikumenWindow(faceX, 2.35, bz - 10.6, true, 1.55, 2.3, false);
    addShikumenWindow(faceX, 2.35, bz + 10.6, true, 1.55, 2.3, false);

    addShikumenWindow(faceX, 6.95, bz - 6, true, 1.85, 2.35, true);
    addShikumenWindow(faceX, 6.95, bz, true, 1.7, 2.25, false);
    addShikumenWindow(faceX, 6.95, bz + 6, true, 1.85, 2.35, true);
    addShikumenWindow(faceX, 6.95, bz - 10.4, true, 1.5, 2.1, false);
    addShikumenWindow(faceX, 6.95, bz + 10.4, true, 1.5, 2.1, false);

    walls.push({
      minX: rowX - 14.5,
      maxX: rowX + 14.6,
      minZ: bz - 13.4,
      maxZ: bz + 13.4,
      minY: -1,
      maxY: 12,
    });
  }

  // Walk-In Shikumen Courtyard House ("屋里厢 · 石库门天井客堂间")
  const parlorFloorMat = trackMat(
    new T.MeshStandardMaterial({ map: parquetDiff, color: '#8d5b3c', roughness: 0.55 })
  );
  floor(xtdGroup, bundGraniteMat, xtdX - 20.5, 0.16, 102, 9, 27);
  floor(xtdGroup, parlorFloorMat, xtdX - 36, 0.17, 102, 22, 27);

  xtdBatch.box(shikumenBrickMat, xtdX - 31.5, 4.4, 88.3, 31, 8.8, 0.8);
  xtdBatch.box(shikumenBrickMat, xtdX - 31.5, 4.4, 115.7, 31, 8.8, 0.8);
  xtdBatch.box(shikumenBrickMat, xtdX - 46.7, 4.4, 102, 0.8, 8.8, 28);
  xtdBatch.box(shikumenBrickMat, xtdX - 16.4, 4.4, 93.8, 0.8, 8.8, 11.4);
  xtdBatch.box(shikumenBrickMat, xtdX - 16.4, 4.4, 110.2, 0.8, 8.8, 11.4);
  xtdBatch.box(shikumenBrickMat, xtdX - 16.4, 6.6, 102, 0.8, 4.4, 5.2);
  // Limestone belt course, quoins & flanking 2F French windows on Wulixiang front wall!
  xtdBatch.box(quoinStoneMat, xtdX - 16.0, 4.65, 102, 0.3, 0.32, 28.0);
  xtdBatch.box(darkWoodMat, xtdX - 16.0, 8.85, 102, 1.0, 0.34, 28.4);
  addShikumenGate(xtdX - 16.0, 102, true, true);
  addShikumenWindow(xtdX - 16.0, 2.35, 93.2, true, 1.8, 2.3, false);
  addShikumenWindow(xtdX - 16.0, 2.35, 110.8, true, 1.8, 2.3, false);
  addShikumenWindow(xtdX - 16.0, 6.75, 93.2, true, 1.8, 2.25, true);
  addShikumenWindow(xtdX - 16.0, 6.75, 102.0, true, 1.65, 2.1, false);
  addShikumenWindow(xtdX - 16.0, 6.75, 110.8, true, 1.8, 2.25, true);

  // Authentic pitched clay-tile gable roof over Wulixiang parlor (preserves indoor ceiling!)
  xtdBatch.box(roofTileMat, xtdX - 36, 5.4, 102, 22.5, 0.45, 28);
  const wulixiangRoof = new T.Mesh(
    trackGeo(createGableRoofGeometry(23.5, 4.2, 28.2)),
    roofTileMat
  );
  wulixiangRoof.position.set(xtdX - 36, 5.6, 102);
  xtdGroup.add(wulixiangRoof);

  // Parlor antique rosewood furniture + brass gramophone
  xtdBatch.box(rosewoodMat, xtdX - 36, 0.96, 102, 1.8, 0.12, 1.8);
  for (const dx of [-0.75, 0.75]) {
    for (const dz of [-0.75, 0.75]) {
      xtdBatch.box(rosewoodMat, xtdX - 36 + dx, 0.54, 102 + dz, 0.12, 0.76, 0.12);
    }
  }
  xtdBatch.box(rosewoodMat, xtdX - 36, 0.65, 99.6, 0.85, 0.95, 0.75);
  xtdBatch.box(rosewoodMat, xtdX - 36, 0.65, 104.4, 0.85, 0.95, 0.75);
  const gramophoneHorn = new T.Mesh(
    trackGeo(new T.ConeGeometry(0.32, 0.55, 14, 1, true)),
    brassKnockerMat
  );
  gramophoneHorn.rotation.z = -0.8;
  gramophoneHorn.position.set(xtdX - 36, 1.34, 102);
  const scrollMat = trackMat(stone('#f5ecd8', 0.85));
  xtdBatch.box(scrollMat, xtdX - 46.1, 2.8, 102, 0.08, 2.4, 1.35);
  xtdBatch.box(warmLampMat, xtdX - 35.5, 4.35, 102, 0.65, 0.45, 0.65);
  xtdGroup.add(gramophoneHorn);

  walls.push(
    { minX: xtdX - 47.4, maxX: xtdX - 15.8, minZ: 87.7, maxZ: 88.9, minY: -1, maxY: 9 },
    { minX: xtdX - 47.4, maxX: xtdX - 15.8, minZ: 115.1, maxZ: 116.3, minY: -1, maxY: 9 },
    { minX: xtdX - 47.3, maxX: xtdX - 46.1, minZ: 87.7, maxZ: 116.3, minY: -1, maxY: 9 },
    { minX: xtdX - 17.0, maxX: xtdX - 15.8, minZ: 87.7, maxZ: 99.6, minY: -1, maxY: 9 },
    { minX: xtdX - 17.0, maxX: xtdX - 15.8, minZ: 104.4, maxZ: 116.3, minY: -1, maxY: 9 },
    { minX: xtdX - 37.1, maxX: xtdX - 34.9, minZ: 100.9, maxZ: 103.1, minY: 0, maxY: 2 }
  );

  // Open-air Shikumen Bistro Terrace Parasols, Marble Tables & Interactive Café Chairs (WorldSeat[])!
  let xtdSeatIdx = 0;
  for (const [dx, pz, isRed] of [
    [9.2, 66, true],
    [-9.2, 74, false],
    [9.2, 128, false],
    [-9.2, 136, true],
    [9.2, 92, true],
    [9.2, 112, false],
  ] as const) {
    const px = xtdX + dx;
    xtdBatch.column(castIronMat, px, 1.48, pz, 0.09, 2.75);
    const umbrella = new T.Mesh(
      trackGeo(new T.ConeGeometry(2.25, 0.68, 12)),
      isRed ? parasolRedMat : parasolCreamMat
    );
    umbrella.position.set(px, 2.9, pz);
    xtdGroup.add(umbrella);
    xtdBatch.column(quoinStoneMat, px, 0.8, pz, 1.18, 0.08);
    xtdBatch.column(castIronMat, px, 0.42, pz, 0.14, 0.72);
    // Flanking café chairs facing the table
    for (const czOff of [-0.95, 0.95]) {
      xtdBatch.box(darkWoodMat, px, 0.48, pz + czOff, 0.48, 0.07, 0.46);
      xtdBatch.box(darkWoodMat, px, 0.74, pz + czOff + Math.sign(czOff) * 0.21, 0.48, 0.52, 0.06);
      xtdSeats.push({
        id: `xtd-cafe-${xtdSeatIdx++}`,
        x: px,
        y: 0.06,
        z: pz + czOff,
        seatHeight: 0.48,
        heading: czOff > 0 ? Math.PI : 0,
        standX: px + (dx > 0 ? -1.1 : 1.1),
        standZ: pz + czOff,
        label: '新天地石库门露天咖啡座',
      });
    }
  }

  // Grounded Dark-Granite Xintiandi Plaza Water Basin + Bronze Lotus Sculpture (replaces floating beige torus!)
  xtdBatch.column(darkGraniteBasinMat, xtdX, 0.24, 102, 6.2, 0.48);
  xtdBatch.column(bronzeSculptureMat, xtdX, 0.92, 102, 1.35, 1.25);
  xtdBatch.column(bronzeSculptureMat, xtdX, 1.75, 102, 0.68, 0.75);

  // Warm overhead Shikumen alley festoon string lanterns
  for (let sz = 46; sz <= 162; sz += 14) {
    for (let k = 0; k < 5; k++) {
      const lx = xtdX - 14 + k * 7;
      const ly = 5.4 - Math.sin((k / 4) * Math.PI) * 0.45;
      xtdBatch.box(warmLampMat, lx, ly, sz, 0.18, 0.22, 0.18);
    }
  }
  xtdBatch.finish(xtdGroup, true);

  // =========================================================================
  // 4. 浦东陆家嘴摩天群 + 东方明珠 + 上海迪士尼乐园
  // =========================================================================
  const eastLandmarks: BuiltShanghaiEast = buildShanghaiEast(walls);
  root.add(eastLandmarks.group);

  // =========================================================================
  // 5. 黄浦江双游轮航队、喷泉与城市树木
  // =========================================================================
  const huangpuCruise: BuiltSeineBoat = buildSeineBoat(root, huangpuBoatTransform);
  // Second counter-cruising sightseeing vessel on the Pudong side of the 380m Huangpu River!
  const secondCruise: BuiltSeineBoat = buildSeineBoat(root, (t) => {
    const p = huangpuBoatTransform(t + 96);
    return { x: p.x + 88, y: p.y, z: p.z, yaw: p.yaw };
  });

  const fountains = new RealisticFountainManager();
  root.add(fountains.group);
  fountains.addCircularStoneBasin(xtdX, 0.08, 102, 2.95, darkGraniteBasinMat);
  fountains.addNozzle({ x: xtdX, y: 1.95, z: 102, vx: 0, vy: 4.6, vz: 0, spread: 0.42 });
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    fountains.addNozzle({
      x: xtdX + Math.cos(a) * 1.65,
      y: 0.56,
      z: 102 + Math.sin(a) * 1.65,
      vx: -Math.cos(a) * 0.85,
      vy: 3.8,
      vz: -Math.sin(a) * 0.85,
      spread: 0.25,
    });
  }
  fountains.addCircularStoneBasin(958, 0.15, 12, 4.4, bundGraniteMat);
  fountains.addNozzle({ x: 958, y: 0.52, z: 12, vx: 0, vy: 7.4, vz: 0, spread: 0.55 });
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    fountains.addNozzle({
      x: 958 + Math.cos(a) * 2.8,
      y: 0.52,
      z: 12 + Math.sin(a) * 2.8,
      vx: -Math.cos(a) * 1.25,
      vy: 5.4,
      vz: -Math.sin(a) * 1.25,
      spread: 0.3,
    });
  }
  fountains.finalize();
  walls.push(
    { minX: xtdX - 2.9, maxX: xtdX + 2.9, minZ: 99.1, maxZ: 104.9, minY: -1, maxY: 2 },
    { minX: 953.5, maxX: 962.5, minZ: 7.5, maxZ: 16.5, minY: -1, maxY: 2 }
  );

  const trees: RealisticTreeHandle[] = [];
  const plantTree = (x: number, z: number, y: number, isSakura: boolean, scale: number) => {
    const th = buildRealisticBotanicalTree(x, y, z, scale, false, isSakura, 'autumn', stoneNor);
    root.add(th.group);
    trees.push(th);
  };

  // Zhongshan East 1st Road & Xintiandi Mature French Plane Trees (法桐)
  for (let z = -152; z <= 248; z += 40) {
    plantTree(-244.5, z, 0.12, false, 1.38);
  }
  [
    [xtdX + 7, 54],
    [xtdX - 7, 62],
    [xtdX + 7, 88],
    [xtdX - 7, 116],
    [xtdX + 7, 144],
    [xtdX - 7, 156],
  ].forEach(([tx, tz]) => plantTree(tx, tz, 0.06, false, 1.05));

  // Lujiazui Riverside Park & Disney Gardens of Imagination Trees
  [
    [215, -162],
    [215, -68],
    [215, 32],
    [215, 118],
    [320, -135],
    [405, -45],
    [918, -24],
    [918, 32],
    [986, -18],
    [986, 36],
  ].forEach(([tx, tz], i) => plantTree(tx, tz, tx < 228 ? 0.55 : 0.16, i >= 6, 1.02));

  // =========================================================================
  // 6. 碰撞解算、259m 悬空玻璃环形约束与相机防穿墙
  // =========================================================================
  const resolveMovement = (
    prevX: number,
    prevZ: number,
    nextX: number,
    nextZ: number,
    radius = 0.46,
    currentY = 0
  ): { x: number; z: number } => {
    if (currentY > 160) {
      const cx = Math.max(SHANGHAI_BOUNDS.minX, Math.min(SHANGHAI_BOUNDS.maxX, nextX));
      const cz = Math.max(SHANGHAI_BOUNDS.minZ, Math.min(SHANGHAI_BOUNDS.maxZ, nextZ));
      const dx = cx - ORIENTAL_PEARL_POS.x;
      const dz = cz - ORIENTAL_PEARL_POS.z;
      const r = Math.hypot(dx, dz) || 0.001;
      const minR = ORIENTAL_PEARL_POS.skywalkInnerR + radius * 0.5;
      const maxR = ORIENTAL_PEARL_POS.skywalkOuterR - radius * 0.5;
      const clampedR = Math.max(minR, Math.min(maxR, r));
      return {
        x: ORIENTAL_PEARL_POS.x + (dx / r) * clampedR,
        z: ORIENTAL_PEARL_POS.z + (dz / r) * clampedR,
      };
    }

    // Swept sub-stepping (<= 0.45 m) prevents high-speed bicycles from tunneling through river parapets/walls
    const totalDist = Math.hypot(nextX - prevX, nextZ - prevZ);
    const subSteps = totalDist > 0.45 && totalDist < 20 ? Math.min(12, Math.ceil(totalDist / 0.45)) : 1;
    let x = subSteps > 1 ? prevX : nextX;
    let z = subSteps > 1 ? prevZ : nextZ;
    const stepDx = (nextX - x) / subSteps;
    const stepDz = (nextZ - z) / subSteps;

    for (let st = 0; st < subSteps; st++) {
      x = Math.max(SHANGHAI_BOUNDS.minX, Math.min(SHANGHAI_BOUNDS.maxX, x + stepDx));
      z = Math.max(SHANGHAI_BOUNDS.minZ, Math.min(SHANGHAI_BOUNDS.maxZ, z + stepDz));
      for (let pass = 0; pass < 2; pass++) {
        for (const box of walls) {
          if (currentY + 1.55 <= box.minY || currentY >= box.maxY) continue;
          const exMinX = box.minX - radius;
          const exMaxX = box.maxX + radius;
          const exMinZ = box.minZ - radius;
          const exMaxZ = box.maxZ + radius;
          if (x > exMinX && x < exMaxX && z > exMinZ && z < exMaxZ) {
            const penLeft = x - exMinX;
            const penRight = exMaxX - x;
            const penTop = z - exMinZ;
            const penBottom = exMaxZ - z;
            const minPen = Math.min(penLeft, penRight, penTop, penBottom);
            if (minPen === penLeft) x = exMinX;
            else if (minPen === penRight) x = exMaxX;
            else if (minPen === penTop) z = exMinZ;
            else z = exMaxZ;
          }
        }
      }
    }
    return { x, z };
  };

  const getIndoorCeiling = (x: number, z: number, currentY = 0): number | null => {
    for (const iz of indoorZones) {
      if (
        x >= iz.minX &&
        x <= iz.maxX &&
        z >= iz.minZ &&
        z <= iz.maxZ &&
        currentY >= iz.minY &&
        currentY < iz.ceilingY
      ) {
        return iz.ceilingY;
      }
    }
    return null;
  };

  const _camProbe = new T.Vector3();
  const clipCameraRay = (focus: T.Vector3, desiredCam: T.Vector3): T.Vector3 => {
    const out = desiredCam.clone();
    if (out.distanceTo(focus) < 0.05) return out;

    const steps = 16;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      _camProbe.lerpVectors(focus, desiredCam, t);
      for (const box of walls) {
        if (
          _camProbe.y > box.minY &&
          _camProbe.y < box.maxY &&
          _camProbe.x > box.minX - 0.16 &&
          _camProbe.x < box.maxX + 0.16 &&
          _camProbe.z > box.minZ - 0.16 &&
          _camProbe.z < box.maxZ + 0.16
        ) {
          return out.lerpVectors(focus, desiredCam, Math.max(0.05, (i - 1) / steps));
        }
      }
    }
    const ceil = getIndoorCeiling(focus.x, focus.z, focus.y - 1.0);
    if (ceil !== null && out.y > ceil - 0.35) {
      out.y = ceil - 0.35;
    }
    return out;
  };

  const allSeats: WorldSeat[] = [...bundWest.seats, ...xtdSeats];

  return {
    root,
    findNearestSeat(x: number, y: number, z: number, maxDist = 3.2): WorldSeat | null {
      let best: WorldSeat | null = null;
      let bestD = maxDist;
      for (const s of allSeats) {
        if (Math.abs(s.y - y) > 1.8) continue;
        const d = Math.hypot(s.x - x, s.z - z);
        if (d < bestD) {
          bestD = d;
          best = s;
        }
      }
      return best;
    },
    waterDistance(x: number, z: number): number {
      const dHuangpu =
        x < SHANGHAI_RIVER.westBankX
          ? SHANGHAI_RIVER.westBankX - x
          : x > SHANGHAI_RIVER.eastBankX
          ? x - SHANGHAI_RIVER.eastBankX
          : 0;
      const dCastle = Math.max(
        0,
        Math.hypot(x - DISNEY_POS.castleX, z - DISNEY_POS.castleZ) - 46
      );
      return Math.min(dHuangpu, dCastle);
    },
    getGroundHeight: getShanghaiGroundHeight,
    getFloorTag(_x: number, _z: number, currentY = 0): LouvreFloorTag {
      return currentY > 160 ? '2F' : '0F';
    },
    resolveMovement,
    getIndoorCeiling,
    clipCameraRay,
    applySeason(season: SeasonId) {
      for (const th of trees) {
        updateTreeSeason(th, season);
      }
    },
    updateDynamic(dt: number, elapsed: number, nightFactor: number, twilightFactor: number) {
      const glow = Math.max(nightFactor, twilightFactor * 0.65);
      xtdNightU.value = glow;
      frenchWindowGlassMat.emissiveIntensity = 0.04 + glow * 0.58;
      warmLampMat.emissiveIntensity = 0.25 + glow * 1.85;

      for (const th of trees) {
        th.canopyGroup.rotation.z = Math.sin(elapsed * 1.2 + th.phaseOffset) * 0.022;
      }

      bundWest.update(elapsed, glow);
      huangpuCruise.update(elapsed);
      huangpuCruise.setNight(glow);
      secondCruise.update(elapsed);
      secondCruise.setNight(glow);
      fountains.update(dt, elapsed);
      eastLandmarks.update(dt, elapsed, nightFactor, twilightFactor);
    },
    dispose() {
      bundWest.dispose();
      fountains.dispose();
      eastLandmarks.dispose();
      disposeObjectTree(root);
      for (const d of disposables) d.dispose();
    },
  };
}
