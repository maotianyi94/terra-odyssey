import * as T from 'three';
import { fleet as TYPES, type Kind } from './VehicleAssets';
import { MAX_CLOSE_VEHICLES, streetFleet } from './FleetRenderer';

// Paris street traffic + signals for the city district (data from scripts/paris_city.py).
//
// - Vehicles drive on the right along the OSM road graph (one-way streets respected,
//   the Étoile ring included), choose a random exit at every junction, keep their
//   distance to the car ahead in the same lane and stop at red lights.
// - Signals: two phases per junction cluster, 40 s cycle (green 16 s, amber 3 s, 1 s
//   all-red), offset per cluster. Heads face the approaching traffic.
// - Only vehicles within a radius of the player are simulated; instanced rendering,
//   one draw per active model and detail level, plus shared contact shadows.

export interface RoadNode {
  x: number;
  z: number;
  e: number[];
  sig: number;
  grp: number;
  arm: [number, number, number][];
}
export interface RoadEdge {
  a: number;
  b: number;
  w: number;
  ow: number;
  p: number[];
}
export interface RoadGraph {
  nodes: RoadNode[];
  edges: RoadEdge[];
}
type Signal = [number, number, number, number, number]; // x, z, yaw, group, phase

const CYCLE = 40;
const LANE = 3.2;

export function signalState(group: number, phase: number, t: number): 0 | 1 | 2 {
  // 0 = green, 1 = amber, 2 = red
  const off = (((group * 7919) % 97) / 97) * CYCLE;
  const c = (((t + off) % CYCLE) + CYCLE) % CYCLE;
  const start = phase === 0 ? 0 : 20;
  const local = (c - start + CYCLE) % CYCLE;
  if (local < 16) return 0;
  if (local < 19) return 1;
  return 2;
}

interface Edge {
  a: number;
  b: number;
  w: number;
  ow: number;
  x: Float32Array;
  z: Float32Array;
  cum: Float32Array;
  len: number;
  lanes: number; // per travel direction
}
interface Car {
  e: number;
  dir: 1 | -1;
  s: number;
  lane: number;
  v: number;
  vmax: number;
  type: Kind;
  spin: number;
  phase: number;
  steering: number;
  brake: boolean;
  dx: number;
  dz: number;
  color: T.Color;
  yaw: number;
  x: number;
  z: number;
  alive: boolean;
  distance: number;
  priority: number;
  close: boolean;
}

const mix: Kind[] = [
  'bus',
  'compact',
  'bicycle',
  'sedan',
  'motorcycle',
  'suv',
  'van',
  'taxi',
  'estate',
  'coupe',
  'compact',
  'sedan',
  'bicycle',
  'suv',
  'motorcycle',
  'sedan',
  'compact',
  'van',
];
const busPaint = new T.Color('#139c91');
const PALETTE = [
  '#141518',
  '#55595e',
  '#8a8e93',
  '#b5b9bd',
  '#d6d8da',
  '#eeeff0',
  '#2b3b5e',
  '#7a1d1d',
  '#d6d0c2',
  '#3e4b40',
  '#9a9ea3',
  '#e2e3e5',
].map((c) => new T.Color(c));

export function createTraffic(
  graph: RoadGraph,
  signals: Signal[],
  parent: T.Group,
  small: boolean,
  roadY = 0.1
) {
  const group = new T.Group();
  group.name = 'paris-traffic';
  parent.add(group);

  // ------------------------------------------------------------ graph
  const edges: Edge[] = graph.edges.map((e) => {
    const n = e.p.length / 2;
    const x = new Float32Array(n),
      z = new Float32Array(n),
      cum = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      x[i] = e.p[2 * i];
      z[i] = e.p[2 * i + 1];
      if (i) cum[i] = cum[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]);
    }
    const rawLanes = e.ow ? Math.max(1, Math.floor((2 * e.w) / LANE)) : Math.max(1, Math.floor(e.w / LANE));
    const lanes = Math.min(6, rawLanes);
    return { a: e.a, b: e.b, w: e.w, ow: e.ow, x, z, cum, len: cum[n - 1], lanes };
  });
  const nodes = graph.nodes;
  const armStop = new Map<string, { phase: number; stop: number }>();
  nodes.forEach((n, ni) => n.arm.forEach(([ei, phase, stop]) => armStop.set(ni + ':' + ei, { phase, stop })));

  // Sample a point at distance s along edge travelled in direction dir.
  const tmp = { x: 0, z: 0, ux: 1, uz: 0 };
  function sample(e: Edge, s: number, dir: 1 | -1) {
    const d = dir === 1 ? s : e.len - s;
    let i = 1;
    while (i < e.cum.length - 1 && e.cum[i] < d) i++;
    const l = e.cum[i] - e.cum[i - 1] || 1;
    const t = Math.min(1, Math.max(0, (d - e.cum[i - 1]) / l));
    tmp.x = e.x[i - 1] + (e.x[i] - e.x[i - 1]) * t;
    tmp.z = e.z[i - 1] + (e.z[i] - e.z[i - 1]) * t;
    tmp.ux = ((e.x[i] - e.x[i - 1]) / l) * dir;
    tmp.uz = ((e.z[i] - e.z[i - 1]) / l) * dir;
    return tmp;
  }
  function lateral(e: Edge, lane: number) {
    // Right of the travel direction. Two-way: lanes fill the right half; one-way: the full width.
    return e.ow ? -e.w + (lane + 0.5) * ((2 * e.w) / e.lanes) : (lane + 0.5) * (e.w / e.lanes);
  }

  // ------------------------------------------------------------ vehicles
  const MAX = small ? 45 : 110;
  const RADIUS = small ? 420 : 680;
  const cars: Car[] = [];
  const closeCars: Car[] = [];
  const renderer = streetFleet(group, MAX, roadY, small);
  // Eligible lengths, not just vertices: long avenues must populate even when
  // their endpoints are outside the search circle.
  type Strip = { ei: number; lo: number; hi: number };
  const street: Strip[] = [],
    nearby: Strip[] = [],
    outer: Strip[] = [];
  let originX = Infinity,
    originZ = Infinity,
    serial = 0;
  function zones(x: number, z: number) {
    if (Math.hypot(x - originX, z - originZ) < 60) return;
    originX = x;
    originZ = z;
    street.length = nearby.length = outer.length = 0;
    edges.forEach((e, ei) => {
      for (let j = 1; j < e.x.length; j++) {
        const len = e.cum[j] - e.cum[j - 1];
        if (len < 0.1) continue;
        const u = (e.x[j] - e.x[j - 1]) / len,
          v = (e.z[j] - e.z[j - 1]) / len;
        const dx = x - e.x[j - 1],
          dz = z - e.z[j - 1];
        const at = u * dx + v * dz,
          perp = Math.abs(u * dz - v * dx);
        function add(radius: number, target: Strip[]) {
          if (perp > radius) return;
          const reach = Math.sqrt(radius * radius - perp * perp);
          const lo = Math.max(0, at - reach),
            hi = Math.min(len, at + reach);
          if (hi > lo) target.push({ ei, lo: lo + e.cum[j - 1], hi: hi + e.cum[j - 1] });
        }
        add(64, street);
        add(148, nearby);
        add(RADIUS, outer);
      }
    });
  }
  function laneOffset(e: Edge, type: Kind, lane: number) {
    return type === 'bicycle' ? e.w - 0.76 : lateral(e, lane);
  }
  let seed = 1234567;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function spawn(px: number, pz: number, limit: number) {
    const initial = cars.length < limit * 0.7;
    if (!outer.length) return;
    let type = mix[serial % mix.length];
    for (let tries = 0; tries < 22; tries++) {
      // Prefer the immediate avenue on arrival, then widen the search
      // even when the nearest segment is too short or already occupied.
      const strips =
        cars.length < 7 && tries < 8 && street.length
          ? street
          : initial && cars.length < limit * 0.23 && tries < 16 && nearby.length
            ? nearby
            : outer;
      const { ei, lo, hi } = strips[Math.floor(rand() * strips.length)];
      const e = edges[ei];
      if (type === 'bus' && (e.w < 5 || e.len < 32)) {
        if (tries > 14) type = 'sedan';
        continue;
      }
      const length = TYPES[type].L;
      const margin = length * 0.5 + 1.4;
      const a = Math.max(margin, lo),
        b = Math.min(e.len - margin, hi);
      if (b <= a) continue;
      const dir: 1 | -1 = e.ow || rand() < 0.5 ? 1 : -1;
      const lane = type === 'bicycle' || type === 'bus' ? e.lanes - 1 : Math.floor(rand() * e.lanes);
      const along = a + rand() * (b - a),
        s = dir === 1 ? along : e.len - along;
      const p = sample(e, s, dir);
      const offset = laneOffset(e, type, lane);
      const x = p.x - p.uz * offset,
        z = p.z + p.ux * offset;
      if (Math.hypot(x - px, z - pz) < (initial ? 22 : 150)) continue;
      if (cars.some((c) => Math.hypot(c.x - x, c.z - z) < (length + TYPES[c.type].L) / 2 + 3)) continue;
      const color =
        type === 'bus'
          ? busPaint
          : type === 'van'
            ? PALETTE[5]
            : PALETTE[Math.floor(rand() * PALETTE.length)];
      const vmax = TYPES[type].v * (0.83 + rand() * 0.25);
      cars.push({
        e: ei,
        dir,
        s,
        lane,
        v: vmax * 0.66,
        vmax,
        type,
        color,
        yaw: Math.atan2(p.ux, p.uz),
        x,
        z,
        alive: true,
        distance: Infinity,
        priority: Infinity,
        close: false,
        spin: 0,
        phase: serial,
        steering: 0,
        brake: false,
        dx: 0,
        dz: 0,
      });
      serial++;
      return;
    }
  }

  function nextEdge(car: Car) {
    const e = edges[car.e];
    const node = car.dir === 1 ? e.b : e.a;
    const options: { ei: number; dir: 1 | -1 }[] = [];
    for (const ei of nodes[node].e) {
      if (ei === car.e) continue;
      const n = edges[ei];
      if (n.len < 3 || (car.type === 'bus' && n.w < 5)) continue;
      if (n.a === node) options.push({ ei, dir: 1 });
      else if (!n.ow) options.push({ ei, dir: -1 });
    }
    if (!options.length) {
      if (!e.ow && car.type !== 'bus') return { ei: car.e, dir: -car.dir as 1 | -1 }; // dead end: U-turn
      return null;
    }
    if (car.type === 'bus') {
      const score = (o: (typeof options)[number]) => {
        const p = sample(edges[o.ei], 0, o.dir);
        return p.ux * Math.sin(car.yaw) + p.uz * Math.cos(car.yaw);
      };
      options.sort((a, b) => score(b) - score(a));
      return options[0];
    }
    return options[Math.floor(rand() * options.length)];
  }

  // ------------------------------------------------------------ signals
  const poleGeo = new T.CylinderGeometry(0.06, 0.07, 3.2, 8);
  const poleMat = new T.MeshStandardMaterial({ color: '#203229', roughness: 0.6, metalness: 0.4 });
  const headGeo = new T.BoxGeometry(0.32, 0.95, 0.26);
  const headMat = new T.MeshStandardMaterial({ color: '#1a201c', roughness: 0.5 });
  const lensGeo = new T.CircleGeometry(0.1, 14);
  const lensMat = new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
  const S = signals.length;
  const poles = new T.InstancedMesh(poleGeo, poleMat, S);
  const sHeads = new T.InstancedMesh(headGeo, headMat, S);
  const lenses = new T.InstancedMesh(lensGeo, lensMat, S * 3);
  lenses.instanceColor = new T.InstancedBufferAttribute(new Float32Array(S * 9), 3);
  const o = new T.Object3D();
  signals.forEach(([x, z, yaw], i) => {
    o.position.set(x, 1.6 + 0.15, z);
    o.rotation.set(0, 0, 0);
    o.scale.set(1, 1, 1);
    o.updateMatrix();
    poles.setMatrixAt(i, o.matrix);
    o.position.set(x, 3.0, z);
    o.rotation.set(0, yaw, 0);
    o.updateMatrix();
    sHeads.setMatrixAt(i, o.matrix);
    for (let k = 0; k < 3; k++) {
      // Lenses on the face looking back along the arm (towards approaching cars).
      o.position.set(x + Math.sin(yaw) * 0.14, 3.0 + 0.3 - k * 0.3, z + Math.cos(yaw) * 0.14);
      o.rotation.set(0, yaw, 0);
      o.updateMatrix();
      lenses.setMatrixAt(i * 3 + k, o.matrix);
    }
  });
  poles.castShadow = true;
  group.add(poles, sHeads, lenses);
  const ON = [new T.Color('#ff2b1c'), new T.Color('#ffb21a'), new T.Color('#2bff6a')];
  const OFF = [new T.Color('#2a0a08'), new T.Color('#2a1f06'), new T.Color('#062a12')];
  let lastSignalT = -1;
  function paintSignals(t: number) {
    if (Math.abs(t - lastSignalT) < 0.25) return;
    lastSignalT = t;
    signals.forEach(([, , , grp, phase], i) => {
      const st = signalState(grp, phase, t); // 0 green, 1 amber, 2 red
      const lit = st === 0 ? 2 : st === 1 ? 1 : 0; // lens index: 0 red (top), 1 amber, 2 green
      for (let k = 0; k < 3; k++) lenses.setColorAt(i * 3 + k, k === lit ? ON[k] : OFF[k]);
    });
    lenses.instanceColor!.needsUpdate = true;
  }

  // ------------------------------------------------------------ simulation
  const lanesMap = new Map<string, Car[]>();
  let clock = 0;
  function tick(
    dt: number,
    px: number,
    pz: number,
    night: number,
    visible: boolean,
    economy = false,
    share = 1,
    local = true,
    railSlots = 0
  ) {
    dt = Math.min(dt, 0.1);
    clock += dt;

    group.visible = visible;
    if (!visible) return;
    paintSignals(clock);
    const limit = Math.floor(MAX * share + 1e-6);
    if (limit > 0) zones(px, pz);
    // Despawn far, top up near.
    for (const c of cars) if (Math.hypot(c.x - px, c.z - pz) > RADIUS + 160) c.alive = false;
    for (let i = cars.length - 1; i >= 0; i--) if (!cars[i].alive) cars.splice(i, 1);
    // Both districts are visible during a crossing. Keep the closest cars as
    // the budget shifts, sorting only when a district actually loses capacity.
    if (cars.length > limit) {
      const sq = (c: Car) => (c.x - px) ** 2 + (c.z - pz) ** 2;
      if (limit) cars.sort((a, b) => sq(a) - sq(b));
      cars.length = limit;
    }
    for (let k = 0; k < 6 && cars.length < limit; k++) {
      const before = cars.length;
      spawn(px, pz, limit);
      if (before === cars.length) break;
    }

    lanesMap.clear();
    for (const c of cars) {
      const key = c.e + ':' + c.dir + ':' + c.lane;
      const list = lanesMap.get(key);
      if (list) list.push(c);
      else lanesMap.set(key, [c]);
    }
    for (const list of lanesMap.values()) list.sort((a, b) => a.s - b.s);

    for (const list of lanesMap.values())
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        const e = edges[c.e];
        const ahead = list[i + 1];
        let limit = c.vmax,
          remaining = Infinity;
        const myLen = TYPES[c.type].L;
        if (ahead) {
          const gap = ahead.s - c.s - (TYPES[ahead.type].L + myLen) / 2;
          remaining = Math.max(0, gap - 0.85);
          limit = Math.min(limit, Math.max(0, (gap - 2.5) / 1.3));
        }
        // Red light at the end of this edge?
        const endNode = c.dir === 1 ? e.b : e.a;
        const n = nodes[endNode];
        if (n.sig) {
          const arm = armStop.get(endNode + ':' + c.e);
          if (arm) {
            const st = signalState(n.grp, arm.phase, clock);
            const stopAt = e.len - arm.stop - myLen / 2;
            const dist = stopAt - c.s;
            if (st !== 0 && dist > -0.5) {
              // amber: go if too close to stop comfortably
              if (st === 2 || dist > c.v * 1.4) {
                limit = Math.min(limit, Math.max(0, (dist - 0.3) / 1.1));
                remaining = Math.min(remaining, Math.max(0, dist));
              }
            }
          }
        }
        // Smooth acceleration / braking
        const a = limit > c.v ? 2.2 : 6.5;
        c.v += Math.sign(limit - c.v) * Math.min(Math.abs(limit - c.v), a * dt);
        c.brake = limit < c.v - 0.15 || c.v < 0.3;
        const step = Math.min(remaining, c.v * dt);
        c.spin = (c.spin + step / TYPES[c.type].r) % (4 * Math.PI);
        c.s += step;
        if (c.s > e.len) {
          const next = nextEdge(c);
          if (!next) {
            c.alive = false;
            continue;
          }
          const dest = edges[next.ei];
          const lane =
            c.type === 'bicycle' || c.type === 'bus' ? dest.lanes - 1 : Math.min(c.lane, dest.lanes - 1);
          if (
            cars.some(
              (other) =>
                other !== c &&
                other.e === next.ei &&
                other.dir === next.dir &&
                other.lane === lane &&
                other.s < (myLen + TYPES[other.type].L) * 0.5 + 2
            )
          ) {
            c.s = e.len;
            c.v = 0;
            c.brake = true;
            continue;
          }
          c.s -= e.len;
          c.e = next.ei;
          c.dir = next.dir;
          c.lane = lane;
          const p = sample(dest, 0, c.dir),
            lat = laneOffset(dest, c.type, c.lane);
          c.dx = c.x - (p.x - p.uz * lat);
          c.dz = c.z - (p.z + p.ux * lat);
        }
      }

    renderer.start(night, clock);
    const low = small || economy;
    closeCars.length = 0;
    for (const c of cars) {
      if (!c.alive) continue;
      const e = edges[c.e],
        p = sample(e, c.s, c.dir),
        lat = laneOffset(e, c.type, c.lane);
      const fade = Math.max(0, 1 - c.s / Math.max(6, TYPES[c.type].L, Math.hypot(c.dx, c.dz) * 1.3));
      c.x = p.x - p.uz * lat + c.dx * fade;
      c.z = p.z + p.ux * lat + c.dz * fade;
      const dy = Math.atan2(p.ux, p.uz) - c.yaw;
      const bend = Math.atan2(Math.sin(dy), Math.cos(dy));
      c.yaw += bend * Math.min(1, dt * 6);
      c.steering += (Math.max(-0.43, Math.min(0.43, bend * 1.8)) - c.steering) * Math.min(1, dt * 8);
      const x = c.x - px,
        z = c.z - pz;
      c.distance = Math.hypot(x, z);
      c.priority = Infinity;
      if (local && c.distance < 40) {
        // Distance to the oriented footprint: a 12m bus can pass nose-first.
        const spec = TYPES[c.type],
          sn = Math.sin(c.yaw),
          cs = Math.cos(c.yaw);
        c.priority = Math.hypot(
          Math.max(0, Math.abs(x * cs - z * sn) - spec.W / 2),
          Math.max(0, Math.abs(x * sn + z * cs) - spec.L / 2)
        );
        if (c.close) c.priority -= low ? 1.5 : 2.5;
        if (c.priority < (low ? 19 : 30)) closeCars.push(c);
      }
      c.close = false;
    }
    const quota = Math.max(0, (low ? 1 : MAX_CLOSE_VEHICLES) - railSlots);
    if (closeCars.length > quota) closeCars.sort((a, b) => a.priority - b.priority);
    for (let i = 0; i < closeCars.length; i++) {
      const car = closeCars[i];
      if (i >= quota) car.priority = Infinity;
      else car.close = car.priority <= (low ? 8 : 15);
    }
    for (const c of cars) {
      if (!c.alive || c.distance > (low ? 205 : 345)) continue;
      const level = c.close ? 2 : c.priority < Infinity ? 1 : 0;
      renderer.put(
        c.type,
        c.x,
        c.z,
        c.yaw,
        c.color,
        c.spin,
        c.brake,
        c.distance < (low ? 49 : 88),
        level,
        c.phase,
        c.steering
      );
    }
    renderer.end();
  }

  function pushOut(x: number, z: number, r: number): { x: number; z: number } {
    let ox = x;
    let oz = z;
    for (const c of cars) {
      if (!c.alive || c.distance > 35) continue;
      const spec = TYPES[c.type];
      const hw = spec.W * 0.5 + r;
      const hl = spec.L * 0.5 + r;
      const dx = ox - c.x;
      const dz = oz - c.z;
      if (Math.abs(dx) > hl + hw || Math.abs(dz) > hl + hw) continue;
      const sn = Math.sin(c.yaw);
      const cs = Math.cos(c.yaw);
      // Local right (lx) and forward (lz) in car frame
      const lx = dx * cs - dz * sn;
      const lz = dx * sn + dz * cs;
      if (Math.abs(lx) < hw && Math.abs(lz) < hl) {
        const penX = hw - Math.abs(lx);
        const penZ = hl - Math.abs(lz);
        if (penX < penZ) {
          const dir = lx >= 0 ? 1 : -1;
          ox += cs * dir * penX;
          oz -= sn * dir * penX;
        } else {
          const dir = lz >= 0 ? 1 : -1;
          ox += sn * dir * penZ;
          oz += cs * dir * penZ;
        }
      }
    }
    return { x: ox, z: oz };
  }

  return {
    group,
    tick,
    pushOut,
    carCount: () => cars.length,
    dispose() {
      renderer.dispose();
      for (const im of [poles, sHeads, lenses]) {
        im.geometry.dispose();
        im.material.dispose();
        im.dispose();
      }
      group.removeFromParent();
    },
  };
}
