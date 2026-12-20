// Run from frontend/: node scripts/check-traffic.cjs
const { buildSync } = require('esbuild'),
  assert = require('node:assert/strict'),
  fs = require('node:fs');
const lib = {};
new Function(
  'module',
  buildSync({
    stdin: {
      contents: `
 export * as T from 'three'
 export * from './src/engine/ParisTraffic'
 export * from './src/engine/ParisTram'
 export * from './src/engine/VehicleAssets'
 export * from './src/data/paris'`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: 'cjs',
    platform: 'node',
    write: false,
  }).outputFiles[0].text
)(lib);
const { T, fleet, vehicle, createTraffic, createTram, line, stops, inParis, outdoorStops } = lib.exports;
function read(name) {
  const data = fs.readFileSync('public/paris/' + name + '.bin');
  return JSON.parse(data.subarray(8, 8 + data.readUInt32LE(4)));
}
const central = read('city-v2'),
  west = read('west-v1');
const parent = new T.Group();
for (const [k, spec] of Object.entries(fleet)) {
  const g = vehicle(k),
    far = vehicle(k, false);
  for (const geo of [g, far]) {
    for (const a of Object.values(geo.attributes)) assert(a.array.every(Number.isFinite), k);
    geo.computeBoundingBox();
    assert(Math.abs(geo.boundingBox.min.y) < 0.035, k);
    assert(Math.abs(geo.boundingBox.getSize(new T.Vector3()).z - spec.L) < 0.13, k);
  }
  assert(g.index.count / 3 < 4000 && far.index.count < g.index.count * 0.55, k);
}
const pos = new T.Vector3(),
  mat = new T.Matrix4();
for (const small of [false, true]) {
  const traffic = createTraffic(central.road, central.signals, parent, small);
  let max = 0,
    peak = 0,
    closest = Infinity;
  const seen = new Set();
  for (const [x, z] of [
    [-1970, -150],
    [-3242, -276],
    [-137, 220],
  ]) {
    const nearby = [];
    for (let i = 0; i < 1250; i++) {
      traffic.tick(0.1, x, z, 0.5, true, small);
      if (i % 100) continue;
      let tris = 0,
        near = 0;
      for (const mesh of traffic.group.children) {
        if (!mesh.count || !mesh.name.includes('-')) continue;
        seen.add(mesh.name.split('-')[0]);
        tris += (mesh.count * mesh.geometry.index.count) / 3;
        for (let j = 0; j < mesh.count; j++) {
          mesh.getMatrixAt(j, mat);
          assert(mat.elements.every(Number.isFinite));
          pos.setFromMatrixPosition(mat);
          const d = Math.hypot(pos.x - x, pos.z - z);
          if (d < 120) near++;
          closest = Math.min(closest, d);
          assert(d <= (small ? 206 : 346));
        }
      }
      nearby.push(near);
      peak = Math.max(tris, peak);
      max = Math.max(max, traffic.carCount());
    }
    console.log({ x, small, nearby });
  }
  console.log({ small, peak, max, closest, seen: seen.size });
  assert.equal(seen.size, Object.keys(fleet).length);
  assert(max <= (small ? 45 : 110));
  traffic.tick(0.05, 0, 0, 0, false);
  assert(!traffic.group.visible);
  traffic.dispose();
  assert(!parent.children.length);
}
assert(inParis(stops.maillot.x, stops.maillot.z) && outdoorStops.has('maillot'));
assert.equal(west.tram.length, 2);
for (const t of west.tram) {
  assert.deepEqual(
    t.stops.map((s) => s[1]),
    ['Porte Maillot', 'Anna de Noailles', 'Porte Dauphine']
  );
  assert(line(t).length > 1450);
}
const tram = createTram(parent, west.tram, { value: 0 });
const power = parent.getObjectByName('T3b-power');
const center = parent.getObjectByName('T3b');
const stations = west.tram.flatMap((t) => t.stops.map(([d]) => line(t).at(d)));
for (const station of stations) {
  let frames = 0;
  for (let i = 0; i < 4500; i++) {
    tram.tick(0.1, station.x, station.z, true);
    for (let j = 0; j < power.count; j++) {
      power.getMatrixAt(j, mat);
      pos.setFromMatrixPosition(mat);
      assert(mat.elements.every(Number.isFinite));
      if (Math.hypot(pos.x - station.x, pos.z - station.z) < 0.06) frames++;
    }
  }
  assert(frames >= 130, 'missing dwell at ' + station.toArray());
}
tram.tick(0.1, 0, 0, true);
assert(!center.visible);
tram.dispose();
assert(!parent.children.length);
console.log('OK: geometry, LOD, district traffic, six platforms, visibility and disposal');

// A one-way, single-lane approach, red for t=0..19. Vehicles already past the
// stop line may leave. A waiting queue must not advance until the next phase.
const fixture = {
  nodes: [
    { x: 0, z: -200, e: [0], sig: 0, grp: -1, arm: [] },
    { x: 0, z: 0, e: [0], sig: 1, grp: 0, arm: [[0, 1, 6]] },
  ],
  edges: [{ a: 0, b: 1, w: 2.8, ow: 1, p: [0, -200, 0, 0] }],
};
const queue = createTraffic(fixture, [], parent, true);
function front(ticks) {
  for (let t = 0; t < ticks; t++) queue.tick(0.1, 0, 0, 0, true);
  let at = -Infinity;
  for (const m of queue.group.children) {
    if (!m.name.includes('-')) continue;
    const k = m.name.split('-')[0];
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, mat);
      assert(mat.elements[10] > 0.999, 'one-way direction');
      at = Math.max(at, mat.elements[14] + fleet[k].L / 2);
    }
  }
  return at;
}
const waiting = front(155);
assert(waiting <= -6 && waiting > -7);
assert(front(30) <= -6);
assert(front(34) > -6);
queue.dispose();
console.log('OK: one-way approach and red/green transition');

// Two independent PCV2 districts share one traffic budget during a crossing.
for (const small of [true, false]) {
  const east = createTraffic(central.road, central.signals, parent, small);
  const outer = createTraffic(west.road, west.signals, parent, small);
  const cap = small ? 45 : 110;
  for (const x of [-3410, -3530, -3650, -3770, -3940, -3650, -3400]) {
    const share = lib.exports.westTrafficShare(x);
    for (let frame = 0; frame < 90; frame++) {
      east.tick(0.1, x, -313, 0, true, small, 1 - share);
      outer.tick(0.1, x, -313, 0, true, small, share);
      assert(east.carCount() + outer.carCount() <= cap);
    }
    if (x === -3650) assert(east.carCount() >= cap * .35 && outer.carCount() >= cap * .35);
  }
  east.dispose();
  outer.dispose();
}
console.log('OK: shared traffic budget in both directions');
