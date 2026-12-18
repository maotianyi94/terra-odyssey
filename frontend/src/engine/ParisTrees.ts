import * as T from 'three';
import type { SeasonId } from '../types';
import { paris } from '../data/paris';

type Tree = { x: number; z: number; size: number; spread: number; yaw: number; tone: number };
function random(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

// A small spray of twigs and translucent gaps. Pigment is controlled separately
// by vertex height, individual tree and season. The same atlas serves every LOD.
function spray(bare: boolean) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  const rand = random(799);
  ctx.lineCap = 'round';
  function twig(x: number, y: number, a: number, b: number, weight: number) {
    ctx.lineWidth = weight;
    ctx.strokeStyle = bare ? '#998d7b' : '#745943';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo((x + a) * 0.5 - 4, (y + b) * 0.5 + 6, a, b);
    ctx.stroke();
  }
  twig(126, 253, 132, 18, 3.4);
  for (let i = 0; i < 13; i++) {
    const sign = i % 2 ? 1 : -1;
    const y = 217 - i * 13,
      x = 128 + sign * (72 + rand() * 32) * (i > 9 ? 0.62 : 0.94),
      end = y - 41 - rand() * 27;
    twig(125, y, x, end, 1.9);
    for (let j = 0; j < 6; j++) {
      const t = 0.18 + rand() * 0.82,
        u = 125 + (x - 125) * t,
        v = y + (end - y) * t;
      const a = u + (rand() - 0.45) * 38,
        b = v - 8 - rand() * 20;
      twig(u, v, a, b, 1);
      if (bare) continue;
      for (let k = 0; k < 5; k++) {
        const light = 52 + rand() * 45;
        ctx.save();
        ctx.translate(a + (rand() - 0.5) * 24, b + (rand() - 0.5) * 29);
        ctx.rotate(rand() * Math.PI * 2);
        ctx.scale(0.52 + rand() * 0.6, 0.72 + rand() * 0.4);
        ctx.fillStyle = 'hsl(58, 23%, ' + light + '%)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-7, -3);
        ctx.lineTo(-5, -7);
        ctx.lineTo(-10, -13);
        ctx.lineTo(-3, -12);
        ctx.lineTo(0, -19);
        ctx.lineTo(4, -12);
        ctx.lineTo(9, -14);
        ctx.lineTo(5, -6);
        ctx.lineTo(8, -4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

// Broken plates and fine vertical fissures, tiled around tapered limbs.
function bark() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!,
    rand = random(314);
  ctx.fillStyle = '#caba9d';
  ctx.fillRect(0, 0, 128, 128);
  const tones = ['#726251', '#e2dfcb', '#b3ac97', '#dfc59c', '#947f69'];
  for (let i = 0; i < 680; i++) {
    const x = rand() * 128,
      y = rand() * 128,
      r = i < 170 ? 2 + rand() * 7 : 0.3 + rand();
    ctx.fillStyle = tones[i % tones.length];
    ctx.globalAlpha = 0.3 + rand() * 0.45;
    const a = rand() * 0.3 - 0.15;
    for (const u of [x, x > 64 ? x - 128 : x + 128])
      for (const v of [y, y > 64 ? y - 128 : y + 128]) {
        ctx.beginPath();
        ctx.ellipse(u, v, r, r * 2.4, a, 0, Math.PI * 2);
        ctx.fill();
      }
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return tex;
}

function shade() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const radial = g.createRadialGradient(64, 64, 1, 64, 64, 64);
  radial.addColorStop(0, 'rgba(36,25,16,.75)');
  radial.addColorStop(0.12, 'rgba(32,29,19,.38)');
  radial.addColorStop(0.72, 'rgba(32,25,12,.23)');
  radial.addColorStop(1, 'rgba(39,33,15,0)');
  g.fillStyle = radial;
  g.fillRect(0, 0, 128, 128);
  const rand = random(441);
  for (let i = 0; i < 480; i++) {
    g.beginPath();
    const a = rand() * Math.PI * 2,
      d = rand() ** 0.5 * 54;
    g.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 1 + rand() * 6, 0, Math.PI * 2);
    g.fillStyle = 'rgba(39,34,22,.075)';
    g.fill();
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

class Geometry {
  p: number[] = [];
  n: number[] = [];
  uv: number[] = [];
  color: number[] = [];
  indices: number[] = [];
  vertex(v: T.Vector3, n: T.Vector3, light: number, u = 0, w = 0) {
    this.p.push(v.x, v.y, v.z);
    this.n.push(n.x, n.y, n.z);
    this.color.push(light, light, light);
    this.uv.push(u, w);
  }
  mesh() {
    const g = new T.BufferGeometry();
    for (const [name, arr, size] of [
      ['position', this.p, 3],
      ['normal', this.n, 3],
      ['color', this.color, 3],
      ['uv', this.uv, 2],
    ] as const)
      g.setAttribute(name, new T.Float32BufferAttribute(arr, size));
    g.setIndex(this.indices);
    return g;
  }
}

// Build three shared meshes per layer, never one mesh per tree or branch.
function treeGeometry(lod: number) {
  const wood = new Geometry(),
    leaves = new Geometry();
  const rand = random(371),
    V = T.Vector3;
  function limb(a: T.Vector3, b: T.Vector3, r: number, end: number, count: number) {
    const axis = b.clone().sub(a).normalize();
    const u = new V()
      .crossVectors(axis, Math.abs(axis.x) < 0.9 ? new V(1, 0, 0) : new V(0, 0, 1))
      .normalize();
    const v = new V().crossVectors(axis, u);
    const first = wood.p.length / 3;
    const length = a.distanceTo(b) / Math.max(0.6, Math.PI * 2 * r);
    const seam = 0.55 + 0.55 * rand();
    for (let j = 0; j <= count; j++) {
      const angle = (j * 2 * Math.PI) / count;
      const n = u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v, Math.sin(angle));
      const light = j === 0 || j === count ? seam : 0.55 + 0.55 * rand();
      wood.vertex(a.clone().addScaledVector(n, r), n, light * 0.83, j / count, 0);
      wood.vertex(b.clone().addScaledVector(n, end), n, light, j / count, length);
      if (j === count) break;
      const k = first + j * 2,
        l = k + 2;
      wood.indices.push(k, l, l + 1, k, l + 1, k + 1);
    }
  }
  function fan(tip: T.Vector3, scale: number, yaw: number, tilt: number, roll: number) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(tilt, yaw, roll, 'YXZ'));
    const first = leaves.p.length / 3;
    const shade = 0.66 + rand() * 0.4;
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const pos = new V(x * scale, y * scale, 0).applyQuaternion(q).add(tip);
      const n = pos
        .clone()
        .sub(new V(0, 5.65, 0))
        .normalize();
      n.y = Math.max(0.25, n.y);
      n.normalize();
      leaves.vertex(
        pos,
        n,
        shade * T.MathUtils.clamp((pos.y - 2) / 6, 0.26, 1.3),
        (x + 1) / 2,
        (y + 1) / 2
      );
    }
    leaves.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const fork = new V(0.17, 3.25, 0.09);
  if (!lod) {
    limb(new V(0, -0.08, 0), new V(-0.04, 0.67, 0.04), 0.48, 0.315, 12);
    limb(new V(-0.04, 0.6, 0.04), fork, 0.324, 0.26, 12);
    for (let i = 0; i < 6; i++)
      limb(new V(0, 0.35, 0), new V(0.84 * Math.cos(i), 0.01, 0.84 * Math.sin(i)), 0.19, 0.05, 6);
  } else limb(new V(0, -0.1, 0), fork, 0.39, 0.225, lod === 1 ? 7 : 4);
  limb(fork, new V(-0.12, 7.85, -0.2), 0.26, 0.075, lod === 0 ? 8 : 4);
  if (lod === 2) {
    for (let i = 0; i < 5; i++) fan(new V(0, 7, 0), 5.25, i * 1.23, 0.15, ((i % 2) - 0.5) * 0.38);
  } else {
    // Stagger the forks and branch tips vertically to leave windows through the crown.
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4,
        tall = i > 6;
      const elbow = new V(Math.cos(a) * 1.27, 4.25 + i * 0.24, Math.sin(a) * 1.27);
      const start = fork.clone().lerp(new V(-0.12, 7.85, -0.2), (i * 0.26 - 0.24) / 4.6);
      const reach = tall ? 1.28 : 2.85 + rand() * 0.46;
      const end = new V(Math.cos(a) * reach, 5.75 + 0.32 * i + (tall ? 0.95 : 0), Math.sin(a) * reach);
      limb(start, elbow, 0.167, 0.117, lod ? 4 : 7);
      limb(elbow, end, 0.122, 0.042, lod ? 4 : 6);
      for (let j = 0; j < (lod ? 2 : 5); j++) {
        const angle = a + (j % 2 ? 1 : -1) * (0.54 + j * 0.41);
        const tip = end
          .clone()
          .lerp(elbow, j * 0.136)
          .add(new V(Math.cos(angle) * 1.12, rand() * 1.32 - 0.28, Math.sin(angle) * 1.12));
        if (!lod) limb(end.clone().lerp(elbow, j * 0.15), tip, 0.056, 0.012, 4);
        for (let l = 0; l < (lod ? 2 : 3); l++)
          fan(
            tip,
            lod ? 2.62 : 1.24 + rand() * 0.48,
            angle + l * 1.07,
            rand() * 1.92 - 0.95,
            rand() * 1.8 - 0.9
          );
      }
    }
  }
  return [wood.mesh(), leaves.mesh()];
}

const palette = {
  spring: ['#7bab43', '#c0ce62', '#8cba57', '#91b552'],
  summer: ['#34702f', '#638736', '#5b8236', '#829341'],
  autumn: ['#8b962d', '#cf8528', '#e4b441', '#ad5421'],
  winter: ['#9f8a75', '#967954', '#a69480', '#806b55'],
};

export function buildAvenue(root: T.Group, water: (x: number, z: number) => boolean) {
  const rand = random(152),
    trees: Tree[] = [];
  // Preserve the projected axis and openings around both basins and Concorde.
  const [cx, cz] = paris.concorde;
  const columns = new Map<number, Tree[]>();
  for (let x = -299; x > -3210; x -= 12) {
    if (Math.abs(x - cx) < 155 || Math.abs(x + 690) < 65 || Math.abs(x + 962) < 65) continue;
    const [ax, az] = x > cx ? paris.carrousel : paris.etoile;
    const mid = cz + ((az - cz) * (x - cx)) / (ax - cx);
    for (const off of x > cx ? [-56, -36, 36, 56] : [-30, -17, 17, 30]) {
      const z = mid + off;
      if (water(x, z)) continue;
      const tree = {
        x,
        z,
        size: 0.81 + rand() * 0.38,
        spread: 0.88 + rand() * 0.19,
        yaw: rand() * Math.PI * 2,
        tone: Math.floor(rand() * 4),
      };
      trees.push(tree);
      if (!columns.has(x)) columns.set(x, []);
      columns.get(x)!.push(tree);
    }
  }
  let season: SeasonId = 'autumn';
  const group = new T.Group();
  group.name = 'Paris avenue';
  root.add(group);
  const wood = new T.MeshStandardMaterial({ color: '#b5a38a', vertexColors: true, roughness: 0.96 });
  const foliage = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.9,
    alphaTest: 0.33,
  });
  // Two-sided sprays share the same outward canopy normals.
  foliage.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal *= faceDirection;'
    );
  };
  const contact = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.84 });
  const layers: { wood: T.InstancedMesh; leaves: T.InstancedMesh; shadow?: T.InstancedMesh }[] = [];
  const transform = new T.Object3D();
  let lastX = Infinity,
    lastZ = Infinity;
  function initialize() {
    foliage.map = spray(season === 'winter');
    wood.map = bark();
    contact.map = shade();
    for (let i = 0; i < 3; i++) {
      const [trunk, crown] = treeGeometry(i);
      function create(g: T.BufferGeometry, m: T.Material) {
        const mesh = new T.InstancedMesh(g, m, trees.length);
        mesh.count = 0;
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        group.add(mesh);
        return mesh;
      }
      layers.push({
        wood: create(trunk, wood),
        leaves: create(crown, foliage),
        shadow: i < 2 ? create(new T.PlaneGeometry(11, 11).rotateX(-Math.PI / 2), contact) : undefined,
      });
    }
  }
  const mobile = typeof window !== 'undefined' && window.innerWidth < 820;
  const range = mobile ? 46 : 64;
  const update = (x: number, z: number) => {
    if ((x - lastX) ** 2 + (z - lastZ) ** 2 < 36) return;
    lastX = x;
    lastZ = z;
    if (!layers.length) initialize();
    const colors = palette[season].map((hex) => new T.Color(hex));
    for (const m of group.children) (m as T.InstancedMesh).count = 0;
    for (const t of trees) {
      const d2 = (t.x - x) ** 2 + (t.z - z) ** 2;
      if (d2 > 850 ** 2) continue;
      const { wood, leaves, shadow } = layers[d2 < range ** 2 ? 0 : d2 < 176 ** 2 ? 1 : 2];
      transform.position.set(t.x, 0, t.z);
      transform.rotation.y = t.yaw;
      transform.scale.set(t.size * t.spread, t.size, t.size * t.spread);
      transform.updateMatrix();
      wood.setMatrixAt(wood.count++, transform.matrix);
      leaves.setColorAt(leaves.count, colors[t.tone]);
      leaves.setMatrixAt(leaves.count++, transform.matrix);
      if (shadow) {
        transform.position.y = 0.073;
        transform.updateMatrix();
        shadow.setMatrixAt(shadow.count++, transform.matrix);
      }
    }
    for (const child of group.children) {
      const m = child as T.InstancedMesh;
      m.visible = m.count > 0;
      if (!m.visible) continue;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
    }
  };
  function blocked(x: number, z: number, r: number) {
    const column = columns.get(-299 + 12 * Math.round((x + 299) / 12));
    return !!column?.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < (r + 0.32 * t.size * t.spread) ** 2);
  }
  return {
    update,
    blocked,
    applySeason(next: SeasonId) {
      if (next === season) return;
      if (layers.length && (next === 'winter' || season === 'winter')) {
        foliage.map?.dispose();
        foliage.map = spray(next === 'winter');
      }
      contact.opacity = next === 'winter' ? 0.35 : 0.84;
      foliage.alphaTest = next === 'winter' ? 0.23 : 0.33;
      season = next;
      lastX = Infinity;
    },
  };
}
