const { buildSync } = require('esbuild'),
  fs = require('node:fs'),
  assert = require('node:assert/strict');
const lib = {};
new Function(
  'module',
  buildSync({
    stdin: {
      contents: `export * as T from 'three';export * from './src/engine/AvatarBuilder';export * from './src/engine/GalleryVisitor'`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: 'cjs',
    platform: 'node',
    write: false,
  }).outputFiles[0].text,
)(lib);
const { T, GalleryVisitor, buildTravelerRig } = lib.exports;
global.self = global;
global.Image = class {
  set src(url) {
    this.height = 1;
    queueMicrotask(() => this.onload());
  }
};
global.window = { innerWidth: 1100 };
global.document = {
  createElement() {
    return {
      getContext: () =>
        new Proxy(
          {},
          { get: () => () => ({ addColorStop() {}, data: new Uint8ClampedArray(512 * 512 * 4) }) },
        ),
    };
  },
};
global.createImageBitmap = async () => ({ width: 64, height: 64, close() {} });
let fail = false;
const native = global.fetch,
  requests = [];
global.fetch = async (url) => {
  if (String(url).startsWith('blob:')) return native(url);
  const path = new URL(url.url).pathname;
  requests.push(path);
  if (fail && path.includes('-near')) throw Error('network simulation');
  const bytes = fs.readFileSync('public' + path);
  assert(bytes.length < (path.includes('-near') ? 1500000 : 650000));
  return new Response(bytes);
};
const RequestBase = global.Request;
global.Request = class extends RequestBase {
  constructor(u, o) {
    super(new URL(u, 'http://localhost'), o);
  }
};
global.ProgressEvent = class {};
const pause = () => new Promise((r) => setTimeout(r, 8));
async function check(sex) {
  const config = {
    bodyModel: sex === 'bun' ? 'female' : sex,
    hairCut: sex === 'bun' ? 'bun' : 'original',
    faceShape: 'long',
    accessory: 'none',
    hairStyle: 'natural',
    outfitStyle: 'parisian',
    primaryColor: '#944334',
    hairColor: '#543322',
  };
  const base = buildTravelerRig(config, false, true, 'base'),
    gallery = new GalleryVisitor(base, config),
    parent = new T.Group();
  parent.add(base.root);
  base.root.position.set(137, 0, 74);
  base.root.rotation.y = 0.53;
  for (let i = 0; i < 500 && !base.ready && !base.failed; i++) await pause();
  assert(base.ready);
  for (const near of [false, true]) {
    let rig = base;
    for (let i = 0; i < 500; i++) {
      rig = gallery.update(near, 0.025);
      if (!near || rig !== base) break;
      await pause();
    }
    assert.equal(rig !== base, near);
    assert.equal(parent.children.length, 1);
    let shoe;
    rig.root.traverse((o) => {
      if (o.isSkinnedMesh && /Sport_sneakers|Protagonist_PBR/.test(o.material.name)) shoe = o;
    });
    assert(shoe);
    const p = shoe.geometry.attributes.position,
      samples = [];
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.14) samples.push(i);
    const v = new T.Vector3();
    for (const pose of ['idle', 'walk', 'photo', 'wave', 'idle']) {
      let min = 100,
        max = -100;
      for (let i = 0; i < 84; i++) {
        gallery.animate(pose, pose === 'walk' ? 1.2 : 0, 1 / 30, 1 + i / 30, 9);
        rig.root.updateMatrixWorld(true);
        let y = Infinity;
        for (const j of samples)
          y = Math.min(y, shoe.getVertexPosition(j, v).applyMatrix4(shoe.matrixWorld).y);
        min = Math.min(min, y);
        max = Math.max(max, y);
      }
      console.log(sex, near, pose, Math.round(min * 1000), Math.round(max * 1000));
      assert(min >= 0.006 && max <= 0.012, 'foot outside 5mm tolerance');
      assert(rig.contactShadow.position.y > 0.007);
      if (pose === 'idle') {
        const hip = rig.bones.Hips.getWorldPosition(v).y;
        assert(hip > 0.9 && hip < 1.06, 'excessive knee bend');
      }
      assert.equal(rig.root.getObjectByName('Gallery phone')?.visible ?? false, pose === 'photo');
      assert.equal(parent.children.length, 1);
    }
  }
  assert(gallery.update(false, 0.016) === base);
  assert.equal(parent.children.length, 1);
  gallery.clear();
  assert.equal(parent.children.length, 0);
}
async function fallback() {
  const cfg = {
    bodyModel: 'female',
    faceShape: 'natural',
    hairCut: 'original',
    accessory: 'none',
    outfitStyle: 'parisian',
  };
  const base = buildTravelerRig(cfg, false, true, 'base'),
    gallery = new GalleryVisitor(base, cfg);
  const twin = buildTravelerRig(cfg, false, true, 'base');
  for (let i = 0; i < 300 && !base.ready; i++) await pause();
  assert(base.ready && twin.ready);
  assert.equal(requests.length, 7, 'duplicate base fetch');
  const parent = new T.Group();
  parent.add(base.root);
  fail = true;
  const warn = console.warn;
  let retained = false;
  try {
    console.warn = (...args) => {
      if (String(args[0]).includes('retained base')) retained = true;
      else warn(...args);
    };
    for (let i = 0; i < 80; i++) {
      assert.equal(gallery.update(true, 0.03), base);
      await new Promise((r) => setTimeout(r, 1));
    }
    assert(retained);
    assert.equal(requests.length, 8, 'failed optional model retries every tick');
    assert.equal(parent.children.length, 1);
  } finally {
    console.warn = warn;
    fail = false;
    gallery.clear();
    lib.exports.disposeTravelerRig(twin);
  }
  const late = buildTravelerRig(cfg, false, true, 'base');
  lib.exports.disposeTravelerRig(late);
  await pause();
  assert(late.disposed && !late.ready && !late.root.parent);
}
(async () => {
  for (const sex of ['female', 'male', 'bun']) await check(sex);
  console.log(requests);
  assert.equal(requests.length, 6);
  assert(requests.every((p) => p.includes('/gallery-')));
  await fallback();
  console.log('OK: grounding, gesture, tier switch, sharing, failure, teardown');
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
