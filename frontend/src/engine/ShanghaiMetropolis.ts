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
import type { BuiltWorldBiome, IndoorZone } from './WorldArchitectures';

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
    new T.MeshStandardMaterial({
      map: stoneDiff,
      normalMap: stoneNor,
      color: '#dce3ec',
      roughness: 0.76,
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
  // 3. 上海新天地 · 石库门弄堂与可步入「屋里厢」天井客堂间 (X = -418)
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

  const addShikumenGate = (
    gx: number,
    gz: number,
    facingEast: boolean,
    isOpenWalkIn = false
  ) => {
    const dir = facingEast ? 1 : -1;
    xtdBatch.box(bundGraniteMat, gx, 1.75, gz - 1.45, 0.48, 3.5, 0.46);
    xtdBatch.box(bundGraniteMat, gx, 1.75, gz + 1.45, 0.48, 3.5, 0.46);
    xtdBatch.box(bundGraniteMat, gx, 3.65, gz, 0.56, 0.52, 3.55);
    const pediment = new T.Mesh(
      trackGeo(new T.CylinderGeometry(1.55, 1.55, 0.46, 20, 1, false, 0, Math.PI)),
      bundGraniteMat
    );
    pediment.rotation.z = Math.PI / 2;
    pediment.rotation.y = facingEast ? Math.PI / 2 : -Math.PI / 2;
    pediment.position.set(gx + dir * 0.06, 3.9, gz);
    xtdGroup.add(pediment);

    if (isOpenWalkIn) {
      xtdBatch.box(lacquerDoorMat, gx - 0.65, 1.68, gz - 1.18, 1.2, 3.15, 0.12);
      xtdBatch.box(lacquerDoorMat, gx - 0.65, 1.68, gz + 1.18, 1.2, 3.15, 0.12);
    } else {
      xtdBatch.box(lacquerDoorMat, gx - dir * 0.04, 1.68, gz - 0.62, 0.14, 3.18, 1.18);
      xtdBatch.box(lacquerDoorMat, gx - dir * 0.04, 1.68, gz + 0.62, 0.14, 3.18, 1.18);
      xtdBatch.box(brassKnockerMat, gx + dir * 0.08, 1.62, gz - 0.28, 0.06, 0.22, 0.22);
      xtdBatch.box(brassKnockerMat, gx + dir * 0.08, 1.62, gz + 0.28, 0.06, 0.22, 0.22);
    }
  };

  // East Row of Xintiandi Shikumen Townhouses (xtdX + 28 = -390)
  for (const bz of [48, 82, 124, 158]) {
    const rowX = xtdX + 28;
    xtdBatch.box(shikumenBrickMat, rowX, 4.6, bz, 22, 9.2, 24);
    const roof = new T.Mesh(trackGeo(new T.ConeGeometry(16.5, 4.4, 4)), roofTileMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(rowX, 11.4, bz);
    xtdGroup.add(roof);
    xtdBatch.box(shikumenBrickMat, rowX, 10.4, bz - 12.1, 22.4, 2.6, 0.55);
    xtdBatch.box(shikumenBrickMat, rowX, 10.4, bz + 12.1, 22.4, 2.6, 0.55);

    addShikumenGate(rowX - 11.1, bz - 5.5, false, false);
    addShikumenGate(rowX - 11.1, bz + 5.5, false, false);
    xtdBatch.box(warmLampMat, rowX - 11.1, 6.4, bz - 5.5, 0.16, 1.8, 1.3);
    xtdBatch.box(warmLampMat, rowX - 11.1, 6.4, bz + 5.5, 0.16, 1.8, 1.3);

    walls.push({
      minX: rowX - 11.6,
      maxX: rowX + 11.5,
      minZ: bz - 12.4,
      maxZ: bz + 12.4,
      minY: -1,
      maxY: 12,
    });
  }

  // West Row North & South Townhouses (xtdX - 31 = -449)
  for (const bz of [54, 150]) {
    const rowX = xtdX - 31;
    xtdBatch.box(shikumenBrickMat, rowX, 4.6, bz, 28, 9.2, 26);
    const roof = new T.Mesh(trackGeo(new T.ConeGeometry(19, 4.6, 4)), roofTileMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(rowX, 11.5, bz);
    xtdGroup.add(roof);
    addShikumenGate(rowX + 14.1, bz - 6, true, false);
    addShikumenGate(rowX + 14.1, bz + 6, true, false);
    xtdBatch.box(warmLampMat, rowX + 14.1, 6.4, bz - 6, 0.16, 1.8, 1.3);
    xtdBatch.box(warmLampMat, rowX + 14.1, 6.4, bz + 6, 0.16, 1.8, 1.3);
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
  addShikumenGate(xtdX - 16.0, 102, true, true);

  xtdBatch.box(roofTileMat, xtdX - 36, 5.4, 102, 22.5, 0.45, 28);
  const wulixiangRoof = new T.Mesh(trackGeo(new T.ConeGeometry(17.5, 4.2, 4)), roofTileMat);
  wulixiangRoof.rotation.y = Math.PI / 4;
  wulixiangRoof.position.set(xtdX - 36, 7.7, 102);
  xtdGroup.add(wulixiangRoof);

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

  for (const [dx, pz, isRed] of [
    [8, 66, true],
    [-8, 74, false],
    [8, 128, false],
    [-8, 136, true],
  ] as const) {
    const px = xtdX + dx;
    xtdBatch.column(castIronMat, px, 1.45, pz, 0.1, 2.7);
    const umbrella = new T.Mesh(
      trackGeo(new T.ConeGeometry(2.35, 0.72, 12)),
      isRed ? parasolRedMat : parasolCreamMat
    );
    umbrella.position.set(px, 2.85, pz);
    xtdGroup.add(umbrella);
    xtdBatch.column(castIronMat, px, 0.78, pz, 1.15, 0.08);
  }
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
  fountains.addCircularStoneBasin(xtdX, 0.06, 102, 2.8, bundGraniteMat);
  fountains.addNozzle({ x: xtdX, y: 0.42, z: 102, vx: 0, vy: 5.2, vz: 0, spread: 0.45 });
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    fountains.addNozzle({
      x: xtdX + Math.cos(a) * 1.65,
      y: 0.42,
      z: 102 + Math.sin(a) * 1.65,
      vx: -Math.cos(a) * 0.9,
      vy: 4.1,
      vz: -Math.sin(a) * 0.9,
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
    plantTree(-244.5, z, 0.12, false, 0.92);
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

  return {
    root,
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
      warmLampMat.emissiveIntensity = 0.45 + glow * 1.85;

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
