import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { AnimationMixer, Box3, Vector3 } from 'three';
// No canvas in Node. Decode actual mesh and animation buffers, omit JPEG decoding.
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
for (const sex of ['female', 'male']) {
  const models = [];
  for (const suffix of ['', '.mo']) {
    const bytes = readFileSync('public/models/human_' + sex + suffix + '.glb');
    const { scene, animations } = await loader.parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      ''
    );
    const mixer = new AnimationMixer(scene);
    const bones = [],
      meshes = [],
      materials = [];
    scene.traverse((m) => {
      if (m.isBone) bones.push(m.name);
      if (m.isMesh) {
        meshes.push(m.name);
        materials.push(m.material.name);
      }
    });
    const sizes = [];
    for (const clip of animations) {
      mixer.stopAllAction();
      mixer.clipAction(clip).play();
      mixer.update(0.37);
      scene.updateMatrixWorld(true);
      sizes.push(new Box3().setFromObject(scene, true).getSize(new Vector3()));
    }
    models.push({
      bones: bones.sort(),
      meshes: meshes.sort(),
      materials: materials.sort(),
      names: animations.map((c) => c.name),
      sizes,
    });
    console.log(
      sex,
      suffix,
      bytes.length,
      bones.length,
      meshes.length,
      animations.map((c) => c.name).join(','),
      sizes[0].toArray()
    );
  }
  for (const key of ['bones', 'meshes', 'names', 'materials'])
    assert.deepEqual(models[0][key], models[1][key]);
  for (const [i, s] of models[0].sizes.entries()) assert(s.distanceTo(models[1].sizes[i]) < 0.03);
}
for (const sex of ['female', 'male']) {
  const bytes = readFileSync('public/models/visitor_' + sex + '.mo.glb');
  assert(bytes.length < 330000);
  const { scene, animations } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '');
  assert.deepEqual(animations.map((c) => c.name).sort(), ['agree', 'idle', 'walk']);
  let triangles = 0;
  scene.traverse((m) => {
    if (m.isMesh) triangles += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3;
  });
  assert(triangles > 0 && triangles < 9000);
  const mixer = new AnimationMixer(scene);
  for (const c of animations) {
    mixer.stopAllAction();
    mixer.clipAction(c).play();
    mixer.update(0.32);
    scene.updateMatrixWorld(true);
    const h = new Box3().setFromObject(scene, true).getSize(new Vector3()).y;
    assert(h > 1.4 && h < 2.1);
  }
  console.log('visitor', sex, bytes.length, 'bytes', triangles, 'triangles');
}
