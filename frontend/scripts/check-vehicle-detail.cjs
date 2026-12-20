// Offline, deterministic regression: real model data, PCV2 graph and renderer.
// Simulate just the renderer capability check and asynchronous asset requests.
const { buildSync } = require('esbuild'),
  assert = require('node:assert/strict'),
  fs = require('node:fs');
const lib = {};
new Function(
  'module',
  buildSync({
    stdin: {
      contents: `export * as T from 'three'
 export { fleet } from './src/engine/VehicleAssets'
 export { createTram, line } from './src/engine/ParisTram'
 export { detailed,acquire } from './src/engine/VehicleDetail'
 export { streetFleet } from './src/engine/FleetRenderer'
 export { createTraffic } from './src/engine/ParisTraffic'`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: 'cjs',
    platform: 'node',
    write: false,
  }).outputFiles[0].text
)(lib);
const { T, detailed, streetFleet, createTraffic, acquire, fleet, createTram, line } = lib.exports;
const lengths = Object.fromEntries(Object.entries(fleet).map(([k, v]) => [k, v.L]));
for (const [kind, length] of Object.entries({
  ...lengths,
  cab: 6.08,
  coach: 6.08,
  power: 6.08,
  joint: 0.86,
})) {
  const iter = detailed(kind);
  let part;
  do {
    part = iter.next();
  } while (!part.done);
  const { body, glass } = part.value;
  for (const g of [body, glass]) {
    for (const a of Object.values(g.attributes)) assert(a.array.every(Number.isFinite));
    assert.equal(g.attributes.position.count, g.attributes.uv.count);
    assert(g.attributes.uv.array.every((v) => v >= 0 && v <= 1));
    assert(g.index.array.every((v) => v < g.attributes.position.count));
  }
  body.computeBoundingBox();
  if (fleet[kind]) assert(Math.abs(body.boundingBox.min.y) < 0.001, kind);
  else assert(body.boundingBox.min.y >= -0.00001, kind + ' rail minimum ' + body.boundingBox.min.y);
  assert(body.index.count > 0);
  if (kind !== 'joint') assert(glass.index.count > 0);
  assert(Math.abs(body.boundingBox.getSize(new T.Vector3()).z - length) < 0.13);
  const triangles = (body.index.count + glass.index.count) / 3;
  console.log(kind, triangles, 'triangles');
  assert(triangles < 17000);
  if (fleet[kind]) {
    const reduced = detailed(kind, true);
    let built;
    do {
      built = reduced.next();
    } while (!built.done);
    const { body: lite, glass: pane } = built.value;
    lite.computeBoundingBox();
    const total = (lite.index.count + pane.index.count) / 3;
    assert(lite.boundingBox.min.distanceTo(body.boundingBox.min) < 0.03, kind + ' min');
    assert(lite.boundingBox.max.distanceTo(body.boundingBox.max) < 0.03, kind + ' max');
    assert(total < triangles * 0.83, kind + ' small geometry ' + total);
    assert(lite.attributes.normal.array.every(Number.isFinite));
  }
}
const parent = new T.Group(),
  tint = new T.Color(0x347d88);
const rendered = (group) =>
  group.getObjectByName('contact').onBeforeRender({ extensions: { has: () => true } });
const wait = () => new Promise((resolve) => setImmediate(resolve));
global.self = global;
global.createImageBitmap = async () => ({ width: 768, height: 512, close() {} });
global.window = { requestIdleCallback: (fn) => setImmediate(fn) };
const nativeFetch = global.fetch;
let downloads = 0;
global.fetch = async (url) => {
  if (String(url).startsWith('blob:')) return nativeFetch(url);
  downloads++;
  if (url === './models/cabin-v1.glb') {
    const bytes = fs.readFileSync('public/models/cabin-v1.glb');
    assert(bytes.length < 128 * 1024);
    return new Response(bytes);
  }
  assert.match(url, /^\.\/textures\/fleet\/(orm|normal)-v1.ktx2$/);
  return new Response(fs.readFileSync('public/' + url.slice(2)));
};
async function check() {
  const f = streetFleet(parent, 8);
  const phase = (level) => {
    f.start(0.2);
    for (const k of ['sedan', 'bus']) f.put(k, 2, 3, 0, tint, 0.3, true, true, level);
    f.end();
    const models = parent.children.filter(
      (m) => m.visible && m.name !== 'contact' && !m.name.startsWith('Cabin')
    );
    assert.equal(
      models.filter((m) => !m.name.endsWith('-glass')).reduce((n, m) => n + m.count, 0),
      2
    );
    return models.map((m) => m.name);
  };
  phase(2);
  rendered(parent);
  phase(0);
  await wait();
  assert.equal(downloads, 0);
  phase(1);
  for (let i = 0; i < 30; i++) await wait();
  assert.equal(downloads, 3);
  assert.deepEqual(phase(1).sort(), ['bus-near', 'sedan-near']);
  assert.equal(phase(2).filter((k) => k.includes('detail')).length, 4);
  const cabin = (role) => parent.getObjectByName('Cabin' + role);
  assert.equal(cabin('Driver').count, 2);
  assert.equal(cabin('Woman').count, 5);
  assert.equal(cabin('Man').count, 4);
  assert.equal(cabin('Driver').material, cabin('Man').material);
  for (const [role, height, width] of [
    ['Man', 2.54, 1.238],
    ['Woman', 2.54, 1.238],
    ['Driver', 2.54, 1.238],
  ]) {
    const mesh = cabin(role);
    mesh.geometry.computeBoundingBox();
    for (let i = 0; i < mesh.count; i++) {
      const mat = new T.Matrix4();
      mesh.getMatrixAt(i, mat);
      const box = mesh.geometry.boundingBox
        .clone()
        .applyMatrix4(mat)
        .translate(new T.Vector3(-2, -0.071, -3));
      const sedan = i === 0 && role !== 'Man';
      assert(box.max.y < (sedan ? 1.365 : height) && box.max.y > (sedan ? 1.24 : 1.85));
      assert(Math.max(Math.abs(box.min.x), Math.abs(box.max.x)) < (sedan ? 0.79 : width));
    }
  }
  f.start(1);
  f.put('bus', 12, -8, Math.PI / 2, tint, 1, true, true, 2);
  f.end();
  const mat = new T.Matrix4();
  cabin('Driver').getMatrixAt(0, mat);
  assert(Math.abs(mat.elements[12] - 16.854) < 0.001 && Math.abs(mat.elements[14] + 8.67) < 0.001);
  phase(0);
  assert(!cabin('Driver').visible && !cabin('Woman').visible && !cabin('Man').visible);
  phase(2);
  const body = parent.getObjectByName('sedan-detail-body');
  assert.equal(body.material.normalMap.mipmaps.length, 9);
  assert.equal(body.material.aoMap, body.material.metalnessMap);
  assert.equal(body.material.aoMap, body.material.roughnessMap);
  // All road variants use the same atlas and cabin. Compare animation channels
  // with the vehicle fixed so wheel rotation alone cannot satisfy the check.
  const show = (k, time, steer = 0) => {
    f.start(0, time);
    f.put(k, 0, 0, 0, tint, 0, false, true, 2, 3, steer);
    f.end();
    return !!parent.getObjectByName(k + '-detail-body')?.visible;
  };
  const motion = (role) => Array.from(cabin(role).geometry.attributes.gesture.array.slice(0, 4));
  show('bus', 0.1);
  const glance = motion('Woman'),
    driver = motion('Driver');
  show('bus', 2, 0.29);
  assert.notDeepEqual(motion('Woman'), glance);
  assert.notDeepEqual(motion('Driver'), driver);
  assert(Math.abs(motion('Driver')[3] - 0.29) < 0.001);
  for (const k of Object.keys(fleet)) {
    for (let i = 0; i < 60 && !show(k, 1); i++) await wait();
    assert(show(k, 1), k);
    assert.equal(cabin('Driver').count, 1);
    assert.equal(parent.getObjectByName(k + '-detail-body').material.normalMap, body.material.normalMap);
    assert(!parent.getObjectByName(k + '-near')?.visible);
    assert(parent.getObjectByName(k + '-detail-glass').visible);
    if (!['motorcycle', 'bicycle', 'bus'].includes(k)) {
      for (const role of ['Driver', 'Woman', 'Man']) {
        const mesh = cabin(role);
        for (let j = 0; j < mesh.count; j++) {
          mesh.getMatrixAt(j, mat);
          const top = mesh.geometry.boundingBox.clone().applyMatrix4(mat).max.y - 0.071;
          assert(top < fleet[k].H - 0.05, k + ' roof contact');
        }
      }
    }
  }
  // Exercise the real west line with a matching low-tier reference train.
  const data = fs.readFileSync('public/paris/west-v1.bin');
  const tracks = JSON.parse(data.subarray(8, 8 + data.readUInt32LE(4))).tram;
  const place = line(tracks[0]).at(tracks[0].stops[0][0]);
  const trainRoot = new T.Group(),
    baseRoot = new T.Group();
  const train = createTram(trainRoot, tracks, { value: 0 }),
    base = createTram(baseRoot, tracks, { value: 0 });
  trainRoot.getObjectByName('T3b-cab').onBeforeRender({ extensions: { has: () => true } });
  const pose = (group, names) => {
    const result = [];
    for (const name of names) {
      const m = group.getObjectByName(name);
      if (m)
        for (let i = 0; i < m.count; i++) {
          m.getMatrixAt(i, mat);
          result.push(mat.elements.join(','));
        }
    }
    return result.sort();
  };
  const original = ['T3b-cab', 'T3b-car', 'T3b-power', 'T3b-bellows'];
  const upgraded = [...original, ...['cab', 'coach', 'power', 'joint'].map((k) => k + '-detail-body')];
  for (const low of [false, true]) {
    let peak = 0;
    for (let step = 0; step < 180; step++) {
      const slots = train.tick(0.05, place.x, place.z, true, low);
      base.tick(0.05, place.x, place.z, true, low);
      assert.deepEqual(pose(trainRoot, upgraded), pose(baseRoot, original));
      assert(slots <= (low ? 1 : 3));
      peak = Math.max(peak, slots);
      await wait();
    }
    assert.equal(peak, low ? 1 : 3);
  }
  // A low draw quota alone must not leave desktop geometry on small devices.
  const mobileRoot = new T.Group();
  const mobile = createTram(mobileRoot, tracks, { value: 0 }, true);
  mobileRoot.getObjectByName('T3b-cab').onBeforeRender({ extensions: { has: () => true } });
  let checked = false;
  for (let step = 0; step < 180 && !checked; step++) {
    assert(mobile.tick(0.05, place.x, place.z, true, true) <= 1);
    await wait();
    for (const kind of ['cab', 'coach', 'power']) {
      const name = kind + '-detail-body';
      const mesh = mobileRoot.getObjectByName(name);
      if (!mesh?.count) continue;
      const desktop = trainRoot.getObjectByName(name);
      assert(mesh.geometry.index.count < desktop.geometry.index.count, name + ' mobile tessellation');
      checked = true;
    }
  }
  assert(checked, 'expected a reduced near-field tram');
  mobile.dispose();
  train.dispose();
  base.dispose();
  assert.equal(downloads, 3);
  console.log('OK: shared PBR, occupant motion, roof clearance, tram transforms and quotas');
  let released = 0;
  cabin('Driver').material.map.addEventListener('dispose', () => released++);
  body.material.normalMap.addEventListener('dispose', () => released++);
  const controller = new AbortController();
  const other = await acquire(true, controller.signal);
  assert.equal(body.material.normalMap, other.normal);
  f.dispose();
  assert.equal(parent.children.length, 0);
  assert.equal(released, 0);
  controller.abort();
  await wait();
  assert.equal(released, 2);
  const buf = fs.readFileSync('public/paris/city-v2.bin');
  const central = JSON.parse(buf.subarray(8, 8 + buf.readUInt32LE(4)));
  for (const small of [false, true]) {
    const traffic = createTraffic(central.road, central.signals, parent, small);
    rendered(parent);
    let peak = 0;
    for (let t = 0; t < 1800; t++) {
      const local = t % 100 !== 99;
      const reserved = t % 7 === 0 ? 1 : 0;
      traffic.tick(0.1, -1970, -158, 0.2, true, small, 1, local, reserved);
      if (t % 30 === 0) await wait();
      const count = (part) =>
        traffic.group.children
          .filter((m) => m.name.endsWith('-detail-' + part))
          .reduce((n, m) => n + m.count, 0);
      const n = count('body');
      assert.equal(n, count('glass'));
      assert.equal(traffic.group.getObjectByName('CabinDriver')?.count ?? 0, n);
      assert(n <= (local ? (small ? 1 : 3) - reserved : 0));
      peak = Math.max(peak, n);
    }
    traffic.dispose();
    await wait();
    assert(peak > 0);
    console.log({ small, peak });
  }
  let aborted = 0;
  global.fetch = (_, opts) =>
    new Promise((done, fail) =>
      opts.signal.addEventListener('abort', () => {
        aborted++;
        fail(Error('left district'));
      })
    );
  const stream = streetFleet(parent, 5);
  rendered(parent);
  stream.start(0);
  stream.put('bus', 0, 0, 0, tint, 0, false, true, 1);
  await wait();
  stream.dispose();
  await wait();
  assert.equal(aborted, 3);
  const hidden = streetFleet(parent, 5);
  rendered(parent);
  hidden.start(0);
  hidden.put('sedan', 0, 0, 0, tint, 0, false, true, 1);
  await wait();
  parent.visible = false;
  await new Promise((done) => setTimeout(done, 800));
  assert.equal(aborted, 6);
  hidden.dispose();
  parent.visible = true;
  assert.equal(parent.children.length, 0);
  console.log('OK: lazy maps, shared lifetime, replacement, traffic quotas and cancellation');
}
check().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
