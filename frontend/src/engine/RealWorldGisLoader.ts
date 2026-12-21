import * as THREE from 'three';
import { disposeObjectTree } from './disposeUtils';
import { PbfReader } from 'pbf';
import { VectorTile, classifyRings } from '@mapbox/vector-tile';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DestinationConfig } from '../types';

const METERS_PER_DEG_LAT = 111132.92;

function metersPerDegLng(latDeg: number): number {
  return 111412.84 * Math.cos((latDeg * Math.PI) / 180);
}

function latLngToTileFrac(lat: number, lng: number, zoom: number): { fx: number; fy: number } {
  const n = Math.pow(2, zoom);
  const fx = ((lng + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const fy = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return { fx, fy };
}

function tileFracToLatLng(fx: number, fy: number, zoom: number): { lat: number; lng: number } {
  const n = Math.pow(2, zoom);
  const lng = (fx / n) * 360 - 180;
  const mercN = Math.PI - (2 * Math.PI * fy) / n;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(mercN) - Math.exp(-mercN)));
  return { lat, lng };
}

function loadCrossOriginImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 7000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

let cachedOpenFreeMapTpl: Promise<string | null> | null = null;

function getOpenFreeMapTileTemplate(): Promise<string | null> {
  if (cachedOpenFreeMapTpl) return cachedOpenFreeMapTpl;
  cachedOpenFreeMapTpl = fetch('https://tiles.openfreemap.org/planet')
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => (d && Array.isArray(d.tiles) && d.tiles[0] ? String(d.tiles[0]) : null))
    .catch(() => null);
  return cachedOpenFreeMapTpl;
}

async function gunzipIfNeeded(buf: ArrayBuffer): Promise<Uint8Array> {
  const bytes = new Uint8Array(buf);
  if (bytes.length > 2 && bytes[0] === 0x1f && bytes[1] === 0x8b && 'DecompressionStream' in window) {
    const ds = new DecompressionStream('gzip');
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    const out = await new Response(stream).arrayBuffer();
    return new Uint8Array(out);
  }
  return bytes;
}

const texLoader = new THREE.TextureLoader();

export interface RealWorldGisLayer {
  group: THREE.Group;
  dispose: () => void;
  updateNightWindows: (nightFactor: number) => void;
}

/**
 * 为任意真实地球经纬度加载三层真实世界数字孪生数据：
 * 1. Zoom-17 Esri 真实高清航拍卫星地表 + PolyHaven 真实摄影级法线细节
 * 2. Zoom-11 (42km × 42km) AWS Terrarium 真实全球数字高程山脉地形 + Esri 卫星纹理（如真实3776米富士山、特罗姆瑟峡湾群峰、圣托里尼火山口）
 * 3. OpenFreeMap / OpenStreetMap 真实全球 3D 城市与宫殿建筑轮廓拉伸（如真实卢浮宫宫殿群、凡尔赛宫建筑群、街道街区）
 */
export function buildRealWorldGisLayer(
  dest: DestinationConfig,
  onGroundSatelliteReady?: (satTexture: THREE.CanvasTexture) => void
): RealWorldGisLayer {
  const group = new THREE.Group();
  let disposed = false;

  const stoneDiff = texLoader.load('./textures/pbr/stone_diff.jpg');
  const stoneNor = texLoader.load('./textures/pbr/stone_nor.jpg');
  [stoneDiff, stoneNor].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(0.18, 0.18);
  });

  // Subtle realistic multi-story window glow (only illuminates gently after dark, never harsh blocks at dusk!)
  const winCanvas = document.createElement('canvas');
  winCanvas.width = 256;
  winCanvas.height = 256;
  const wctx = winCanvas.getContext('2d')!;
  wctx.fillStyle = '#000000';
  wctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 16; row++) {
    for (let col = 0; col < 16; col++) {
      const lit = Math.sin(row * 19.7 + col * 37.3) > 0.15;
      if (lit) {
        wctx.fillStyle = (row + col) % 3 === 0 ? '#ffd28e' : '#ffe8c2';
        wctx.fillRect(col * 16 + 5, row * 16 + 4, 5, 8);
      }
    }
  }
  const winEmissiveTex = new THREE.CanvasTexture(winCanvas);
  winEmissiveTex.wrapS = winEmissiveTex.wrapT = THREE.RepeatWrapping;
  winEmissiveTex.repeat.set(0.16, 0.18);

  const isWhiteAegean = dest.biomeType === 'aegean_cliff';
  const buildingMat = new THREE.MeshStandardMaterial({
    color: isWhiteAegean ? '#f8fafc' : '#dfd3be',
    map: isWhiteAegean ? null : stoneDiff,
    normalMap: stoneNor,
    normalScale: new THREE.Vector2(0.45, 0.45),
    emissive: new THREE.Color('#ffbe66'),
    emissiveMap: winEmissiveTex,
    emissiveIntensity: 0.0,
    roughness: 0.76,
    metalness: 0.05,
  });

  // Defer external 3rd-party GIS horizon/satellite fetches by 1.6s so initial local 3D palace, avatar & sculptures load instantaneously with zero bandwidth contention!
  const deferredGisTimer = window.setTimeout(() => {
    if (disposed) return;

    // 1. Load Zoom-17 High-Res Real Aerial Satellite Ground Texture (~550m x 550m)
    if (dest.biomeType !== 'parisian_plaza' && dest.biomeType !== 'royal_garden') {
      (async () => {
        const z = 17;
    const { fx, fy } = latLngToTileFrac(dest.lat, dest.lng, z);
    const cx = Math.floor(fx);
    const cy = Math.floor(fy);

    const jobs: Array<Promise<{ dx: number; dy: number; img: HTMLImageElement | null }>> = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tx = cx + dx;
        const ty = cy + dy;
        const url = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${ty}/${tx}`;
        jobs.push(loadCrossOriginImage(url).then((img) => ({ dx, dy, img })));
      }
    }

    const tiles = await Promise.all(jobs);
    if (disposed) return;
    if (!tiles.some((t) => t.img !== null)) return;

    const stitch = document.createElement('canvas');
    stitch.width = 768;
    stitch.height = 768;
    const sctx = stitch.getContext('2d')!;
    for (const t of tiles) {
      if (t.img) {
        sctx.drawImage(t.img, (t.dx + 1) * 256, (t.dy + 1) * 256, 256, 256);
      }
    }

    // Crop centered accurately on (fx, fy) covering exact 140m x 120m walkable ground!
    const tileMeters =
      (40075016.686 * Math.cos((dest.lat * Math.PI) / 180)) / Math.pow(2, z);
    const pxPerMeter = 256 / tileMeters;
    const centerPxX = 256 + (fx - cx) * 256;
    const centerPxY = 256 + (fy - cy) * 256;

    const cropW = 140 * pxPerMeter;
    const cropH = 120 * pxPerMeter;

    const out = document.createElement('canvas');
    out.width = 1024;
    out.height = 1024;
    const octx = out.getContext('2d')!;
    octx.drawImage(
      stitch,
      centerPxX - cropW / 2,
      centerPxY - cropH / 2,
      cropW,
      cropH,
      0,
      0,
      1024,
      1024
    );

    const satTex = new THREE.CanvasTexture(out);
    satTex.colorSpace = THREE.SRGBColorSpace;
    satTex.anisotropy = 8;
    satTex.needsUpdate = true;
    if (onGroundSatelliteReady) onGroundSatelliteReady(satTex);
  })();
    }

  // 2. Load Zoom-11 Macro Real-Earth 3D DEM Mountains & Satellite Landscape (~36km x 36km!)
  (async () => {
    const z = 11;
    const { fx, fy } = latLngToTileFrac(dest.lat, dest.lng, z);
    const cx = Math.floor(fx);
    const cy = Math.floor(fy);

    const demJobs: Array<Promise<{ dx: number; dy: number; img: HTMLImageElement | null }>> = [];
    const satJobs: Array<Promise<{ dx: number; dy: number; img: HTMLImageElement | null }>> = [];

    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tx = cx + dx;
        const ty = cy + dy;
        demJobs.push(
          loadCrossOriginImage(
            `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${tx}/${ty}.png`
          ).then((img) => ({ dx, dy, img }))
        );
        satJobs.push(
          loadCrossOriginImage(
            `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${ty}/${tx}`
          ).then((img) => ({ dx, dy, img }))
        );
      }
    }

    const [demTiles, satTiles] = await Promise.all([Promise.all(demJobs), Promise.all(satJobs)]);
    if (disposed || !demTiles.some((t) => t.img)) return;

    const demCanvas = document.createElement('canvas');
    demCanvas.width = 768;
    demCanvas.height = 768;
    const dctx = demCanvas.getContext('2d')!;
    for (const t of demTiles) {
      if (t.img) dctx.drawImage(t.img, (t.dx + 1) * 256, (t.dy + 1) * 256, 256, 256);
    }
    const demPixels = dctx.getImageData(0, 0, 768, 768).data;

    const satCanvas = document.createElement('canvas');
    satCanvas.width = 768;
    satCanvas.height = 768;
    const sctx = satCanvas.getContext('2d')!;
    sctx.fillStyle = '#1b3a4b';
    sctx.fillRect(0, 0, 768, 768);
    for (const t of satTiles) {
      if (t.img) sctx.drawImage(t.img, (t.dx + 1) * 256, (t.dy + 1) * 256, 256, 256);
    }

    const readDemMeters = (px: number, py: number): number => {
      const ix = Math.max(0, Math.min(767, Math.round(px)));
      const iy = Math.max(0, Math.min(767, Math.round(py)));
      const i = (iy * 768 + ix) * 4;
      const r = demPixels[i];
      const g = demPixels[i + 1];
      const b = demPixels[i + 2];
      return r * 256 + g + b / 256 - 32768;
    };

    const centerPxX = 256 + (fx - cx) * 256;
    const centerPxY = 256 + (fy - cy) * 256;
    const baseElev = Math.max(0, readDemMeters(centerPxX, centerPxY));

    const tileMeters =
      (40075016.686 * Math.cos((dest.lat * Math.PI) / 180)) / Math.pow(2, z);
    const totalSpanMeters = tileMeters * 2.4; // ~34 km x 34 km real-world horizon!
    const pxSpan = 256 * 2.4;

    // Crop matching satellite texture centered at (centerPxX, centerPxY)
    const macroSatCanvas = document.createElement('canvas');
    macroSatCanvas.width = 1024;
    macroSatCanvas.height = 1024;
    const msCtx = macroSatCanvas.getContext('2d')!;
    msCtx.drawImage(
      satCanvas,
      centerPxX - pxSpan / 2,
      centerPxY - pxSpan / 2,
      pxSpan,
      pxSpan,
      0,
      0,
      1024,
      1024
    );
    const macroSatTex = new THREE.CanvasTexture(macroSatCanvas);
    macroSatTex.colorSpace = THREE.SRGBColorSpace;

    const segs = 128;
    const macroGeo = new THREE.PlaneGeometry(totalSpanMeters, totalSpanMeters, segs, segs);
    macroGeo.rotateX(-Math.PI / 2);
    const pos = macroGeo.attributes.position;

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = pos.getZ(i);
      const dist = Math.hypot(wx, wz);

      const u = wx / totalSpanMeters + 0.5;
      const v = wz / totalSpanMeters + 0.5;
      const sampleX = centerPxX - pxSpan / 2 + u * pxSpan;
      const sampleY = centerPxY - pxSpan / 2 + v * pxSpan;
      const rawElev = readDemMeters(sampleX, sampleY);
      const relElev = rawElev - baseElev;

      // Depress inner campus radius deeply (-16m, well below Louvre B1 y=-4.5m!) so macro DEM terrain NEVER clips underground halls,
      // while letting real mountains (Fuji 3776m, Tromso peaks 1200m, Santorini caldera) rise at true 1:1 scale!
      const innerClearR = dest.biomeType === 'parisian_plaza' ? 185 : 115;
      const outerBlendR = dest.biomeType === 'parisian_plaza' ? 480 : 420;
      const innerMask = THREE.MathUtils.smoothstep(dist, innerClearR, outerBlendR);
      const finalY = innerMask * Math.max(dest.waterLevel - 4, relElev) - (1 - innerMask) * 16.0;
      pos.setY(i, finalY);
    }
    macroGeo.computeVertexNormals();

    const macroMesh = new THREE.Mesh(
      macroGeo,
      new THREE.MeshStandardMaterial({
        map: macroSatTex,
        roughness: 0.92,
        metalness: 0.02,
      })
    );
    group.add(macroMesh);
  })();

  // 3. Load Real OpenFreeMap / OpenStreetMap 3D City & Palace Buildings around (lat, lng)!
  (async () => {
    const tpl = await getOpenFreeMapTileTemplate();
    if (!tpl || disposed) return;

    const z = 14;
    const { fx, fy } = latLngToTileFrac(dest.lat, dest.lng, z);
    const tx = Math.floor(fx);
    const ty = Math.floor(fy);
    const url = tpl.replace('{z}', String(z)).replace('{x}', String(tx)).replace('{y}', String(ty));

    try {
      const resp = await fetch(url);
      if (!resp.ok || disposed) return;
      const rawBuf = await resp.arrayBuffer();
      const bytes = await gunzipIfNeeded(rawBuf);
      if (disposed) return;

      const tile = new VectorTile(new PbfReader(bytes));
      const bLayer = tile.layers['building'];
      if (!bLayer) return;

      const mPerLng = metersPerDegLng(dest.lat);
      const geometries: THREE.BufferGeometry[] = [];

      // Keep hero 1:1 architectural campus & interior wings completely clear of coarse OSM extrusion blocks!
      const clearRadius = 96;

      for (let i = 0; i < bLayer.length; i++) {
        const feat = bLayer.feature(i);
        if (feat.type !== 3) continue; // Polygon only
        const extent = feat.extent || 4096;
        const props = feat.properties || {};
        let height = Number(props.render_height || 0);
        const minHeight = Number(props.render_min_height || 0);
        if (height <= 1.5) {
          height = dest.biomeType === 'aegean_cliff' ? 5.5 : 14;
        }
        const extrudeDepth = Math.max(2.5, height - minHeight);

        const polygons = classifyRings(feat.loadGeometry());
        for (const poly of polygons) {
          if (!poly || poly.length === 0 || poly[0].length < 4) continue;
          const outer = poly[0];

          // Check all vertices so large polygons (like coarse OSM palace footprints) never overlap our 1:1 walk-in replica
          let overlapsHero = false;
          let maxDist = 0;
          let minZ = Infinity;
          let maxZ = -Infinity;
          for (let k = 0; k < outer.length; k += Math.max(1, Math.floor(outer.length / 8))) {
            const llk = tileFracToLatLng(tx + outer[k].x / extent, ty + outer[k].y / extent, z);
            const xk = (llk.lng - dest.lng) * mPerLng;
            const zk = -(llk.lat - dest.lat) * METERS_PER_DEG_LAT;
            const dk = Math.hypot(xk, zk);
            maxDist = Math.max(maxDist, dk);
            minZ = Math.min(minZ, zk);
            maxZ = Math.max(maxZ, zk);
            const inParisHero =
              dest.biomeType === 'parisian_plaza' &&
              xk > -145 &&
              xk < 78 &&
              zk > -78 &&
              zk < 105;
            if (
              inParisHero ||
              dk < clearRadius ||
              (Math.abs(xk) < 92 && zk > -82 && zk < 72)
            ) {
              overlapsHero = true;
              break;
            }
          }
          if (overlapsHero || maxDist > 880) continue;
          // Keep southern/waterfront vista open where planar-mirror river/ocean sits
          if (maxZ > 44) continue;

          // Shape in 2D (shapeX = worldX, shapeY = -worldZ so rotateX(-PI/2) puts shapeY -> -Z, +extrude -> +Y!)
          const shape = new THREE.Shape();
          outer.forEach((pt, idx) => {
            const ll = tileFracToLatLng(tx + pt.x / extent, ty + pt.y / extent, z);
            const wx = (ll.lng - dest.lng) * mPerLng;
            const wz = -(ll.lat - dest.lat) * METERS_PER_DEG_LAT;
            if (idx === 0) shape.moveTo(wx, -wz);
            else shape.lineTo(wx, -wz);
          });

          for (let h = 1; h < poly.length; h++) {
            const holeRing = poly[h];
            if (holeRing.length < 4) continue;
            const holePath = new THREE.Path();
            holeRing.forEach((pt, idx) => {
              const ll = tileFracToLatLng(tx + pt.x / extent, ty + pt.y / extent, z);
              const wx = (ll.lng - dest.lng) * mPerLng;
              const wz = -(ll.lat - dest.lat) * METERS_PER_DEG_LAT;
              if (idx === 0) holePath.moveTo(wx, -wz);
              else holePath.lineTo(wx, -wz);
            });
            shape.holes.push(holePath);
          }

          const geo = new THREE.ExtrudeGeometry(shape, {
            depth: extrudeDepth,
            bevelEnabled: false,
          });
          geo.rotateX(-Math.PI / 2);
          if (minHeight > 0) {
            geo.translate(0, minHeight, 0);
          }
          geometries.push(geo);
          if (geometries.length >= 420) break;
        }
        if (geometries.length >= 420) break;
      }

      if (geometries.length > 0 && !disposed) {
        const merged = mergeGeometries(geometries, false);
        geometries.forEach((g) => g.dispose());
        if (merged) {
          const buildingsMesh = new THREE.Mesh(merged, buildingMat);
          buildingsMesh.castShadow = true;
          buildingsMesh.receiveShadow = true;
          group.add(buildingsMesh);
        }
      }
    } catch (err) {
      console.warn('[RealWorldGis] OSM 3D building stream skipped:', err);
    }
  })();
  }, 1600);

  return {
    group,
    updateNightWindows: (nightFactor: number) => {
      buildingMat.emissiveIntensity = Math.max(0, (nightFactor - 0.25) * 0.65);
    },
    dispose: () => {
      disposed = true;
      clearTimeout(deferredGisTimer);
      disposeObjectTree(group);
      stoneDiff.dispose();
      stoneNor.dispose();
      winEmissiveTex.dispose();
      buildingMat.dispose();
    },
  };
}
