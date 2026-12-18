import * as T from 'three';
import { Relief, limestoneGLSL, type Point } from './PalaceStone';

const wall = 0xc8b69a,
  trim = 0xdeceb3,
  cap = 0xae9c82,
  shadow = 0x605445,
  roof = 0x41434a,
  iron = 0x333235;
const pi = Math.PI;

function glass(b: Relief, x: number, y: number, z: number, w: number, h: number, rows: number) {
  const l = x - w / 2,
    r = x + w / 2;
  b.quad(0x9eabb1, [l, y, z], [r, y, z], [r, y + h, z], [l, y + h, z], 1, 1, rows);
}

function arch(
  b: Relief,
  x: number,
  y: number,
  z: number,
  r: number,
  w: number,
  d: number,
  tint: number,
  n: number
) {
  const at = (i: number, r: number, z: number): Point => [
    x + r * Math.cos((i * pi) / n),
    y + r * Math.sin((i * pi) / n),
    z,
  ];
  for (let i = 0; i < n; i++) {
    const a = at(i, r, z),
      c = at(i + 1, r, z);
    b.quad(tint, a, at(i, r + w, z), at(i + 1, r + w, z), c);
    b.quad(tint, a, c, at(i + 1, r, z - d), at(i, r, z - d), 0.52, 0.26);
  }
}

function pediment(b: Relief, x: number, y: number, z: number, w: number, h: number) {
  const half = w / 2;
  b.quad(cap, [x - half, y, z], [x + half, y, z], [x, y + h, z], [x, y + h, z], 0.91, 0.62);
  b.block(trim, x, y, z + 0.16, w + 0.2, 0.135, 0.32);
  for (const side of [-1, 1]) {
    const a = x + side * half;
    for (const [dy, depth, size, tint] of [
      [0, 0.28, 0.14, shadow],
      [0.11, 0.36, 0.11, trim],
      [0.23, 0.43, 0.066, wall],
    ]) {
      b.quad(
        tint,
        [a, y + dy, z + depth],
        [x, y + h + dy, z + depth],
        [x, y + h + dy + size, z + depth],
        [a, y + dy + size, z + depth]
      );
      b.quad(
        cap,
        [a, y + dy, z],
        [x, y + h + dy, z],
        [x, y + h + dy, z + depth],
        [a, y + dy, z + depth],
        0.54
      );
    }
  }
}

function figure(b: Relief, x: number, y: number, z: number, s: number, mirror: number) {
  const ring = (dx: number, dz: number, p: number[][], n = 6) =>
    b.turn(
      trim,
      x + dx * s * mirror,
      z + dz * s,
      p.map(([h, r, o = 0]) => [y + h * s, r * s, o * s * mirror]),
      n
    );
  // Offset the planted foot, shoulder and head for a draped figure in contrapposto.
  ring(
    0,
    0,
    [
      [0, 0.23],
      [0.05, 0.23],
      [0.08, 0.181],
      [0.36, 0.139, 0.023],
      [0.52, 0.143, 0.04],
      [0.66, 0.1],
      [0.79, 0.16, -0.018],
      [0.83, 0.064],
      [0.85, 0.05],
    ],
    8
  );
  ring(-0.025, 0.023, [
    [0.84, 0.045],
    [0.88, 0.071],
    [0.955, 0.08],
    [1, 0.038],
    [1.006, 0],
  ]);
  ring(-0.13, 0.041, [
    [0.51, 0.026, 0.019],
    [0.62, 0.049, -0.04],
    [0.756, 0.06, -0.018],
    [0.79, 0.032],
  ]);
  ring(0.13, 0.08, [
    [0.57, 0.029, -0.101],
    [0.625, 0.054],
    [0.77, 0.048],
    [0.79, 0.028, -0.03],
  ]);
  for (const dx of [-0.079, 0.033, 0.115]) {
    b.quad(
      cap,
      [x + dx * s, y + 0.066 * s, z + 0.165 * s],
      [x + (dx + 0.032) * s, y + 0.066 * s, z + 0.165 * s],
      [x + (dx + 0.01) * s, y + 0.542 * s, z + 0.14 * s],
      [x + dx * s, y + 0.54 * s, z + 0.14 * s],
      0.65,
      1
    );
  }
}

// The curved head of the arch opens into a dark, recessed glazed bay.
function bay() {
  const b = new Relief();
  const r = 1.41,
    h = 4.68;
  for (const sign of [-1, 1]) {
    const u = (sign * (2.5 + r)) / 2;
    b.block(wall, u, 3.47, 0.12, 2.5 - r, 6.94, 0.97);
    b.block(trim, sign * (r + 0.112), 2.36, 0.27, 0.224, 4.72, 0.2);
    b.block(trim, sign * (r + 0.18), 4.66, 0.38, 0.49, 0.17, 0.31);
    b.block(cap, sign * (r + 0.2), 4.5, 0.26, 0.432, 0.14, 0.2);
    b.block(trim, sign * 2.09, 0.52, 0.47, 0.82, 1.04, 0.43);
    b.block(cap, sign * 2.09, 0.105, 0.53, 0.92, 0.21, 0.36);
  }
  glass(b, 0, 0.09, -0.74, 2 * r, 6.15, 10);
  for (let i = 0; i < 10; i++) {
    const p = (j: number): Point => [r * Math.cos((pi * j) / 10), h + r * Math.sin((pi * j) / 10), 0.12];
    const a = p(i + 1),
      c = p(i);
    b.quad(wall, a, c, [c[0], 6.94, 0.12], [a[0], 6.94, 0.12], 0.73, 1);
  }
  arch(b, 0, h, 0.29, r, 0.24, 1.04, trim, 10);
  b.block(trim, 0, 6.22, 0.36, 0.29, 0.54, 0.25);
  b.block(shadow, 0, 6.65, 0.16, 5, 0.34, 0.1);
  b.block(wall, 0, 10.04, 0.01, 5, 6.13, 0);
  b.block(wall, 0, 15.2, 0.01, 5, 4.4, 0);
  for (const [y, w, height] of [
    [7.32, 1.93, 3.98],
    [13.95, 1.36, 2.48],
  ]) {
    b.block(shadow, 0, y + height / 2, 0.044, w + 0.25, height + 0.22, 0);
    glass(b, 0, y, 0.055, w, height, height > 3 ? 8 : 5);
    for (const side of [-1, 1])
      b.block(trim, side * (w / 2 + 0.103), y + height / 2, 0.25, 0.18, height + 0.14, 0.23);
    b.block(trim, 0, y, 0.31, w + 0.53, 0.18, 0.28);
    b.block(cap, 0, y + height, 0.24, w + 0.49, 0.18, 0.21);
  }
  pediment(b, 0, 11.39, 0.17, 2.55, 0.57);
  b.block(shadow, 0, 12.82, 0.05, 5, 0.35, 0);
  b.block(shadow, 0, 17.04, 0.054, 5, 0.58, 0);
  b.block(roof, 0, 18.65, 0.032, 5, 2.16, 0);
  b.block(cap, 0, 18.18, 0.25, 0.54, 1.53, 0.23);
  b.block(trim, 0, 18.85, 0.38, 0.72, 0.14, 0.17);
  return b.geometry();
}

function carvedBay(close: boolean) {
  const b = new Relief();
  if (!close) {
    b.turn(
      trim,
      -2.5,
      0.65,
      [
        [0.12, 0.48],
        [1.26, 0.48],
        [1.34, 0.36],
        [5.91, 0.31],
        [6.51, 0.53],
        [6.73, 0.56],
      ],
      10
    );
    b.block(trim, -2.5, 6.61, 1.23, 1.19, 0.26, 1.18);
    b.block(trim, -2.5, 1.13, 1.19, 1.04, 0.23, 1.11);
    b.block(trim, -2.5, 7.37, 1.02, 0.78, 0.51, 0.85);
    figure(b, -2.5, 7.62, 0.675, 2.29, 1);
    for (const side of [-1, 1]) {
      b.block(cap, side * 1.14, 11.01, 0.44, 0.18, 0.61, 0.34);
      b.block(shadow, side * 1.37, 10.97, 0.035, 0.13, 0.77, 0);
    }
    // Recessed bars catch the light independently of the panes.
    for (let i=-1;i<=1;i++) b.block(iron,i*.705,2.95,-.59,.058,3.73,.16);
    for (const y of [1.49,3.16,4.64]) b.block(iron,0,y,-.57,2.82,.064,.18);
    arch(b, 0, 4.68, 0.34, 1.66, 0.075, 0.14, wall, 14);
    for (let i = 0; i < 10; i++) b.block(trim, -2.28 + i * 0.5, 17.22, 0.46, 0.225, 0.3, 0);
    for (let i = 0; i < 12; i++) b.block(wall, -2.28 + i * 0.414, 18.06, 0.18, 0.14, 0.73, 0);
    b.block(trim, 0, 0.68, 0.22, 2.87, 0.16, 0.93);
    b.block(cap, 0, 0.32, 0.125, 2.84, 0.59, 0.86);
  } else {
    const x = -2.5;
    b.turn(
      trim,
      x,
      0.65,
      [
        [1.18, 0.45],
        [1.25, 0.47],
        [1.32, 0.44],
        [1.36, 0.37],
        [1.43, 0.4],
        [1.54, 0.38],
        [1.58, 0.362],
        [5.78, 0.316],
        [5.84, 0.36],
        [5.97, 0.38],
        [6.36, 0.49],
        [6.46, 0.56],
      ],
      16
    );
    b.turn(
      0xc3af90,
      x,
      0.65,
      [
        [1.59, 0.395],
        [5.78, 0.346],
      ],
      48,
      0.091
    );
    for (let i = 0; i < 12; i++) {
      const t = (i * pi) / 6,
        px = x + 0.41 * Math.cos(t),
        pz = 0.65 + 0.41 * Math.sin(t);
      b.turn(
        trim,
        px,
        pz,
        [
          [5.92, 0.047],
          [6.17, 0.095],
          [6.28, 0.061],
          [6.35, 0.094],
          [6.41, 0],
        ],
        5
      );
    }
    // Paired scrolls and acanthus leaves only on the closest capitals.
    for (const side of [-1,1]) {
      for (let i=0;i<15;i++) {
        const scroll = (k:number,thickness:number):Point => {
          const a=k*.56, r=.21-k*.011+thickness;
          return [x+side*(.36+r*Math.cos(a)),6.22+r*Math.sin(a),1.19+thickness];
        };
        b.quad(trim,scroll(i,0),scroll(i+1,0),scroll(i+1,.052),scroll(i,.052),.55,1.1);
      }
      for (let k=0;k<4;k++) {
        const u=x+side*(k+.38)*.125;
        const tip:Point=[u+.08*side,6.22-.018*k,1.23];
        b.quad(trim,[u-.064,5.83,1.01],[u+.064,5.83,1.01],tip,[u,6.08,1.2],.56,1.04);
      }
    }
    for (const y of [0.23, 0.32, 0.99, 1.36, 6.47, 6.78])
      b.block(y < 1 ? cap : trim, x, y, 1.28, 1.25, 0.098, 1.25);
    for (let i = 0; i < 17; i++) {
      const a = ((i + 0.5) * pi) / 17;
      const at = (v: number, t: number, r: number): Point => [
        Math.cos(a + t) * r,
        4.68 + Math.sin(a + t) * r,
        v,
      ];
      for (const [r, rad, tint] of [
        [1.401, 0.084, cap],
        [1.38, 0.06, trim],
        [1.365, 0.027, shadow],
      ]) {
        for (let k = 0; k < 8; k++) {
          const pt = (m: number) =>
            at(-0.19 + rad * 1.93 * Math.cos((m * pi) / 4), rad * Math.sin((m * pi) / 4), r);
          b.quad(tint, pt(k), pt(k + 1), at(-0.19, 0, r - 0.014), at(-0.19, 0, r - 0.014));
        }
      }
    }
    for (let j = -5; j <= 5; j++)
      b.turn(
        trim,
        j * 0.242,
        0.05,
        [
          [0.69, 0.076],
          [0.83, 0.069],
          [0.997, 0.035],
          [1.06, 0.075],
        ],
        6
      );
    b.block(wall, 0, 1.098, 0.22, 2.83, 0.12, 0.66);
    for (const sign of [-1, 1]) b.block(cap, sign * 1.38, 2.35, 0.23, 0.057, 4.7, 0.23);
  }
  return b.geometry();
}

// Folded profiles preserve the roofline and upper statuary at a distance.
function reliefFigure(b: Relief, x: number, y: number, z: number, s: number, mirror: number) {
  const outline = [
    [0, 0.185, 0],
    [0.38, 0.143, 0.034],
    [0.56, 0.126, 0.02],
    [0.77, 0.213, -0.018],
    [0.828, 0.058, -0.03],
    [0.94, 0.078, -0.038],
    [1, 0.044, -0.034],
  ];
  const pt = (i: number, k: number): Point => {
    const [h, w, o] = outline[i];
    return [x + (o * mirror + k * w) * s, y + h * s, z + (k ? 0 : w * 0.71 * s)];
  };
  for (let i = 1; i < outline.length; i++)
    for (const side of [-1, 1])
      b.quad(trim, pt(i - 1, 0), pt(i - 1, side), pt(i, side), pt(i, 0), side === mirror ? 0.81 : 1);
}
function distantBay() {
  const b = new Relief();
  reliefFigure(b, -2.5, 7.62, 0.675, 2.29, 1);
  b.block(trim, -2.5, 7.37, 1.02, 0.78, 0.51, 0);
  // Tapered shaft and capital. Both meet the detailed column at its outline.
  b.quad(trim, [-2.87, 1, 0.8], [-2.13, 1, 0.8], [-2.19, 6.34, 0.8], [-2.81, 6.34, 0.8], 0.86, 0.97);
  b.block(trim, -2.5, 6.42, 1.11, 1.04, 0.53, 0);
  b.block(trim, 0, 0.68, 0.22, 2.87, 0.16, 0);
  b.block(cap, 0, 0.32, 0.125, 2.84, 0.59, 0);
  return b.geometry();
}
function pavilion(round: boolean) {
  const b = new Relief();
  b.block(wall, 0, 20.41, 0.5, 16, 6.35, 1.75);
  for (const side of [-1, 1]) {
    b.block(cap, side * 7.67, 12.06, 0.47, 0.82, 10.3, 0.7);
    for (let i = 0; i < 21; i++) b.block(wall, side * 7.67, 7.4 + i * 0.46, 0.53, 0.84, 0.423, 0.19);
    if (side === 1)
      for (const y of [6.9, 12.95, 17.55, 23.2]) b.block(trim, 0, y, 0.94, 16.44, 0.38, 1.22);
    b.block(shadow, side * 2.51, 20.29, 0.53, 0.97, 5.43, 0);
    b.turn(
      trim,
      side * 2.51,
      0.88,
      [
        [17.62, 0.5],
        [18.22, 0.5],
        [18.32, 0.32],
        [22.35, 0.31],
        [22.62, 0.51],
        [22.92, 0.53],
      ],
      10
    );
    reliefFigure(b, side * 6.9, 18.01, 0.94, 3.67, side);
    reliefFigure(b, side * 3.4, 23.58, 1.33, 1.36, -side);
  }
  for (const x of [-5, 0, 5]) {
    glass(b, x, 17.86, 0.55, 2.27, 4.42, 9);
    arch(b, x, 21.22, 0.83, 1.133, 0.22, 0.34, trim, 14);
    for (const side of [-1, 1]) b.block(trim, x + side * 1.24, 19.54, 0.84, 0.19, 3.4, 0.34);
    b.block(cap, x, 18.14, 1.03, 2.91, 0.19, 0.5);
  }
  pediment(b, 0, 23.31, 0.73, 16.86, 2.96);
  for (let j = -2; j <= 2; j++)
    reliefFigure(b, j * 1.26, 23.52, 1.16, 2.48 - Math.abs(j) * 0.45, j > 0 ? -1 : 1);
  const levels = round
    ? [
        [22, 8.87],
        [24.5, 8.71],
        [26.53, 8.24],
        [28.41, 7.16],
        [29.74, 5.78],
        [30.5, 4.3],
        [30.7, 3.3],
      ]
    : [
        [22, 8.74],
        [23.82, 8.52],
        [30.69, 5.19],
      ];
  for (let j = 1; j < levels.length; j++) {
    const at = (i: number, l: number): Point => {
      const [y, r] = levels[l],
        t = (i * pi) / (round ? 24 : 12);
      return [
        r * Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** 0.56,
        y,
        -8.56 + r * Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** 0.56,
      ];
    };
    for (let i = 0; i < (round ? 48 : 24); i++) {
      b.quad(roof, at(i,j-1), at(i+1,j-1), at(i+1,j), at(i,j),.86,.99);
      if (i % (round ? 4 : 3)) continue;
      const rib=(l:number,k:number):Point=>{
        const [x,y,z]=at(i+k*.083,l);
        return [x*1.014,y,(z+8.56)*1.014-8.56];
      };
      b.quad(0x72767a,rib(j-1,-1),rib(j-1,1),rib(j,1),rib(j,-1));
    }
  }
  for (const side of [-1, 1]) {
    b.block(cap, side * 7.36, 26.11, -4, 1.27, 8.32, 1.49);
    b.block(wall, side * 7.36, 30.14, -3.91, 1.49, 0.45, 1.68);
    b.turn(
      iron,
      side * 3,
      -5,
      [
        [30.51, 0.33],
        [31.47, 0.22],
        [32.11, 0],
      ],
      6
    );
  }
  const crest=round?7.16:10.6;
  b.block(iron,0,30.78,-3.8,crest,.6,9);
  b.block(iron,0,31.49,-3.87,crest,.075,.13);
  for(let k=-8;k<=8;k++) b.block(iron,k*crest/16,31.31,-3.8,.075,k%4?.52:1.08,.14);
  return b.geometry();
}

function finish(mineral: T.Texture, night: T.IUniform<number>) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: T.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: mineral };
    s.uniforms.uEvening = night;
    const vary = 'varying vec3 facadePos; varying vec2 sash; varying float relief;\n';
    s.vertexShader =
      vary +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `
    vec4 local=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     local=instanceMatrix*local;
    #endif
    facadePos=(modelMatrix*local).xyz;
    relief=local.z;
    sash=uv;
    #include <project_vertex>`
      );
    s.fragmentShader =
      limestoneGLSL +
      vary +
      'uniform float uEvening;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    #include <color_fragment>
    float h=facadePos.y;
    vec2 surface=vec2(facadePos.x+facadePos.z,h);
    if(sash.x<0.){
      float ledge = min(abs(h-6.76),min(abs(h-12.85),abs(h-17.22)));
      float shade = .51+.49*smoothstep(.08,1.06,ledge);
      shade*=.39+.61*smoothstep(-.72,.56,relief);
      float sill = min(abs(h-1.22),abs(h-6.4));
      shade*=.62+.38*smoothstep(.01,.31,sill);
      float runoff = mineral(surface*vec2(8.,.51));
      shade*=1.-(.15+.19*runoff)*(1.-smoothstep(.15,1.63,ledge));
      if(diffuseColor.r>.18){
        diffuseColor.rgb*=limestone(surface,h,1.)*shade;
      } else {
        vec2 slate=surface/vec2(.25,.16);
        diffuseColor.rgb*=(.92+.27*mineral(floor(slate)+.5)-.22*mortar(slate,vec2(.029)));
      }
    }else{
      vec2 panes=sash*vec2(4.,1.);
      float bars=max(mortar(panes,vec2(.041)),mortar(panes*.5,vec2(.031)));
      vec2 windowId=floor(facadePos.xz*.2);
      float reflection=.18+.36*smoothstep(5.5,12.,h)+mineral(floor(panes)+windowId*9.+.5)*.18+mineral(windowId+.5)*.14;
      float edge=1.-.72*smoothstep(.29,.5,abs(sash.x-.5));
      edge*=.64+.36*smoothstep(0.,1.,sash.y);
      reflection*=.79+.21*sin(facadePos.x*.52+facadePos.z*.48+h*.41);
      diffuseColor.rgb=mix(vec3(.60,.73,.83)*reflection*edge,vec3(.035,.029,.026),bars);
      diffuseColor.rgb*=.46+.54*smoothstep(-.8,.2,relief);
    }`
        )
        .replace(
          '#include <opaque_fragment>',
          `
      if(sash.x>=0.){
       outgoingLight*=vec3(.91,.88,.84);
       outgoingLight+=vec3(1.,.56,.23)*diffuseColor.g*uEvening*2.1;
      }
      #include <opaque_fragment>`
        );
  };
  return m;
}

// Split silhouette, intermediate stonework and close carving. Instancing
// keeps the number of buffers independent of the number of openings.
export function buildPalaceFronts(root: T.Group, mineral: T.Texture) {
  const night = { value: 0 },
    mat = finish(mineral, night);
  const main = bay(),
    distant = distantBay(),
    dome = pavilion(true),
    mansard = pavilion(false);
  let medium: T.BufferGeometry | undefined, near: T.BufferGeometry | undefined;
  const sections: ((x: number, z: number, low: boolean) => void)[] = [];
  function wing(x: number, z: number, length: number, yaw: number, count: number, east = false) {
    const parent = new T.Group();
    parent.position.set(x, 0, z);
    parent.rotation.y = yaw;
    parent.name = 'Louvre arcade';
    root.add(parent);
    const width = length / count;
    const band = new Relief();
    band.block(wall, 0, 10, -0.88, length, 20, 0.84);
    for (const [h, size, depth, color] of [
      [6.78, 0.18, 0.42, cap],
      [6.95, 0.24, 0.56, trim],
      [7.13, 0.12, 0.69, trim],
      [12.89, 0.18, 0.32, cap],
      [13.06, 0.22, 0.49, trim],
      [13.29, 0.1, 0.37, trim],
      [17.23, 0.18, 0.33, cap],
      [17.53, 0.35, 0.63, trim],
      [18.94, 0.16, 0.4, trim],
      [19.23, 0.18, 0.17, iron],
      [22.68, 0.35, -1.68, iron],
    ]) {
      band.block(color, 0, h, depth, length, size, 1.25);
    }
    const l = length / 2;
    band.quad(roof, [-l, 18.9, 0.06], [l, 18.9, 0.06], [l, 23.47, -1.88], [-l, 23.47, -1.88]);
    for (let i = 0; i < count; i++) {
      const u = width * (i + 0.5) - l;
      band.block(cap, u, 20.03, -0.07, 1.06, 1.58, 0.71);
      glass(band, u, 19.47, -0.045, 0.67, 1.02, 3);
      if (i % 4 === 2) {
        band.block(cap, u, 23.36, -2.4, 1.33, 2.21, 1.37);
        band.block(trim, u, 24.46, -2.23, 1.67, 0.32, 1.64);
      }
    }
    parent.add(new T.Mesh(band.geometry(), mat));
    const positions = Array.from({ length: count }, (_, i) => {
      const u = (i - (count - 1) / 2) * width;
      return new T.Matrix4()
        .makeScale(width / 5, 1, 1)
        .setPosition(u, 0, Math.abs(u) < width * 2.5 ? 0.39 : 0);
    });
    const instances = (g: T.BufferGeometry, label: string) => {
      const mesh = new T.InstancedMesh(g, mat, count);
      mesh.name = label;
      parent.add(mesh);
      return mesh;
    };
    const outer = instances(distant, 'arcade profiles');
    const bays = instances(main, 'arcade bays');
    positions.forEach((m, i) => bays.setMatrixAt(i, m));
    for (const u of [0, (-width * (count - 5)) / 2, (width * (count - 5)) / 2]) {
      const pavilion = new T.Mesh(east && u === 0 ? dome : mansard, mat);
      pavilion.position.set(u, 0, u === 0 ? 0.44 : 0);
      parent.add(pavilion);
    }
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    let detail: T.InstancedMesh | undefined, carving: T.InstancedMesh | undefined;
    sections.push((px, pz, low) => {
      const u = (px - x) * c - (pz - z) * s,
        v = (px - x) * s + (pz - z) * c;
      let mid = 0,
        fine = 0,
        far = 0;
      const middle = low ? 32 : 51,
        close = low ? 9 : 14;
      for (const transform of positions) {
        const d2 = (u - transform.elements[12]) ** 2 + v * v;
        if (v < -2 || d2 >= middle ** 2) {
          outer.setMatrixAt(far++, transform);
          continue;
        }
        detail ??= instances((medium ??= carvedBay(false)), 'arcade figures');
        detail.setMatrixAt(mid++, transform);
        if (d2 >= close ** 2) continue;
        carving ??= instances((near ??= carvedBay(true)), 'arcade fluting');
        carving.setMatrixAt(fine++, transform);
      }
      for (const mesh of [outer, detail, carving]) {
        if (!mesh) continue;
        mesh.count = mesh === outer ? far : mesh === detail ? mid : fine;
        mesh.visible = mesh.count > 0;
        if (mesh.visible) {
          mesh.instanceMatrix.needsUpdate = true;
          mesh.computeBoundingSphere();
        }
      }
    });
  }
  wing(18, -64, 215, 0, 43);
  wing(18, 64, 215, pi, 43);
  wing(128, 0, 130, -pi / 2, 25, true);
  let a = Infinity,
    b = Infinity,
    limited = false;
  function update(x: number, z: number, low: boolean) {
    if ((x - a) ** 2 + (z - b) ** 2 < 1.4 ** 2 && low === limited) return;
    a = x;
    b = z;
    limited = low;
    for (const section of sections) section(x, z, low);
  }
  return { night, update };
}
