// Run from frontend with Node 22. Decode the real two-tier assets. Stub bitmap
// upload only. Browser verification covers the actual WebP decode and shaders.
const { buildSync } = require('esbuild'),
  assert = require('node:assert/strict'),
  fs = require('node:fs');
const lib = {};
new Function(
  'module',
  buildSync({
    stdin: {
      contents: `
export * as T from 'three';
export {installMilo as upgrade, beginMilo, primeMilo} from './src/engine/MiloLoad';
export {disposeObjectTree} from './src/engine/disposeUtils';
`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: 'cjs',
    platform: 'node',
    write: false,
  }).outputFiles[0].text,
)(lib);
const { T, upgrade, disposeObjectTree } = lib.exports;
global.window = { innerWidth: 1080 };
global.self = global;
global.Image = class {
  set src(url) {
    this.height = 1;
    queueMicrotask(() => this.onload());
  }
};
const realFetch = global.fetch;
let images = 0,
  closed = 0,
  requested = 0;
global.createImageBitmap = async () => {
  images++;
  return {
    width: 128,
    height: 128,
    close() {
      closed++;
    },
  };
};
function room() {
  const group = new T.Group(),
    proxy = new T.Group(),
    life = new AbortController();
  group.add(proxy);
  return { group, proxy, life, load: (entry) => upgrade(group, proxy, life.signal, entry) };
}
async function check() {
  for (const [width, saveData, tier] of [
    [1024, false, 'full'],
    [390, false, 'lite'],
    [1200, true, 'lite'],
  ]) {
    window.innerWidth = width;
    navigator.connection = { saveData };
    const { group, proxy, load } = room();
    global.fetch = async (url, opts) => {
      if (String(url).startsWith('blob:')) return realFetch(url);
      assert.equal(opts.priority, 'low');
      requested++;
      assert.equal(url, './models/milo-room-' + tier + '.glb');
      const b = fs.readFileSync('public/' + url);
      assert(b.length < (tier === 'lite' ? 375000 : 1250000));
      return new Response(b);
    };
    group.visible = false;
    assert.equal(await load(), false);
    group.visible = true;
    assert.equal(await load(), true);
    assert.equal(proxy.parent, null);
    assert.equal(group.children.length, 1);
    assert.equal(await load(), false);
    let triangles = 0;
    const names = [];
    group.updateMatrixWorld(true);
    group.traverse((m) => {
      if (!m.isMesh) return;
      names.push(m.material.name);
      triangles += m.geometry.index.count / 3;
      assert(
        m.material.map && m.material.normalMap && m.material.roughnessMap && m.geometry.attributes.color,
      );
      if (m.material.name === 'Breche') {
        const b = new T.Box3().setFromObject(m, true),
          c = b.getCenter(new T.Vector3());
        assert(
          Math.abs(b.max.y - 0.88) < 0.001 && Math.abs(c.x - 139) < 0.001 && Math.abs(c.z - 73) < 0.001,
          'scan contact',
        );
      }
    });
    assert.deepEqual(names.sort(), ['Breche', 'Calcaire', 'Dallage', 'Frise', 'Rouge']);
    assert(triangles < (tier === 'lite' ? 17000 : 40000));
    disposeObjectTree(group);
    assert.equal(closed, images);
    console.log({ width, saveData, tier, triangles });
  }
  assert.equal(requested, 3);
  const direct = room();
  const entry = lib.exports.beginMilo(direct.group, direct.life.signal);
  assert.equal(requested, 4, 'direct download starts before furnishing');
  assert.equal(await direct.load(entry), true);
  assert.equal(requested, 4, 'no duplicate download at mount');
  disposeObjectTree(direct.group);
  const late = room();
  const lateEntry = lib.exports.beginMilo(late.group, late.life.signal);
  await lateEntry;
  late.group.visible = false;
  assert.equal(await late.load(lateEntry), false);
  assert.equal(late.proxy.parent, late.group);
  assert.equal(closed, images);
  const prime = (at) => lib.exports.primeMilo(new URLSearchParams('dest=louvre&at='+at));
  prime('entrance');
  assert.equal(requested, 5);
  prime('venus');
  prime('venus');
  assert.equal(requested, 6);
  const opening = room();
  assert.equal(await opening.load(), true);
  assert.equal(requested, 6, 'opening transfer consumed once');
  disposeObjectTree(opening.group);
  const abandoned = room();
  const unclaimed = lib.exports.beginMilo(abandoned.group, abandoned.life.signal);
  await unclaimed;
  abandoned.life.abort();
  assert.equal(await abandoned.load(unclaimed), false);
  assert.equal(closed, images);
  const failed = room();
  global.fetch = async () => new Response(null, { status: 503 });
  await assert.rejects(failed.load(), /503/);
  assert.equal(failed.proxy.parent, failed.group);
  for (const leave of ['hidden', 'disposed']) {
    global.fetch = (_, opts) =>
      new Promise((_, reject) => opts.signal.addEventListener('abort', () => reject(opts.signal.reason)));
    const test = room(),
      loading = test.load();
    if (leave === 'hidden') test.group.visible = false;
    else test.life.abort();
    assert.equal(await loading, false);
    assert.equal(test.proxy.parent, test.group);
  }
  console.log('OK: budgets, contact, single LOD, PBR, cleanup, fallback, cancellation');
}
check().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
