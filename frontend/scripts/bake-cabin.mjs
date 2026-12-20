// Offline only. Run from frontend, with NODE_PATH pointing at the existing glTF tools
// (@gltf-transform/core and extensions 4.x, meshoptimizer, sharp). No change to the live rigs.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
const require = createRequire(import.meta.url);
const { Document, NodeIO } = require('@gltf-transform/core');
const { EXTMeshoptCompression, KHRMeshQuantization } = require('@gltf-transform/extensions');
const { MeshoptEncoder, MeshoptSimplifier } = require('meshoptimizer');
const sharp = require('sharp');
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
const doc = new Document(),
  buffer = doc.createBuffer(),
  scene = doc.createScene();
const texture = doc.createTexture('Cabin').setMimeType('image/jpeg');
const material = doc
  .createMaterial('Cloth')
  .setBaseColorTexture(texture)
  .setMetallicFactor(0)
  .setRoughnessFactor(0.86);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const source = {},
  tiles = [];
const layout = {
  male: [[512, 0, 128], [0, 0, 256], [512, 128, 128], null, null, [0, 256, 256]],
  female: [[640, 0, 128], [640, 128, 64], [256, 0, 256], [704, 128, 64], null, [256, 256, 256]],
};
for (const sex of ['male', 'female']) {
  const bytes = readFileSync('public/models/visitor_' + sex + '.mo.glb');
  source[sex] = bytes;
  const len = bytes.readUInt32LE(12),
    gltf = JSON.parse(bytes.subarray(20, 20 + len));
  for (const [i, tile] of layout[sex].entries()) {
    if (!tile) continue;
    const [left, top, w] = tile,
      view = gltf.bufferViews[gltf.images[i].bufferView];
    const start = 28 + len + view.byteOffset;
    let img = sharp(bytes.subarray(start, start + view.byteLength)).resize(w - 4, w - 4, { fit: 'fill' });
    // Keep fabric shading, allow per-seat wardrobe colours without tinting faces.
    if (top >= 256) img = img.modulate({ saturation: 0 }).linear(0.75, 104);
    tiles.push({
      left,
      top,
      input: await img.extend({ top: 2, left: 2, right: 2, bottom: 2, extendWith: 'copy' }).png().toBuffer(),
    });
  }
}
texture.setImage(
  await sharp({ create: { width: 768, height: 512, channels: 3, background: '#606060' } })
    .composite(tiles)
    .jpeg({ quality: 86 })
    .toBuffer()
);
const vec = () => new T.Vector3(),
  position = (b) => b.getWorldPosition(vec());
function pose(root, driver, sex) {
  const bone = (n) => root.getObjectByName(n),
    origin = position(bone('Hips'));
  const aim = (a, end, direction) => {
    const rot = new T.Quaternion().setFromUnitVectors(
      position(end).sub(position(a)).normalize(),
      direction.normalize()
    );
    const parent = a.parent.getWorldQuaternion(new T.Quaternion());
    a.quaternion.premultiply(parent.clone().invert().multiply(rot).multiply(parent));
    a.updateMatrixWorld(true);
  };
  for (const [side, d] of [
    ['Left', 1],
    ['Right', -1],
  ]) {
    aim(bone(side + 'UpLeg'), bone(side + 'Leg'), new T.Vector3(0.09 * d, -0.09, 1));
    aim(bone(side + 'Leg'), bone(side + 'Foot'), new T.Vector3(0.02 * d, -1, 0.18));
    const arm = bone(side + 'Arm'),
      elbow = bone(side + 'ForeArm'),
      hand = bone(side + 'Hand');
    const shoulder = position(arm);
    const target = origin
      .clone()
      .add(driver ? new T.Vector3(0.16 * d, 0.388, 0.326) : new T.Vector3(0.109 * d, 0.123, 0.213));
    // Solve the elbow on the two-link circle, keeping the palms at the wheel / lap.
    const upper = shoulder.distanceTo(position(elbow)),
      lower = position(elbow).distanceTo(position(hand));
    const axis = target.clone().sub(shoulder),
      dist = axis.length();
    axis.normalize();
    const pole = new T.Vector3(0.32 * d, -1, -0.53);
    pole.addScaledVector(axis, -axis.dot(pole)).normalize();
    const along = (upper * upper - lower * lower + dist * dist) / (2 * dist);
    aim(
      arm,
      elbow,
      axis.multiplyScalar(along).addScaledVector(pole, Math.sqrt(Math.max(0, upper * upper - along * along)))
    );
    aim(elbow, hand, target.sub(position(elbow)));
  }
  if (!driver) bone('Head').rotateY(sex === 'male' ? -0.22 : 0.22);
  root.updateMatrixWorld(true);
  return origin;
}
for (const role of ['Driver', 'Woman', 'Man']) {
  const driver = role === 'Driver',
    sex = role === 'Woman' ? 'female' : 'male';
  const gltf = await loader.parseAsync(Uint8Array.from(source[sex]).buffer, '');
  const mixer = new T.AnimationMixer(gltf.scene);
  mixer.clipAction(gltf.animations.find((a) => a.name === 'idle')).play();
  mixer.setTime(0.5);
  gltf.scene.updateMatrixWorld(true);
  const origin = pose(gltf.scene, driver, sex);
  const pos = [],
    norm = [],
    uv = [],
    indices = [];
  gltf.scene.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return;
    const name = mesh.material.name;
    const index =
      sex === 'male'
        ? { AvatarBody: 0, AvatarHead: 1, AvatarLeftEyeball: 2, outfit_top: 5 }[name]
        : { Body: 0, Eyes: 1, Head: 2, avaturn_hair_0_material: 3, avaturn_look_0_material: 5 }[name];
    if (index === undefined) return;
    const [left, top, w] = layout[sex][index],
      attr = mesh.geometry.attributes;
    const positions = [],
      directions = [],
      coords = [];
    const map = mesh.material.map;
    map.updateMatrix();
    for (let i = 0; i < attr.position.count; i++) {
      const v = mesh.getVertexPosition(i, vec()).applyMatrix4(mesh.matrixWorld).sub(origin);
      const n = vec().fromBufferAttribute(attr.normal, i),
        p = vec().fromBufferAttribute(attr.position, i);
      mesh
        .applyBoneTransform(i, n.add(p))
        .sub(mesh.applyBoneTransform(i, p))
        .transformDirection(mesh.matrixWorld);
      const t = map.transformUv(new T.Vector2().fromBufferAttribute(attr.uv, i));
      positions.push(...v.toArray());
      directions.push(...n.toArray());
      coords.push((left + 2 + t.x * (w - 4)) / 768, (top + 2 + t.y * (w - 4)) / 512);
    }
    // Closed vehicle shells fully hide the legs. Never render inaccessible below-seat faces.
    const ids = mesh.geometry.index.array,
      keep = [];
    for (let i = 0; i < ids.length; i += 3) {
      const a = ids[i],
        b = ids[i + 1],
        c = ids[i + 2];
      if (Math.max(positions[a * 3 + 1], positions[b * 3 + 1], positions[c * 3 + 1]) > 0) keep.push(a, b, c);
    }
    if (!keep.length) return;
    const budget = /head/i.test(name)
      ? driver
        ? 1250
        : 820
      : /eye/i.test(name)
        ? 92
        : /hair/i.test(name)
          ? 350
          : driver
            ? 900
            : 560;
    const [reduced] = MeshoptSimplifier.simplify(
      new Uint32Array(keep),
      new Float32Array(positions),
      3,
      Math.min(keep.length, budget * 3),
      0.02
    );
    const remap = new Map();
    for (const id of reduced) {
      if (!remap.has(id)) {
        remap.set(id, pos.length / 3);
        for (let j = 0; j < 3; j++) {
          pos.push(Math.round(positions[3 * id + j] * 32767));
          norm.push(Math.round(directions[3 * id + j] * 127));
        }
        uv.push(Math.round(coords[2 * id] * 65535), Math.round(coords[2 * id + 1] * 65535));
      }
      indices.push(remap.get(id));
    }
  });
  const acc = (type, arr) =>
    doc
      .createAccessor()
      .setType(type)
      .setArray(arr)
      .setBuffer(buffer)
      .setNormalized(type !== 'SCALAR');
  const prim = doc
    .createPrimitive()
    .setMaterial(material)
    .setIndices(acc('SCALAR', new Uint16Array(indices)))
    .setAttribute('POSITION', acc('VEC3', new Int16Array(pos)))
    .setAttribute('NORMAL', acc('VEC3', new Int8Array(norm)))
    .setAttribute('TEXCOORD_0', acc('VEC2', new Uint16Array(uv)));
  scene.addChild(doc.createNode(role).setMesh(doc.createMesh(role).addPrimitive(prim)));
  console.log(role, indices.length / 3, 'triangles');
}
doc.createExtension(KHRMeshQuantization).setRequired(true);
doc
  .createExtension(EXTMeshoptCompression)
  .setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const bytes = await io.writeBinary(doc);
writeFileSync('public/models/cabin-v1.glb', bytes);
console.log(bytes.length, 'bytes');
