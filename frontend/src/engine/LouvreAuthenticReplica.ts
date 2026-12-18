import {helix} from '../data/pyramidStair';
import { arcadeObstacle } from './ArcadeWalk';
import { belts, lane } from '../data/escalators';
import { slowLink } from './RenderBudget';
import bankData from '../data/parisBanks.json';
import * as T from 'three';
import type { BuiltWorldBiome } from './WorldArchitectures';
import { floorAt, levels, paris, Floor } from '../data/paris';
import { walls, objects, rampAt, roomAt, inside, stairs } from '../data/palace';
import {
  banks,
  streets,
  courtyard,
  monuments,
  riverTraffic,
  pools,
  palaceBlocks,
} from './ParisPhotoLandmarks';
import { floor, stone, polygon } from './ParisGeometry';
import { buildAvenue } from './ParisTrees';
import { buildGalleries } from './LouvreGalleries';

export type LouvreFloorTag = Floor;
export interface FloorDeck3D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  getY: (x: number, z: number) => number;
  ceilingY: number | null;
  floorTag: LouvreFloorTag;
}

export interface WallBox3D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

const wet = pools.map((r) => polygon([r]));
const solids = [...walls, ...objects];
function outdoorBlocked(x: number, z: number, r: number) {
  if (arcadeObstacle(x, z, r)) return true;
  if (x < -3560 || x > 395 || z < -520 || z > 1500) return true;
  if (
    palaceBlocks.some(([cx, cz, w, d]) => Math.abs(x - cx) < w / 2 + r && Math.abs(z - cz) < d / 2 + r)
  )
    return true;
  if (Math.abs(x - 128) < 2 + r && Math.abs(z) < 65) return true;
  if (Math.abs(x - 18) < 108 && Math.abs(Math.abs(z) - 64) < (Math.abs(x - 18) < 13 ? 1.72 : 1.31) + r)
    return true;
  if (z > 188 && z < 310 && Math.abs(Math.abs(x + 137) - 16.2) < 0.1 + r) return true;
  if (wet.some((test) => test(x, z))) return true;
  if (Math.abs(x) < 17.5 + r && Math.abs(z) < 17.5 + r && !(x <= -13.9 && Math.abs(z) < 3 - r))
    return true;
  if (Math.abs(x) + Math.abs(Math.abs(z) - 46) < 5.5 + r || Math.abs(x - 46) + Math.abs(z) < 5.5 + r)
    return true;
  const [cx, cz] = paris.carrousel,
    [ax, az] = paris.etoile,
    [ox, oz] = paris.concorde;
  const dz = Math.abs(z - cz);
  return (
    (Math.abs(x - cx) < 3.5 + r &&
      ((dz > 3.21 - r && dz < 5.6 + r) || (dz > 8.45 - r && dz < 11.5 + r))) ||
    (Math.abs(x - ax) < 11 + r && Math.abs(z - az) > 7.31 - r && Math.abs(z - az) < 22.5 + r) ||
    (Math.abs(x - ox) < 4 + r && Math.abs(z - oz) < 4 + r)
  );
}
export function buildParis(): BuiltWorldBiome {
  const root = new T.Group(),
    city = new T.Group(),
    court = new T.Group(),
    gallery = new T.Group();
  root.add(city, court, gallery);
  const reflections = {
    sky: { value: null as T.Texture | null },
    offset: { value: 0 },
    cloud: { value: 0 },
    wet: { value: 0 },
    clock: { value: 0 },
  };
  const { lighting, facade, mineral } = courtyard(court, reflections);
  const gravel = stone('#cbbda3');
  // Do not extend a city plane through the pyramid void.
  for (const sign of [-1, 1]) {
    floor(city, gravel, sign * 2070, -0.035, 0, 3868, 4200);
    floor(city, gravel, 0, -0.035, sign * 1082, 272, 2036);
  }
  // The camera initially faces east into the courtyard. Wait for a frame
  // before constructing the monuments behind it. Teleports must not wait.
  let animateBoat: ReturnType<typeof riverTraffic> | undefined;
  let cityWarmup: number | undefined;
  let firstVisit = true;
  function skyline() {
    if (disposed || animateBoat) return;
    monuments(city);
    animateBoat=riverTraffic(city);
    animateBoat(clock);
  }
  const water = banks(city, bankData);
  const garden = buildAvenue(city, water);
  let disposed = false;
  const abort = new AbortController();

  let blocks: ReturnType<typeof polygon>[] = [];
  let retryAt = 0;
  let started = false;
  let attempts = 0;
  const hydrate = () => {
    if (disposed || started || attempts >= 3 || performance.now() < retryAt) return;
    started = true;
    attempts++;
    async function get(path: string) {
      const res = await fetch('./paris/' + path, { signal: abort.signal });
      if (!res.ok) throw Error(String(res.status));
      return res;
    }
    Promise.all([
      get('streets-v1.bin').then((r) => r.arrayBuffer()),
      get('blocks-v1.json').then((r) => r.json()),
    ])
      .then(([raw, footprints]) => {
        if (disposed) return;
        streets(city, raw);
        blocks = footprints.map(polygon);
      })
      .catch((err) => {
        if (!disposed) {
          started = false;
          retryAt = performance.now() + attempts * 2000;
          console.warn('Paris map', err);
        }
      });
  };
  const limited = slowLink();
  const ground = (x: number, z: number, y = 0) => {
    const ramp = rampAt(x, z, y);
    if (ramp !== undefined) return ramp;
    const room = roomAt(x, z, y);
    return room ? levels[room.floor] : 0;
  };
  function blocked(x: number, z: number, y: number, r: number, camera = false) {
    const ramp = rampAt(x, z, y);
    if (ramp !== undefined) {
      for (const s of belts) {
        const along = s.dx ? x - s.x : z - s.z;
        if (
          Math.abs(s.dx ? z : x) > s.width / 2 ||
          along < 0 ||
          along > (s.dx || s.dz) ||
          Math.abs(s.from + (along * (s.to - s.from)) / (s.dx || s.dz) - ramp) > 0.1
        )
          continue;
        if (Math.abs(lane(s, x, z)) < r + 0.07 || lane(s, x, z) > 1.48 - r) return true;
      }
      return false;
    }
    // Do not let the lower landing snap sideways onto a tread or into the lift.
    if(y< -8 && Math.abs(x-helix.x)<5 && Math.abs(z-helix.z)<5){
      const radius=Math.hypot(x-helix.x,z-helix.z);
      if(radius<1.42+r)return true;
      if(radius>helix.radius-helix.half-r && radius<helix.radius+helix.half+r &&
        z<helix.z && x<helix.x)return true;
    }
    const room = roomAt(x, z, y);
    if (!room) {
      if (Math.abs(y) > 1.9) return true;
      return (
        garden.blocked(x, z, r) ||
        outdoorBlocked(x, z, r) ||
        water(x, z) ||
        blocks.some((test) => test(x, z))
      );
    }
    if (y === -5 && z >= 52 && z < 54 && Math.abs(x) >= 3.4 - r && Math.abs(x) < 6.25 + r) {
      const angle = Math.asin(T.MathUtils.clamp((Math.abs(x) - 3.4) / 2.85, 0, 1));
      if (z < 52.54 + 0.64 * Math.sin(2 * angle) + r) return true;
    }
    if (solids.some((w) => y + 0.35 < w.y + w.h && y + 1.68 > w.y && inside(w.box, x, z, r)))
      return true;
    // No stepping sideways through the open stairwells.
    if (!camera)
      for (const t of stairs) {
        const frac = t.dx ? (x - t.x) / t.dx : (z - t.z) / t.dz;
        if (frac <= 0 || frac >= 1 || Math.abs(t.dx ? z - t.z : x - t.x) > t.width / 2) continue;
        if (Math.abs(y - Math.max(t.from, t.to)) < 1.9) return true;
      }
    return false;
  }
  let clock = 0;
  let updateHalls: ReturnType<typeof buildGalleries> | undefined;
  let nearbyPainting: BuiltWorldBiome['nearbyPainting'];
  let warmup: number | undefined;
  const visit = (x: number, y: number, z: number, economy = false) => {
    const inRoom = !!roomAt(x, z, y),
      inStair = rampAt(x, z, y) !== undefined;
    const inMuseum = inRoom || inStair;
    const atEntry = Math.abs(x) < 28 && Math.abs(z) < 22;
    city.visible = !inMuseum || atEntry;
    if (!animateBoat && city.visible) {
      if (x < -60 || x > 90 || Math.abs(z)>50) skyline();
      else if (!firstVisit && cityWarmup===undefined) {
        if(typeof window.requestIdleCallback==='function')
          cityWarmup=window.requestIdleCallback(skyline,{timeout:800});
        else if(clock>.12) skyline();
      }
    }
    firstVisit=false;
    // Paris streets are hidden by the palace. Start before reaching a courtyard exit.
    if (city.visible && !started && (x < -72 || x > 90 || Math.abs(z) > 55)) hydrate();
    court.visible = (!inMuseum || atEntry) && Math.hypot(x, z) < 1750;
    if (court.visible) facade(x, z, economy || limited);
    gallery.visible = inMuseum || atEntry;
    // Warm the structural shell only on the approach. Displays, floors and
    // escalators still wait for a visible zone. A teleport builds synchronously.
    if (!updateHalls && !gallery.visible && !limited && !economy && x > -39 && x < -27 &&
        Math.abs(z)<8 && warmup===undefined && typeof window.requestIdleCallback==='function') {
      warmup=window.requestIdleCallback(()=>{
        warmup=undefined;
        if(!disposed) updateHalls ??= buildGalleries(gallery,mineral);
      });
    }
    if (city.visible && (x < -100 || Math.abs(z) > 105)) garden.update(x, z);
    if (gallery.visible) {
      updateHalls ??= buildGalleries(gallery, mineral);
      nearbyPainting = updateHalls(x, y, z, economy || limited, clock);
    } else nearbyPainting = undefined;
  };
  // Older footprints have only X/Z. Pick the closest safe ground-level
  // position when their previous coordinates now fall inside the new palace.
  const safePoint = (x: number, z: number, y: number) => {
    if (!blocked(x, z, y, 0.46)) return { x, z };
    for (const d of [1, 2, 4, 8, 12, 20, 30, 45, 65, 95])
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8,
          px = x + d * Math.cos(a),
          pz = z + d * Math.sin(a);
        if (!blocked(px, pz, y, 0.46)) return { x: px, z: pz };
      }
    return { x: -47, z: 0 };
  };
  const resolveMovement: BuiltWorldBiome['resolveMovement'] = (x, z, nx, nz, r = 0.46, y = 0) => {
    if (x === nx && z === nz) return safePoint(x, z, y);
    const n = Math.max(1, Math.ceil(Math.hypot(nx - x, nz - z) / 0.18));
    const dx = (nx - x) / n,
      dz = (nz - z) / n;
    for (let j = 0; j < n; j++) {
      if (!blocked(x + dx, z, y, r)) x += dx;
      if (!blocked(x, z + dz, y, r)) z += dz;
      y = ground(x, z, y);
    }
    return { x, z };
  };
  return {
    root,
    visit,
    ensureExteriorLandmarks: () => {
      city.visible = true;
      skyline();
      hydrate();
    },
    get nearbyPainting() { return nearbyPainting; },
    setSkyReflection: (sky, offset, cloud, rain) => {
      reflections.sky.value = sky;
      reflections.offset.value = offset;
      reflections.cloud.value = cloud;
      reflections.wet.value = rain;
    },
    resolveMovement,
    getGroundHeight: ground,
    getFloorTag: (x, z, y) => floorAt(ground(x, z, y)),
    getIndoorCeiling: (x, z, y = 0) => {
      const room = roomAt(x, z, y);
      if (room) return levels[room.floor] + room.height;
      return rampAt(x, z, y) === undefined ? null : y + 5;
    },
    clipCameraRay: (from, to) => {
      const feet = from.y - 1.44;
      const out = from.clone(),
        p = from.clone();
      const count = Math.ceil(from.distanceTo(to) / 0.25);
      for (let i = 1; i <= count; i++) {
        p.lerpVectors(from, to, i / count);
        if (blocked(p.x, p.z, feet, 0.18, true)) break;
        out.copy(p);
      }
      out.y = Math.max(out.y, ground(out.x, out.z, feet) + 0.35);
      return out;
    },
    waterDistance: (x, z) => {
      if (Math.abs(x) < 48 && Math.abs(z) < 48) return Math.max(0, Math.abs(Math.hypot(x, z) - 29) - 6);
      for (let d = 0; d < 40; d += 5)
        if (water(x, z + d) || water(x, z - d) || water(x + d, z) || water(x - d, z)) return d;
      return 40;
    },
    applySeason: garden.applySeason,
    updateDynamic: (_, elapsed, night, twilight) => {
      clock = reflections.clock.value = elapsed;
      if (court.visible) lighting(elapsed, Math.max(night,(twilight ?? 0)*.58));
      if (city.visible) animateBoat?.(elapsed);
    },
    dispose: () => {
      disposed = true;
      abort.abort();
      if(warmup!==undefined) window.cancelIdleCallback(warmup);
      if(cityWarmup!==undefined) window.cancelIdleCallback(cityWarmup);
      const resources = new Set<T.Material | T.Texture | T.BufferGeometry>();
      root.traverse((n) => {
        if (!(n instanceof T.Mesh || n instanceof T.Points)) return;
        if (n instanceof T.InstancedMesh) n.dispose();
        resources.add(n.geometry);
        for (const m of Array.isArray(n.material) ? n.material : [n.material]) {
          resources.add(m);
          for (const v of Object.values(m)) if (v instanceof T.Texture) resources.add(v);
        }
      });
      resources.forEach((r) => r.dispose());
    },
  };
}
