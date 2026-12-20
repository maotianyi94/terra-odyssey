import {helix} from '../data/pyramidStair';
import { arcadeObstacle } from './ArcadeWalk';
import { belts, lane } from '../data/escalators';
import { slowLink } from './RenderBudget';
import bankData from '../data/parisBanks.json';
import * as T from 'three';
import type { BuiltWorldBiome } from './WorldArchitectures';
import { floorAt, levels, paris, Floor, inParis, westBoundary, westTrafficShare } from '../data/paris';
import { walls, objects, rampAt, roomAt, inside, stairs } from '../data/palace';
import {
  banks,
  courtyard,
  monuments,
  riverTraffic,
  pools,
  palaceBlocks,
} from './ParisPhotoLandmarks';
import { paving, stone, polygon } from './ParisGeometry';
import type { ParisCity } from './ParisCity';
import { arcBlocked, buildArcDeTriomphe, type BuiltArc } from './ArcDeTriomphe';
import { buildEiffelTower, eiffelBlocked, eiffelDeckBlocked, eiffelDeckGround, type BuiltEiffel } from './EiffelTower';
import { buildParisSquares, squaresBlocked, type BuiltSquares } from './ParisSquares';
import { buildParisFlora, type BuiltParisFlora } from './ParisFlora';
import { buildParisLandmarks, parisLandmarksBlocked, type BuiltParisLandmarks } from './ParisLandmarks';
import {
  buildParisEast,
  EAST_SEINE_HOLES,
  eastGroundAt,
  inEastSeine,
  parisEastBlocked,
  type BuiltParisEast,
} from './ParisEast';
import { buildSeine, inSeine, SEINE_WATER_Y } from './ParisSeine';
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
  if (!inParis(x,z)) return true;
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
  const [cx, cz] = paris.carrousel;
  const dz = Math.abs(z - cz);
  return (
    (Math.abs(x - cx) < 3.5 + r &&
      ((dz > 3.21 - r && dz < 5.6 + r) || (dz > 8.45 - r && dz < 11.5 + r))) ||
    arcBlocked(x, z, r) ||
    eiffelBlocked(x, z, r) ||
    squaresBlocked(x, z, r) ||
    parisLandmarksBlocked(x, z, r) ||
    parisEastBlocked(x, z, r)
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
  // Base Paris ground plane with BOTH the Louvre pyramid void AND the sunken Seine channel punched out
  // so bridges, high-sky cameras, and boat views look cleanly down into the sunken river bed!
  const seineRing = (() => {
    const area = (r: number[]) => {
      let a = 0;
      for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1];
      return Math.abs(a / 2);
    };
    const best = bankData.water.reduce((bi, p, i, all) => (area(p[0]) > area(all[bi][0]) ? i : bi), 0);
    return bankData.water[best][0];
  })();
  const outerGround = [-4900, -2100, 4004, -2100, 4004, 2100, -4900, 2100];
  const pyramidVoid = [-136, -64, -136, 64, 136, 64, 136, -64];
  paving(city, [[outerGround, pyramidVoid, seineRing, ...EAST_SEINE_HOLES]], gravel, -0.035);
  // The camera initially faces east into the courtyard. Wait for a frame
  // before constructing the monuments behind it. Teleports must not wait.
  let seineBoat: ReturnType<typeof riverTraffic> | undefined;
  let cityWarmup: number | undefined;
  let firstVisit = true;
  function skyline() {
    if (disposed || seineBoat) return;
    monuments(city);
    arc = buildArcDeTriomphe(city, mineral);
    eiffel = buildEiffelTower(city, mineral);
    eiffel.setNight(lastNight);
    squares = buildParisSquares(city, mineral);
    flora = buildParisFlora(city);
    flora.applySeason(lastSeason);
    landmarks = buildParisLandmarks(city, mineral);
    landmarks.setNight(lastNight);
    eastParis = buildParisEast(city, mineral);
    eastParis.setNight(lastNight);
    seineBoat = riverTraffic(city);
    seineBoat.setNight(lastNight);
    seineBoat.update(clock);
  }
  let arc: BuiltArc | undefined;
  let eiffel: BuiltEiffel | undefined;
  let squares: BuiltSquares | undefined;
  let flora: BuiltParisFlora | undefined;
  let landmarks: BuiltParisLandmarks | undefined;
  let eastParis: BuiltParisEast | undefined;
  let lastSeason: import('../types').SeasonId = 'autumn';
  const water = banks(city, bankData);
  const seine = buildSeine(city, mineral);
  const garden = buildAvenue(city, water);
  let disposed = false;
  // Keep completed districts cached, but cancel an unfinished load on departure.
  const districts = ['city-v2', 'west-v1'].map((file) => {
    let map: ParisCity | undefined, pending: AbortController | undefined, retryAt = 0;
    function cancel() {
      pending?.abort();
      pending = undefined;
    }
    function update(x: number, z: number, economy: boolean, active: boolean) {
      if (map) {
        map.group.visible = active;
        if (active) map.update(x, z, economy);
        return;
      }
      if (!active) return cancel();
      if (pending || disposed || performance.now() < retryAt) return;
      const request = new AbortController();
      pending = request;
      Promise.all([
        fetch('./paris/' + file + '.bin', { signal: request.signal }).then((res) => {
          if (!res.ok) throw Error(String(res.status));
          return res.arrayBuffer();
        }),
        import('./ParisCity'),
      ]).then(([raw, { parseCity }]) => {
        if (disposed || pending !== request) return;
        map = parseCity(raw, mineral);
        city.add(map.group);
        map.setNight(lastNight);
        map.setSeason(lastSeason);
      }).catch((err) => {
        if (disposed || pending !== request) return;
        request.abort();
        retryAt = performance.now() + 10000;
        console.warn('Paris map', file, err);
      }).finally(() => {
        if (pending === request) pending = undefined;
      });
    }
    return { update, cancel, get requested() { return !!pending || !!map; }, get map() { return map; } };
  });
  const districtAt = (x: number) => districts[x < westBoundary ? 1 : 0].map;
  let westShare = 0;
  let lastNight = 0;
  const limited = slowLink();
  const ground = (x: number, z: number, y = 0) => {
    const eDeck = eiffelDeckGround(x, z, y);
    if (eDeck !== undefined) return eDeck;
    const ramp = rampAt(x, z, y);
    if (ramp !== undefined) return ramp;
    const room = roomAt(x, z, y);
    if (room) return levels[room.floor];
    // Aboard the tour boat / camera over the sunken Seine (including East Île de la Cité arms).
    if (y < -1.9 && (inSeine(x, z) || inEastSeine(x, z))) return SEINE_WATER_Y + 0.2;
    // Exact visual ground elevation (lawn 0.02, path 0.055, plazas 0.064..0.08, road 0.088, sidewalk/Étoile 0.15).
    if (y > -2.5 && y < 2) {
      let g = Math.max(districtAt(x)?.groundAt(x, z) ?? 0, eastGroundAt(x, z));
      const cdx = Math.abs(x - paris.concorde[0]), cdz = Math.abs(z - paris.concorde[1]);
      if (cdx <= 95 && cdz <= 87.5 && cdx + cdz <= 156.5) g = Math.max(g, 0.072);
      if (Math.abs(x - paris.eiffel[0]) <= 78 && Math.abs(z - paris.eiffel[1]) <= 78) g = Math.max(g, 0.064);
      if (Math.hypot(x - paris.etoile[0], z - paris.etoile[1]) <= 39.2) g = Math.max(g, 0.15);
      return g;
    }
    return 0;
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
      // Eiffel Tower walkable observation decks (1F 57.6 m / 2F 121.8 m / Summit 282 m).
      if (y >= 45) return eiffelDeckBlocked(x, z, y, r);
      // Below the street only the river bed is open (tour boat deck and its camera).
      if (y < -1.9) return !(inSeine(x, z) || inEastSeine(x, z));
      if (Math.abs(y) > 1.9) return true;
      return (
        garden.blocked(x, z, r) ||
        outdoorBlocked(x, z, r) ||
        water(x, z) ||
        (districtAt(x)?.blocked(x, z) ?? false)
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
    if (!seineBoat && city.visible) {
      if (x < -60 || x > 90 || Math.abs(z)>50) skyline();
      else if (!firstVisit && cityWarmup===undefined) {
        if(typeof window.requestIdleCallback==='function')
          cityWarmup=window.requestIdleCallback(skyline,{timeout:800});
        else if(clock>.12) skyline();
      }
    }
    firstVisit=false;
    // Paris streets are hidden by the palace. Start before reaching a courtyard exit.
    westShare = westTrafficShare(x);
    const nearCenter = x > -4120 && (districts[0].requested || x < -72 || x > 90 || Math.abs(z) > 55);
    districts[0].update(x, z, economy || limited, city.visible && nearCenter);
    districts[1].update(x, z, economy || limited, city.visible && x < -3390);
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
    if (city.visible) arc?.update(x, z);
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
      if(!districts[0].map) districts[0].update(0,0,limited,true);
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
    findNearestSeat: (x, y, z, maxDist = 2.6) => {
      if (y < -1.5 || y > 2.5) return null;
      let best: import('./WorldArchitectures').WorldSeat | null = null;
      let bestD = maxDist;
      if (squares?.seats) {
        for (const s of squares.seats) {
          const d = Math.hypot(s.x - x, s.z - z);
          if (d < bestD) {
            bestD = d;
            best = s;
          }
        }
      }
      const citySeat = districtAt(x)?.findNearestSeat(x, z, bestD);
      if (citySeat) best = citySeat;
      return best;
    },
    getFloorTag: (x, z, y = 0) => {
      if (y > 240) return '2F';
      if (y > 45) return y > 95 ? '2F' : '1F';
      return y < -1.9 && !roomAt(x, z, y) && (inSeine(x, z) || inEastSeine(x, z)) ? '0F' : floorAt(ground(x, z, y));
    },
    getIndoorCeiling: (x, z, y = 0) => {
      const room = roomAt(x, z, y);
      if (room) return levels[room.floor] + room.height;
      return rampAt(x, z, y) === undefined ? null : y + 5;
    },
    clipCameraRay: (from, to) => {
      const feet = from.y - 1.44;
      const inMuseum = !!roomAt(from.x, from.z, feet) || rampAt(from.x, from.z, feet) !== undefined;
      const out = from.clone(),
        p = from.clone();
      const count = Math.ceil(from.distanceTo(to) / 0.25);
      for (let i = 1; i <= count; i++) {
        p.lerpVectors(from, to, i / count);
        // Outdoors high in the sky (> 27 m, above Haussmann roofs): never clip against 2D building footprints.
        if (!inMuseum && p.y > 27) {
          out.copy(p);
          continue;
        }
        // When player is on the sunken Seine boat and the camera rises above street level, test at street y=0.
        const probeY = !inMuseum && feet < -1.9 && p.y > 0.35 ? 0 : feet;
        if (blocked(p.x, p.z, probeY, 0.18, true)) break;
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
    applySeason: (season) => {
      lastSeason = season;
      garden.applySeason(season);
      flora?.applySeason(season);
      for (const { map } of districts) map?.setSeason(season);
    },
    updateDynamic: (dt, elapsed, night, twilight) => {
      if (city.visible) {
        const central = districts[0].map, west = districts[1].map;
        if (central?.group.visible) central.tick(dt, elapsed, 1 - westShare, westShare <= .5);
        if (west?.group.visible) west.tick(dt, elapsed, westShare, westShare > .5);
      }
      clock = reflections.clock.value = elapsed;
      if (Math.abs(night - lastNight) > 0.01) {
        lastNight = night;
        for(const {map} of districts)map?.setNight(night);
        eiffel?.setNight(night);
        landmarks?.setNight(night);
        eastParis?.setNight(night);
        seine.setNight(night);
        seineBoat?.setNight(night);
      }
      if (court.visible) lighting(elapsed, Math.max(night,(twilight ?? 0)*.58));
      if (city.visible) seineBoat?.update(elapsed);
      if (city.visible) arc?.tick(elapsed);
      if (city.visible) eiffel?.tick(elapsed);
      if (city.visible) squares?.tick(elapsed);
      if (city.visible) flora?.tick(elapsed);
      if (city.visible) eastParis?.tick(elapsed);
      if (city.visible) garden.tick(elapsed);
      if (city.visible) seine.tick(elapsed);
    },
    dispose: () => {
      disposed = true;
      for (const district of districts) {
        district.cancel();
        district.map?.dispose();
      }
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
