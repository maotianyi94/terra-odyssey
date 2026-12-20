import * as T from 'three';
import {
  DISNEY_POS,
  ORIENTAL_PEARL_POS,
  SHANGHAI_BOUNDS,
  SHANGHAI_WATER_Y,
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
import { BuiltShanghaiEast, buildShanghaiEast } from './ShanghaiLandmarksEast';
import type { BuiltWorldBiome, IndoorZone } from './WorldArchitectures';
import { createClassicalFacadeTexture } from './proceduralTextures';

function makeShikumenBrickTexture(): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  // Crisp off-white lime mortar background
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 16;
  const rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    // Authentic Haipai Shikumen alternating blue-grey bricks (青砖) with warm red-brick waist bands (清水红砖腰线)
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

  // 12 hour markers
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 84, 128 + Math.sin(a) * 84);
    ctx.lineTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100);
    ctx.lineWidth = i % 3 === 0 ? 6 : 3.5;
    ctx.stroke();
  }
  // Hands pointing to ~7:20 (Shanghai dusk glow)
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

/**
 * Computes exact ground height across all 4 Shanghai districts, bridges, steps, moats, and the 259m Oriental Pearl Glass Skywalk!
 */
export function getShanghaiGroundHeight(x: number, z: number, currentY = 0): number {
  // 1. 东方明珠 259m 全透明悬空观光廊 (259m Transparent Glass Skywalk!)
  if (currentY > 160) {
    const distPearl = Math.hypot(x - ORIENTAL_PEARL_POS.x, z - ORIENTAL_PEARL_POS.z);
    if (distPearl <= ORIENTAL_PEARL_POS.skywalkOuterR + 1.5) {
      return ORIENTAL_PEARL_POS.skywalkY;
    }
  }

  // 2. 外白渡钢桁架桥 (Waibaidu Steel Truss Bridge spanning Huangpu River at Z ∈ [-204.5, -185.5], X ∈ [-74, +140])
  if (z >= -204.5 && z <= -185.5 && x >= -74 && x <= 140) {
    if (x < -52) {
      const t = Math.max(0, Math.min(1, (x - -74) / 22));
      return 0.08 + t * 2.07;
    }
    if (x > 118) {
      const t = Math.max(0, Math.min(1, (140 - x) / 22));
      return 0.25 + t * 1.9;
    }
    const spanT = (x - -52) / 170;
    return 2.15 + Math.sin(spanT * Math.PI) * 0.85;
  }

  // 3. 黄浦江主航道水面以下河床 (Huangpu River Channel X ∈ [-52, +118])
  if (x > -52 && x < 118) {
    return -3.6;
  }

  // 4. 浦西 · 外滩亲水观景平台与台阶 (The Bund Elevated Riverfront Promenade X ∈ [-86, -52], Z ∈ [-185, +225])
  if (x >= -86 && x <= -52 && z >= -185 && z <= 225) {
    if (x >= -78) return 1.6;
    const rampT = (x - -86) / 8;
    return 0.06 + rampT * 1.54;
  }

  // 5. 浦西 · 新天地「屋里厢」石库门天井客堂间门槛 (Xintiandi Walk-In Shikumen House)
  if (x >= -315 && x <= -283.5 && z >= 87.5 && z <= 116.5) {
    return 0.16;
  }

  // 6. 浦东 · 东方明珠环形高台底座与台阶 (Oriental Pearl Circular Granite Podium R <= 42.5m)
  const dPearl = Math.hypot(x - ORIENTAL_PEARL_POS.x, z - ORIENTAL_PEARL_POS.z);
  if (dPearl <= 42.5) {
    if (dPearl <= 36.2) return ORIENTAL_PEARL_POS.podiumY;
    const t = (42.5 - dPearl) / 6.3;
    return 0.35 + t * (ORIENTAL_PEARL_POS.podiumY - 0.35);
  }

  // 7. 上海迪士尼 · 奇幻童话城堡护城河、白玉迎宾石桥与皇家穹顶大厅岛台
  const dcx = x - DISNEY_POS.castleX;
  const dcz = z - DISNEY_POS.castleZ;
  // Royal Marble Bridge across South Moat (local x ∈ [-7.2, +7.2], local z ∈ [+28, +60])
  if (Math.abs(dcx) <= 7.2 && dcz >= 28 && dcz <= 60) {
    if (dcz <= 50) return DISNEY_POS.castleFloorY;
    const bt = (60 - dcz) / 10;
    return 0.15 + bt * (DISNEY_POS.castleFloorY - 0.15);
  }
  // Castle Island Keep & Walk-In Royal Rotunda (local x ∈ [-33, +33], local z ∈ [-30, +30])
  if (Math.abs(dcx) <= 33 && Math.abs(dcz) <= 30) {
    return DISNEY_POS.castleFloorY;
  }
  // Wishing Star Lake Castle Moat Ring around Castle Island (local x ∈ [-48, +48], local z ∈ [-44, +48])
  if (Math.abs(dcx) < 48 && dcz > -44 && dcz < 48) {
    return -3.2;
  }

  // 8. 上海迪士尼 · 明日世界创极速光轮高架科幻广场与坡道 (Tomorrowland TRON Upper Plaza)
  const dtx = x - DISNEY_POS.tronX;
  const dtz = z - DISNEY_POS.tronZ;
  if (dtx >= -50 && dtx <= 36 && Math.abs(dtz) <= 33) {
    return DISNEY_POS.tronPlazaY;
  }
  if (dtx >= -73 && dtx < -50 && Math.abs(dtz) <= 10.5) {
    const rt = (dtx - -73) / 23;
    return 0.15 + rt * (DISNEY_POS.tronPlazaY - 0.15);
  }

  // 9. 浦东陆家嘴滨江与迪士尼大道平缓台地 vs 浦西街区地面
  if (x >= 118) {
    if (x <= 156) return 0.4;
    if (x <= 164) return 0.4 - ((x - 156) / 8) * 0.25;
    return 0.15;
  }
  return 0.06;
}

export function buildShanghaiMetropolis(_dest: DestinationConfig): BuiltWorldBiome {
  const root = new T.Group();
  root.name = 'shanghai-metropolis-biome';

  const walls: WallBox3D[] = [];
  const indoorZones: Array<IndoorZone & { minY: number }> = [
    // 新天地「屋里厢」石库门客堂间室内区
    { minX: -314.5, maxX: -292.5, minZ: 88.5, maxZ: 115.5, minY: -0.5, ceilingY: 5.2 },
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
  // 1. 地面铺装、河床岸壁与跨区林荫大道 (PUXI · HUANGPU QUAYS · PUDONG · DISNEY BLVD)
  // =========================================================================
  const cobbleDiff = tile('cobble_diff', 0.22);
  const cobbleNor = tile('cobble_nor', 0.22);
  const stoneDiff = tile('limestone_diff', 0.14);
  const stoneNor = tile('limestone_nor', 0.14);
  const parquetDiff = tile('parquet_diff', 0.45);
  disposables.push(cobbleDiff, cobbleNor, stoneDiff, stoneNor, parquetDiff);

  const puxiPavingMat = trackMat(
    new T.MeshStandardMaterial({
      map: cobbleDiff,
      normalMap: cobbleNor,
      color: '#cbd5e1',
      roughness: 0.84,
    })
  );
  const bundGraniteMat = trackMat(
    new T.MeshStandardMaterial({
      map: stoneDiff,
      normalMap: stoneNor,
      color: '#dfd8cc',
      roughness: 0.72,
    })
  );
  const pudongPavingMat = trackMat(
    new T.MeshStandardMaterial({
      map: stoneDiff,
      normalMap: stoneNor,
      color: '#dce3ec',
      roughness: 0.76,
    })
  );
  const asphaltRoadMat = trackMat(stone('#2b313d', 0.88, 0.04));
  const lawnGroundMat = trackMat(stone('#3b7a47', 0.92, 0.0));
  const quayAshlarMat = trackMat(stone('#8e8b82', 0.86, 0.04));

  // Puxi Ground Slab (X ∈ [-440, -52], Z ∈ [-340, +340]) + Far Horizon Puxi Urban Surround (keeps 170m Huangpu River ribbon clean to horizon from 259m Skywalk!)
  const horizonCityMat = trackMat(stone('#1c2432', 0.92, 0.04));
  floor(root, horizonCityMat, -4052, -0.32, 0, 8000, 16000); // Far Puxi West of X = -52
  floor(root, horizonCityMat, 4118, -0.32, 390, 8000, 15000); // Far Pudong South of Castle Moat
  floor(root, horizonCityMat, 4118, -0.32, -7900, 8000, 15620); // Far Pudong North of Castle Moat
  floor(root, puxiPavingMat, -246, 0.06, 0, 388, 680);
  // Zhongshan East 1st Road (外滩中山东一路滨江大道)
  floor(root, asphaltRoadMat, -96, 0.075, 0, 20, 620);

  // Pudong Ground Slab:
  // Split around the Disney Castle Moat (X ∈ [687, 783], Z ∈ [-89, +3]) so planar-mirror water shines cleanly in the Castle Moat!
  floor(root, pudongPavingMat, 402.5, 0.15, 0, 569, 680); // X: 118 .. 687
  floor(root, pudongPavingMat, 871.5, 0.15, 0, 177, 680); // X: 783 .. 960
  floor(root, pudongPavingMat, 735, 0.15, -214.5, 96, 251); // North of Castle Moat (Z: -340 .. -89)
  floor(root, pudongPavingMat, 735, 0.15, 171.5, 96, 337); // South of Castle Moat (Z: +3 .. +340)

  // Lujiazui Ring Lawn & Disney Resort Floral Boulevard Lawns
  floor(root, lawnGroundMat, 235, 0.165, -15, 118, 118);
  floor(root, pudongPavingMat, 480, 0.165, 0, 160, 34); // Central Resort Boulevard

  const riverBatch = new Batch();

  // Puxi Bund Elevated Granite Promenade (X ∈ [-78, -52], Z ∈ [-185, +225], top at y = 1.60m, descending to y = -3.8m)
  riverBatch.box(bundGraniteMat, -65, -1.1, 20, 26, 5.4, 410);
  // Bund Grand Steps (X ∈ [-86, -78])
  for (let s = 0; s < 6; s++) {
    const sx = -85.3 + s * 1.35;
    const sh = 0.26 * (s + 1);
    riverBatch.box(bundGraniteMat, sx, sh * 0.5, 20, 1.45, sh, 410);
  }
  // North/South Bund Quay Extensions
  riverBatch.box(quayAshlarMat, -65, -1.85, -262, 26, 3.9, 155);
  riverBatch.box(quayAshlarMat, -65, -1.85, 282, 26, 3.9, 115);

  // Pudong Lujiazui Riverside Promenade Slab & Quay Wall (X ∈ [118, 156], top at y = 0.40m, descending to y = -3.8m)
  riverBatch.box(pudongPavingMat, 137, -1.7, 0, 38, 4.2, 680);

  // Bund Carved Granite River Balustrade & Cast-Iron Twin-Globe Heritage Lamps
  const warmLampMat = trackMat(
    new T.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: new T.Color('#fbbf24'),
      emissiveIntensity: 0.75,
      roughness: 0.2,
    })
  );
  const castIronMat = trackMat(stone('#1e293b', 0.42, 0.74));
  const benchWoodMat = trackMat(stone('#7c4a27', 0.68, 0.05));

  for (let z = -180; z <= 218; z += 4) {
    riverBatch.column(bundGraniteMat, -52.5, 2.08, z, 0.34, 0.96);
  }
  riverBatch.box(bundGraniteMat, -52.5, 2.58, 20, 0.52, 0.16, 404);
  for (let z = -172; z <= 212; z += 20) {
    // Heritage Bund lamp post
    riverBatch.column(castIronMat, -53.2, 3.8, z, 0.22, 3.8);
    riverBatch.box(warmLampMat, -53.2, 5.85, z - 0.38, 0.42, 0.54, 0.42);
    riverBatch.box(warmLampMat, -53.2, 5.85, z + 0.38, 0.42, 0.54, 0.42);
    // Promenade wooden viewing bench facing East toward Oriental Pearl
    riverBatch.box(benchWoodMat, -57.5, 1.92, z + 10, 0.75, 0.12, 2.8);
    riverBatch.box(benchWoodMat, -57.82, 2.28, z + 10, 0.12, 0.65, 2.8);
  }

  // Pudong Riverside Stainless-Steel & Glass Railing + Promenade Lamps
  const steelRailMat = trackMat(stone('#94a3b8', 0.28, 0.84));
  for (let z = -275; z <= 275; z += 18) {
    if (z > -206 && z < -184) continue; // Open for Waibaidu Bridge landing!
    riverBatch.column(castIronMat, 120.2, 2.35, z, 0.2, 3.9);
    riverBatch.box(warmLampMat, 120.2, 4.45, z, 0.48, 0.48, 0.48);
  }
  riverBatch.box(steelRailMat, 118.4, 1.35, -245, 0.18, 0.12, 82);
  riverBatch.box(steelRailMat, 118.4, 1.35, 50, 0.18, 0.12, 470);

  // Riverbank Safety Collision Parapets (prevent accidental walking off into Huangpu River; open at Waibaidu Bridge Z ∈ [-204, -186]!)
  walls.push(
    { minX: -53.0, maxX: -51.6, minZ: -295, maxZ: -204.2, minY: -2, maxY: 5 },
    { minX: -53.0, maxX: -51.6, minZ: -185.8, maxZ: 295, minY: -2, maxY: 5 },
    { minX: 117.6, maxX: 119.0, minZ: -295, maxZ: -204.2, minY: -2, maxY: 5 },
    { minX: 117.6, maxX: 119.0, minZ: -185.8, maxZ: 295, minY: -2, maxY: 5 }
  );

  // =========================================================================
  // 2. 百年外白渡钢桁架桥 (WAIBAIDU HERITAGE STEEL TRUSS BRIDGE @ Z = -195)
  // =========================================================================
  const trussSteelMat = trackMat(stone('#526071', 0.44, 0.76));
  const bridgeDeckMat = trackMat(stone('#475569', 0.78, 0.14));

  // Roadway deck following exact parabolic arch + ramps
  for (let s = 0; s < 36; s++) {
    const x0 = -74 + (s / 36) * 214;
    const x1 = -74 + ((s + 1) / 36) * 214;
    const xm = (x0 + x1) * 0.5;
    const ym = getShanghaiGroundHeight(xm, -195, 2);
    riverBatch.box(bridgeDeckMat, xm, ym - 0.32, -195, (214 / 36) + 0.35, 0.64, 18.8);
  }
  // Central Granite Bridge Pier in mid-Huangpu (X = +33, Z = -195) + Bank Abutments
  riverBatch.box(quayAshlarMat, 33, -0.8, -195, 8.5, 6.8, 21.5);
  riverBatch.box(quayAshlarMat, -52, -0.9, -195, 7.2, 6.2, 20.8);
  riverBatch.box(quayAshlarMat, 118, -0.9, -195, 7.2, 6.2, 20.8);

  // Twin Camelback Parker Steel-Arch Trusses (Span 1: X = -52..+33, Span 2: X = +33..+118)
  for (const [spanStart, spanEnd] of [
    [-52, 33],
    [33, 118],
  ] as const) {
    const spanLen = spanEnd - spanStart;
    const panels = 8;
    for (let p = 0; p < panels; p++) {
      const u0 = p / panels;
      const u1 = (p + 1) / panels;
      const x0 = spanStart + u0 * spanLen;
      const x1 = spanStart + u1 * spanLen;
      const yDeck0 = getShanghaiGroundHeight(x0, -195, 2);
      const yDeck1 = getShanghaiGroundHeight(x1, -195, 2);
      const archH0 = 5.4 + Math.sin(u0 * Math.PI) * 7.8;
      const archH1 = 5.4 + Math.sin(u1 * Math.PI) * 7.8;

      for (const sideZ of [-203.8, -186.2]) {
        const b0 = new T.Vector3(x0, yDeck0, sideZ);
        const b1 = new T.Vector3(x1, yDeck1, sideZ);
        const t0 = new T.Vector3(x0, yDeck0 + archH0, sideZ);
        const t1 = new T.Vector3(x1, yDeck1 + archH1, sideZ);
        // Top arched chord, vertical hanger, and X-diagonals
        riverBatch.beam(trussSteelMat, t0, t1, 0.56);
        riverBatch.beam(trussSteelMat, b0, t0, 0.44);
        riverBatch.beam(trussSteelMat, b0, t1, 0.32);
        riverBatch.beam(trussSteelMat, b1, t0, 0.32);
        // Pedestrian bridge guardrail
        riverBatch.beam(
          trussSteelMat,
          new T.Vector3(x0, yDeck0 + 1.15, sideZ),
          new T.Vector3(x1, yDeck1 + 1.15, sideZ),
          0.22
        );
      }
      // Overhead lateral sway bracing (well above 5.4m headroom!)
      if (p > 0) {
        const ohY = yDeck0 + archH0;
        riverBatch.beam(
          trussSteelMat,
          new T.Vector3(x0, ohY, -203.8),
          new T.Vector3(x0, ohY, -186.2),
          0.38
        );
      }
    }
  }
  // Waibaidu Bridge north/south guardrail collisions
  walls.push(
    { minX: -74, maxX: 140, minZ: -204.8, maxZ: -203.3, minY: -1, maxY: 8 },
    { minX: -74, maxX: 140, minZ: -186.7, maxZ: -185.2, minY: -1, maxY: 8 }
  );

  // =========================================================================
  // 3. 外滩万国建筑博览群 (THE BUND HISTORIC NEOCLASSICAL SKYLINE, X ≈ -128)
  // =========================================================================
  const bundFacadeTex = createClassicalFacadeTexture('#dfd3be', '#c7b79c', true);
  disposables.push(bundFacadeTex);
  const bundFacadeMat = trackMat(
    new T.MeshStandardMaterial({
      map: bundFacadeTex,
      roughness: 0.72,
      metalness: 0.08,
      emissive: new T.Color('#f59e0b'),
      emissiveMap: bundFacadeTex,
      emissiveIntensity: 0.08,
    })
  );
  const emeraldCopperMat = trackMat(stone('#117a65', 0.42, 0.36));
  const clockTex = makeClockFaceTexture();
  disposables.push(clockTex);
  const clockFaceMat = trackMat(
    new T.MeshStandardMaterial({
      map: clockTex,
      emissive: new T.Color('#fde68a'),
      emissiveMap: clockTex,
      emissiveIntensity: 0.75,
      roughness: 0.25,
    })
  );

  const bundBuildings: Array<{
    z: number;
    w: number;
    d: number;
    h: number;
    crown: 'peace_pyramid' | 'customs_clock' | 'hsbc_dome' | 'cupolas';
  }> = [
    { z: -82, w: 42, d: 32, h: 38, crown: 'peace_pyramid' }, // 和平饭店 (Peace Hotel)
    { z: -18, w: 38, d: 32, h: 35, crown: 'customs_clock' }, // 江海关大楼 (Customs House)
    { z: 46, w: 48, d: 34, h: 33, crown: 'hsbc_dome' }, // 汇丰银行大楼 (HSBC Pantheon Dome)
    { z: 112, w: 38, d: 30, h: 32, crown: 'cupolas' }, // 外滩18号 / 字林大楼
    { z: 168, w: 36, d: 30, h: 30, crown: 'cupolas' }, // 亚细亚大楼 (Bund No. 1)
  ];

  for (const bld of bundBuildings) {
    const bx = -128;
    const body = new T.Mesh(trackGeo(new T.BoxGeometry(bld.d, bld.h, bld.w)), bundFacadeMat);
    body.position.set(bx, bld.h * 0.5, bld.z);
    body.castShadow = true;
    body.receiveShadow = true;
    root.add(body);

    // Grand East-facing Granite Colonnade facing the Huangpu River
    const frontX = bx + bld.d * 0.5 + 1.1;
    riverBatch.box(bundGraniteMat, bx, bld.h + 0.7, bld.z, bld.d + 1.6, 1.4, bld.w + 1.6);
    for (let cz = bld.z - bld.w * 0.38; cz <= bld.z + bld.w * 0.38; cz += 5.4) {
      riverBatch.column(bundGraniteMat, frontX, 7.5, cz, 1.15, 15);
    }

    if (bld.crown === 'peace_pyramid') {
      // Iconic Peace Hotel Emerald-Copper Pyramid Roof!
      const towerBase = new T.Mesh(
        trackGeo(new T.BoxGeometry(14, 12, 14)),
        bundFacadeMat
      );
      towerBase.position.set(bx + 6, bld.h + 6, bld.z);
      const pyramid = new T.Mesh(
        trackGeo(new T.ConeGeometry(10.6, 19, 4)),
        emeraldCopperMat
      );
      pyramid.rotation.y = Math.PI / 4;
      pyramid.position.set(bx + 6, bld.h + 21.5, bld.z);
      root.add(towerBase, pyramid);
    } else if (bld.crown === 'customs_clock') {
      // Customs House 79m Clock Tower & 4 Glowing Clock Dials ("海关大钟")!
      const towerX = bx + 5;
      const clockShaft = new T.Mesh(
        trackGeo(new T.BoxGeometry(12.5, 36, 12.5)),
        bundGraniteMat
      );
      clockShaft.position.set(towerX, bld.h + 18, bld.z);
      const belfry = new T.Mesh(
        trackGeo(new T.BoxGeometry(9.2, 8.5, 9.2)),
        bundGraniteMat
      );
      belfry.position.set(towerX, bld.h + 40, bld.z);
      root.add(clockShaft, belfry);

      // 4 Clock Dials (East toward Huangpu River, West, North, South)
      const dialGeo = trackGeo(new T.PlaneGeometry(6.8, 6.8));
      for (const [dx, dz, ry] of [
        [6.35, 0, Math.PI / 2],
        [-6.35, 0, -Math.PI / 2],
        [0, 6.35, 0],
        [0, -6.35, Math.PI],
      ] as const) {
        const dial = new T.Mesh(dialGeo, clockFaceMat);
        dial.position.set(towerX + dx, bld.h + 25.5, bld.z + dz);
        dial.rotation.y = ry;
        root.add(dial);
      }
    } else if (bld.crown === 'hsbc_dome') {
      // Neoclassical Pantheon Drum & Oxidized Copper Dome
      const drum = new T.Mesh(
        trackGeo(new T.CylinderGeometry(10.5, 11.2, 8.5, 24)),
        bundGraniteMat
      );
      drum.position.set(bx + 2, bld.h + 4.2, bld.z);
      const dome = new T.Mesh(
        trackGeo(new T.SphereGeometry(10.4, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2)),
        emeraldCopperMat
      );
      dome.position.set(bx + 2, bld.h + 8.4, bld.z);
      root.add(drum, dome);
    } else {
      for (const side of [-1, 1]) {
        const cup = new T.Mesh(
          trackGeo(new T.SphereGeometry(3.8, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
          emeraldCopperMat
        );
        cup.position.set(bx + 6, bld.h + 3.2, bld.z + side * (bld.w * 0.34));
        root.add(cup);
      }
    }

    walls.push({
      minX: bx - bld.d * 0.5 - 1,
      maxX: bx + bld.d * 0.5 + 1.8,
      minZ: bld.z - bld.w * 0.5 - 1,
      maxZ: bld.z + bld.w * 0.5 + 1,
      minY: -1,
      maxY: bld.h + 10,
    });
  }

  riverBatch.finish(root, true);

  // =========================================================================
  // 4. 上海新天地 · 石库门弄堂与可步入「屋里厢」天井客堂间 (XINTIANDI SHIKUMEN QUARTER)
  // =========================================================================
  const xtdGroup = new T.Group();
  xtdGroup.name = 'shanghai-xintiandi-shikumen';
  root.add(xtdGroup);

  const brickTex = makeShikumenBrickTexture();
  disposables.push(brickTex);
  const shikumenBrickMat = trackMat(
    new T.MeshStandardMaterial({
      map: brickTex,
      roughness: 0.82,
      metalness: 0.02,
    })
  );
  const roofTileMat = trackMat(stone('#2d3748', 0.74, 0.08));
  const lacquerDoorMat = trackMat(stone('#141619', 0.28, 0.14));
  const brassKnockerMat = trackMat(
    new T.MeshStandardMaterial({
      color: '#eab308',
      roughness: 0.24,
      metalness: 0.88,
    })
  );
  const rosewoodMat = trackMat(stone('#4a1c17', 0.36, 0.08));
  const parasolRedMat = trackMat(stone('#881337', 0.78, 0.02));
  const parasolCreamMat = trackMat(stone('#f5f5dc', 0.8, 0.02));

  const xtdBatch = new Batch();

  // Helper to build an authentic Baroque-pedimented Shikumen Stone Gate (石库门雕花门头 + 乌漆大门铜环)
  const addShikumenGate = (
    gx: number,
    gz: number,
    facingEast: boolean,
    isOpenWalkIn = false
  ) => {
    const dir = facingEast ? 1 : -1;
    // Ningbo granite stone jambs & lintel
    xtdBatch.box(bundGraniteMat, gx, 1.75, gz - 1.45, 0.48, 3.5, 0.46);
    xtdBatch.box(bundGraniteMat, gx, 1.75, gz + 1.45, 0.48, 3.5, 0.46);
    xtdBatch.box(bundGraniteMat, gx, 3.65, gz, 0.56, 0.52, 3.55);
    // Semicircular / triangular Baroque floral pediment crown (巴洛克山花门楣)
    const pediment = new T.Mesh(
      trackGeo(new T.CylinderGeometry(1.55, 1.55, 0.46, 20, 1, false, 0, Math.PI)),
      bundGraniteMat
    );
    pediment.rotation.z = Math.PI / 2;
    pediment.rotation.y = facingEast ? Math.PI / 2 : -Math.PI / 2;
    pediment.position.set(gx + dir * 0.06, 3.9, gz);
    xtdGroup.add(pediment);

    if (isOpenWalkIn) {
      // Swung-open black-lacquered double doors inviting visitors right into the courtyard!
      xtdBatch.box(lacquerDoorMat, gx - 0.65, 1.68, gz - 1.18, 1.2, 3.15, 0.12);
      xtdBatch.box(lacquerDoorMat, gx - 0.65, 1.68, gz + 1.18, 1.2, 3.15, 0.12);
    } else {
      xtdBatch.box(lacquerDoorMat, gx - dir * 0.04, 1.68, gz - 0.62, 0.14, 3.18, 1.18);
      xtdBatch.box(lacquerDoorMat, gx - dir * 0.04, 1.68, gz + 0.62, 0.14, 3.18, 1.18);
      // Gleaming brass knockers (黄铜铺首门环)
      xtdBatch.box(brassKnockerMat, gx + dir * 0.08, 1.62, gz - 0.28, 0.06, 0.22, 0.22);
      xtdBatch.box(brassKnockerMat, gx + dir * 0.08, 1.62, gz + 0.28, 0.06, 0.22, 0.22);
    }
  };

  // Build Shikumen Townhouse Row Blocks flanking the Xintiandi Pedestrian Spine (X = -268, Z ∈ [34, 174])
  // East Row (X ∈ [-252, -228], facing West onto the pedestrian plaza)
  for (const bz of [48, 82, 124, 158]) {
    xtdBatch.box(shikumenBrickMat, -240, 4.6, bz, 22, 9.2, 24);
    // Pitched dark-grey clay tile roof + stepped horse-head gables (马头墙)
    const roof = new T.Mesh(trackGeo(new T.ConeGeometry(16.5, 4.4, 4)), roofTileMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(-240, 11.4, bz);
    xtdGroup.add(roof);
    xtdBatch.box(shikumenBrickMat, -240, 10.4, bz - 12.1, 22.4, 2.6, 0.55);
    xtdBatch.box(shikumenBrickMat, -240, 10.4, bz + 12.1, 22.4, 2.6, 0.55);

    addShikumenGate(-251.1, bz - 5.5, false, false);
    addShikumenGate(-251.1, bz + 5.5, false, false);
    // Warm lit upper windows
    xtdBatch.box(warmLampMat, -251.1, 6.4, bz - 5.5, 0.16, 1.8, 1.3);
    xtdBatch.box(warmLampMat, -251.1, 6.4, bz + 5.5, 0.16, 1.8, 1.3);

    walls.push({
      minX: -251.6,
      maxX: -228.5,
      minZ: bz - 12.4,
      maxZ: bz + 12.4,
      minY: -1,
      maxY: 12,
    });
  }

  // West Row North & South Townhouses (X ∈ [-314, -284], Z = 54 and Z = 150)
  for (const bz of [54, 150]) {
    xtdBatch.box(shikumenBrickMat, -299, 4.6, bz, 28, 9.2, 26);
    const roof = new T.Mesh(trackGeo(new T.ConeGeometry(19, 4.6, 4)), roofTileMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(-299, 11.5, bz);
    xtdGroup.add(roof);
    addShikumenGate(-284.9, bz - 6, true, false);
    addShikumenGate(-284.9, bz + 6, true, false);
    xtdBatch.box(warmLampMat, -284.9, 6.4, bz - 6, 0.16, 1.8, 1.3);
    xtdBatch.box(warmLampMat, -284.9, 6.4, bz + 6, 0.16, 1.8, 1.3);
    walls.push({
      minX: -313.5,
      maxX: -284.4,
      minZ: bz - 13.4,
      maxZ: bz + 13.4,
      minY: -1,
      maxY: 12,
    });
  }

  // ★ WALK-IN SHIKUMEN COURTYARD HOUSE ("屋里厢 · 石库门天井客堂间", X ∈ [-315, -284], Z ∈ [88, 116]) ★
  // Parquet wood parlor floor + stone skywell courtyard floor
  const parlorFloorMat = trackMat(
    new T.MeshStandardMaterial({ map: parquetDiff, color: '#8d5b3c', roughness: 0.55 })
  );
  floor(xtdGroup, bundGraniteMat, -288.5, 0.16, 102, 9, 27); // Open stone Skywell (天井)
  floor(xtdGroup, parlorFloorMat, -304, 0.17, 102, 22, 27); // 1920s Haipai Parlor (客堂间)

  // Outer Shikumen perimeter walls with OPEN 3.2m Front Gate at X = -284.4, Z = 102!
  xtdBatch.box(shikumenBrickMat, -299.5, 4.4, 88.3, 31, 8.8, 0.8); // North wall
  xtdBatch.box(shikumenBrickMat, -299.5, 4.4, 115.7, 31, 8.8, 0.8); // South wall
  xtdBatch.box(shikumenBrickMat, -314.7, 4.4, 102, 0.8, 8.8, 28); // West back wall
  // East front wall split around open gate Z ∈ [100.1, 103.9]
  xtdBatch.box(shikumenBrickMat, -284.4, 4.4, 93.8, 0.8, 8.8, 11.4);
  xtdBatch.box(shikumenBrickMat, -284.4, 4.4, 110.2, 0.8, 8.8, 11.4);
  xtdBatch.box(shikumenBrickMat, -284.4, 6.6, 102, 0.8, 4.4, 5.2);
  addShikumenGate(-284.0, 102, true, true); // Swung-open welcome gate!

  // Parlor Roof & Ceiling (leaving Skywell X ∈ [-292.5, -284.4] open to the real sky!)
  xtdBatch.box(roofTileMat, -304, 5.4, 102, 22.5, 0.45, 28);
  const wulixiangRoof = new T.Mesh(trackGeo(new T.ConeGeometry(17.5, 4.2, 4)), roofTileMat);
  wulixiangRoof.rotation.y = Math.PI / 4;
  wulixiangRoof.position.set(-304, 7.7, 102);
  xtdGroup.add(wulixiangRoof);

  // Interior Haipai Furnishings inside 屋里厢 Parlor:
  // Rosewood Eight-Immortals Table (红木八仙桌) & 2 Armchairs + Brass Gramophone + Glowing Milk-Glass Chandelier
  xtdBatch.box(rosewoodMat, -304, 0.96, 102, 1.8, 0.12, 1.8);
  for (const dx of [-0.75, 0.75]) {
    for (const dz of [-0.75, 0.75]) {
      xtdBatch.box(rosewoodMat, -304 + dx, 0.54, 102 + dz, 0.12, 0.76, 0.12);
    }
  }
  xtdBatch.box(rosewoodMat, -304, 0.65, 99.6, 0.85, 0.95, 0.75);
  xtdBatch.box(rosewoodMat, -304, 0.65, 104.4, 0.85, 0.95, 0.75);
  // Brass Vintage Gramophone Horn on table
  const gramophoneHorn = new T.Mesh(
    trackGeo(new T.ConeGeometry(0.32, 0.55, 14, 1, true)),
    brassKnockerMat
  );
  gramophoneHorn.rotation.z = -0.8;
  gramophoneHorn.position.set(-304, 1.34, 102);
  // Traditional Chinese Calligraphy & Ink Scroll on West Wall + Warm Milk-Glass Pendant Lamp
  const scrollMat = trackMat(stone('#f5ecd8', 0.85));
  xtdBatch.box(scrollMat, -314.1, 2.8, 102, 0.08, 2.4, 1.35);
  xtdBatch.box(warmLampMat, -303.5, 4.35, 102, 0.65, 0.45, 0.65);
  xtdGroup.add(gramophoneHorn);

  // Accurate Collision Boxes for 屋里厢 (leaving the 3.4m East doorway wide open!)
  walls.push(
    { minX: -315.4, maxX: -283.8, minZ: 87.7, maxZ: 88.9, minY: -1, maxY: 9 },
    { minX: -315.4, maxX: -283.8, minZ: 115.1, maxZ: 116.3, minY: -1, maxY: 9 },
    { minX: -315.3, maxX: -314.1, minZ: 87.7, maxZ: 116.3, minY: -1, maxY: 9 },
    { minX: -285.0, maxX: -283.8, minZ: 87.7, maxZ: 99.6, minY: -1, maxY: 9 },
    { minX: -285.0, maxX: -283.8, minZ: 104.4, maxZ: 116.3, minY: -1, maxY: 9 },
    // Eight-immortals table collision
    { minX: -305.1, maxX: -302.9, minZ: 100.9, maxZ: 103.1, minY: 0, maxY: 2 }
  );

  // Outdoor Café Parasols, Bistro Tables & Overhead Festoon String Lights along Xintiandi Spine
  for (const [px, pz, isRed] of [
    [-260, 66, true],
    [-276, 74, false],
    [-260, 128, false],
    [-276, 136, true],
  ] as const) {
    xtdBatch.column(castIronMat, px, 1.45, pz, 0.1, 2.7);
    const umbrella = new T.Mesh(
      trackGeo(new T.ConeGeometry(2.35, 0.72, 12)),
      isRed ? parasolRedMat : parasolCreamMat
    );
    umbrella.position.set(px, 2.85, pz);
    xtdGroup.add(umbrella);
    xtdBatch.column(castIronMat, px, 0.78, pz, 1.15, 0.08);
  }
  // Overhead warm string light bulbs crisscrossing the Shikumen street
  for (let sz = 46; sz <= 162; sz += 14) {
    for (let k = 0; k < 5; k++) {
      const lx = -282 + k * 7;
      const ly = 5.4 - Math.sin((k / 4) * Math.PI) * 0.45;
      xtdBatch.box(warmLampMat, lx, ly, sz, 0.18, 0.22, 0.18);
    }
  }
  xtdBatch.finish(xtdGroup, true);

  // =========================================================================
  // 5. 浦东陆家嘴东方明珠 + 上海迪士尼乐园 (EAST LANDMARKS)
  // =========================================================================
  const eastLandmarks: BuiltShanghaiEast = buildShanghaiEast(walls);
  root.add(eastLandmarks.group);

  // =========================================================================
  // 6. 黄浦江双层观光游轮、植物树木与动态喷泉 (CRUISE SHIP · TREES · FOUNTAINS)
  // =========================================================================
  const huangpuCruise: BuiltSeineBoat = buildSeineBoat(root, huangpuBoatTransform);

  const fountains = new RealisticFountainManager();
  root.add(fountains.group);
  // 1) Xintiandi Shikumen Plaza Circular Stone Fountain (-268, 0.06, 102)
  fountains.addCircularStoneBasin(-268, 0.06, 102, 2.8, bundGraniteMat);
  fountains.addNozzle({ x: -268, y: 0.42, z: 102, vx: 0, vy: 5.2, vz: 0, spread: 0.45 });
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    fountains.addNozzle({
      x: -268 + Math.cos(a) * 1.65,
      y: 0.42,
      z: 102 + Math.sin(a) * 1.65,
      vx: -Math.cos(a) * 0.9,
      vy: 4.1,
      vz: -Math.sin(a) * 0.9,
      spread: 0.25,
    });
  }
  // 2) Disneyland Gardens of Imagination Musical Fountain (648, 0.15, 12)
  fountains.addCircularStoneBasin(648, 0.15, 12, 4.4, bundGraniteMat);
  fountains.addNozzle({ x: 648, y: 0.52, z: 12, vx: 0, vy: 7.4, vz: 0, spread: 0.55 });
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    fountains.addNozzle({
      x: 648 + Math.cos(a) * 2.8,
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
    { minX: -270.9, maxX: -265.1, minZ: 99.1, maxZ: 104.9, minY: -1, maxY: 2 },
    { minX: 643.5, maxX: 652.5, minZ: 7.5, maxZ: 16.5, minY: -1, maxY: 2 }
  );

  const trees: RealisticTreeHandle[] = [];
  const plantTree = (
    x: number,
    z: number,
    y: number,
    isSakura: boolean,
    scale: number
  ) => {
    const th = buildRealisticBotanicalTree(x, y, z, scale, false, isSakura, 'autumn', stoneNor);
    root.add(th.group);
    trees.push(th);
  };

  // Xintiandi Mature French Plane Trees (法桐/悬铃木)
  [
    [-261, 54],
    [-275, 62],
    [-261, 88],
    [-275, 116],
    [-261, 144],
    [-275, 156],
    [-195, 96],
    [-165, 106],
    [-135, 96],
  ].forEach(([tx, tz]) => plantTree(tx, tz, 0.06, false, 1.05));

  // Lujiazui & Disney Resort Boulevard & Gardens of Imagination Cherry Blossom Trees
  [
    [146, -48],
    [146, 24],
    [195, -52],
    [275, 22],
    [450, -18],
    [450, 18],
    [505, -18],
    [505, 18],
    [608, -24],
    [608, 32],
    [676, -18],
    [676, 36],
  ].forEach(([tx, tz], i) =>
    plantTree(tx, tz, tx < 156 ? 0.4 : 0.16, i >= 4, 1.02)
  );

  // =========================================================================
  // 7. 碰撞解算、相机防穿墙与四季动态更新 (COLLISION · SKYWALK RING · CAMERA)
  // =========================================================================
  const resolveMovement = (
    _prevX: number,
    _prevZ: number,
    nextX: number,
    nextZ: number,
    radius = 0.46,
    currentY = 0
  ): { x: number; z: number } => {
    let x = Math.max(SHANGHAI_BOUNDS.minX, Math.min(SHANGHAI_BOUNDS.maxX, nextX));
    let z = Math.max(SHANGHAI_BOUNDS.minZ, Math.min(SHANGHAI_BOUNDS.maxZ, nextZ));

    // ★ When up on Oriental Pearl's 259m Transparent Glass Skywalk, keep player safely inside the 360° glass ring!
    if (currentY > 160) {
      const dx = x - ORIENTAL_PEARL_POS.x;
      const dz = z - ORIENTAL_PEARL_POS.z;
      const r = Math.hypot(dx, dz) || 0.001;
      const minR = ORIENTAL_PEARL_POS.skywalkInnerR + radius * 0.5;
      const maxR = ORIENTAL_PEARL_POS.skywalkOuterR - radius * 0.5;
      const clampedR = Math.max(minR, Math.min(maxR, r));
      return {
        x: ORIENTAL_PEARL_POS.x + (dx / r) * clampedR,
        z: ORIENTAL_PEARL_POS.z + (dz / r) * clampedR,
      };
    }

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

  const clipCameraRay = (focus: T.Vector3, desiredCam: T.Vector3): T.Vector3 => {
    const out = desiredCam.clone();
    const dir = out.clone().sub(focus);
    const totalLen = dir.length();
    if (totalLen < 0.05) return out;

    const steps = 16;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const p = focus.clone().lerp(desiredCam, t);
      for (const box of walls) {
        if (
          p.y > box.minY &&
          p.y < box.maxY &&
          p.x > box.minX - 0.16 &&
          p.x < box.maxX + 0.16 &&
          p.z > box.minZ - 0.16 &&
          p.z < box.maxZ + 0.16
        ) {
          return focus.clone().lerp(desiredCam, Math.max(0.18, (i - 1) / steps));
        }
      }
    }
    const ceil = getIndoorCeiling(focus.x, focus.z, focus.y - 1.0);
    if (ceil !== null && out.y > ceil - 0.35) {
      out.y = ceil - 0.35;
    }
    return out;
  };

  return {
    root,
    waterDistance(x: number, z: number): number {
      // Distance to Huangpu River banks (X = -52 or X = +118) or Disney Castle Moat
      const dHuangpu = x < -52 ? -52 - x : x > 118 ? x - 118 : 0;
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
      bundFacadeMat.emissiveIntensity = 0.06 + glow * 0.68;
      warmLampMat.emissiveIntensity = 0.45 + glow * 1.85;
      clockFaceMat.emissiveIntensity = 0.45 + glow * 1.35;

      for (const th of trees) {
        th.canopyGroup.rotation.z = Math.sin(elapsed * 1.2 + th.phaseOffset) * 0.022;
      }

      huangpuCruise.update(elapsed);
      huangpuCruise.setNight(glow);
      fountains.update(dt, elapsed);
      eastLandmarks.update(dt, elapsed, nightFactor, twilightFactor);
    },
    dispose() {
      fountains.dispose();
      eastLandmarks.dispose();
      for (const th of trees) {
        th.foliageMat.dispose();
        th.group.traverse((n) => {
          if ((n as T.Mesh).isMesh) {
            (n as T.Mesh).geometry?.dispose();
          }
        });
      }
      for (const d of disposables) d.dispose();
    },
  };
}
