import * as T from 'three';
import type { AvatarConfig, HairCut } from '../types';
import { hairReflection, surfaceTile } from './SurfaceDetail';

// Millimetres relative to the eye line. Each row runs from the left temple
// to the right, sampled from the original AvatarHead at a different depth.
const sections = [
  [
    [-68, 43, 60],
    [-50, 59, 87],
    [-30, 65, 101],
    [-10, 68, 106],
    [10, 72, 105],
    [30, 73, 97],
    [50, 59, 79],
    [68, 42, 51],
  ],
  [
    [-73, 67, 62],
    [-54, 85, 99],
    [-32, 90, 113],
    [-12, 89, 116],
    [13, 91, 109],
    [33, 87, 99],
    [52, 84, 80],
    [73, 63, 50],
  ],
  [
    [-78, 82, 44],
    [-59, 111, 61],
    [-36, 121, 83],
    [-13, 124, 90],
    [15, 124, 86],
    [36, 117, 75],
    [60, 102, 54],
    [78, 81, 35],
  ],
  [
    [-80, 91, 14],
    [-59, 119, 25],
    [-35, 133, 30],
    [-12, 142, 32],
    [16, 141, 31],
    [36, 134, 28],
    [59, 119, 19],
    [80, 92, 12],
  ],
  [
    [-76, 84, -27],
    [-58, 111, -30],
    [-36, 121, -31],
    [-15, 130, -32],
    [16, 131, -32],
    [36, 126, -30],
    [58, 112, -28],
    [76, 84, -27],
  ],
  [
    [-67, 58, -54],
    [-53, 87, -62],
    [-35, 98, -67],
    [-12, 106, -67],
    [12, 106, -67],
    [34, 100, -66],
    [53, 87, -62],
    [67, 58, -54],
  ],
  [
    [-62, 22, -62],
    [-49, 52, -78],
    [-32, 66, -85],
    [-12, 75, -89],
    [12, 75, -89],
    [32, 66, -85],
    [49, 52, -78],
    [62, 22, -62],
  ],
];

const cache = new Map<HairCut, T.BufferGeometry>();
function groom(cut: HairCut) {
  const cached = cache.get(cut);
  if (cached) return cached;
  const rows = sections.map(
    (row) => new T.CatmullRomCurve3(row.map(([x, y, z]) => new T.Vector3(x, y, z)))
  );
  const pos: number[] = [],
    uv: number[] = [],
    normal: number[] = [],
    indices: number[] = [];
  const curly = cut === 'wavy',
    short = cut === 'short',
    swept = cut === 'swept';
  let seed = 219;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const smooth = T.MathUtils.smoothstep;
  for (let i = 0; i < 192; i++) {
    const u = (i + rand()) / 192;
    const dir = (swept ? 1 : -1) * (0.84 + 0.16 * Math.sin(u * 18.0)) + (rand() - 0.5) * 0.16;
    const comb = (swept ? 0.25 : short ? 0.079 : 0.175) * (0.72 + rand() * 0.52);
    const lift = (short ? 0.6 : curly ? 4.4 : 2.5) * (0.48 + rand());
    const lock = rows.map((row, j) => {
      const bend = Math.sin(Math.PI * Math.pow(j / 6, 0.72));
      const side = T.MathUtils.clamp(u + dir * comb * bend * Math.sin(Math.PI * u), 0, 1);
      const v = row.getPoint(side);
      const weight = smooth(v.y, 69, 129);
      if (short) {
        v.y -= 18 * weight;
        v.x -= 0.085 * v.x * smooth(v.y, 22, 96);
      } else if (swept) {
        v.x += 14 * weight;
        v.y += weight * (10 - v.x * 0.1);
        v.z += 19 * weight;
      } else if (curly) {
        const volume = smooth(v.y, 38, 113);
        v.x += 0.14 * v.x * volume;
        v.y += 14 * volume;
        v.z += volume * 10;
      }
      if (j === 0) {
        v.y += 9 * rand() - 4;
        v.z -= 0.5;
      }
      if (j < 3) {
        v.z -= 1.2;
        v.y -= j === 0 ? 0 : 1.6;
      }
      if (j >= 3) v.y -= 2.5;
      const up = new T.Vector3(v.x, v.y - 35, v.z - 8).normalize();
      return v.addScaledVector(up, (j === 0 ? -3.0 : lift * (0.52 + 0.48 * bend)) + rand() * 2);
    });
    const path = new T.CatmullRomCurve3(lock);
    const start = pos.length / 3;
    const radius = i % 5 === 0 ? 0.65 : 1.15 + rand() * 1.15;
    const phase = rand() * Math.PI * 2;
    const twist = (rand() - 0.5) * 0.62;
    const steps = 18;
    for (let j = 0; j <= steps; j++) {
      const t = j / steps;
      const v = path.getPoint(t);
      const axis = path.getTangent(t);
      const n = new T.Vector3(v.x, v.y - 32, v.z - 8).normalize();
      const across = new T.Vector3().crossVectors(n, axis).normalize().applyAxisAngle(axis, twist);
      n.crossVectors(axis, across).normalize();
      const wave = Math.sin(t * (curly ? 25 : 13) + phase);
      v.addScaledVector(across, (curly ? 2.6 : 1.25) * wave);
      v.addScaledVector(n, curly ? wave * 1.7 : 0.75 * wave);
      const width = radius * (0.08 + 0.92 * smooth(t, 0, 0.13)) * (1 - smooth(t, 0.79, 1) * 0.94);
      for (const side of [-1, 1]) {
        const p = v.clone().addScaledVector(across, side * width);
        pos.push(p.x * 0.001, 1.674 + p.y * 0.001, p.z * 0.001);
        normal.push(
          ...n
            .clone()
            .addScaledVector(across, side * 0.07)
            .normalize()
            .toArray()
        );
        uv.push((side + 1) * 0.5, t);
      }
      if (j > 0) {
        const b = start + 2 * j;
        indices.push(b - 2, b, b - 1, b, b + 1, b - 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  cache.set(cut, g);
  return g;
}

// One draw call per full-detail avatar, no extra meshes on distant visitors.
export function addShortHair(head: T.Object3D, config: AvatarConfig) {
  if (config.hairStyle === 'explorerHat' || config.hairStyle === 'beret') return;
  const mat = new T.MeshStandardMaterial({
    color: config.hairColor ?? '#2c221e',
    roughness: 0.87,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.surfaceDetail = { value: surfaceTile() };
    shader.vertexShader =
      'varying vec2 card;\n' +
      shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n card=uv;');
    shader.fragmentShader =
      'varying vec2 card; uniform sampler2D surfaceDetail;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        vec2 strandUV = card;
        strandUV.x += 0.045*sin(card.y*25.0+card.x);
        float strand = texture2D(surfaceDetail,vec2(strandUV.x*0.18,card.y)).a;
        float bundle = texture2D(surfaceDetail,vec2(strandUV.x*0.04,card.y)).a;
        float feather = (1.0-smoothstep(0.17,0.5,abs(card.x-0.5))) * smoothstep(0.0,0.10,card.y) * (1.0-smoothstep(0.66,1.0,card.y));
        diffuseColor.a = (0.13 + strand*0.69) * feather;
        if (diffuseColor.a < 0.05) discard;
        diffuseColor.rgb = (diffuseColor.rgb+0.0015)*(0.29+1.48*strand+0.21*bundle);
      `
        )
        .replace(
          '#include <opaque_fragment>',
          hairReflection + '\n outgoingLight *= 0.68;\n#include <opaque_fragment>'
        );
  };
  const cut = config.hairCut;
  const locks = new T.Mesh(
    groom(cut === 'short' || cut === 'wavy' || cut === 'swept' ? cut : 'original'),
    mat
  );
  locks.name = 'Crown';
  locks.matrixAutoUpdate = false;
  locks.matrix.copy(head.matrixWorld).invert();
  head.add(locks);
}
