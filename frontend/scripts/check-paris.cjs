// Headless scene tests: real geometry, collisions and loaders, no WebGL or network.
const { buildSync } = require('esbuild'),
  fs = require('node:fs'),
  assert = require('node:assert/strict');
const src = `export * from "./src/data/louvreDisplays"; export * from "./src/data/oldKingdom"; export { galleryCollection } from './src/data/galleryCollection';export { placement, paintingRooms } from './src/engine/PaintingRooms';export * from './src/engine/PalaceSight';export * from './src/engine/RenderBudget';export {rooms} from "./src/data/palace";export * from "./src/engine/EarthFlightScene";export * from "./src/engine/LouvreRoute";export * from './src/engine/MonaCrowd';export * from './src/engine/LouvreVisitors';export * from './src/engine/NpcCrowdManager';export * from './src/data/sculptures';export {exhibitModel} from './src/engine/LouvreMasterpieceCollection';export * from './src/engine/WorldArchitectures';export * from './src/data/worldDestinations';export * from './src/data/paris';export * from './src/engine/LouvreGalleries';export * from './src/engine/OpenWorldScene';export * as T from 'three';export {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'`;
const {
  outputFiles: [{ text }],
} = buildSync({
  stdin: { contents: src, resolveDir: process.cwd() },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  write: false,
});
const lib = { exports: {} };
const ctx = new Proxy(
  {},
  {
    get(t, p) {
      return t[p] || (() => ctx);
    },
  }
);
global.document = {
  createElement() {
    return {
      getContext() {
        return ctx;
      },
    };
  },
};
const timers = [];
global.window = {
  setTimeout(fn, delay) {
    timers.push({ fn, delay });
    return timers.length;
  },
  devicePixelRatio: 1,
};
const readBlob = global.fetch;
global.fetch = async (url) =>
  String(url).startsWith('blob:')
    ? readBlob(url)
    : {
        ok: true,
        arrayBuffer: () => Uint8Array.from(fs.readFileSync('public/' + url)).buffer,
        json: () => JSON.parse(fs.readFileSync('public/' + url)),
      };
new Function('module', 'exports', 'require', text)(lib, lib.exports, require);
const {
  T,
  buildWorldBiome,
  WORLD_DESTINATIONS,
  stops,
  levels,
  GLTFLoader,
  paintings,
  paris,
  OpenWorldController,
} = lib.exports;
const urls = new Set();
T.TextureLoader.prototype.load = function (url, onLoad) {
  urls.add(url);
  const t = new T.Texture();
  t.name = url;
  if (url.includes('traveler-faces')) onLoad?.(t);
  return t;
};
GLTFLoader.prototype.loadAsync = function (url) {
  urls.add(url);
  return new Promise(() => {});
};
function stats(root) {
  const materials = new Set();
  let meshes = 0,
    tris = 0,
    lights = 0;
  root.traverseVisible((n) => {
    if (n.isMesh) {
      meshes++;
      materials.add(n.material);
      tris +=
        ((n.geometry.index?.count || n.geometry.attributes.position.count) / 3) *
        (n.isInstancedMesh ? n.count : 1);
    }
    if (n.isLight) lights++;
  });
  return { meshes, materials: materials.size, tris, lights };
}
function size() {
  return [...urls].reduce((n, path) => n + fs.statSync('public/' + path).size, 0);
}
function checkPaintingRooms() {
  const { galleryCollection, placement, paintingRooms } = lib.exports;
  const ids = new Set();
  const base = 'public/artworks/collection/';
  const credits = fs.readFileSync(base+'credits.txt','utf8');
  const stub = T.TextureLoader.prototype.load;
  let bytes = 0;
  const loads = [];
  try {
    T.TextureLoader.prototype.load = function (url, loaded) {
      loads.push(url);
      const texture = new T.Texture();
      loaded(texture);
      return texture;
    };
    for (const [room, entries] of Object.entries(galleryCollection)) {
      const name = fs.readdirSync(base).find(file => file.endsWith('-' + room + '.webp'));
      assert(name, 'missing atlas for ' + room);
      const atlas = fs.readFileSync(base + name);
      const digest = require('node:crypto').createHash('sha256').update(atlas).digest('hex').slice(0, 12);
      assert.equal(name, digest + '-' + room + '.webp');
      const size = atlas.length;
      assert(size<430000,room+' preview '+size);
      bytes += size;
      const group = new T.Group(), life = new AbortController();
      const update = paintingRooms(group, life.signal);
      const items = entries.map(entry=>placement(room,entry));
      for (const item of items) {
        const {ark,x,z,yaw,w,h,rim,guide} = item;
        assert(!ids.has(ark) && credits.includes('/'+ark),ark);
        ids.add(ark);
        assert(w>0 && h>0 && guide.artwork.highlights[0].length>5);
        assert(fs.statSync('public/'+guide.artwork.photoUrl).size<240000);
        for (const other of items) {
          if (item===other || other.yaw!==yaw) continue;
          assert(Math.hypot(x-other.x,z-other.z)>(w+other.w)/2+rim+other.rim,ark);
        }
        if (room==='710' && yaw===Math.PI/2) {
          assert(Math.abs(x+87.72)<1e-4 && Math.abs(z-133)+w/2+rim<6);
        } else if (room==='710') {
          const bay=Math.round((x-41)/7);
          assert(Math.abs(x-41-bay*7)+w/2+rim<3,ark);
          for(let i=0;i<=12;i++)assert(Math.abs(x+87.5-i*15.4)>w/2+rim+.72,ark);
        }
      }
      const {x,z,yaw,ark}=items[0];
      const px=x+Math.sin(yaw), pz=z+Math.cos(yaw);
      update(px,items[0].guide.position[1],pz,false);
      const guide = update(px,items[0].guide.position[1],pz,false);
      assert(loads.includes('./' + base.slice('public/'.length) + name));
      assert.equal(guide.artwork.id,'art-'+ark);
      assert(!update(px,0,pz,false));
      life.abort();
    }
    assert(bytes<1400000);
    assert.equal(ids.size,175);
    for (const [room, count] of Object.entries({700:22,702:20,710:79,711:18,837:36}))
      assert.equal(galleryCollection[room].length,count);
    assert(loads.every(path=>path.startsWith('./artworks/collection/')));
    console.log('Room paintings', ids.size, 'preview bytes',bytes);
  } finally {
    T.TextureLoader.prototype.load=stub;
  }
}
checkPaintingRooms();
async function checkSculptures() {
  // Isolate the GLB cache from route tests which stub network requests.
  const fixture = { exports: {} };
  new Function('module', 'exports', 'require', 'window', text)(fixture, fixture.exports, require, {
    devicePixelRatio: 1,
    setTimeout: window.setTimeout,
  });
  const { RenderBudget, slowLink, beyondWall } = fixture.exports;
  assert(slowLink({ connection: { effectiveType: '3g' } }));
  const budget = new RenderBudget(1200, {});
  assert.equal(budget.tier, 2);
  for (let i = 0; i < 40; i++) budget.sample(50, false);
  assert.equal(budget.tier, 1);
  for (let i = 0; i < 40; i++) budget.sample(50, true);
  assert.equal(budget.tier, 1);
  for (let i = 0; i < 40; i++) budget.sample(50, false);
  assert.equal(budget.tier, 0);
  assert(budget.ratio(1200, 720, 1) < 1);
  for (let i = 0; i < 620; i++) budget.sample(16, false);
  assert.equal(budget.tier, 1);
  assert(beyondWall(0, 8, 132, 0, 110, 0.5), 'gallery wall');
  assert(!beyondWall(9, 8, 132, 9, 110, 0.5), 'gallery doorway');
  assert(beyondWall(0, 8, 88, 0, 93.09, 0.3), 'behind Mona Lisa');
  const { sculptures, exhibitModel, sculptureUrl, buildGalleries, T, GLTFLoader } = fixture.exports;
  const urls = new Set();
  T.TextureLoader.prototype.load = function (path, onLoad) {
    urls.add(path);
    const texture = new T.Texture();
    if (path.includes('traveler-faces')) onLoad?.(texture);
    return texture;
  };
  const stub = GLTFLoader.prototype.loadAsync;
  const reads = new Map();
  GLTFLoader.prototype.loadAsync = function (path) {
    reads.set(path, (reads.get(path) ?? 0) + 1);
    return this.parseAsync(Uint8Array.from(fs.readFileSync('public/' + path)).buffer, '');
  };
  try {
    const hall = new T.Group();
    const visit = buildGalleries(hall);
    visit(0, -10, 0);
    assert(![...urls].some((u) => u.includes('parquet')));
    assert(!hall.getObjectByName('detail:705'));
    visit(0, 8, 89);
    assert(![...urls].some((u) => u.includes('mona_lisa')), 'art behind the partition');
    visit(0, 8, 103);
    assert([...urls].some((u) => u.includes('mona_lisa')));
    assert(!hall.getObjectByName('detail:705'));
    const settle = () => new Promise((r) => setImmediate(r));
    await settle();
    assert(![...urls].some((u) => u.includes('apollo-')));
    visit(107, 8, 97);
    await settle();
    assert(hall.getObjectByName('Louis XV – openwork crown').geometry.index.count > 300);
    assert([...urls].some((u) => u.includes('apollo-sun.webp')));
    assert(![...urls].some((u) => u.includes('crown_louis_xv')));
    assert(hall.getObjectByName('detail:705').visible);
    visit(213, 0, 1);
    assert.equal(reads.size, 0, 'no sculpture downloads at entrance or wrong floor');
    const ids = Object.keys(sculptures);
    assert.equal(ids.length, 8);
    let bytes = 0;
    for (const id of ids) {
      const { asset, x, y, z, height, base } = sculptures[id];
      visit(x - 2, y, z);
      if (asset === 'tanis') assert.equal(reads.size, 1);
      const view = await exhibitModel(asset);
      await new Promise((resolve) => setImmediate(resolve));
      hall.updateMatrixWorld(true);
      const group = hall.getObjectByName('louvre:' + asset);
      assert(group.visible);
      const active = () => group.children.filter((n) => n.isGroup && n.visible);
      assert.equal(active().length, 1);
      const model = active()[0];
      assert(model, asset);
      const box = new T.Box3().setFromObject(model, true);
      const span = box.getSize(new T.Vector3());
      assert(Math.abs(box.min.y - y - base) < 0.002, asset + ' pedestal');
      assert(Math.abs(span.y - height) < 0.002, asset + ' height');
      if (asset === 'tanis') {
        assert(Math.abs(span.x - 4.8) < 0.002 && Math.abs(span.z - 1.54) < 0.002);
      }
      let draws = 0,
        triangles = 0;
      model.traverse((n) => {
        if (!n.isMesh) return;
        draws++;
        triangles += n.geometry.index.count / 3;
        assert(n.material.vertexColors);
        assert.equal(n.material.metalness, 0);
        assert(n.geometry.attributes.normal);
        assert.equal(n.geometry, view.getObjectByProperty('isMesh', true).geometry);
      });
      assert.equal(draws, 1);
      assert(triangles > 10000 && triangles < 60000);
      const size = fs.statSync('public/' + sculptureUrl(asset)).size;
      assert(size < 320000);
      bytes += size;
      assert(!urls.has('./artworks/' + id + '.jpg'));
      const [fx, fz] =
        asset === 'milo' || asset === 'scribe'
          ? [x, z - 20]
          : ['tanis', 'samothrace'].includes(asset)
            ? [x - 20, z]
            : [x + 20, z];
      visit(fx, y, fz);
      assert.equal(active().length, 1);
      const coarse = await exhibitModel(asset, true);
      await new Promise((resolve) => setImmediate(resolve));
      assert(group.visible, asset + ' far');
      assert.equal(active().length, 1);
      const farModel = active()[0];
      const farGeometry = farModel.getObjectByProperty('isMesh', true).geometry;
      assert.equal(farGeometry, coarse.getObjectByProperty('isMesh', true).geometry, asset);
      assert(farGeometry.index.count / 3 < triangles * 0.25);
      assert(fs.statSync('public/' + sculptureUrl(asset, true)).size < 45000);
      const farBox = new T.Box3().setFromObject(farModel, true);
      assert(Math.abs(farBox.min.y - y - base) < 0.002 && Math.abs(farBox.max.y - box.max.y) < 0.002);
      visit(x - 2, y, z);
      assert.equal(active()[0], model);
      visit(x - 80, y, z);
      assert(!group.visible);
      visit(x, y, z);
      console.log(asset, triangles, size);
    }
    for (const { asset } of Object.values(sculptures)) {
      for (const far of [false, true]) assert.equal(reads.get(sculptureUrl(asset, far)), 1);
    }
    visit(139, 0, 34);
    await settle();
    visit(110, 0, 96);
    await settle();
    const studies = ['maiden', 'torso', 'female', 'sar', 'tomb', 'priest'];
    let extra = 0;
    for (const id of studies) {
      assert.equal(reads.get(sculptureUrl(id)), 1, id);
      const source = await exhibitModel(id);
      await settle();
      const instances = hall.getObjectsByProperty('name', 'study:' + id);
      assert.equal(instances.length, id === 'maiden' ? 4 : 1);
      const mesh = source.getObjectByProperty('isMesh', true);
      assert(mesh.geometry.index.count > 3000);
      for (const obj of instances) assert.equal(obj.getObjectByProperty('isMesh', true).geometry, mesh.geometry);
      extra += fs.statSync('public/' + sculptureUrl(id)).size;
    }
    assert(extra < 620000);
    console.log('architectural models', extra);
    const fragments = { ma400: [.11,.16,.08], ma401: [.255,.115,.125] };
    let fragmentBytes = 0;
    const floor = hall.getObjectByName('detail:345');
    floor.updateMatrixWorld(true);
    for (const [id, dims] of Object.entries(fragments)) {
      assert.equal(reads.get(sculptureUrl(id)), 1);
      const obj = floor.getObjectByName('study:' + id);
      const bounds = new T.Box3().setFromObject(obj, true);
      const { x,y,z } = bounds.getSize(new T.Vector3());
      assert([z,y,x].every((v,i)=>Math.abs(v-dims[i]) < .001),id);
      fragmentBytes += fs.statSync('public/' + sculptureUrl(id)).size;
    }
    assert(fragmentBytes < 48000);
    const { displayBases, vessels } = lib.exports;
    let scanBytes = 0;
    const scans = [...displayBases, ['cf5d9dd9', 132, 0, 84.13]];
    for (const [key, x, y, z] of scans) {
      visit(x,y,z);
      await settle();
      assert.equal(visit(x+1.6,y,z)?.artwork?.sculpture?.asset,key);
      const model = await exhibitModel(key);
      await settle();
      assert.equal(reads.get(sculptureUrl(key)),1,key);
      const instances = hall.getObjectsByProperty('name','study:'+key);
      assert.equal(instances.length,1,key);
      assert.equal(instances[0].userData.inspectArtwork?.sculpture?.asset,key);
      const mesh = model.getObjectByProperty('isMesh',true);
      assert(mesh.geometry.index.count <= 37500 && mesh.geometry.index.count >= 15000,key);
      scanBytes += fs.statSync('public/'+sculptureUrl(key)).size;
    }
    assert.equal(reads.get(sculptureUrl('cf5d9dd9')),1);
    assert(scanBytes<1200000);
    assert.equal(new Set(vessels.map(v=>v[0])).size,48);
    assert(hall.getObjectByName('635:ge1').geometry.index.count < 90000);
    assert.equal(reads.size, ids.length * 2 + studies.length + Object.keys(fragments).length + displayBases.length + 1);
    console.log('Scan studies', scans.length, scanBytes, 'bytes. Vessels', vessels.length);
    assert([...reads.values()].every((n) => n === 1));
    assert(bytes < 1700000);
    console.log('sculpture bytes', bytes);
    global.self = global;
    global.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
    const crowd = await fixture.exports.makeAudience();
    const lite = await fixture.exports.makeAudience(true);
    const camera = new T.PerspectiveCamera(52, 1.78, 0.15, 45000);
    camera.position.set(0, 9.6, 106.7);
    camera.updateMatrixWorld();
    const player = new T.Vector3(0, 8, 103.5);
    crowd.update(player, camera, 0);
    const heads = crowd.group.children.filter((m) => m.material.name.includes('Head'));
    assert.equal(
      heads.reduce((sum, m) => sum + m.count, 0),
      66
    );
    lite.update(player, camera, 0);
    const liteStats = stats(lite.group);
    const liteHeads = lite.group.children.filter((m) => m.material.name.includes('Head'));
    assert.equal(
      liteHeads.reduce((sum, m) => sum + m.count, 0),
      66
    );
    assert(liteStats.tris < 145000);
    console.log('711 lite', liteStats);

    const { tris, meshes } = stats(crowd.group);
    console.log('711 distant', meshes, 'visible batches', tris, 'triangles');
    assert(tris < 240000 && meshes <= 17);
    // Both bodies must actually receive distinct silhouettes, including after culling.
    for (const head of heads.filter((m) => m.count)) {
      const { face, style, portraitId } = head.geometry.attributes;
      assert.deepEqual(new Set(portraitId.array.slice(0, head.count)), new Set([1, 2, 3, 4]));
      assert([...face.array].every(v => Math.abs(v) < 0.08), 'excessive facial displacement');
      const contours = new Set(),
        cuts = new Set();
      for (let i = 0; i < head.count; i++) {
        contours.add(face.getX(i));
        cuts.add(style.getW(i));
      }
      assert.equal(contours.size, 5);
      assert.equal(cuts.size, 4);
    }
    const detailed = heads.filter((m) => m.geometry.index.count / 3 > 3000);
    assert.equal(detailed.length, 2);
    assert(detailed.every((m) => !m.visible));
    for (const m of heads) {
      assert(m.material.map);
      assert.deepEqual(m.material.map.repeat.toArray(), [1, 1]);
      assert.deepEqual(m.material.map.offset.toArray(), [0, 0]);
    }
    assert(fs.statSync('public/models/mona-detail.mo.glb').size < 200000);
    let peak = 0;
    assert(fs.statSync('public/models/mona-crowd-v2.mo.glb').size < 55000);
    const ray = new T.Raycaster();
    function frontBlocked(scene = crowd) {
      const target = new T.Vector3(0, 9.55, 93.17);
      ray.set(camera.position, target.sub(camera.position).normalize());
      ray.far = camera.position.z - 93.17;
      return (
        ray.intersectObjects(
          scene.group.children.filter((m) => m.count && !m.material.transparent),
          false
        ).length > 0
      );
    }
    for (const head of liteHeads) {
      assert(head.geometry.attributes.uv && head.material.map);
      head.geometry.computeBoundingBox();
      assert(head.geometry.boundingBox.max.y > 1.55 && head.geometry.boundingBox.max.y < 1.95);
    }
    assert(frontBlocked(lite), 'lite crowd must still block the painting');
    lite.dispose();
    assert(frontBlocked(), 'no visitor covers the portrait from the back');
    for (let i = 1; i <= 215; i++) {
      player.z = Math.max(96.47, 103.5 - i / 30);
      camera.position.set(0, 9.62, player.z);
      camera.updateMatrixWorld();
      crowd.update(player, camera, i / 30);
      peak = Math.max(peak, stats(crowd.group).tris);
      for (const m of heads) {
        const transform = new T.Matrix4();
        for (let j = 0; j < m.count; j++) {
          m.getMatrixAt(j, transform);
          const point = new T.Vector3().setFromMatrixPosition(transform);
          assert(point.distanceTo(player) > 0.46, 'a head crosses the camera');
        }
      }
    }
    assert(!frontBlocked(), 'portrait still obstructed at the rail');
    camera.rotation.y = Math.PI;
    camera.updateMatrixWorld();
    crowd.update(player, camera, 8);
    const close = stats(crowd.group);
    console.log('711 close', close, 'walk peak', peak);
    assert(detailed.every((m) => m.count > 0));
    assert(peak < 240000);
    assert(close.meshes <= 26 && close.tris < 350000);
    const positions = new Set();
    const transform = new T.Matrix4();
    for (const m of heads) {
      for (let i = 0; i < m.count; i++) {
        m.getMatrixAt(i, transform);
        const key = transform.elements.join(',');
        assert(!positions.has(key), 'duplicate LOD');
        positions.add(key);
      }
    }
    const shadow = crowd.group.children.find((m) => m.material.transparent);
    assert.equal(positions.size, shadow.count);
    crowd.dispose();

    const load = GLTFLoader.prototype.loadAsync;
    GLTFLoader.prototype.loadAsync = function (path) {
      if (path.includes('mona-detail')) return Promise.reject(new Error('offline'));
      return load.call(this, path);
    };
    const before = camera.clone();
    const groups = await fixture.exports.makeAudience(true, true);
    const lobby = new T.Vector3(0, -10, 28);
    camera.position.set(0, -8.4, 28);
    camera.lookAt(0, -5, 42);
    camera.updateMatrixWorld();
    groups.update(lobby, camera, 1);
    const lobbyHeads = () =>
      groups.group.children
        .filter((m) => m.material.name.includes('Head'))
        .reduce((n, m) => n + m.count, 0);
    const people = lobbyHeads();
    assert(people >= 16 && people <= 66, 'lobby crowd size ' + people);
    groups.update(lobby, camera, 1.2, true);
    assert(lobbyHeads() < people && lobbyHeads() > 0, 'adaptive lobby crowd');
    groups.update(new T.Vector3(0, 8, 99), camera, 2);
    assert(!groups.group.visible, 'lobby visitors leaked into 711');
    groups.dispose();
    camera.copy(before);
    camera.updateMatrixWorld();
    const fallback = await fixture.exports.makeAudience();
    fallback.update(player, camera, 8);
    const count = fallback.group.children
      .filter((m) => m.material.name.includes('Head'))
      .reduce((sum, m) => sum + m.count, 0);
    assert.equal(count, positions.size, 'missing visitors when detail fails');
    fallback.dispose();
  } finally {
    GLTFLoader.prototype.loadAsync = stub;
  }
}

(async () => {
  const w = buildWorldBiome(WORLD_DESTINATIONS[0]);
  w.visit(-47, 0, 0);
  console.log('courtyard', stats(w.root), [...urls], size());
  assert(![...urls].some((u) => /artworks|sculptures|parquet/.test(u)));
  console.log(
    'distances',
    Object.fromEntries(Object.entries(paris).map(([k, v]) => [k, Math.round(Math.hypot(...v))]))
  );
  assert.equal(w.root.getObjectByName('arcade fluting'), undefined, 'near carving built at spawn');
  assert(!w.root.getObjectByName('Arcade grates'));
  assert(!w.root.getObjectByName('Denon coffers'));
  assert(!w.root.getObjectByName('Moving treads'));
  const mapStart = performance.now();
  w.visit(-75, 0, 0);
  w.visit(-47, 0, 0);
  await new Promise((r) => setImmediate(r));
  console.log('map load (node ms)', (performance.now() - mapStart).toFixed(1));
  console.log('after map', stats(w.root));
  w.visit(-34, 0, -58);
  const flutes = w.root.getObjectByName('arcade fluting');
  assert(flutes?.isInstancedMesh && flutes.count > 0 && flutes.count <= 8);
  assert(w.root.getObjectByName('Arcade grates')?.visible);
  assert(w.root.getObjectByName('Courtyard pigeons')?.count > 0);
  assert(w.resolveMovement(-30, -56, -30, -60, 0.46, 0).z > -58.48, 'walked through lantern');
  assert(w.resolveMovement(-27.5, -56, -27.5, -60, 0.46, 0).z > -58.48, 'walked through stone globe');
  assert(Math.abs(w.resolveMovement(-31.25, -56, -31.25, -60, 0.46, 0).z + 60) < 1e-5);
  const fullCount = flutes.count;
  w.visit(-34, 0, -58, true);
  assert(flutes.visible && flutes.count < fullCount, 'economy arcade tier');
  w.visit(-47, 0, 0);
  assert(!flutes.visible && flutes.count === 0, 'near carving retained in far view');
  let fails = 0;
  function check(condition, reason) {
    if (!condition) {
      fails++;
      console.log('FAIL', reason);
    }
  }
  for (const [id, p] of Object.entries(stops)) {
    const { x, z, floor } = p,
      y = levels[floor];
    assert.deepEqual(w.resolveMovement(x, z, x, z, 0.46, y), { x, z }, id + ' unsafe landing');
    check(w.getGroundHeight(x, z, y) === y, id + ' unexpected height ' + w.getGroundHeight(x, z, y));
    const point = w.resolveMovement(x, z, x + 0.1, z, 0.46, y);
    check(Math.abs(point.x - x - 0.1) < 0.001, id + ' obstructed');
  }
  function walk(name, route) {
    let [x, z, y] = route[0];
    for (const [nx, nz, h] of route.slice(1)) {
      const n = Math.ceil(Math.hypot(nx - x, nz - z) / 0.13);
      const dx = (nx - x) / n,
        dz = (nz - z) / n;
      for (let i = 0; i < n; i++) {
        const q = w.resolveMovement(x, z, x + dx, z + dz, 0.46, y);
        const newY = w.getGroundHeight(q.x, q.z, y);
        if (Math.abs(newY - y) > 0.3 || Math.hypot(x + dx - q.x, z + dz - q.z) > 0.02) {
          check(false, [name, 'stuck', x, z, y, 'to', nx, nz, newY]);
          return;
        }
        x = q.x;
        z = q.z;
        y = newY;
      }
      if (Math.abs(y - h) > 0.1) {
        check(false, [name, 'height', x, z, y, h]);
        return;
      }
    }
    if (!name.startsWith('visitor')) console.log('ok', name);
  }
  for (const [i, way] of lib.exports.walkways.entries()) {
    walk('route ' + i, way);
    walk('reverse ' + i, [...way].reverse());
  }
  const walkable = (x, z, y, tx, tz, ty) => {
    const end = w.resolveMovement(x, z, tx, tz, 0.46, y);
    return (
      Math.hypot(end.x - tx, end.z - tz) < 0.04 && Math.abs(w.getGroundHeight(tx, tz, ty) - ty) < 0.2
    );
  };
  const allStops = Object.keys(stops).filter(
    (id) => !['carrousel', 'concorde', 'etoile', 'tuileries', 'eiffel', 'bridge'].includes(id)
  );
  function follow(id, start, tag, stride) {
    let [px, pz, py] = start;
    const active = new lib.exports.Guide(id);
    for (let tick = 0; tick < 2500; tick++) {
      const turn = active.update([px, pz, py], walkable);
      if (turn.arrived) return;
      assert(turn.heading != null, 'unreachable ' + tag + ' from ' + [px, pz, py]);
      const step = Math.min(stride, turn.remaining);
      const q = w.resolveMovement(
        px,
        pz,
        px + Math.sin(turn.heading) * step,
        pz + Math.cos(turn.heading) * step,
        0.46,
        py
      );
      px = q.x;
      pz = q.z;
      py = w.getGroundHeight(px, pz, py);
    }
    assert.fail('stalled ' + tag + ' at ' + [px, pz, py]);
  }
  for (const id of allStops) {
    for (const from of allStops) {
      const pt = stops[from],
        start = [pt.x, pt.z, levels[pt.floor]];
      follow(id, start, from + ' to ' + id, from === 'entrance' ? 0.52 : 0.78);
    }
  }
  const spiral = lib.exports.walkways.find(path=>path.some(([x,z])=>x===-12.05 && z===4.6));
  assert(spiral);
  for (const point of spiral.slice(4,-3).filter((_,i)=>i%4===0)){
    follow('entrance',point,'spiral to courtyard',.31);
    follow('welcome',point,'spiral to lobby',.31);
  }
  let samples = 0;
  for (const {
    box: [a, b, c, d],
    floor,
  } of lib.exports.rooms) {
    const y = levels[floor];
    for (let x = a + 1.1; x < b; x += 9.5)
      for (let z = c + 1.1; z < d; z += 8.8) {
        const q = w.resolveMovement(x, z, x, z, 0.46, y);
        if (q.x !== x || q.z !== z || w.getGroundHeight(x, z, y) !== y) continue;
        follow('entrance', [x, z, y], 'return from ' + [x, z, y], 0.54);
        samples++;
      }
  }
  console.log(samples, 'walkable room samples to entrance OK');
  const detour = new lib.exports.Guide('mona');
  assert.equal(detour.update([0, 103.5, 8], walkable).arrived, false);
  assert.equal(detour.update([0, 96.7, 0], walkable).arrived, false);
  assert.equal(detour.update([0, 96.7, 8], walkable).arrived, true);
  assert.equal(detour.update([stops.eiffel.x, stops.eiffel.z, 0], walkable).heading, null);
  assert(detour.update([0, 38, -10], walkable).instruction.includes('上楼'));
  console.log(allStops.length ** 2, 'guide combinations OK');
  const paths = {
    denon: [
      [-47, 0, 0],
      [11, 0, -10],
      [11, 22, -10],
      [0, 22, -10],
      [0, 75, 0],
      [69, 75, 8],
      [70, 69, 8],
      [84, 69, 8],
      [84, 75, 8],
      [93, 75, 8],
      [93, 133, 8],
      [9, 133, 8],
      [9, 99, 8],
      [0, 99, 8],
      [9, 99, 8],
      [9, 88, 8],
      [0, 88, 8],
      [0, 75, 8],
      [-44, 75, 8],
    ],
    sully: [
      [11, 0, -10],
      [139, 0, -5],
      [139, 67, 0],
      [139, 71, 0],
      [276, 71, 0],
      [276, -32, 8],
      [282, -32, 8],
    ],
    crypt: [
      [139, 0, -5],
      [207, 0, -5],
      [207, -1, -5],
      [216.5, -1, -5],
      [216.5, 3, -5],
      [207, 3, -5],
      [207, 0, -5],
    ],
    sculptureHall: [
      [0, 75, 0],
      [-40, 75, 0],
      [-49, 75, 0],
      [-49, 73, 0],
    ],
    richelieu: [
      [0, -10, -10],
      [0, -104, -5],
      [40, -104, 0],
      [40, -91, 0],
      [60, -91, 0],
      [60, -69, 8],
      [0, -69, 19],
      [-35, -74, 19],
    ],
    carrousel: [
      [-47, 0, 0],
      [-248, 1, 0],
    ],
    bridge: [
      [-47, 0, 0],
      [-137, 0, 0],
      [-137, 337, 0],
    ],
    axis: [
      [-248, 1, 0],
      [-454, -19, 0],
      [-487, 5, 0],
      [-558, 5, 0],
      [-630, -36, 0],
      [-868, -57, 0],
      [-888, -17, 0],
      [-988, -17, 0],
      [-1050, -75, 0],
      [-1185, -76, 0],
      [-1254, -94, 0],
      [-3302, -281, 0],
    ],
  };
  for (const [name, route] of Object.entries(paths)) {
    walk(name, route);
    walk(name + ' return', route.slice().reverse());
  }
  const routes = lib.exports.louvreRoutes();
  routes.forEach((route, i) =>
    walk(
      'visitor ' + i,
      route.map((p) => [p.x, p.z, p.y])
    )
  );
  console.log('visitor routes', routes.length);
  // Verify the instanced tree trunk and collision proxy stay aligned.
  const avenue = w.root.getObjectByName('Paris avenue');
  assert(avenue && !avenue.children.length);
  w.visit(-768, 0, -49);
  assert.equal(avenue.children.length, 8);
  const transform = new T.Matrix4();
  avenue.children[0].getMatrixAt(0, transform);
  const trunk = new T.Vector3().setFromMatrixPosition(transform);
  assert(w.resolveMovement(trunk.x - 2, trunk.z, trunk.x + 2, trunk.z, 0.46, 0).x < trunk.x);
  const leaves = avenue.children[1];
  const summerMap = leaves.material.map;
  w.applySeason('winter');
  w.visit(-768, 0, -49);
  assert.notEqual(leaves.material.map, summerMap);
  w.applySeason('summer');
  w.visit(-768, 0, -49);
  assert(leaves.count > 0 && leaves.count < 50);
  const nod = [];
  w.visit(0, -10, 0);
  w.root.updateMatrixWorld(true);
  const rc = new T.Raycaster();
  let errors = [];
  for (const [name, path] of Object.entries(paths)) {
    if (['bridge', 'carrousel', 'axis'].includes(name)) continue;
    let [a, b, h] = path[0];
    for (const [X, Z, H] of path.slice(1)) {
      let count = Math.ceil(Math.hypot(X - a, Z - b) / 0.45);
      const unit = new T.Vector3(X - a, 0, Z - b).normalize();
      for (let j = 1; j <= count; j++) {
        let x = a + ((X - a) * j) / count,
          z = b + ((Z - b) * j) / count;
        let y = w.getGroundHeight(x, z, h);
        w.visit(x, y, z);
        w.root.updateMatrixWorld(true);
        nod.length = 0;
        w.root.traverseVisible((n) => {
          if (n.isMesh && !n.material.transparent) nod.push(n);
        });
        const eye = new T.Vector3(x, y + 1.55, z);
        rc.set(eye, unit);
        rc.far = 0.49;
        let hit = rc.intersectObjects(nod, false)[0];
        if (hit)
          errors.push([
            name,
            x.toFixed(1),
            y.toFixed(1),
            z.toFixed(1),
            'face',
            hit.object.material.color.getHexString(),
          ]);
        rc.set(eye, new T.Vector3(0, -1, 0));
        rc.far = 1.93;
        const floor = rc.intersectObjects(nod, false)[0];
        if (!floor || floor.distance < 1.27)
          errors.push([name, x.toFixed(1), y.toFixed(1), z.toFixed(1), 'ground', floor?.distance]);
        h = y;
      }
      a = X;
      b = Z;
    }
  }
  check(errors.length === 0, ['ray', errors.length, errors.slice(0, 4)]);

  for (const p of Object.values(stops)) {
    w.visit(p.x, levels[p.floor], p.z);
  }
  console.log('all visits', urls.size, size());
  w.visit(0, -10, 29);
  assert(w.root.getObjectByName('Denon coffers')?.parent.visible);
  w.visit(69, 8, 75);
  w.root.updateMatrixWorld(true);
  const landing = [];
  w.root.traverseVisible((m) => {
    if (m.isMesh && !m.material.transparent) landing.push(m);
  });
  const up = new T.Raycaster(new T.Vector3(74, 9.6, 75), new T.Vector3(0, 1, 0));
  assert.equal(up.intersectObjects(landing, false)[0]?.object.name, 'Daru skylight');
  up.ray.origin.x = 69;
  assert.equal(up.intersectObjects(landing, false)[0]?.object.name, 'Daru sail vault');
  assert(landing.some((m) => m.name === 'Rhodian prow'));
  assert(w.resolveMovement(81, 75, 83, 75, 0.46, 8).x < 82, 'walked through Daru wall');
  assert(Math.abs(w.resolveMovement(81, 69, 83, 69, 0.46, 8).x - 83) < 1e-6, 'Daru side passage');
  console.log('Arcade tiers, Daru vault, skylight and side passage OK');
  w.visit(0, 8, 99);
  w.root.updateMatrixWorld(true);
  for (const [z, d, key] of [
    [99, -1, 'mona_lisa'],
    [113, 1, 'wedding_at_cana'],
  ]) {
    const ray = new T.Raycaster(new T.Vector3(0, 9.55, z), new T.Vector3(0, 0, d));
    const nodes = [];
    w.root.traverseVisible((m) => {
      if (m.isMesh) nodes.push(m);
    });
    const hit = ray.intersectObjects(nodes, false).find((h) => !h.object.material.transparent);
    check(hit?.object.material.map?.name.includes(key), [
      key,
      'blocked',
      hit?.point,
      hit?.object.material.map?.name,
    ]);
  }
  w.root.traverse((n) => {
    if (n.isMesh)
      check(n.geometry.attributes.position.array.every(Number.isFinite), 'invalid ' + n.geometry.type);
  });
  assert(Math.abs(Math.hypot(...paris.etoile) - 3314) < 5);
  assert(Math.abs(Math.hypot(...paris.carrousel) - 230) < 3);
  check(w.resolveMovement(-109, 172, -109, 208, 0.46, 0).z < 202, 'walked into river');
  w.dispose();
  urls.clear();
  const ctrl = new OpenWorldController(1.5, WORLD_DESTINATIONS[0], {
    bodyModel: 'female',
    nickname: 'test',
    primaryColor: '#001122',
    accessory: 'none',
  });
  const frame = () => ctrl.update(1 / 60, 1, new Set(), 15.4, false);
  frame();
  console.log('frame 1', stats(ctrl.scene), [...urls], size());
  assert(![...urls].some((u) => /artworks|sculptures|parquet/.test(u)));
  assert(size() < 1350000, 'first scene asset budget');
  assert(![...urls].some(u=>u.includes('sky_day')), 'clear sky requested on an overcast day');
  assert(![...urls].some((u) => /visitor_|mona-crowd|mona-detail/.test(u)));
  timers
    .filter((t) => t.delay === 2800)
    .at(-1)
    .fn();
  frame();
  assert.equal(ctrl.npcCrowd.agents.length, 1);
  // A second tab or player can spawn right under our avatar. Ignore vertical
  // separation during both jumps, then restore the peer as soon as they walk away.
  const [x0, y0, z0] = frame().playerPos;
  const peer = {
    key: 'other:tab',
    name: 'other',
    mode: 'world',
    landmarkId: 'louvre',
    x: x0,
    y: y0,
    z: z0,
    rotY: 0,
    pose: 'idle',
    avatar: ctrl.avatarConfig,
  };
  ctrl.syncPeers([peer]);
  frame();
  const remote = ctrl.peerGroup.children[0];
  assert(!remote.visible && ctrl.playerRig.root.visible);
  for (const fps of [20, 30, 60, 144]) {
    ctrl.requestJump();
    let peak = 0,
      prev = 0;
    for (let i = 1; i <= fps; i++) {
      if (i === 3) ctrl.requestJump();
      if (i === 4) ctrl.upsertSinglePeer({ ...peer, y: y0 + 0.83 });
      if (i === 9) ctrl.syncPeers([peer]);
      const f = ctrl.update(1 / fps, i / fps, new Set(), 15.4, false);
      const h = f.playerPos[1] - y0;
      assert(Math.abs(h - prev) <= 5.01 / fps && h >= 0);
      assert(Math.abs(h + ctrl.playerRig.contactShadow.position.y - 0.014) < 1e-6);
      peak = Math.max(peak, h);
      prev = h;
      assert(!remote.visible && ctrl.playerRig.root.visible);
    }
    assert(peak > 0.82 && peak < 0.84 && prev === 0);
  }
  ctrl.upsertSinglePeer({ ...peer, z: z0 + 1.5 });
  for (let i = 0; i < 12; i++) frame();
  assert(remote.visible && ctrl.peerGroup.children.length === 1);
  const oldRig = ctrl.peerRigs.get(peer.key).rig;
  ctrl.upsertSinglePeer({ ...peer, avatar: { ...peer.avatar, hairCut: 'short', faceShape: 'heart' } });
  assert(oldRig.disposed && !oldRig.root.parent);
  assert.equal(ctrl.peerGroup.children.length, 1);
  ctrl.syncPeers([]);
  assert.equal(ctrl.peerGroup.children.length, 0);
  ctrl.requestJump();
  assert(frame().playerPos[1] > y0);
  ctrl.teleportToCoords(x0, y0, z0, WORLD_DESTINATIONS[0].spawnHeading);
  assert.equal(frame().playerPos[1], y0);
  const view = ctrl.viewpoint;
  ctrl.weather='rain';
  frame();
  const rain = ctrl.shower;
  assert(rain && rain.parent === ctrl.scene);
  assert(rain.visible && rain.geometry.drawRange.count===1800);
  ctrl.economy=true;
  frame();
  assert.equal(rain.geometry.drawRange.count,600);
  ctrl.economy=false;
  ctrl.teleportToCoords(0,-10,29);
  frame();
  assert(!rain.visible,'rain inside Denon');
  ctrl.teleportToCoords(0,8,99,Math.PI);
  ctrl.tripod=2.45;
  frame();
  assert(ctrl.camera.position.y<=9.621 && !ctrl.playerRig.root.visible);
  ctrl.tripod=null;
  ctrl.restoreView(view);
  ctrl.weather='clear';
  frame();
  assert([...urls].some(u=>u.includes('sky_day')));
  ctrl.togglePerspective();
  ctrl.zoomCamera(-1000);
  assert.equal(ctrl.camera.fov,24);
  ctrl.togglePerspective();
  assert.equal(ctrl.camera.fov,52);
  ctrl.restoreView(view);
  ctrl.weather='overcast';
  for(let i=0;i<160;i++) frame();
  assert(!rain.visible);
  console.log('Weather, indoor culling, first-person zoom and 711 tripod limit OK');
  for (const id of allStops) {
    const { x, z, floor, heading } = stops[id];
    const posY = levels[floor];
    const item = { posX: x, posY, posZ: z, landmarkId: 'louvre', id };
    ctrl.teleportToFootprint(item);
    const before = ctrl.viewpoint;
    assert.deepEqual([before.x, before.y, before.z], [x, posY, z], id);
    ctrl.restoreView({ ...before, heading, yaw: heading + Math.PI, pitch: -0.12, first: true });
    assert.equal(ctrl.viewpoint.yaw, heading + Math.PI);
    assert(ctrl.viewpoint.first);
  }
  const stacked = [0, 8].map((posY) => ({
    id: 42 + posY,
    landmarkId: 'louvre',
    posX: 39,
    posY,
    posZ: 75,
  }));
  ctrl.setFootprints(stacked);
  for (const fp of stacked) {
    ctrl.teleportToFootprint(fp);
    assert.equal(frame().nearbyFootprint.id, fp.id);
    assert.deepEqual(
      ctrl.footprintGroup.children.map((m) => m.visible),
      stacked.map((a) => a.id === fp.id)
    );
  }
  ctrl.setFootprints([]);
  ctrl.restoreView(view);
  console.log('jump arc, ground shadow, overlapping peers and teleport reset OK');
  ctrl.togglePerspective();
  frame();
  ctrl.togglePerspective();
  const keys = new Set(['KeyW', 'ShiftLeft']);
  for (let t = 1; t <= 390; t++) ctrl.update(1 / 30, t / 30, keys, 15.4, false);
  const arrival = frame();
  assert.equal(arrival.floorTag, 'B2');
  assert(arrival.playerPos[0] > 7);
  console.log('entrance via W', arrival.playerPos);
  for (const [x, z, dx, dz, start, end, lane] of [
    [-14, 0, 20, 0, 0, -10, 2.24],
    [0, 42, 0, 10, -10, -5, 2.74],
    [0, 60, 0, 10, -5, 0, 2.74],
  ]) {
    const mid = (start + end) / 2;
    ctrl.teleportToCoords(x + dx / 2, mid, z + dz / 2, 0);
    const center = frame().playerPos;
    for (let i = 0; i < 10; i++) frame();
    assert.deepEqual(frame().playerPos, center, 'centre staircase moved the player');
    const rail = w.resolveMovement(
      x + dx / 2,
      z + dz / 2,
      x + dx / 2 + (dz ? lane : 0),
      z + dz / 2 + (dx ? lane : 0),
      0.46,
      mid
    );
    assert(Math.hypot(rail.x - x - dx / 2, rail.z - z - dz / 2) < lane - 1, 'crossed escalator rail');
    for (const sign of [1, -1]) {
      const t = sign > 0 ? 0.1 : 0.9;
      ctrl.teleportToCoords(
        x + dx * t - (dz ? sign * lane : 0),
        start + (end - start) * t,
        z + dz * t + (dx ? sign * lane : 0),
        0
      );
      let prev = frame().playerPos;
      for (let i = 0; i < Math.ceil((((dx || dz) * 0.93) / 0.54) * 30); i++) {
        const next = ctrl.update(1 / 30, i / 30, new Set(), 15.4, false).playerPos;
        assert(Math.abs(next[1] - prev[1]) < 0.05, 'belt discontinuity');
        prev = next;
      }
      assert(
        Math.abs(prev[1] - (sign > 0 ? end : start)) < 0.02,
        'belt failed to deliver passenger: ' + prev
      );
    }
  }
  console.log('All 6 escalator rides, rail collision and stationary centre stairs OK');
  const pickMona = () => {
    ctrl.scene.updateMatrixWorld(true);
    ctrl.camera.updateMatrixWorld();
    const aim = new T.Vector3(0, 9.55, 93.09).project(ctrl.camera);
    return ctrl.pickArtworkAt(aim.x, aim.y);
  };
  for (const touch of [false, true]) {
    const { x, z, heading } = stops.mona;
    ctrl.teleportToCoords(x, 8, z, heading);
    if (touch) ctrl.togglePerspective();
    const entry = frame();
    assert.equal(entry.activeHotspot?.id, 'paris-v2-mona-queue');
    assert(!entry.activeHotspot.artwork);
    assert.notEqual(pickMona()?.id, 'art-mona_lisa', 'direct click must respect the queue');
    let firstView = 0;
    for (let i = 1; i <= 240; i++) {
      const f = touch
        ? ctrl.update(1 / 30, i / 30, new Set(), 15.4, false, { x: 0, y: 1, active: true })
        : ctrl.update(1 / 30, i / 30, keys, 15.4, false);
      if (f.playerPos[2] > 97.06) assert(!f.activeHotspot?.artwork);
      if (!firstView && f.activeHotspot?.artwork?.id === 'art-mona_lisa') firstView = i / 30;
    }
    assert(firstView > 4 && firstView < 8);
    assert(frame().playerPos[2] >= 96.46 && frame().playerPos[2] < 96.6);
    assert(!ctrl.playerRig.root.visible);
    assert.equal(pickMona()?.id, 'art-mona_lisa', 'front row can inspect the painting');
    for (let i = 1; i <= 175; i++) ctrl.update(1 / 30, 8 + i / 30, new Set(['KeyS']), 15.4, false);
    assert(frame().playerPos[2] > 103.4);
    assert.equal(ctrl.playerRig.root.visible, !touch);
    assert(!frame().activeHotspot?.artwork);
    if (touch) ctrl.togglePerspective();
    console.log('711', touch ? 'joystick' : 'W + Shift', firstView.toFixed(2), 'seconds');
  }
  ctrl.teleportToCoords(0, 8, 99, Math.PI);
  for (let t = 1; t <= 90; t++) ctrl.update(1 / 30, t / 30, keys, 15.4, false);
  assert(frame().playerPos[2] >= 96, 'crossed Mona Lisa barrier');
  for (const p of Object.values(stops)) {
    ctrl.teleportToCoords(p.x, levels[p.floor], p.z, p.heading);
    const f = frame();
    const art = f.activeHotspot?.artwork?.sculpture;
    if (p === stops.sphinx) {
      assert.equal(art, 'great_sphinx_tanis');
      const screen = new T.Vector3(211.9, -3.24, 1);
      ctrl.camera.updateMatrixWorld();
      screen.project(ctrl.camera);
      const avatar = new T.Vector3(p.x, levels[p.floor] + 1.6, p.z).project(ctrl.camera);
      assert(Math.abs(screen.x) < 0.28 && Math.abs(screen.x - avatar.x) > 0.16, 'avatar blocks sphinx');
    }
    check(
      f.floorTag === p.floor && ctrl.camera.position.toArray().every(Number.isFinite),
      'camera ' + p.label
    );
  }
  for (const [width, cap] of [
    [1200, 12],
    [390, 9],
  ]) {
    window.innerWidth = width;
    const crowd = ctrl.npcCrowd;
    crowd.rebuildForDestination(WORLD_DESTINATIONS[0], ctrl.builtBiome);
    ctrl.teleportToCoords(0, 8, 99, Math.PI);
    for (let i = 0; i < 20; i++) frame();
    assert.equal(crowd.agents.length, cap);
    const rigs = crowd.agents.map((a) => a.rig);
    ctrl.teleportToCoords(208.45, -5, -0.83, 1.28);
    frame();
    const active = crowd.agents.filter((a) => a.rig.root.visible);
    assert(active.length >= 4 && active.every((a) => a.y === -5));
    assert(crowd.agents.every((a, i) => a.rig === rigs[i]));
    ctrl.teleportToCoords(-768, 0, -49, Math.PI);
    frame();
    assert(!crowd.agents.some((a) => a.rig.root.visible));
  }
  assert.equal([...urls].filter((u) => u.includes('visitor_')).length, 2);
  await lib.exports.prepareOtherWorlds();
  for (const d of WORLD_DESTINATIONS.slice(1)) {
    ctrl.loadDestination(d);
    frame();
  }
  ctrl.loadDestination(WORLD_DESTINATIONS[0]);
  frame();
  ctrl.dispose();
  await checkSculptures();
  const earth = new lib.exports.EarthFlightController(1.5, WORLD_DESTINATIONS[0]);
  const { createWildernessDestination: free, haversineKm } = lib.exports;
  const start = free(0, 0);
  for (const [a, b] of [
    [0, 0.001],
    [0.2, 0.7],
    [33, 88],
    [0, 180],
    [0, 0],
  ]) {
    earth.setPositionToDestination(start);
    let km;
    earth.startAutopilotFlight(free(a, b), (_, d) => (km = d));
    earth.update(0.03, 0.03, new Set(), 12, 'summer');
    earth.skipAutopilotAndArrive();
    assert(Math.abs(km - haversineKm(0, 0, a, b)) < 0.00001, 'arc ' + a + ' ' + b + ' ' + km);
  }
  for (const lat of [-90, 88.5, 90]) {
    earth.setPositionToDestination(free(lat, 25));
    assert(Math.abs(earth.getCurrentLandingDestination().lat - lat) < 1e-6);
    assert(Math.abs(earth.planeNormal.dot(earth.planeForward)) < 1e-8);
    assert(!earth.freePinMesh.visible);
    assert(earth.camera.position.distanceTo(earth.planeGroup.position) < 6);
    for (let i = 0; i < earth.contrailPositions.length; i += 3) {
      assert(
        new T.Vector3().fromArray(earth.contrailPositions, i).distanceTo(earth.planeGroup.position) <
          1e-5
      );
    }
    assert(Number.isFinite(earth.update(0.02, 0.02, new Set(), 12, 'summer').lat));
  }
  const place = WORLD_DESTINATIONS[0];
  earth.setPositionToDestination(free(place.lat + 0.001, place.lng));
  assert(earth.getCurrentLandingDestination().id.startsWith('wild_'));
  assert.equal(earth.travelledKm, 0);
  console.log('flight distance and landing OK');
  assert.equal(fails, 0);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
