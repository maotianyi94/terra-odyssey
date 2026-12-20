import * as T from 'three';
import { Batch } from './ParisGeometry';
import { batch, coachMaterial, flush, closeFleet, MAX_CLOSE_VEHICLES } from './FleetRenderer';
import { Coachwork, transit, trim } from './VehicleAssets';
export interface Track {
  path: [number, number][];
  stops: [number, string][];
}

// Distances measured along each OSM running line, never along street segments.
// Southbound is the western rail pair. The depot-side crossover is beyond Dauphine.
export function line(track: Track) {
  const points = track.path.map(([x, z]) => new T.Vector3(x, 0, z));
  const d = [0];
  for (let i = 1; i < points.length; i++) d.push(d[i - 1] + points[i - 1].distanceTo(points[i]));
  const length = d[d.length - 1];
  function at(s: number, out = new T.Vector3()) {
    let i = 1;
    while (i < points.length - 1 && d[i] < s) i++;
    return out.lerpVectors(points[i - 1], points[i], (s - d[i - 1]) / (d[i] - d[i - 1]));
  }
  return { at, length, points, stops: track.stops };
}
const pitch = 6.38;
export function trainParts() {
  return (['cab', 'coach', 'power', 'joint'] as const).map((part) => {
    const b = new Coachwork();
    if (part === 'joint') {
      b.box(trim, 0, 1.53, 0, 2.29, 2.54, 0.86);
      for (let j = -2; j <= 2; j++) b.box(0x535859, 0, 1.53, j * 0.076, 2.38, 2.6, 0.035);
    } else transit(b, part);
    return b.build();
  });
}
export function createTram(parent: T.Group, tracks: Track[], night: { value: number }, small = false) {
  const group = new T.Group();
  group.name = 'T3b';
  parent.add(group);
  const [south, north] = tracks.map(line);
  const b = new Batch();
  const surface = (color: number) => new T.MeshStandardMaterial({ color, roughness: 0.72 });
  const bed = surface(0x778375),
    steel = surface(0x42484c),
    rail = surface(0xb5b8b0),
    stone = surface(0xbab8ae),
    stripe = surface(0xfbf4d0),
    green = surface(0x168677);
  const from = south.stops[2][0] + 67.5,
    to = north.stops[2][0] + 34.3;
  function span(a: T.Vector3, c: T.Vector3, cross = false) {
    const yaw = Math.atan2(c.x - a.x, c.z - a.z),
      length = a.distanceTo(c);
    function strip(m: T.Material, y: number, offset: number, w: number, h: number) {
      b.box(
        m,
        (a.x + c.x) / 2 + Math.cos(yaw) * offset,
        y,
        (a.z + c.z) / 2 - Math.sin(yaw) * offset,
        w,
        h,
        length + 0.095,
        yaw
      );
    }
    if (!cross) strip(bed, 0.092, 0, 3.26, 0.111);
    for (const s of [-1, 1]) {
      strip(steel, 0.153, s * 0.7175, 0.161, 0.017);
      strip(rail, 0.169, s * 0.7175, 0.078, 0.024);
    }
    strip(steel, 5.59, 0, 0.025, 0.025);
  }
  span(south.at(from), north.at(to), true);
  // Station names come from the stop features, shared by opposing platforms.
  const signs = new Map<string, T.MeshBasicMaterial>();
  function sign(name: string) {
    if (typeof document === 'undefined') return green;
    const existing = signs.get(name);
    if (existing) return existing;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (!ctx) return green;
    ctx.fillStyle = '#143548';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = '#93d8b5';
    ctx.fillRect(0, 0, 98, 128);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillStyle = '#123049';
    ctx.fillText('T3b', 49, 65);
    ctx.fillStyle = 'white';
    ctx.fillText(name, 305, 65, 386);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const material = new T.MeshBasicMaterial({ map });
    signs.set(name, material);
    return material;
  }
  const platforms: { x: number; z: number; yaw: number }[] = [];
  for (const path of [south, north]) {
    const side = path === south ? -1 : 1;
    for (let i = 1; i < path.points.length; i++) span(path.points[i - 1], path.points[i]);
    for (let d = 20; d < path.length; d += 33) {
      const p = path.at(d),
        v = path.at(d + 1).sub(p);
      if (path.stops.some(([s]) => Math.abs(d - s) < 25)) continue;
      b.column(steel, p.x + side * v.z * 2.43, 3.05, p.z - side * v.x * 2.43, 0.117, 6.1);
      b.box(
        steel,
        p.x + side * v.z * 1.12,
        5.67,
        p.z - side * v.x * 1.12,
        2.9,
        0.072,
        0.085,
        Math.atan2(v.x, v.z)
      );
    }
    for (const [s, name] of path.stops) {
      const p = path.at(s),
        v = path
          .at(s + 22)
          .sub(path.at(s - 22))
          .normalize(),
        yaw = Math.atan2(v.x, v.z);
      function place(m: T.Material, o: number, y: number, d: number, w: number, h: number, l: number) {
        b.box(m, p.x + v.x * d + side * v.z * o, y, p.z + v.z * d - side * v.x * o, w, h, l, yaw);
      }
      platforms.push({ x: p.x + side * v.z * 2.94, z: p.z - side * v.x * 2.94, yaw });
      place(stone, 2.94, 0.24, 0, 2.72, 0.48, 47);
      place(stripe, 1.89, 0.487, 0, 0.195, 0.014, 46.95);
      for (const d of [-6, 0, 6]) {
        place(steel, 4, 1.92, d, 0.09, 2.91, 0.09);
        place(steel, 3.92, 0.86, d, 0.055, 0.75, 2.72);
        place(stone, 3.57, 0.925, d, 0.56, 0.094, 2.72);
      }
      place(steel, 3, 3.32, 0, 2.35, 0.116, 13.54);
      place(green, 1.824, 3.25, 0, 0.05, 0.169, 13.52);
      place(steel, 3.74, 1.86, 10, 0.099, 2.77, 0.109);
      place(sign(name), 3.74, 3, 10, 0.096, 0.58, 2.32);
      place(sign(name), 3, 3.14, 6.814, 2.28, 0.57, 0.08);
      place(sign(name), 3, 3.14, -6.814, 2.28, 0.57, 0.08);
    }
  }
  b.finish(group, false);
  const material = coachMaterial(night),
    mats = [bed, steel, rail, stone, stripe, green, material];
  const count = 3;
  const fleet = trainParts().map((g, i) => {
    const m = batch(g, material, count * 6);
    m.name = ['T3b-cab', 'T3b-car', 'T3b-power', 'T3b-bellows'][i];
    group.add(m);
    return m;
  });
  const detail = closeFleet(group, night, small);
  for (const m of fleet) m.onBeforeRender = detail.sense;
  // Keep the low and high models on exactly the same sampled transforms.
  const modules = ['cab', 'coach', 'power', 'joint'] as const;
  const pool = Array.from({ length: count * 13 }, () => ({
    matrix: new T.Matrix4(),
    index: 0,
    distance: 0,
    phase: 0,
    activeCab: false,
  }));
  const visible: typeof pool = [];
  const o = new T.Object3D(),
    color = new T.Color('#159b93');
  const a = new T.Vector3(),
    c = new T.Vector3();
  // A repeating simulated timetable. Both cabs reverse together beyond the terminal.
  // Smooth ramps on each leg keep maximum speed near 11 m/s.
  const turn = from + 32;
  const link = south.at(from).distanceTo(north.at(to));
  const back = to + link + turn - from;
  const timetable: {
    start: number;
    duration: number;
    hold: number;
    begin: number;
    end: number;
    outbound: boolean;
  }[] = [];
  let total = 0;
  function leg(begin: number, end: number, hold: number, outbound: boolean) {
    const duration = Math.abs(end - begin) / (Math.abs(end - begin) < 120 ? 4 : 10.6) + 8;
    timetable.push({ start: total, duration, hold, begin, end, outbound });
    total += duration + hold;
  }
  let prev = 24;
  for (const [s] of south.stops) {
    leg(prev, s, 14, true);
    prev = s;
  }
  leg(prev, turn, 7, true);
  prev = back;
  for (const [s] of [...north.stops].reverse()) {
    leg(prev, s, 14, false);
    prev = s;
  }
  leg(prev, 24, 0, false);
  function position(s: number, outbound: boolean, p: T.Vector3) {
    if (outbound) return south.at(s, p);
    if (s < to) return north.at(s, p);
    if (s >= to + link) return south.at(from + s - to - link, p);
    return p.lerpVectors(left, right, (s - to) / link);
  }
  const left = north.at(to),
    right = south.at(from);
  let clock = timetable[0].duration - 6;
  return {
    platform(x: number, z: number) {
      return platforms.some((p) => {
        const u = Math.sin(p.yaw),
          v = Math.cos(p.yaw),
          dx = x - p.x,
          dz = z - p.z;
        return Math.abs(dx * v - dz * u) < 1.36 && Math.abs(dx * u + dz * v) < 23.5;
      });
    },
    tick(dt: number, x: number, z: number, active: boolean, low = false, local = true) {
      group.visible = active && x < -3770;
      if (!group.visible) return 0;
      visible.length = 0;
      clock = (clock + Math.min(dt, 0.1)) % total;
      for (const m of fleet) m.count = 0;
      for (let i = 0; i < count; i++) {
        const t = (clock + (i * total) / count) % total;
        const trip = timetable.find((q) => t < q.start + q.duration + q.hold)!;
        const u = Math.min(trip.duration, t - trip.start),
          ramp = 8,
          rem = trip.duration - u;
        const f =
          (u < ramp
            ? (u * u) / (2 * ramp)
            : rem < ramp
              ? trip.duration - ramp - (rem * rem) / (2 * ramp)
              : u - ramp / 2) /
          (trip.duration - ramp);
        const d = T.MathUtils.lerp(trip.begin, trip.end, f);
        position(d, trip.outbound, a);
        if (Math.hypot(a.x - x, a.z - z) > 410) continue;
        for (let k = -6; k <= 6; k++) {
          const along = d + k * pitch * 0.5;
          position(along - 2.93, trip.outbound, a);
          position(along + 2.93, trip.outbound, c);
          o.position.lerpVectors(a, c, 0.5);
          o.position.y = 0.181;
          o.rotation.y = Math.atan2(c.x - a.x, c.z - a.z) + (k === -6 ? Math.PI : 0);
          o.updateMatrix();
          const part = pool[visible.length];
          part.matrix.copy(o.matrix);
          part.index = Math.abs(k) === 6 ? 0 : k % 2 ? 3 : k === 0 ? 2 : 1;
          part.distance = Math.hypot(o.position.x - x, o.position.z - z);
          part.phase = i * 13 + k;
          part.activeCab = trip.outbound ? k === 6 : k === -6;
          visible.push(part);
        }
      }
      detail.start(clock);
      visible.sort((a, b) => a.distance - b.distance);
      let slots = 0,
        requested = 0;
      for (const part of visible) {
        const joint = part.index === 3;
        // Bellows use no seats or windows and do not consume a cabin slot.
        if (
          local &&
          part.distance < (low ? 21 : 32) &&
          (joint || requested < (low ? 1 : MAX_CLOSE_VEHICLES))
        ) {
          if (!joint) requested++;
          const near = part.distance < (low ? 10 : 17);
          if (
            detail.put(
              modules[part.index],
              part.matrix,
              color,
              near ? 2 : 1,
              0,
              false,
              part.phase,
              0,
              part.activeCab
            )
          ) {
            if (!joint) slots++;
            continue;
          }
        }
        const m = fleet[part.index],
          idx = m.count++;
        m.setMatrixAt(idx, part.matrix);
        m.setColorAt(idx, color);
      }
      detail.end();
      fleet.forEach(flush);
      return slots;
    },
    dispose() {
      detail.dispose();
      const shapes = new Set<T.BufferGeometry>();
      group.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.dispose();
        if (o instanceof T.Mesh) shapes.add(o.geometry);
      });
      for (const sign of signs.values()) {
        sign.map?.dispose();
        sign.dispose();
      }
      shapes.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      group.removeFromParent();
    },
  };
}
