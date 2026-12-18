import * as T from 'three';
import { Batch, stone } from './ParisGeometry';
import { limestoneGLSL, Relief, type Point } from './PalaceStone';
import { sculptures } from '../data/sculptures';

const pi = Math.PI,
  cornice = 0xdecfb8,
  limestone = 0xd3c1a8;
const cx = 74,
  cz = 75,
  rx = 8,
  rz = 4.86,
  spring = 13.37,
  rise = 4.9;
const roofHeight = (x: number, z: number) => spring + rise * Math.sqrt(Math.max(0, 2 - x * x - z * z));
const aperture = 0.467;
const crown = roofHeight(aperture, 0);

// Elliptic sail vault. Intersection with each of the four walls is an arch.
// Sample from the rectangular spring line to an actual opening in the shell.
function canopy(r: Relief) {
  const n = 80,
    rows = 16;
  const at = (i: number, j: number): Point => {
    const a = (2 * pi * i) / n,
      u = Math.cos(a),
      v = Math.sin(a);
    const boundary = 1 / Math.max(Math.abs(u), Math.abs(v));
    const k = aperture + (boundary - aperture) * (1 - (1 - j / rows) ** 1.6);
    return [cx + rx * u * k, roofHeight(u * k, v * k), cz + rz * v * k];
  };
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < n; i++)
      r.quad(
        limestone,
        at(i, j),
        at(i + 1, j),
        at(i + 1, j + 1),
        at(i, j + 1),
        1 - (0.17 * j) / rows,
        1 - (0.17 * (j + 1)) / rows
      );
  // Continuous stepped archivolts on the four edges.
  for (const transverse of [true, false]) {
    const length = transverse ? rz : rx;
    for (const sign of [-1, 1]) {
      const point = (i: number, delta: number, inset: number): Point => {
        const angle = (i * pi) / 48;
        const w = (length + delta) * Math.cos(angle),
          y = spring + (rise + delta) * Math.sin(angle);
        return transverse
          ? [cx + sign * (rx - inset), y, cz + w]
          : [cx + w, y, cz + sign * (rz - inset)];
      };
      const profile = [
        [0.045, 0.24],
        [-0.098, 0.24],
        [-0.098, 0.18],
        [-0.155, 0.18],
        [-0.17, 0.235],
        [-0.32, 0.235],
        [-0.32, -0.32],
      ];
      for (let j = 1; j < profile.length; j++) {
        const [a, b] = profile[j - 1],
          [c, d] = profile[j];
        for (let i = 0; i < 48; i++) {
          r.quad(
            cornice,
            point(i, a, b),
            point(i + 1, a, b),
            point(i + 1, c, d),
            point(i, c, d),
            j === 6 ? 0.62 : j === 3 ? 0.78 : 1
          );
        }
      }
      // Mask the wedges between the arch and the adjoining, lower rooms.
      for (let i = 0; i < 48; i++) {
        const a = point(i, -0.26, -0.18),
          b = point(i + 1, -0.26, -0.18);
        r.quad(limestone, a, b, [b[0], 21.65, b[2]], [a[0], 21.65, a[2]], 0.76, 0.48);
      }
    }
  }
}

// All lantern ribs share one instanced material. The glazing lights the vault
// through a baked spatial falloff, with no extra shadow map or offscreen pass.
function lantern(parent: T.Group, b: Batch) {
  const num = 40;
  const gilt = stone('#aa7d44', 0.35, 0.44),
    frame = stone('#554c46');
  const pt = (i: number, scale: number, h = 0) =>
    new T.Vector3(
      cx + rx * aperture * scale * Math.cos((i * 2 * pi) / num),
      crown + h,
      cz + rz * aperture * scale * Math.sin((i * 2 * pi) / num)
    );
  for (let i = 0; i < num; i++) {
    for (const [scale, h, width, material] of [
      [1.018, -0.048, 0.161, gilt],
      [0.976, -0.025, 0.056, frame],
      [0.78, 0, 0.045, frame],
      [0.273, 0.01, 0.061, frame],
      [0.241, 0.01, 0.026, gilt],
    ] as const)
      b.beam(material, pt(i, scale, h), pt(i + 1, scale, h), width);
    b.beam(frame, pt(i, i % 2 ? 0.78 : 0.272), pt(i, 1), 0.034);
  }
  const light = new T.Mesh(
    new T.CircleGeometry(1, 80),
    new T.MeshBasicMaterial({ color: 0xfffcf1, toneMapped: false })
  );
  light.name = 'Daru skylight';
  light.scale.set(rx * aperture * 1.02, rz * aperture * 1.02, 1);
  light.rotation.x = pi / 2;
  light.position.set(cx, crown + 0.075, cz);
  parent.add(light);
}

function ship(parent: T.Group, noise: T.Texture) {
  const { x, z, y, base, yaw } = sculptures.winged_victory;
  const g = new Relief(),
    hull = 0x5c5653,
    rim = 0x76706c;
  // A high narrow stem, long projecting wales and a broad stepped stern.
  const sections = [
    [-2.55, 0.09, 0.57],
    [-2.21, 0.48, 0.39],
    [-1.14, 0.935, 0.13],
    [0.39, 1.24, 0.015],
    [1.73, 1.22, -0.11],
    [2.14, 1.13, -0.13],
  ];
  const parts = [
    [0.26, 0.73, 0],
    [0.83, 0.784, 0.08],
    [0.88, 0.88, 0.12],
    [0.98, 0.89, 0.13],
    [1.03, 0.82, 0.14],
    [1.58, 0.87, 0.45],
    [1.61, 0.995, 0.45],
    [1.75, 1, 0.46],
    [1.79, 0.905, 0.49],
    [base - 0.23, 0.945, 0.96],
    [base - 0.2, 1, 0.99],
    [base, 1, 1],
  ];
  const outline = ([h, w, s]: number[]): Point[] => {
    const side = (dir: number) =>
      sections.map(([u, v, dy]): Point => [u * (0.84 + 0.16 * s), h + dy * s, dir * w * v]);
    return [...side(-1), ...side(1).reverse()];
  };
  for (let i = 1; i < parts.length; i++) {
    const a = outline(parts[i - 1]),
      c = outline(parts[i]);
    for (let j = 0; j < a.length; j++) {
      const k = (j + 1) % c.length;
      g.quad([3, 7, 11].includes(i) ? rim : hull, a[j], a[k], c[k], c[j], i === 1 ? 0.59 : 0.89, 1);
      if (i === parts.length - 1) g.quad(rim, c[j], c[k], [0, base, 0], [0, base, 0]);
    }
  }
  g.block(0x746e66, 0, 0.15, 1.18, 4.31, 0.3, 2.36);
  g.quad(hull, [-2.155, 0, -1.18], [2.155, 0, -1.18], [2.155, 0.3, -1.18], [-2.155, 0.3, -1.18]);
  const mat = new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true, roughness: 0.78 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: noise };
    s.vertexShader =
      'varying vec3 prow;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n prow=position;');
    s.fragmentShader =
      limestoneGLSL +
      'varying vec3 prow;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    vec2 p=vec2(prow.x+prow.z,prow.y);
    float joint=mortar(vec2(p.x*.76+.22*floor(p.y*1.8),p.y*1.8),vec2(.004,.012));
    diffuseColor.rgb*=1.22+mineral(p*vec2(9.,1.1))*.38+mineral(p*42.)*.35+mineral(p*2.)*.44-joint*.43;
   `
      );
  };
  const mesh = new T.Mesh(g.geometry(), mat);
  mesh.name = 'Rhodian prow';
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw + pi / 2;
  parent.add(mesh);
}

export function daru(parent: T.Group, b: Batch, noise: T.Texture) {
  const r = new Relief();
  canopy(r);
  lantern(parent, b);
  ship(parent, noise);
  // Blind rear lunette, with open circulation on both sides.
  r.block(limestone, 82, 14.67, 79.85, 0.39, 13.34, 9.7);
  r.quad(limestone, [82.19, 8, 70.15], [81.81, 8, 70.15], [81.81, 21.34, 70.15], [82.19, 21.34, 70.15]);
  const molding = stone('#d4c2a8');
  for (const u of [66, 82])
    for (const v of [70.14, 79.86]) {
      r.block(limestone, u, 10.69, v + 0.35, 0.71, 5.38, 0.7);
      r.quad(
        limestone,
        [u - 0.355, 8, v - 0.35],
        [u + 0.355, 8, v - 0.35],
        [u + 0.355, spring, v - 0.35],
        [u - 0.355, spring, v - 0.35]
      );
      for (const [y, w, h] of [
        [8.14, 0.91, 0.28],
        [8.35, 0.81, 0.125],
        [13.09, 0.83, 0.14],
        [13.23, 0.91, 0.11],
        [13.32, 0.98, 0.062],
      ])
        b.box(molding, u, y, v, w, h, w);
    }
  const mat = new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true, roughness: 0.84 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: noise };
    s.vertexShader =
      'varying vec3 daru;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n daru=position;');
    s.fragmentShader =
      limestoneGLSL +
      'varying vec3 daru;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    vec2 p = (daru.xz-vec2(74.,75.))/vec2(8.,4.86);
    float radius = length(p);
    float h = daru.y-8.;
    float course = atan(p.y,p.x)*6.366198;
    vec2 uv=vec2(daru.x+daru.z,h);
    vec2 blocks=uv/vec2(1.19,.53);
    float curve=length(vec3(p,(daru.y-13.37)/4.9));
    if(h>5.36 && abs(curve-1.414)<.007){
      blocks=vec2(course,asin(min(.999,radius*.7071))*13.7);
    }
    blocks.x+=.5*mod(floor(blocks.y),2.);
    float seam=mortar(blocks,vec2(.006,.011));
    float aged=mineral(uv*vec2(.25,7.))*.093+mineral(uv*17.)*.061+mineral(floor(blocks)+.5)*.118;
    float spill=smoothstep(2.,9.8,h);
    float edge=1.-smoothstep(.00,.075,min(abs(p.x-.94),abs(abs(p.y)-.94)));
    float halo=1.-smoothstep(.46,.94,radius);
    float ao=.76+.34*spill+.56*halo*spill-.22*edge-.34*(1.-smoothstep(.0,1.,h));
    if(daru.x>81.65){
      float wash = (1.-smoothstep(.05,1.,abs(p.y)))*smoothstep(.0,5.6,h);
      float recess=length(vec2(p.y,max(0.,(h-5.37)/4.9)));
      ao+=.52*wash+.14*mineral(uv*vec2(.14,8.))-.27*smoothstep(.79,.95,recess);
    }
    diffuseColor.rgb *= max(.23,ao+aged+seam*.22);
    diffuseColor.rgb *= vec3(1.,.985,.96)+vec3(.02,.04,.08)*spill;
   `
      );
  };
  const vault = new T.Mesh(r.geometry(), mat);
  vault.name = 'Daru sail vault';
  parent.add(vault);
}
