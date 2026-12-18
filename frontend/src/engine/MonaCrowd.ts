import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadHumanAsset, getContactShadowTexture } from './AvatarBuilder';
import { cuts, faceShapes, tops, styleValues, styleHead, dressAudience } from './TravelerStyle';
import { applyPortrait, loadPortraits } from './Portrait';
import { area, gatherings, position } from './VisitorGroups';
import { levels } from '../data/paris';

const floor = levels['1F'];
const shirts = [
  '#c7b9a0',
  '#49647b',
  '#773642',
  '#384438',
  '#bb8356',
  '#637c80',
  '#272532',
  '#decfbc',
  '#343f53',
  '#895b47',
  '#5c4358',
  '#506353',
  '#a94a37',
];
const hair = ['#382420', '#894c35', '#bd905d', '#211c1e', '#67564a', '#89827c'];
const skin = ['#fff7f1', '#ded1c3', '#fff4ea', '#c6afa0', '#f0ded2', '#937b71'];
const caps = ['#97392e', '#353d56', '#ccac79', '#333637', '#6a7561'];
const pick = (arr: string[], r: number) => new T.Color(arr[Math.floor(r * arr.length)]);

// Keep a loose, staggered formation rather than a grid or permanent central aisle.
function pack(ambient=false) {
  let seed = 1117;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const people = [];
  for (let row = 0; row < (ambient ? 8 : 6); row++) {
    const count = [11, 12, 11, 12, 11, 9, 12, 12][row];
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * 0.68 + (rand() - 0.5) * 0.15;
      const z = 96.74 + 0.685 * row + (rand() - 0.5) * 0.24 + (row > 3 ? Math.abs(x) * 0.11 : 0);
      const female = rand() < 0.51;
      const index: number = people.length;
      const look = styleValues(
        faceShapes[(index * 3 + row) % faceShapes.length],
        cuts[(index + row * 2) % cuts.length],
        tops[(i * 5 + row * 3) % 7] ?? 'plain'
      );
      const portrait = [1, 3, 2, 4, 1, 2, 3, 1, 4][(index + 3 * row) % 9];
      people.push({
        portrait,
        look,
        stubble: (i + row * 2) % (portrait !== 3 ? 7 : 3) === 0 ? 0 : 1,
        trim: new T.Color(['#ede0c5', '#fcfcff', '#72889a', '#ebba72', '#271e25'][index % 5]),
        x,
        z,
        female,
        scale: (female ? 0.875 : 0.925) + rand() * 0.143,
        wide: 0.97 + rand() * 0.07,
        yaw: Math.atan2(-x, 93 - z) + (rand() - 0.5) * 0.48,
        phase: rand() * 6.28,
        top: pick(shirts, (rand() + i * 0.38) % 1),
        hair: pick(portrait !== 3 ? ['#211d1c', '#342927', '#42332d', '#181619', '#584c42'] : hair, rand()),
        hat: rand() < 0.19 ? pick(caps, rand()) : null,
        bag:
          (i * 7 + row * 3) % 5 === 0
            ? new T.Color(['#395168', '#543b2f', '#30312f', '#995a3b'][row % 4])
            : null,
        shade: new T.Color().setScalar(0.64 + rand() * 0.36),
        skin: new T.Color(skin[(row * 7 + i * 5 + Math.floor(x * x)) % skin.length]),
        glasses: (i + row * 3) % 4 === 1 ? new T.Color(i % 2 ? '#302320' : '#67432b') : null,
        row,
        partner: row > 0 && i < 8 && i % 4 < 2 ? (i % 2 ? 1 : -1) : 0,
        shift: 0,
        close: false,
      });
    }
  }
  return people;
}
// One shared wire frame. Fit it to each baked eye position with the instance transform.
function spectacles() {
  const parts: T.BufferGeometry[] = [new T.BoxGeometry(0.019, 0.003, 0.003).translate(0, 0.004, 0)];
  for (const side of [-1, 1]) {
    const rim = new T.TorusGeometry(0.024, 0.0018, 5, 32);
    rim.scale(1, 0.84, 1).translate(side * 0.032, 0, 0);
    const arm = new T.BoxGeometry(0.003, 0.004, 0.115);
    arm.rotateY(-side * 0.15).translate(side * 0.064, 0.005, -0.056);
    parts.push(rim, arm);
  }
  return mergeGeometries(parts);
}
type Tint = 'skin' | 'glasses' | 'bag' | 'hair' | 'hat' | 'top' | 'shade';

// Only the small posed geometry is unique to 711. Share the visitors' original texture maps.
// The lightweight pose retains every body part, per-visitor colour and UV.
export async function makeAudience(lite = false, ambient = false) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [pose, detail, female, male] = await Promise.all([
    loader.loadAsync(lite ? './models/mona-crowd-lite.mo.glb' : './models/mona-crowd-v2.mo.glb'),
    lite ? null : loader.loadAsync('./models/mona-detail.mo.glb').catch(() => null),
    loadHumanAsset('female', true),
    loadHumanAsset('male', true),
    loadPortraits(),
  ]);
  const maps = new Map<string, T.Texture>();
  for (const [key, asset] of [
    ['female', female],
    ['male', male],
  ] as const)
    asset.scene.traverse((m) => {
      if (!(m instanceof T.Mesh) || !m.material.map) return;
      const id = key + '_' + m.material.name;
      if (maps.has(id)) return;
      // Visitor UVs are quantized with KHR_texture_transform. Both poses use original UVs.
      const texture = (m.material.map as T.Texture).clone();
      texture.offset.set(0, 0);
      texture.repeat.set(1, 1);
      maps.set(id, texture);
    });
  const people = pack(ambient);
  const groups = ambient ? gatherings() : undefined;
  // Leave the light shirts in the gallery. The courtyard and lobby have darker coats.
  if (groups)
    for (const [i, person] of people.entries()) {
      if (i % 5 !== 0) person.top.multiplyScalar(0.46);
    }
  const group = new T.Group();
  group.name = ambient ? 'Courtyard and Denon visitors' : 'Salle des États • audience';
  const batches: { mesh: T.InstancedMesh; female: boolean | null; tint: Tint; close: boolean | null }[] =
    [];
  function add(
    g: T.BufferGeometry,
    mat: T.Material,
    female: boolean | null,
    tint: Tint,
    close: boolean | null = null
  ) {
    // Instance order changes after culling. Write the matching look next to each matrix.
    if (/Head|hair|outfit_top|avaturn_look/.test(mat.name)) {
      const attr = () =>
        new T.InstancedBufferAttribute(new Float32Array(people.length * 4), 4).setUsage(
          T.DynamicDrawUsage
        );
      g.setAttribute('style', attr());
      if (mat.name.includes('Head')) g.setAttribute('face', attr());
      if (mat.name === 'male_AvatarHead')
        g.setAttribute(
          'stubbleAmount',
          new T.InstancedBufferAttribute(new Float32Array(people.length), 1).setUsage(T.DynamicDrawUsage)
        );
    }
    if (/Head|Eye/.test(mat.name)) {
      g.setAttribute('portraitId', new T.InstancedBufferAttribute(new Float32Array(people.length), 1).setUsage(T.DynamicDrawUsage));
    }
    const mesh = new T.InstancedMesh(g, mat, people.length);
    mesh.frustumCulled = false; // culled per visitor below
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.count = 0;
    batches.push({ mesh, female, tint, close });
    group.add(mesh);
  }
  const detailed = new Set<string>();
  detail?.scene.traverse((m) => {
    if (m instanceof T.Mesh) detailed.add(m.material.name);
  });
  for (const lod of [pose, detail]) {
    if (!lod) continue;
    lod.scene.updateMatrixWorld(true);
    lod.scene.traverse((m) => {
      if (!(m instanceof T.Mesh)) return;
      const name: string = m.material.name;
      const g: T.BufferGeometry = m.geometry;
      g.applyMatrix4(m.matrixWorld);
      const mat = m.material as T.MeshStandardMaterial;
      mat.map = maps.get(name) ?? null;
      mat.roughness = 0.86;
      const isSkin = /Head|Body/.test(name);
      if (name.includes('Head') || name.includes('hair')) {
        styleHead(mat, name.startsWith('female'), name.includes('hair'));
      } else if (isSkin) {
        mat.side = T.DoubleSide;
        mat.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <color_fragment>',
            '#include <color_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.24; diffuseColor.rgb *= 0.58;'
          );
        };
      }
      if (name.includes('Eye') && mat.map) {
        mat.customProgramCacheKey = () => name;
        mat.roughness = 0.55;
        mat.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <color_fragment>',
            `#include <color_fragment>
          vec2 eyeUV = vMapUv - vec2(0.5, ${name.includes('Eyeball') ? '0.605' : '0.5'});
          float iris = 1.0 - smoothstep(0.086, 0.118, length(eyeUV));
          diffuseColor.rgb *= mix(vec3(0.54), vec3(0.26,0.28,0.32), iris);
          totalEmissiveRadiance += diffuseColor.rgb * 0.22 + vec3(0.58) * (1.0 - smoothstep(0.007, 0.019, length(eyeUV - vec2(-0.037,-0.039))));`
          );
        };
      }
      if (/Head|Eye/.test(name)) applyPortrait(mat, name.startsWith('female'), name.includes('Eye'));
      const top = /outfit_top|avaturn_look/.test(name);
      if (top) {
        dressAudience(mat, name.startsWith('female'));
        if (name.startsWith('female')) {
          const pos = g.getAttribute('position'),
            col = new Float32Array(pos.count * 3);
          for (let i = 0; i < pos.count; i++)
            col.fill(0.09 + 0.91 * T.MathUtils.smoothstep(pos.getY(i), 0.89, 0.99), 3 * i, 3 * i + 3);
          g.setAttribute('color', new T.BufferAttribute(col, 3));
          mat.vertexColors = true;
        }
      }
      add(
        g,
        mat,
        name.startsWith('female'),
        top ? 'top' : isSkin || name.includes('Eye') ? 'skin' : name.includes('hair') ? 'hair' : 'shade',
        detailed.has(name) ? lod === detail : null
      );
    });
  }
  add(spectacles(), new T.MeshStandardMaterial({ roughness: 0.4, metalness: 0.25 }), null, 'glasses');
  const frameMatrix = new T.Matrix4();
  const frameOffsets = {
    female: new T.Matrix4().makeTranslation(0.004, 1.729, 0.096),
    male: new T.Matrix4().makeTranslation(-0.002, 1.668, 0.157),
  };
  for (const female of [true, false]) {
    const hat = new T.LatheGeometry(
      [
        [0.002, 0],
        [0.103, 0],
        [0.108, 0.004],
        [0.107, 0.027],
        [0.102, 0.03],
        [0.104, 0.033],
        [0.102, 0.052],
        [0.091, 0.074],
        [0.072, 0.095],
        [0.047, 0.109],
        [0.002, 0.119],
      ].map(([r, y]) => new T.Vector2(r, y)),
      24
    );
    hat.scale(female ? 1.07 : 1, 1, 1.22);
    hat.rotateZ(female ? -0.14 : 0.07);
    hat.translate(0, female ? 1.763 : 1.719, female ? -0.004 : 0.042);
    const wool = new T.MeshStandardMaterial({ roughness: 1 });
    wool.onBeforeCompile = (shader) => {
      shader.vertexShader = '#define USE_UV\n' + shader.vertexShader;
      shader.fragmentShader =
        '#define USE_UV\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float rib = vUv.x * 96.0;
          float stitch = 0.5 + 0.5 * cos(rib * 6.283185) * (1.0 - smoothstep(0.18, 0.5, fwidth(rib)));
          diffuseColor.rgb *= 0.82 + 0.18 * stitch;
          totalEmissiveRadiance += diffuseColor.rgb * 0.13;`
        );
    };
    add(hat, wool, female, 'hat');
  }
  const bag = new T.LatheGeometry(
    [
      [0.001, 0],
      [0.14, 0.035],
      [0.17, 0.09],
      [0.17, 0.28],
      [0.15, 0.35],
      [0.1, 0.397],
      [0.001, 0.418],
    ].map(([r, y]) => new T.Vector2(r, y)),
    12
  );
  bag.scale(1, 1, 0.67).translate(0, 1.01, -0.185);
  add(bag, new T.MeshStandardMaterial({ roughness: 1 }), null, 'bag');
  const shadow = new T.PlaneGeometry(0.95, 0.83).rotateX(-Math.PI / 2).translate(0, 0.016, 0);
  add(
    shadow,
    new T.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.73,
    }),
    null,
    'shade'
  );
  const dummy = new T.Object3D();
  let lastTime = -Infinity;
  function update(p: T.Vector3, camera: T.PerspectiveCamera, time: number, economy = false) {
    const zone = groups && area(p);
    const places = zone && groups?.[zone];
    if (groups) {
      const entering = !group.visible;
      group.visible = !!places;
      if (!places || (!entering && Math.abs(time - lastTime) < (economy ? 0.075 : 0.035))) return;
    }
    const e = camera.matrixWorld.elements,
      c = camera.position;
    const dt = Math.min(0.1, Math.abs(time - lastTime));
    lastTime = time;
    for (const { mesh } of batches) mesh.count = 0;
    for (let i = 0; i < people.length; i++) {
      const person = people[i];
      const { phase, wide, scale } = person;
      const visitor = places && places[i] && position(places[i], time, p);
      if (groups && (!visitor || (economy && i % 2 === 1 && !visitor.ride))) continue;
      const { x, z } = visitor ?? person;
      if (visitor && (x - p.x) ** 2 + (z - p.z) ** 2 > (economy ? 45 : 78) ** 2) continue;
      const dx = x - p.x,
        dz = z - p.z;
      // The nearest shoulders yield first, neighbours take a smaller step.
      const room=visitor && !visitor.ride && Math.abs(p.y-visitor.y)<1.6;
      const yieldAmount=room ? 1-T.MathUtils.smoothstep(Math.abs(dx),.15,1.2) : 0;
      const space = visitor ? 0 : 0.65 * (1 - T.MathUtils.smoothstep(Math.abs(dz), 0.14, 0.91));
      const shift = (dx < 0 ? -1 : 1) * space * Math.max(0, 1 - Math.abs(dx) / 2.55);
      person.shift = T.MathUtils.damp(person.shift, shift, 18, dt);
      const step = visitor?.queue===undefined?0:
        .26*T.MathUtils.smoothstep(Math.sin(time*.66-visitor.queue*.32),-.72,.68);
      const px = x + step + person.shift + 0.023 * Math.sin(time * 1.31 + phase);
      // A small gap opening at the front propagates down the queue.
      const waiting = time * 0.93 - person.row * 0.61;
      const advance = visitor
        ? 0
        : 0.115 * T.MathUtils.smoothstep(Math.sin(waiting + phase * 0.15), -0.6, 0.65);
      let pz = z + 0.025 * Math.sin(time * 0.87 + phase) - advance;

      if(room && yieldAmount>0){
        pz+=(dz<0?-1:1)*yieldAmount*Math.max(0,.86-Math.abs(dz));
      }

      // When crossing a row sideways, step around the eye point, never through it.
      const clearance = 0.48 ** 2 - (px - p.x) ** 2;
      if (visitor && (px - p.x) ** 2 + (pz - p.z) ** 2 < 0.72 ** 2) continue;
      if (clearance > 0 && (pz - p.z) ** 2 < clearance) {
        const back = pz >= p.z || p.z < 97;
        pz = p.z + (back ? 1 : -1) * Math.sqrt(clearance);
      }
      const vx = px - c.x,
        vz = pz - c.z;
      const depth = -(vx * e[8] + vz * e[10]);
      if (
        depth < -0.4 ||
        Math.abs(vx * e[0] + vz * e[2]) > Math.max(0, depth) / camera.projectionMatrix.elements[0] + 0.53
      )
        continue;
      if (visitor && vx * vx + vz * vz < 0.72 ** 2) continue;
      dummy.position.set(px, visitor?.y ?? floor, pz);
      dummy.rotation.z = 0.022 * Math.sin(phase + time * 0.59);
      dummy.rotation.y =
        (visitor?.yaw ?? person.yaw) + 0.06 * Math.sin(time * 0.57 + phase) + person.shift * 0.57;
      if (visitor && !visitor.ride) {
        const listen=T.MathUtils.smoothstep(Math.sin(phase+time*.88),.05,.84);
        dummy.rotation.y+=(i%2?1:-1)*listen*(visitor.queue===undefined?.32:.61);
        dummy.rotation.z+=.024*Math.cos(time*1.54+phase)*listen;
      }
      if (!visitor && person.partner)
        dummy.rotation.y +=
          person.partner * 0.69 * T.MathUtils.smoothstep(Math.sin(waiting), 0.42, 0.95);
      dummy.scale.set(scale * wide, scale, scale);
      dummy.updateMatrix();
      // Hysteresis prevents switching back and forth as visitors sway.
      // From behind we only need the silhouette and hair, so switch later.
      const facing = vx * Math.sin(dummy.rotation.y) + vz * Math.cos(dummy.rotation.y) < 0;
      const radius = (facing ? 2.6 : 1.85) + (person.close ? 0.25 : 0);
      person.close = vx * vx + vz * vz < radius * radius;
      for (const { mesh, tint, female, close } of batches) {
        if (close !== null && close !== person.close) continue;
        if (female !== null && female !== person.female) continue;
        if (visitor && tint === 'glasses') continue;
        const color = person[tint];
        if (!color) continue;
        const { style, face, stubbleAmount, portraitId } = mesh.geometry.attributes;
        if (portraitId) portraitId.setX(mesh.count, person.portrait);
        if (style) {
          const cloth = tint === 'top';
          const dye = cloth ? person.trim : person.hair;
          style.setXYZW(
            mesh.count,
            dye.r,
            dye.g,
            dye.b,
            cloth ? person.look.top : person.hat ? 0 : person.look.cut
          );
          if (stubbleAmount) stubbleAmount.setX(mesh.count, person.stubble);
          if (face) face.array.set(person.look.face, mesh.count * 4);
        }
        mesh.setColorAt(mesh.count, color);
        const matrix =
          tint === 'glasses'
            ? frameMatrix.multiplyMatrices(
                dummy.matrix,
                person.female ? frameOffsets.female : frameOffsets.male
              )
            : dummy.matrix;
        mesh.setMatrixAt(mesh.count++, matrix);
      }
    }
    for (const { mesh } of batches) {
      mesh.visible = !!mesh.count;
      if (mesh.visible) {
        const { style, face, stubbleAmount, portraitId } = mesh.geometry.attributes;
        if (portraitId) portraitId.needsUpdate = true;
        if (style) style.needsUpdate = true;
        if (face) face.needsUpdate = true;
        if (stubbleAmount) stubbleAmount.needsUpdate = true;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor!.needsUpdate = true;
      }
    }
  }
  function dispose() {
    group.removeFromParent();
    for (const map of maps.values()) map.dispose();
    for (const { mesh } of batches) {
      mesh.dispose();
      mesh.geometry.dispose();
      (mesh.material as T.Material).dispose();
    }
  }
  return { group, update, dispose };
}
