import * as T from 'three';
import { vessels } from '../data/oldKingdom';
import { egyptCases } from '../data/louvreDisplays';
import { Batch, stone } from './ParisGeometry';
import { displayGlass } from './RoyalGallery';
import { Relief } from './PalaceStone';

const palette: Record<string, [number, string]> = {
  terre: [0xc47b4e, '陶'],
  albâtre: [0xf3cea1, '雪花石'],
  diorite: [0x4c504f, '闪长岩'],
  pierre: [0xc7a781, '石'],
  gneiss: [0x747573, '片麻岩'],
  grauwacke: [0x646358, '杂砂岩'],
};
const forms: Record<string, string> = {
  coupe: '杯',
  coupelle: '小碟',
  'coupe à gorge': '沿口杯',
  bol: '碗',
  coquetier: '高足杯',
  pot: '罐',
  jarre: '贮罐',
  flacon: '长颈瓶',
  vase: '瓶',
  'vase miniature': '微型瓶',
  'vase à onguent': '香膏罐',
  gobelet: '饮杯',
};

// Profiles run from foot to lip and back into the hollow. Bake shadow inside
// the vessel and at its foot, preserving the catalogue height and diameter.
function vessel(form: Relief, index: number, x: number, y: number, z: number) {
  const [id, type, material, cm, diameter] = vessels[index];
  const tint = palette[material][0],
    h = cm * 0.01,
    r = diameter * 0.005;
  const variation = Number(id.slice(-2)) * 0.0016;
  const wide = type.startsWith('coupe') || type === 'bol' || type === 'gobelet';
  const neck = type === 'coquetier' || wide ? 0.93458 : type === 'flacon' ? 0.32 : type === 'pot' ? 0.79 : 0.51 + variation;
  const foot = type === 'coquetier' ? 0.51 : 0.42 + variation;
  const shell = wide
    ? [
        [0, foot],
        [0.06, foot],
        [0.13, 0.51],
        [0.34, 0.76],
        [0.58, 0.9],
        [0.91, 0.985],
      ]
    : type === 'coquetier'
      ? [
          [0, foot],
          [0.075, foot],
          [0.14, 0.24],
          [0.4, 0.22],
          [0.49, 0.61],
          [0.75, 0.94],
          [0.91, 1],
        ]
      : [
          [0, foot],
          [0.045, foot],
          [0.16, 0.7],
          [0.45 + variation, 1],
          [0.73, 0.93],
          [0.84, neck],
          [0.913, neck],
        ];
  const profile = [
    ...shell,
    [0.95, neck * 1.07],
    [1, neck * 1.06],
    [1, neck * 0.88],
    [0.91, neck * 0.87],
    ...shell
      .slice(2, -1)
      .reverse()
      .map(([v, radius]) => [v, radius * 0.89]),
    [0.12, 0],
  ];
  const segments = diameter > 10 ? 24 : 16;
  const points = profile.map(([t, radius]) =>
    Array.from({ length: segments }, (_, j): [number, number, number] => {
      const angle = (j * 2 * Math.PI) / segments;
      const size = radius * r * (1 + 0.018 * (1 - radius) * Math.sin(angle * 3 + index + t));
      return [x + size * Math.sin(angle), y + h * t, z + size * Math.cos(angle)];
    }),
  );
  const value = (i: number) =>
    i === 0 ? 0.47 : i < shell.length + 3 ? 1.05 - variation : 0.3 + 0.23 * profile[i][0];
  for (let i = 1; i < points.length; i++)
    for (let j = 0; j < segments; j++) {
      const k = (j + 1) % segments;
      form.quad(
        tint,
        points[i - 1][j],
        points[i - 1][k],
        points[i][k],
        points[i][j],
        value(i - 1),
        value(i),
      );
    }
}
export function oldKingdom(group: T.Group, b: Batch, noise: T.Texture) {
  const steel = stone('#493e32', 0.32, 0.48),
    enamel = stone('#e5dac9', 0.56, 0.01),
    glass = displayGlass();
  const light = new T.MeshBasicMaterial({ color: 0xffefce });
  const body = new Relief();
  for (const [i, [x, z]] of egyptCases.entries()) {
    const side = x < 285 ? 1 : -1;
    const yaw = (side * Math.PI) / 2;
    b.box(steel, x, 8.06, z, 0.78, 0.12, 2.61);
    b.box(enamel, x, 8.52, z, 0.88, 0.86, 2.73);
    b.box(steel, x, 8.96, z, 0.9, 0.04, 2.75);
    b.box(enamel, x, 8.995, z, 0.884, 0.03, 2.74);
    b.box(glass, x, 9.45, z, 0.87, 0.88, 2.71);
    b.box(steel, x, 9.91, z, 0.91, 0.044, 2.76);
    b.box(light, x, 9.881, z, 0.68, 0.013, 2.45);
    b.box(enamel, x - side * 0.208, 9.154, z, 0.41, 0.29, 2.7);
    for (const end of [-1, 1])
      for (const edge of [-1, 1])
        b.box(steel, x + edge * 0.433, 9.45, z + end * 1.353, 0.019, 0.9, 0.019);
    const canvas = document.createElement('canvas');
    canvas.width = 1536;
    canvas.height = 144;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#efe5d2';
    ctx.fillRect(0, 0, 1536, 144);
    ctx.fillStyle = '#382e22';
    ctx.textAlign = 'center';
    ctx.font = 'bold 21px Georgia, serif';
    ctx.fillText('635    /    ANCIEN EMPIRE     ·     古王国    /    器形复原     ' + (i + 1), 768, 26);
    for (let j = 0; j < 12; j++) {
      const col = j % 6,
        rear = j >= 6,
        index = i * 12 + j;
      const [id, type, material, h, d] = vessels[index];
      const cz = z - side * (col - 2.5) * 0.44,
        cx = x + side * (rear ? -0.196 : 0.203);
      const lift = h < 9 ? 0.09 : 0.012,
        base = rear ? 9.299 : 9.01;
      b.box(enamel, cx, base + lift / 2, cz, 0.315, lift, 0.369);
      vessel(body, index, cx, base + lift, cz);
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(
        palette[material][1] + forms[type] + '  ' + h + ' × ' + d + ' cm',
        128 + 256 * col,
        rear ? 53 : 107,
        245,
      );
      ctx.font = '18px Georgia';
      ctx.fillText(id, 128 + 256 * col, rear ? 74 : 128);
    }
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const strip = new T.Mesh(new T.PlaneGeometry(2.64, 0.248), new T.MeshBasicMaterial({ map }));
    strip.rotation.y = yaw;
    strip.position.set(x + side * 0.442, 8.797, z);
    group.add(strip);
  }
  const ceramic = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.46 });
  ceramic.onBeforeCompile = (s) => {
    s.uniforms.grit = { value: noise };
    s.vertexShader =
      'varying vec3 ware;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n ware=position;');
    s.fragmentShader =
      'varying vec3 ware;uniform sampler2D grit;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 p=vec2(ware.x+ware.z,ware.y);
      float grain=texture2D(grit,p*2.3).r-.5;
      float band=texture2D(grit,vec2(p.x*.38,p.y*1.8+grain*.02)).r-.5;
      diffuseColor.rgb*=1.+.23*grain+.44*band;
    `,
      );
  };
  const display = new T.Mesh(body.geometry(), ceramic);
  display.name = '635:ge1';
  group.add(display);
}
