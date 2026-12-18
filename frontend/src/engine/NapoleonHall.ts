import * as T from 'three';
import { type Flight, railOffset, beltSpeed } from '../data/escalators';
import { Batch, stone } from './ParisGeometry';
import { Relief, type Point, limestoneGLSL } from './PalaceStone';

const steel = 0x898986,
  rubber = 0x222526;
const stoneTrim = 0xcdbfa9;
const surface = (
  r: Relief,
  name: string,
  parent: T.Group,
  mat = new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true, roughness: 0.68 })
) => {
  const m = new T.Mesh(r.geometry(), mat);
  m.name = name;
  parent.add(m);
  return m;
};

// The local z axis follows the flight from bottom to top at Denon, and
// from street level down under the pyramid. Keep all opaque trim in one mesh.
export function escalator(g: T.Group, s: Flight, grain: T.Texture) {
  const length = s.dx || s.dz,
    rise = s.to - s.from,
    half = s.width / 2,
    inner = railOffset(s);
  const frame = new Relief(),
    glass = new Relief();
  g.position.set(s.x, s.from, s.z);
  g.rotation.y = s.dx ? Math.PI / 2 : 0;
  const h = (z: number) => rise * T.MathUtils.clamp(z / length, 0, 1);
  const stepCount = Math.round(Math.abs(rise) * 6),
    run = length / stepCount;
  for (let j = 0; j < stepCount; j++) {
    const top = Math.max(h(j * run), h((j + 1) * run));
    frame.block(stoneTrim, 0, top - 0.12, (j + 1) * run, inner * 2, 0.24, run);
    frame.block(0x9e8f78, 0, top - 0.12, j * run, inner * 2, 0.232, 0);
    const lip = rise > 0 ? j * run + 0.022 : (j + 1) * run;
    frame.block(0x95866c, 0, top - 0.014, lip, inner * 2, 0.035, 0.022);
    frame.block(0xb2a28b, 0, top + 0.001, lip - 0.018, inner * 2, 0.004, 0.024);
  }
  const path = [-0.54, -0.31, 0, length, length + 0.31, length + 0.54];
  for (const side of [-1, 1]) {
    const mid = side * (half - 0.76);
    for (const land of [0, length]) {
      const end = land === 0 ? -1 : 1;
      frame.block(steel, mid, h(land) + 0.009, land + (end > 0 ? 0.93 : 0), 1.36, 0.018, 0.93);
      frame.block(0xe7b944, mid, h(land) + 0.022, land + (end > 0 ? 0.07 : 0), 1.29, 0.009, 0.07);
    }
    for (const x of [side * inner, side * (half - 0.1)]) {
      for (let i = 1; i < path.length; i++) {
        const pt = (j: number, y: number, w = 0): Point => [
          x + w,
          h(path[j]) + y - (j === 0 || j === 5 ? 0.17 : 0),
          path[j],
        ];
        const strip = (r: Relief, c: number, y: number, w: number, y2: number, w2: number, shade = 1) =>
          r.quad(c, pt(i - 1, y, w), pt(i, y, w), pt(i, y2, w2), pt(i - 1, y2, w2), shade);
        strip(glass, 0xffffff, 0.19, 0, 0.999, 0);
        for (const sign of [-1, 1]) {
          strip(frame, steel, -0.11, sign * 0.073, 0.2, sign * 0.073, 0.71);
          strip(frame, rubber, 0.97, sign * 0.056, 1.04, sign * 0.056);
          strip(frame, 0xd4cbbb, 0.185, sign * 0.083, 0.217, sign * 0.083);
        }
        strip(frame, steel, 0.218, -0.083, 0.218, 0.083);
        strip(frame, rubber, 1.04, -0.056, 1.04, 0.056);
        strip(frame, steel, 0.954, -0.05, 0.954, 0.05);
      }
      for (let j = 0; j <= length; j += 2)
        frame.block(0x7e807b, x, h(j) + 0.56, j + 0.012, 0.022, 0.81, 0.024);
      for (const z of [-0.54, length + 0.54])
        frame.block(steel, x, h(z) + 0.46, z + 0.032, 0.112, 0.85, 0.064);
    }
    // Fan the glass out into two curved returns on the upper landing.
    if (s.dz && s.to === -5) {
      const point = (j: number, h: number, d: number): Point => {
        const angle = (j * Math.PI) / 24;
        return [
          side * (half - 0.1 + 2.85 * Math.sin(angle)),
          rise + h,
          length + 0.54 + 0.64 * Math.sin(angle * 2) + d,
        ];
      };
      for (let j = 0; j < 12; j++) {
        const band = (r: Relief, tint: number, y: number, z: number, y2: number, z2: number) =>
          r.quad(tint, point(j, y, z), point(j + 1, y, z), point(j + 1, y2, z2), point(j, y2, z2));
        band(glass, 0xffffff, 0.07, 0, 1, 0);
        band(frame, steel, 0.01, 0, 0.11, 0);
        band(frame, steel, 0.98, 0.01, 1.06, 0.01);
        band(frame, rubber, 1.06, -0.06, 1.06, 0.06);
        if (j % 3 === 0)
          frame.quad(
            steel,
            point(j, 0.07, 0),
            point(j + 0.12, 0.07, 0),
            point(j + 0.12, 1, 0),
            point(j, 1, 0)
          );
      }
    }
    frame.quad(
      rubber,
      [mid - 0.69, -0.13, 0],
      [mid + 0.69, -0.13, 0],
      [mid + 0.69, rise - 0.13, length],
      [mid - 0.69, rise - 0.13, length]
    );
  }
  const structure = surface(frame, 'Stair and handrails', g);
  structure.material.onBeforeCompile = (shader) => {
    shader.uniforms.uMineral = { value: grain };
    shader.uniforms.uClearWidth = { value: inner };
    shader.vertexShader =
      'varying vec3 stair;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n stair=position;'
      );
    shader.fragmentShader =
      limestoneGLSL +
      'uniform float uClearWidth; varying vec3 stair;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    vec2 p=vec2(stair.x,stair.z+stair.y);
    float edge=smoothstep(.0,.48,abs(abs(stair.x)-uClearWidth));
    float wear=mineral(p*vec2(1.3,12.))*.13+mineral(p*49.)*.17;
    float joint=mortar(p/vec2(.96,9.),vec2(.004,.0001));
    diffuseColor.rgb*=.67+.26*edge+wear-.21*joint;
   `
      );
  };
  surface(
    glass,
    'Escalator glass',
    g,
    new T.MeshStandardMaterial({
      color: 0x688389,
      transparent: true,
      opacity: 0.35,
      side: T.DoubleSide,
      depthWrite: false,
      roughness: 0.21,
    })
  );
  const metal = new T.MeshStandardMaterial({ color: 0x666966, roughness: 0.56, metalness: 0.32 });
  metal.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
   #include <color_fragment>
   float d=abs(vBelt.x);
   float stripe=1.-smoothstep(.001,.003+fwidth(d),abs(fract(d*54.)-.5)/54.);
   float lip=smoothstep(.605,.611,d);
   diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.68*stripe),vec3(.66,.42,.08),lip);
   if(abs(vBelt.z)>.152 && vBelt.y>.098)diffuseColor.rgb*=1.55;
  `
    );
    shader.fragmentShader = 'varying vec3 vBelt;\n' + shader.fragmentShader;
    shader.vertexShader =
      'varying vec3 vBelt;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vBelt=position;'
      );
  };
  const steps = new T.InstancedMesh(
    new T.BoxGeometry(1.28, 0.24, run + 0.001),
    metal,
    (stepCount + 1) * 2
  );
  steps.name = 'Moving treads';
  steps.instanceMatrix.setUsage(T.DynamicDrawUsage);
  // The tread stream stays within the same bounds even as it wraps.
  steps.boundingSphere = new T.Sphere(
    new T.Vector3(0, rise / 2, length / 2),
    Math.hypot(rise / 2, length / 2, half) + 0.4
  );
  g.add(steps);
  const m = new T.Matrix4();
  const animate = (time: number) => {
    let index = 0;
    for (const dir of [-1, 1]) {
      const phase = (1 + dir * (((time * beltSpeed) / run) % 1)) % 1;
      for (let j = 0; j <= stepCount; j++) {
        const a = Math.max(0, (j + phase - 1) * run),
          b = Math.min(length, (j + phase) * run);
        m.makeScale(1, 1, Math.max(0.0001, (b - a) / run)).setPosition(
          -dir * (half - 0.76),
          Math.max(h(a), h(b)) - 0.12,
          (a + b) / 2
        );
        steps.setMatrixAt(index++, m);
      }
    }
    steps.instanceMatrix.needsUpdate = true;
  };
  animate(0);
  return animate;
}

export function denon(parent: T.Group, b: Batch) {
  const r = new Relief();
  const light = stone('#f4eee2');
  light.emissive.setHex(0x9c8050);
  const bronze = stone('#554a3d', 0.5, 0.36);
  // Splayed coffers in the concrete soffit. The down-facing quads
  // carry baked corner shading and share one material.
  for (let row = 0; row < 10; row++)
    for (let col = -6; col < 6; col++) {
      const x = (col + 0.5) * 2.2,
        z = 31 + row * 2.1;
      const p = (j: number, t: number, h: number): Point => [
        x + (j === 0 || j === 3 ? -1 : 1) * t,
        y + h,
        z + (j < 2 ? -1 : 1) * t * 0.95455,
      ];
      const y = -1.65;
      for (let j = 0; j < 4; j++) {
        const k = (j + 1) % 4;
        r.quad(0xd1c5b2, p(j, 1.102, 0), p(k, 1.102, 0), p(k, 1, 0), p(j, 1, 0));
        r.quad(
          0xd9cdb9,
          p(j, 1, 0),
          p(k, 1, 0),
          p(k, 0.71, 0.65),
          p(j, 0.71, 0.65),
          j === 0 ? 0.88 : 0.7,
          0.41
        );
      }
      r.quad(0xcfc0aa, p(0, 0.71, 0.65), p(1, 0.71, 0.65), p(2, 0.71, 0.65), p(3, 0.71, 0.65), 0.57);
    }
  r.block(0xc9bba5, 0, -1.05, 30.03, 26.4, 1.25, 0.28);
  r.quad(
    stoneTrim,
    [-13.2, -1.68, 29.75],
    [13.2, -1.68, 29.75],
    [13.2, -0.42, 29.75],
    [-13.2, -0.42, 29.75]
  );
  b.box(light, 0, -1.7, 30.1, 26.2, 0.06, 0.13);
  b.box(light, 0, -1.71, 41.52, 23.8, 0.08, 0.13);
  b.box(light, 0, -1.7, 49.97, 6.9, 0.08, 0.35);
  for (const side of [-1, 1]) {
    b.box(bronze, side * 8, -5.24, 41.69, 9, 0.087, 0.19);
    for (let i = 0; i < 8; i++) {
      const vent = new T.Vector3(side * (4.4 + i * 1.3), -3.15, 41.8);
      const end = vent.clone();
      end.z -= 0.085;
      b.beam(bronze, vent, end, 0.22);
    }
  }
  const concrete = surface(r, 'Denon coffers', parent);
  concrete.material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 concrete;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n concrete=position;'
      );
    shader.fragmentShader =
      'varying vec3 concrete;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
     #include <color_fragment>
     vec2 uv=concrete.xz;
     float streak=sin(uv.x*12.+sin(uv.y*1.8))*sin(uv.x*26.+uv.y*.53);
     float pool=.5+.5*cos(.78*uv.x)*cos(.5*uv.y);
     float raking=.5+.5*cos(uv.x*.39+uv.y*.25);
     float well=smoothstep(-1.67,-1.06,concrete.y);
     diffuseColor.rgb*=(1.07+pool*.37+streak*.089)*mix(1.,.56+.25*raking,well);
     totalEmissiveRadiance+=vec3(.043,.035,.024)*well;
   `
      );
  };
  // Three fabric drops on the right looking towards Denon (+Z).
  const loader = new T.TextureLoader();
  for (const [i, id] of ['mona_lisa', 'napoleon_coronation', 'dying_slave_michelangelo'].entries()) {
    const tex = loader.load('./artworks/denon-' + id + '.webp');
    tex.colorSpace = T.SRGBColorSpace;
    const ratio = [0.62, 0.24, 0.58][i];
    tex.repeat.x = ratio;
    tex.offset.x = (1 - ratio) / 2;
    const panel = new T.Mesh(
      new T.PlaneGeometry(1.91, 5.52),
      new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide })
    );
    panel.rotation.y = Math.PI;
    panel.position.set(-4.55 - i * 1.96, -4.51, 41.49);
    panel.name = 'Denon banner';
    parent.add(panel);
  }
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 640;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e2ded5';
  ctx.fillRect(0, 0, 512, 640);
  ctx.fillStyle = '#312d29';
  ctx.font = 'bold 66px Georgia';
  ctx.fillText('DENON', 36, 104);
  ctx.fillText('↑', 406, 104);
  for (const [i, name] of [
    'Sculptures',
    'Peintures',
    'Galerie d’Apollon',
    'Arts de l’Islam',
  ].entries()) {
    ctx.font = '35px Georgia';
    ctx.fillText(name, 36, 213 + i * 110);
    ctx.font = '23px sans-serif';
    ctx.fillText(
      ['雕塑  403', '绘画  700 – 711', '阿波罗长廊  705', '伊斯兰艺术'][i],
      36,
      250 + i * 110
    );
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  const sign = new T.Mesh(new T.PlaneGeometry(4.41, 5.52), new T.MeshStandardMaterial({ map }));
  sign.rotation.y = Math.PI;
  sign.position.set(5.97, -4.51, 41.55);
  parent.add(sign);
}
