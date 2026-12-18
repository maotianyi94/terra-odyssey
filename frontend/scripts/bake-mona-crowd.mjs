// Run in frontend with gltfpack 0.23 on PATH.
// Bake each LOD directly from the original pose. Repeated decimation breaks eyelids and lips.
import * as T from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
const scene = new T.Scene();
const eyeMaterial = new T.MeshStandardMaterial();
eyeMaterial.name = 'male_AvatarLeftEyeball';
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
for (const sex of ['female', 'male']) {
  const bytes = readFileSync('public/models/human_' + sex + '.glb');
  const gltf = await loader.parseAsync(Uint8Array.from(bytes).buffer, '');
  const mixer = new T.AnimationMixer(gltf.scene);
  mixer.clipAction(gltf.animations.find((a) => a.name === 'idle')).play();
  mixer.setTime(sex === 'female' ? 0.63 : 1.55);
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((m) => {
    if (!m.isMesh || /eyelash|eyeao|teeth|tongue|hair_1/i.test(m.material.name)) return;
    const geo = new T.BufferGeometry();
    const n = new T.Vector3(),
      base = new T.Vector3();
    const v = new T.Vector3(),
      normal = [],
      pos = [],
      uv = [];
    const src = m.geometry.attributes;
    for (let i = 0; i < src.position.count; i++) {
      m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld);
      pos.push(v.x, v.y, v.z);
      // Skin normals as directions. Keep the artist's smoothing across UV seams.
      n.fromBufferAttribute(src.normal, i);
      base.fromBufferAttribute(src.position, i);
      m.applyBoneTransform(i, n.add(base)).sub(m.applyBoneTransform(i, base));
      n.transformDirection(m.matrixWorld);
      normal.push(n.x, n.y, n.z);
      uv.push(src.uv.getX(i), src.uv.getY(i));
    }
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(m.geometry.index);
    geo.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
    // The male eyes use a second, recessed iris UV island for refraction.
    // Project the iris onto the visible surface for the opaque crowd material.
    if (m.material.name.includes('Eyeball')) {
      geo.computeBoundingBox();
      const center = geo.boundingBox.getCenter(new T.Vector3());
      for (let i = 0; i < pos.length; i += 3) {
        v.fromArray(pos, i).sub(center);
        geo.attributes.uv.setXY(i / 3, 0.5 + 16 * v.x, 0.605 - 16 * v.y);
      }
    }
    const mat = m.material.name.includes('Eyeball') ? eyeMaterial : new T.MeshStandardMaterial();
    if (mat !== eyeMaterial) mat.name = sex + '_' + m.material.name;
    scene.add(new T.Mesh(geo, mat));
  });
}
const tmp = mkdtempSync(join(tmpdir(), 'mona-pose-'));
try {
  const path = join(tmp, 'idle.glb');

  for (const [file, options] of [
    ['mona-crowd-v2', ['-si', '0.08', '-sa']],
    ['mona-detail', ['-si', '0.34', '-se', '0.0018', '-slb']],
  ]) {
    // Shoes and jeans already have sufficient detail in the shared mesh.
    for (const mesh of scene.children)
      mesh.visible = file === 'mona-crowd-v2' || !/shoes|bottom/.test(mesh.material.name);
    writeFileSync(path, new Uint8Array(await new GLTFExporter().parseAsync(scene, { binary: true })));
    execFileSync('gltfpack', [
      '-i',
      path,
      '-o',
      'public/models/' + file + '.mo.glb',
      '-cc',
      '-km',
      '-kv',
      '-vpf',
      '-vtf',
      '-sv',
      ...options,
    ]);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
