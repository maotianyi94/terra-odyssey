import * as T from 'three';
import { Relief, type Point } from './PalaceStone';

const iron = 0x282f2f,
  verdigris = 0x444b45,
  brass = 0x85714e;
const line = 58.48;

// Keep the collision profile independent of the rendering radius.
export function arcadeObstacle(x: number, z: number, r: number) {
  const dz = Math.abs(z) - line;
  if (Math.abs(dz) > r + 0.35 || x < -81 || x > 121) return false;
  const i = Math.round(x / 2.5);
  if ((x - i * 2.5) ** 2 + dz * dz < (r + (i % 4 === 0 ? 0.23 : 0.194)) ** 2) return true;
  return (x - (30 * Math.round((x - 1.12) / 30) + 1.12)) ** 2 + (dz - 0.53) ** 2 < (r + 0.26) ** 2;
}

function lantern(fine: boolean) {
  const b = new Relief();
  const profile = fine
    ? [
        [0, 0.253],
        [0.056, 0.253],
        [0.09, 0.217],
        [0.13, 0.2],
        [0.17, 0.18],
        [0.24, 0.161],
        [0.69, 0.15],
        [0.72, 0.181],
        [0.767, 0.181],
        [0.81, 0.137],
        [0.9, 0.123],
        [0.98, 0.087],
        [2.93, 0.061],
        [2.96, 0.088],
        [3.04, 0.078],
        [3.14, 0.124],
        [3.18, 0.16],
        [3.23, 0.143],
        [3.28, 0.117],
      ]
    : [
        [0, 0.24],
        [0.16, 0.17],
        [0.78, 0.16],
        [0.95, 0.086],
        [3.05, 0.067],
        [3.28, 0.134],
      ];
  b.turn(iron, 0, 0, profile, fine ? 10 : 6);
  if (fine) {
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4;
      b.turn(
        verdigris,
        0.151 * Math.sin(a),
        0.151 * Math.cos(a),
        [
          [0.21, 0.012],
          [0.65, 0.013],
          [0.694, 0],
        ],
        4
      );
    }
    for (const y of [0.83, 1, 2.92, 3.15])
      b.turn(
        verdigris,
        0,
        0,
        [
          [y, 0.087],
          [y + 0.025, 0.104],
          [y + 0.044, 0.084],
        ],
        10
      );
  }
  b.turn(
    iron,
    0,
    0,
    [
      [3.24, 0.13],
      [3.27, 0.19],
      [3.32, 0.19],
      [3.33, 0.155],
    ],
    6
  );
  const pt = (i: number, h: number, d: number): Point => [
    d * Math.sin((i * Math.PI) / 3),
    h,
    d * Math.cos((i * Math.PI) / 3),
  ];
  for (let i = 0; i < 6; i++) {
    b.quad(
      0xc3d0d3,
      pt(i, 3.31, 0.178),
      pt(i + 1, 3.31, 0.178),
      pt(i + 1, 3.91, 0.308),
      pt(i, 3.91, 0.308),
      0.53,
      1,
      1
    );
    b.quad(
      iron,
      pt(i - 0.069, 3.3, 0.182),
      pt(i + 0.069, 3.3, 0.182),
      pt(i + 0.045, 3.92, 0.313),
      pt(i - 0.045, 3.92, 0.313)
    );
  }
  b.turn(
    iron,
    0,
    0,
    [
      [3.88, 0.316],
      [3.94, 0.327],
      [3.97, 0.312],
      [4.11, 0.087],
      [4.12, 0.11],
      [4.18, 0.08],
      [4.31, 0],
    ],
    6
  );
  if (fine)
    for (let i = 0; i < 6; i++) {
      const c = i + 0.5;
      b.quad(
        verdigris,
        pt(c - 0.09, 3.94, 0.29),
        pt(c + 0.09, 3.94, 0.29),
        pt(c + 0.31, 4.11, 0.083),
        pt(c - 0.31, 4.11, 0.083)
      );
    }
  if (fine)
    b.turn(
      brass,
      0,
      0,
      [
        [4.15, 0.061],
        [4.21, 0.065],
        [4.236, 0.038],
      ],
      8
    );
  return b.geometry();
}
function bollard() {
  const b = new Relief();
  b.block(0x404442, 0, 0.052, 0.206, 0.412, 0.103, 0.412);
  b.block(0x404442, 0, 0.052, -0.207, 0.412, 0.103, 0);
  b.turn(
    0x555959,
    0,
    0,
    Array.from({ length: 9 }, (_, i) => [
      0.286 - 0.202 * Math.cos((i * Math.PI) / 8),
      0.202 * Math.sin((i * Math.PI) / 8),
    ]),
    12
  );
  return b.geometry();
}
function bin() {
  const b = new Relief();
  b.turn(
    0x2b403c,
    0,
    0,
    [
      [0, 0.23],
      [0.045, 0.246],
      [0.76, 0.244],
      [0.772, 0.269],
      [0.81, 0.263],
      [0.81, 0.211],
      [0.715, 0.2],
    ],
    12
  );
  b.turn(
    0x111917,
    0,
    0,
    [
      [0.72, 0.205],
      [0.719, 0],
    ],
    12
  );
  return b.geometry();
}
function pigeon() {
  const b = new Relief();
  const oval = (
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    pitch: number
  ) => {
    const point = (i: number, j: number): Point => {
      const t = (i * Math.PI) / 4,
        a = (j * Math.PI) / 5,
        f = Math.sin(a),
        v = d * f * Math.cos(t);
      return [x + w * f * Math.sin(t), y - h * Math.cos(a) + v * pitch, z + v];
    };
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 8; i++)
        b.quad(
          c,
          point(i, j),
          point(i + 1, j),
          point(i + 1, j + 1),
          point(i, j + 1),
          0.65 + j * 0.077,
          0.73 + j * 0.077
        );
  };
  oval(0x555965, 0, 0.111, 0, 0.058, 0.066, 0.116, 0.24);
  oval(0x284744, 0, 0.17, 0.079, 0.042, 0.073, 0.039, 0.16);
  oval(0x30333e, 0, 0.224, 0.096, 0.036, 0.037, 0.039, 0);
  oval(0x917b64, 0, 0.222, 0.138, 0.012, 0.009, 0.026, -0.24);
  b.quad(
    0x292b35,
    [-0.03, 0.117, -0.045],
    [0.03, 0.117, -0.045],
    [0.038, 0.093, -0.19],
    [-0.038, 0.093, -0.19]
  );
  for (const s of [-1, 1]) {
    oval(0x727684, s * 0.043, 0.129, -0.038, 0.024, 0.042, 0.101, 0.28);
    b.turn(
      0x9a5044,
      s * 0.027,
      0.015,
      [
        [0, 0.007],
        [0.088, 0.005],
      ],
      4
    );
    for (const z of [-0.069, -0.093])
      b.quad(
        iron,
        [s * 0.067, 0.109, z],
        [s * 0.067, 0.109, z + 0.012],
        [s * 0.054, 0.16, z - 0.014],
        [s * 0.053, 0.16, z - 0.026]
      );
  }
  return b.geometry();
}

// One instanced strip serves both wings. Grates are shaded in metres and
// filtered with screen derivatives to suppress moire when looking down the walk.
function strip(parent: T.Group) {
  const mat = new T.MeshStandardMaterial({ roughness: 0.77, metalness: 0.12, side: T.DoubleSide });
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec2 panel;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n panel=uv;');
    s.fragmentShader =
      'varying vec2 panel;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    vec2 p=abs(fract(panel*2.)-.5);
    float edge=max(p.x,p.y);
    float u=(p.x>p.y?p.y:p.x)*38.;
    float aa=max(fwidth(u),.002);
    float slat=1.-smoothstep(.11,.15+min(.34,aa),abs(fract(u)-.5));
    slat=mix(slat,.35,smoothstep(.23,1.,aa));
    float rib=1.-smoothstep(.018,.026,min(abs(p.x-p.y),.5-edge));
    float lip=1.-smoothstep(.004,.009,min(abs(p.x-p.y),.5-edge));
    vec3 grate=mix(vec3(.015,.017,.019),vec3(.24,.221,.208),slat);
    float ox=sin(panel.x*185.+sin(panel.y*93.))*sin(panel.y*242.);
    diffuseColor.rgb=mix(grate*.67,vec3(.16,.142,.124)*(1.-.61*lip),rib)*(1.+.15*ox);
    if(min(min(panel.x,1.-panel.x),min(panel.y,1.-panel.y))<.008) diffuseColor.rgb*=.27;
  `
      );
  };
  const grates = new T.InstancedMesh(new T.PlaneGeometry(4.52, 2.72).rotateX(-Math.PI / 2), mat, 42);
  grates.name = 'Arcade grates';
  parent.add(grates);
  const m = new T.Matrix4();
  let n = 0;
  for (const side of [-1, 1])
    for (let i = -8; i <= 12; i++)
      grates.setMatrixAt(n++, m.makeTranslation(i * 10, 0.023, side * 60.48));
  return grates;
}

export function arcadeWalk(parent: T.Group, night: T.IUniform<number>, mineral:T.Texture) {
  const ironwork = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.65,
    metalness: 0.19,
    side: T.DoubleSide,
  });
  ironwork.onBeforeCompile = (s) => {
    s.uniforms.uLampTime = night;
    s.uniforms.uPatina = {value:mineral};
    s.vertexShader =
      'varying float shade; varying vec3 vMetal;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n shade=step(0.,uv.x); vMetal=position;'
      );
    s.fragmentShader =
      'uniform sampler2D uPatina; uniform float uLampTime; varying float shade; varying vec3 vMetal;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
   vec2 p=vec2(vMetal.x+vMetal.z,vMetal.y);
   float grain=texture2D(uPatina,p*1.23).r-.5;
   float age=texture2D(uPatina,p*.24).r;
   outgoingLight*=.88+.23*age+grain*.54;
   outgoingLight+=vec3(.004,.006,.005)*smoothstep(.55,.89,age)*(1.-shade);
   outgoingLight+=shade*(vec3(.12,.16,.19)+vec3(2.15,1.13,.4)*uLampTime);
   #include <opaque_fragment>`
      );
  };
  const props = (geometry: T.BufferGeometry, n: number, name: string) => {
    if (name === 'Granite globes') {
      const p = geometry.getAttribute('position'),
        normals = geometry.getAttribute('normal');
      for (let i = 0; i < p.count; i++)
        if (p.getY(i) > 0.104)
          normals.setXYZ(i, p.getX(i) / 0.202, (p.getY(i) - 0.286) / 0.202, p.getZ(i) / 0.202);
    }
    const m = new T.InstancedMesh(geometry, ironwork, n);
    m.name = name;
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };
  const far = props(lantern(false), 42, 'Gas lanterns');
  let fine: T.InstancedMesh | undefined,
    balls: T.InstancedMesh | undefined,
    bins: T.InstancedMesh | undefined,
    grates: T.InstancedMesh | undefined,
    birds: T.InstancedMesh | undefined;
  const m = new T.Matrix4();
  let a = Infinity,
    b = Infinity,
    limited = false;
  const flock: number[][] = [];
  function update(x: number, z: number, low: boolean) {
    if ((a - x) ** 2 + (b - z) ** 2 < 1.4 && low === limited) return;
    a = x;
    b = z;
    limited = low;
    const near = Math.abs(Math.abs(z) - line) < (low ? 27 : 44) && x > -118 && x < 159;
    if (near) {
      fine ??= props(lantern(true), 12, 'Fluted lamps');
      balls ??= props(bollard(), 42, 'Granite globes');
      bins ??= props(bin(), 14, 'Arcade bins');
      grates ??= strip(parent);
      birds ??= props(pigeon(), 12, 'Courtyard pigeons');
    }
    flock.length = 0;
    let nf = 0,
      nl = 0,
      ns = 0,
      nb = 0;
    for (const sign of [-1, 1]) {
      const dz = sign * line - z;
      for (let i = -32; i <= 48; i++) {
        const u = i * 2.5,
          d2 = (u - x) ** 2 + dz * dz;
        m.makeTranslation(u, 0.02, sign * line);
        if (i % 4 === 0) {
          if (fine && d2 < (low ? 13 : 22) ** 2) fine.setMatrixAt(nf++, m);
          else if (d2 < 125 ** 2) far.setMatrixAt(nl++, m);
          if (near && d2 < (low ? 14 : 24) ** 2) {
            flock.push([u + 2.32, sign * 60.08, i * 0.79]);
            if (i % 8 === 0) flock.push([u + 4, sign * 57.59, i * 0.9 + 2]);
          }
        } else if (near && d2 < (low ? 27 : 44) ** 2) balls!.setMatrixAt(ns++, m);
        if (near && i % 12 === 0)
          bins!.setMatrixAt(nb++, m.makeTranslation(u + 1.12, 0.01, sign * (line + 0.53)));
      }
    }
    for (const [mesh, count] of [
      [far, nl],
      [fine, nf],
      [balls, ns],
      [bins, nb],
    ] as const) {
      if (!mesh) continue;
      mesh.count = count;
      mesh.visible = count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (grates) grates.visible = near;
    if (birds) {
      birds.visible = flock.length > 0;
      birds.count = flock.length;
      last = -1;
    }
  }
  let last = -1;
  function tick(t: number) {
    if (!birds?.visible || Math.abs(t - last) < (limited ? 0.083 : 0.04)) return;
    last = t;
    flock.forEach(([x, z, p], i) => {
      const u = t * 0.52 + p,
        w = 1.08 * Math.sin(u),
        walk = Math.cos(u);
      const heading = Math.atan2(walk, 0.38 * Math.cos(2 * u));
      m.makeRotationY(heading).setPosition(
        x + w,
        0.027 + 0.01 * Math.abs(Math.sin(8 * t + p) * walk),
        z + 0.17 * Math.sin(2 * u)
      );
      birds!.setMatrixAt(i, m);
    });
    birds.instanceMatrix.needsUpdate = true;
  }
  return { update, tick };
}
