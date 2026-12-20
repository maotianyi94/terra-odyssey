import * as T from 'three';
import type { SeasonId } from '../types';
import { paris } from '../data/paris';
import { seineBankTreeSpots } from './ParisSeine';

type Tree = { x: number; z: number; size: number; spread: number; yaw: number; tone: number; grate?: boolean };
function random(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

// High-resolution 512×512 Parisian London-Plane & Chestnut leaf-spray atlas with veins,
// shaded depth layers, and delicate spring blossoms when in spring.
function spray(season: SeasonId) {
  const bare = season === 'winter';
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = random(799);
  ctx.lineCap = 'round';
  function twig(x: number, y: number, a: number, b: number, weight: number) {
    ctx.lineWidth = weight;
    ctx.strokeStyle = bare ? '#8d806e' : '#654b37';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo((x + a) * 0.5 - 8, (y + b) * 0.5 + 12, a, b);
    ctx.stroke();
  }
  twig(252, 504, 264, 34, 6.5);
  for (let i = 0; i < 15; i++) {
    const sign = i % 2 ? 1 : -1;
    const y = 446 - i * 26,
      x = 256 + sign * (138 + rand() * 68) * (i > 10 ? 0.6 : 0.96),
      end = y - 78 - rand() * 54;
    twig(252, y, x, end, 3.6);
    for (let j = 0; j < 7; j++) {
      const t = 0.16 + rand() * 0.84,
        u = 252 + (x - 252) * t,
        v = y + (end - y) * t;
      const a = u + (rand() - 0.45) * 76,
        b = v - 16 - rand() * 42;
      twig(u, v, a, b, 1.8);
      if (bare) {
        // Subtle winter frost buds on bare Parisian twigs
        if (rand() < 0.25) {
          ctx.fillStyle = 'rgba(218, 228, 236, 0.55)';
          ctx.beginPath();
          ctx.arc(a, b, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        continue;
      }
      for (let k = 0; k < 6; k++) {
        const light = 46 + rand() * 50;
        const sat = 20 + rand() * 14;
        ctx.save();
        ctx.translate(a + (rand() - 0.5) * 48, b + (rand() - 0.5) * 56);
        ctx.rotate(rand() * Math.PI * 2);
        const sc = 0.92 + rand() * 0.95;
        ctx.scale(sc * (0.78 + rand() * 0.35), sc * (0.9 + rand() * 0.3));
        // Multi-lobed London-Plane leaf silhouette
        ctx.fillStyle = `hsl(58, ${sat}%, ${light}%)`;
        ctx.beginPath();
        ctx.moveTo(0, 2);
        ctx.lineTo(-14, -5);
        ctx.lineTo(-10, -13);
        ctx.lineTo(-21, -25);
        ctx.lineTo(-7, -23);
        ctx.lineTo(0, -37);
        ctx.lineTo(7, -23);
        ctx.lineTo(20, -26);
        ctx.lineTo(10, -12);
        ctx.lineTo(15, -6);
        ctx.closePath();
        ctx.fill();
        // Crisp darker leaf veins for botanical depth up close
        ctx.strokeStyle = 'rgba(35, 32, 18, 0.24)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(0, -31);
        ctx.moveTo(0, -9); ctx.lineTo(-14, -20);
        ctx.moveTo(0, -9); ctx.lineTo(14, -20);
        ctx.stroke();
        ctx.restore();
      }
      // Delicate cream-pink Parisian horse-chestnut blossom spikes in spring!
      if (season === 'spring' && rand() < 0.22) {
        ctx.fillStyle = rand() < 0.5 ? 'rgba(255, 244, 248, 0.92)' : 'rgba(255, 218, 232, 0.88)';
        for (let bIdx = 0; bIdx < 4; bIdx++) {
          ctx.beginPath();
          ctx.arc(a + (rand() - 0.5) * 14, b - bIdx * 7, 5 + rand() * 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Mottled London-Plane (Platane) peeling bark plates & vertical fissures (256×256)
function bark() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!,
    rand = random(314);
  ctx.fillStyle = '#bfb299';
  ctx.fillRect(0, 0, 256, 256);
  // Characteristic Paris plane-tree mottled olive/cream/umber bark patches
  const tones = ['#6a5c4c', '#ded9c4', '#9e9b84', '#c9b48f', '#85735d', '#544638'];
  for (let i = 0; i < 1100; i++) {
    const x = rand() * 256,
      y = rand() * 256,
      r = i < 240 ? 4 + rand() * 14 : 0.8 + rand() * 2.2;
    ctx.fillStyle = tones[i % tones.length];
    ctx.globalAlpha = 0.28 + rand() * 0.48;
    const a = rand() * 0.35 - 0.17;
    for (const u of [x, x > 128 ? x - 256 : x + 256])
      for (const v of [y, y > 128 ? y - 256 : y + 256]) {
        ctx.beginPath();
        ctx.ellipse(u, v, r, r * 2.5, a, 0, Math.PI * 2);
        ctx.fill();
      }
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return tex;
}

// Parisian cast-iron sidewalk tree grille texture (circular wrought-iron grate)
function treeGrateTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 128, 128);
  g.strokeStyle = '#242b27';
  g.fillStyle = '#332920';
  g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.fill();
  g.lineWidth = 6;
  g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 4;
  g.beginPath(); g.arc(64, 64, 38, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(64, 64, 20, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.beginPath();
    g.moveTo(64 + Math.cos(a) * 18, 64 + Math.sin(a) * 18);
    g.lineTo(64 + Math.cos(a) * 58, 64 + Math.sin(a) * 58);
    g.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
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
    const branchCount = lod ? 10 : 13;
    for (let i = 0; i < branchCount; i++) {
      const a = i * 2.399,
        tall = i > 8;
      const elbow = new V(Math.cos(a) * 1.32, 4.15 + i * 0.21, Math.sin(a) * 1.32);
      const start = fork.clone().lerp(new V(-0.12, 7.95, -0.2), (i * 0.22 - 0.2) / 4.6);
      const reach = tall ? 1.45 : 3.05 + rand() * 0.5;
      const end = new V(Math.cos(a) * reach, 5.65 + 0.28 * i + (tall ? 1.05 : 0), Math.sin(a) * reach);
      limb(start, elbow, 0.167, 0.117, lod ? 4 : 7);
      limb(elbow, end, 0.122, 0.042, lod ? 4 : 6);
      for (let j = 0; j < (lod ? 2 : 5); j++) {
        const angle = a + (j % 2 ? 1 : -1) * (0.54 + j * 0.41);
        const tip = end
          .clone()
          .lerp(elbow, j * 0.136)
          .add(new V(Math.cos(angle) * 1.18, rand() * 1.38 - 0.28, Math.sin(angle) * 1.18));
        if (!lod) limb(end.clone().lerp(elbow, j * 0.15), tip, 0.056, 0.012, 4);
        for (let l = 0; l < (lod ? 2 : 3); l++)
          fan(
            tip,
            lod ? 2.75 : 1.38 + rand() * 0.52,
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
  for (let x = -299; x > -3210; x -= x > cx ? 12 : 9) {
    if (Math.abs(x - cx) < 155 || Math.abs(x + 690) < 65 || Math.abs(x + 962) < 65) continue;
    const [ax, az] = x > cx ? paris.carrousel : paris.etoile;
    const mid = cz + ((az - cz) * (x - cx)) / (ax - cx);
    for (const off of x > cx ? [-56, -36, 36, 56] : [-30, -17, 17, 30]) {
      const z = mid + off;
      if (water(x, z)) continue;
      // Champs-Élysées: tall, clipped « rideau » rows (taller, narrower, tighter spacing).
      const champs = x < cx;
      const tree: Tree = {
        x,
        z,
        size: champs ? 1.22 + rand() * 0.16 : 0.81 + rand() * 0.38,
        spread: champs ? 0.64 + rand() * 0.08 : 0.88 + rand() * 0.19,
        yaw: rand() * Math.PI * 2,
        tone: Math.floor(rand() * 4),
        grate: champs,
      };
      trees.push(tree);
      // Collision buckets 3 m wide along x (row spacing differs between avenues).
      const bucket = Math.floor(x / 3);
      if (!columns.has(bucket)) columns.set(bucket, []);
      columns.get(bucket)!.push(tree);
    }
  }
  // Lush Parisian plane trees (Platanes des quais) lining both Seine riverbanks from Pont des Arts to Pont d'Iéna
  const addTree = (x: number, z: number, size: number, spread: number, grate = false) => {
    if (water(x, z)) return;
    const tree: Tree = { x, z, size, spread, yaw: rand() * Math.PI * 2, tone: Math.floor(rand() * 4), grate };
    trees.push(tree);
    const bucket = Math.floor(x / 3);
    if (!columns.has(bucket)) columns.set(bucket, []);
    columns.get(bucket)!.push(tree);
  };
  for (const [sx, sz] of seineBankTreeSpots()) {
    addTree(sx, sz, 1.05 + rand() * 0.28, 0.85 + rand() * 0.18, true);
  }
  // Champ de Mars & Eiffel Tower formal double-row plane & chestnut park avenues
  // Real Champ de Mars axis runs ESE (+cos, +sin) from Eiffel (-2735, 1349) toward École Militaire (-2125, 1526)
  const [ex, ez] = paris.eiffel;
  const ec = Math.cos(0.372), es = Math.sin(0.372);
  const eifPt = (lx: number, lz: number): [number, number] => [ex + lx * ec - lz * es, ez + lx * es + lz * ec];
  for (let d = 96; d <= 360; d += 18) {
    for (const side of [-1, 1]) {
      for (const off of [68, 86]) {
        // SE along Champ de Mars lawn (up to 360 m) and NW flanking garden (up to 165 m, staying clear of Quai Branly)
        for (const dir of [-1, 1]) {
          if (dir === -1 && d > 165) continue;
          const [tx, tz] = eifPt(dir * d, side * off);
          addTree(tx, tz, 1.1 + rand() * 0.28, 0.9 + rand() * 0.16, false);
        }
      }
    }
  }
  // Intimate side park groves flanking the Eiffel Parvis (SW & NE garden alleys)
  for (let u = -72; u <= 72; u += 24) {
    for (const side of [-1, 1]) {
      if (Math.abs(u) < 22) continue; // keep cross-walkways open
      const [tx, tz] = eifPt(u, side * 98);
      addTree(tx, tz, 1.05 + rand() * 0.25, 0.88 + rand() * 0.16, false);
    }
  }
  let season: SeasonId = 'autumn';
  const group = new T.Group();
  group.name = 'Paris avenue';
  root.add(group);
  const wood = new T.MeshStandardMaterial({ color: '#b5a38a', vertexColors: true, roughness: 0.96 });
  const windClock = { value: 0 };
  const foliage = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.88,
    alphaTest: 0.33,
  });
  // Two-sided sprays share outward normals + gentle organic Parisian breeze wind sway in GPU vertex shader!
  foliage.onBeforeCompile = (s) => {
    s.uniforms.uClock = windClock;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uClock;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float canopy = smoothstep(3.2, 8.8, position.y);
        #ifdef USE_INSTANCING
          vec3 tOrg = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
          vec3 tOrg = vec3(0.0);
        #endif
        float gust = sin(uClock * 1.45 + tOrg.x * 0.08 + tOrg.z * 0.07 + position.x * 0.7);
        transformed.x += gust * 0.14 * canopy;
        transformed.z += cos(uClock * 1.2 + tOrg.z * 0.09 + position.z * 0.7) * 0.11 * canopy;`
      );
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal *= faceDirection;'
    );
  };
  foliage.customProgramCacheKey = () => 'paris-tree-foliage-v2';
  const contact = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.84 });
  const grateMat = new T.MeshStandardMaterial({ transparent: true, alphaTest: 0.2, roughness: 0.65, metalness: 0.45 });
  let grateMesh: T.InstancedMesh | null = null;
  const layers: { wood: T.InstancedMesh; leaves: T.InstancedMesh; shadow?: T.InstancedMesh }[] = [];
  const transform = new T.Object3D();
  let lastX = Infinity,
    lastZ = Infinity;
  function initialize() {
    foliage.map = spray(season);
    wood.map = bark();
    contact.map = shade();
    grateMat.map = treeGrateTexture();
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
    grateMesh = new T.InstancedMesh(new T.PlaneGeometry(2.4, 2.4).rotateX(-Math.PI / 2), grateMat, trees.length);
    grateMesh.count = 0;
    grateMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(grateMesh);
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
        transform.position.y = 0.098;
        transform.updateMatrix();
        shadow.setMatrixAt(shadow.count++, transform.matrix);
      }
      if (t.grate && grateMesh && d2 < 120 ** 2) {
        transform.position.set(t.x, 0.162, t.z);
        transform.rotation.y = t.yaw;
        transform.scale.set(1, 1, 1);
        transform.updateMatrix();
        grateMesh.setMatrixAt(grateMesh.count++, transform.matrix);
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
    for (let b = Math.floor((x - 1.5) / 3); b <= Math.floor((x + 1.5) / 3); b++) {
      const column = columns.get(b);
      if (column?.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < (r + 0.32 * t.size * t.spread) ** 2)) return true;
    }
    return false;
  }
  return {
    update,
    blocked,
    tick(elapsed: number) {
      windClock.value = elapsed;
    },
    applySeason(next: SeasonId) {
      if (next === season) return;
      if (layers.length && (next === 'winter' || season === 'winter' || next === 'spring' || season === 'spring')) {
        foliage.map?.dispose();
        foliage.map = spray(next);
      }
      contact.opacity = next === 'winter' ? 0.35 : 0.84;
      foliage.alphaTest = next === 'winter' ? 0.23 : 0.33;
      season = next;
      lastX = Infinity;
    },
  };
}
