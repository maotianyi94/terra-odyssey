import { installMilo, type MiloLoad } from './MiloLoad';
import type {CulturalHotspot} from '../types';
import {pyramidStair} from './PyramidStair';
import {displayBases} from '../data/louvreDisplays';
import {oldKingdom} from './OldKingdom';
import * as T from 'three';
import { Batch, stone } from './ParisGeometry';
import { Relief, limestoneGLSL, type Point } from './PalaceStone';
import { exhibitModel, createMuseumPlaqueMesh } from './LouvreMasterpieceCollection';
import { apolloGallery, displayGlass } from './RoyalGallery';

const pi = Math.PI;
const pale = 0xe7d9c6;
function mount(group: T.Group, shape: Relief, name: string, noise: T.Texture, metal = 0) {
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: metal ? 0.36 : 0.71,
    metalness: metal,
  });
  material.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: noise };
    s.vertexShader =
      'varying vec3 arch;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n arch=position;');
    s.fragmentShader =
      limestoneGLSL +
      'varying vec3 arch;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 p=vec2(arch.x,arch.y+arch.z);
      diffuseColor.rgb*=limestone(p,arch.y,.23);
      if(arch.y>4.3 && arch.x>129. && arch.z>=58.){
        float lit=exp(-1.52*(arch.y-4.3))*smoothstep(1.7,4.2,abs(arch.x-139.));
        diffuseColor.rgb+=vec3(2.1,.92,.22)*lit;
      }
      diffuseColor.rgb*=.65+.32*smoothstep(.0,1.,arch.y);
    `,
      );
  };
  const mesh = new T.Mesh(shape.geometry(), material);
  mesh.name = name;
  group.add(mesh);
  return mesh;
}

// Use the same ellipse for the soffit, stone lip and end face of each vault.
function archStrip(
  b: Relief,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  length: number,
  shade = 1,
) {
  const point = (i: number, depth: number): Point => [
    x + w * Math.cos((i * pi) / 48),
    y + h * Math.sin((i * pi) / 48),
    z - depth,
  ];
  for (let j = 0; j < 48; j++)
    b.quad(c, point(j, 0), point(j + 1, 0), point(j + 1, length), point(j, length), shade, shade * 0.91);
}

function windowLight() {
  const m = new T.MeshBasicMaterial({ color: 0xeaf5ff });
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec2 paneUV;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n paneUV=uv;');
    s.fragmentShader =
      'varying vec2 paneUV;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
   #include <color_fragment>
   vec2 edge=min(paneUV,1.-paneUV);
   float bar=min(edge.x,edge.y);
   vec2 grid=abs(fract(paneUV*vec2(4.,6.)+.5)-.5);
   float ribs=1.-smoothstep(.012,.035+fwidth(grid.x)*.35,min(grid.x,grid.y));
   diffuseColor.rgb*=(.66+1.03*paneUV.y+.23*sin(34.*paneUV.x))*(.63+.37*smoothstep(.0,.08,bar))*(1.-.46*ribs);
  `,
      );
  };
  return m;
}

function breccia() {
  const m = stone('#ffffff', 0.34, 0.025);
  const texture = new T.TextureLoader().load('./textures/pbr/breccia.webp');
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = 4;
  m.map = texture;
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 slabPos;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `
   vec4 p=vec4(transformed,1.);
   #ifdef USE_INSTANCING
     p=instanceMatrix*p;
   #endif
   slabPos=(modelMatrix*p).xyz;
   #include <project_vertex>`,
      );
    s.fragmentShader =
      'varying vec3 slabPos;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
  vec3 q=slabPos;
  vec3 n=abs(cross(dFdx(q),dFdy(q)));
  vec2 p=n.y>max(n.x,n.z)?q.xz:vec2(q.x+q.z,q.y);
  bool plinth=q.y>.011 && abs(q.x-139.)<.7 && abs(q.z-73.)<.7 && q.y<.91;
  bool redRoom=q.x<120.;
  bool inlay=!redRoom && q.y<.011;
  vec2 uv=p*(plinth?.49:.139);
  if(!redRoom)uv+=.08*texture2D(map,vec2(uv.y,-uv.x)*.69).gr;
  uv+=.061*texture2D(map,uv*.31).rg;
  float a=texture2D(map,uv).r;
  float b=texture2D(map,vec2(uv.y-uv.x,uv.x)*1.87).r;
  float c=texture2D(map,uv*.46).r;
  float vein=smoothstep(.239,.93,a+.24*b);
  vec3 body=redRoom?vec3(.295,.083,.055):vec3(.166,.102,.094);
  body*=.77+.97*c+.44*b;
  vec3 marble=mix(body,vec3(.85,.77,.69),vein*(redRoom?.12:.39));
  vec2 r=abs(q.xz-vec2(139.,73.));
  if(plinth){
    float fold=abs(a+.44*b+.36*c-.43);
    float flow=(1.-smoothstep(.018,.12+fwidth(fold),fold))*.57+.39*smoothstep(.32,.84,a+b*.6);
    marble=mix(vec3(.36,.33,.315)*(.74+.88*c),vec3(.055,.069,.091),flow);
    float foot=1.-smoothstep(.22,.55,length(r*vec2(.91,1.12)));
    marble*=.68+.32*smoothstep(.0,.32,q.y);
    marble*=1.-.52*foot*smoothstep(.82,.87,q.y);
  }
  float seam=1.-smoothstep(.001,.003+fwidth(q.y),abs(fract(q.y*.74+.28)-.5));
  if(inlay){
    vec2 join=abs(fract((q.xz-vec2(139.,73.))*.52+.5)-.5);
    float line=1.-smoothstep(.001,.004+fwidth(join.x),min(join.x,join.y));
    vec3 ray=reflect(normalize(q-cameraPosition),vec3(0.,1.,0.));
    vec2 pane=q.zy+ray.zy*(9.4/max(abs(ray.x),.001));
    float sheen=smoothstep(.9,2.3,pane.y)*(1.-smoothstep(3.45,4.9,pane.y));
    float light=.36+.64*smoothstep(.16,.33,abs(fract(pane.x/4.7)-.5));
    diffuseColor.rgb=(marble*vec3(.61,.60,.68)+sheen*light*vec3(.064,.073,.085))*(1.-.25*line);
    diffuseColor.rgb*=.43+.57*smoothstep(.45,1.39,max(r.x,r.y));
  }else diffuseColor.rgb*=marble*(plinth?1.:(1.-.32*seam)*(.47+.55*smoothstep(0.,1.25,q.y))*(1.-.38*smoothstep(3.64,4.38,q.y)));
 `,
      );
  };
  return m;
}

function statue(
  group: T.Group,
  signal: AbortSignal,
  id: string,
  positions: number[][],
  guide?: CulturalHotspot,
) {
  // Baked normals and ambient occlusion, one shared geometry per work.
  exhibitModel(id)
    .then((model) => {
      if (signal.aborted) return;
      const bounds = new T.Box3().setFromObject(model, true);
      const center = bounds.getCenter(new T.Vector3());
      for (const [x, y, z, h, yaw = 0] of positions) {
        const base = new T.Group(),
          copy = model.clone();
        base.name = 'study:' + id;
        if (guide?.artwork) base.userData.inspectArtwork = guide.artwork;
        base.position.set(x, y, z);
        base.rotation.y = yaw;
        base.scale.setScalar(h / (bounds.max.y - bounds.min.y));
        copy.position.set(-center.x, -bounds.min.y, -center.z);
        base.add(copy);
        group.add(base);
      }
    })
    .catch((e) => console.warn('Architectural sculpture unavailable', id, e));
}

function miloExhibits(g: T.Group, b: Batch, signal: AbortSignal) {
  const metal = stone('#605f5d', 0.36, 0.68);
  metal.customProgramCacheKey = () => '345-satin-steel';
  metal.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 worldP = cameraPosition - (vec4(vViewPosition,0.) * viewMatrix).xyz;
      float lines = worldP.y*1740.;
      float grain = sin(lines)*(1.-smoothstep(.6,3.,fwidth(lines)));
      float edge = pow(1.-clamp(dot(normal,geometryViewDir),0.,1.),2.);
      outgoingLight += vec3(.074,.077,.082)*(.35+.65*edge)*(1.+.18*grain);
      #include <opaque_fragment>
    `);
  };
  const vitrine = displayGlass();
  const pane = vitrine.onBeforeCompile;
  vitrine.customProgramCacheKey = () => '345-glass';
  vitrine.onBeforeCompile = (shader, renderer) => {
    pane.call(vitrine,shader,renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 wp = cameraPosition - (vec4(vViewPosition,0.) * viewMatrix).xyz;
      float haze = sin(wp.z*42.+sin(wp.y*64.))*sin(wp.y*29.+wp.z*13.);
      diffuseColor.a *= .84+.085*haze;
      #include <opaque_fragment>
    `);
  };
  for (const side of [-1, 1]) {
    b.box(metal,139,.694,73+side*1.39,3.13,.035,.04);
    b.box(metal,139+side*1.54,.694,73,.04,.035,2.78);
    for (const dx of [-1.54,1.54]) {
      b.box(metal,139+dx,.35,73+side*1.39,.03,.7,.03);
      b.box(metal,139+dx,.025,73+side*1.39,.112,.036,.112);
    }
  }
  // Ma 400 and Ma 401 are independent studies. The fragments are not joined
  // to the statue. Each mesh has baked occlusion and a measured bounding box.
  const cream=stone('#e6ddcb',.65,.01), ink=stone('#524e45');
  b.box(ink,132,.055,69.5,.55,.11,1.22);
  b.box(cream,132,.632,69.5,.64,1.064,1.34);
  b.box(metal,132,1.166,69.5,.644,.022,1.348);
  b.box(cream,132,1.194,69.5,.64,.037,1.34);
  b.box(vitrine,132,1.486,69.5,.636,.548,1.336);
  for (const side of [-1,1]) {
    const z=69.5+side*.305;
    const hand=side>0;
    b.box(cream,132,1.236,z,.29,.048,.424);
    b.box(metal,132,1.289,z,.013,.06,.013);
    b.box(metal,132,1.315,z,.039,.01,hand?.064:.164);
    const label=createMuseumPlaqueMesh(
      hand?'持苹果的左手残片':'手臂残片',
      hand?'Ma 400  ·  三维示意':'Ma 401  ·  三维示意',.48,.133);
    label.position.set(132.323,1.022,z);
    label.rotation.y=pi/2;
    g.add(label);
    statue(g,signal,hand?'ma400':'ma401',[[132,1.317,z,hand?.16:.115,pi/2]]);
  }
}

function antiques(g: T.Group, b: Batch, noise: T.Texture, signal: AbortSignal, guide?: CulturalHotspot, entry?: MiloLoad) {
  miloExhibits(g,b,signal);
  const proxy = new T.Group();
  const shell = new Batch();
  const aisles = new Relief();
  const red = breccia(),
    stonework = new Relief(),
    edge = stone('#b8aa99'),
    dark = stone('#423934'),
    warm = new T.MeshBasicMaterial({ color: 0xffcf80 });
  const glass = windowLight();
  const x = 139,
    z = 84.78;
  shell.box(red, x, .003, 73, 7.698, .006, 7.698);
  shell.box(red, x, 0.44, 73, 1.24, 0.88, 1.24);
  shell.box(red, x, 2.15, z, 8.7, 4.3, 0.1);
  const end = new T.CircleGeometry(1, 48, 0, pi);
  shell.place(end, red, x, 4.3, z - 0.05, 4.35, 3.06, 1, pi);
  red.side = T.DoubleSide;
  archStrip(stonework, pale, x, 4.3, 84.8, 4.35, 3.06, 26.6);
  for (const sign of [-1, 1]) {
    const cx = x + sign * 7;
    b.box(dark, cx, 2.14, 84.67, 5.31, 4.28, 0.24);
    // Side piers stand forward of a recessed display bay.
    for (const dx of [-1, 1]) shell.box(red, cx + dx * 1.75, 2.13, 84.29, 1.81, 4.26, 0.58);
    shell.box(red, cx, 0.45, 84.29, 1.7, 0.9, 0.58);
    shell.box(red, cx, 3.87, 84.29, 1.7, 0.8, 0.58);
    const cove=stone('#887362');
    b.box(cove, cx, 2.18, 84.51, 1.72, 2.65, 0.07);
    for (let k=0;k<12;k++){
      const a=pi*(k+.5)/12;
      b.box(cove,cx+.84*Math.cos(a),2.22,84.01+.46*Math.sin(a),.234,2.48,.044,
        Math.atan2(-.46*Math.cos(a),-.84*Math.sin(a)));
    }
    b.box(warm,cx,3.43,84.27,1.37,.019,.21);
    if(sign<0){
      statue(g, signal, 'cf5d9dd9', [[cx, 1.35, 84.13, .455, pi]], guide);
      b.box(edge,cx,1.285,84.13,.45,.13,.39);
      const plaque=createMuseumPlaqueMesh('德摩斯梯尼','Ma 237 · 对照陈列',.57,.146);
      plaque.position.set(cx,1.14,83.998);plaque.rotation.y=pi;g.add(plaque);
    }
    b.box(edge,cx,1.14,84.19,.86,.16,.36);
    b.box(edge, cx, 1, 84.25, 1.47, 0.17, 0.54);
    for (const [y, w, t, d] of [
      [4.13, 5.51, 0.22, 0.68],
      [4.29, 5.53, 0.09, 0.78],
      [4.4, 5.58, 0.08, 0.86],
      [4.53, 5.57, 0.13, 0.95],
    ]) {
      shell.box(edge, cx, y, 84.38, w, t, d);
    }
    for (let j = -24; j <= 24; j++) shell.box(edge, cx + j * 0.108, 4.355, 83.95, 0.069, 0.101, 0.13);
    b.box(warm, cx, 4.6, 84.34, 5.42, 0.052, 0.6);
    b.box(edge, cx, 5.9, 84.69, 5.4, 3, 0.23);
    for (let k=-15;k<=15;k++) {
      shell.box(edge,cx+k*.172,4.18,83.98,.126,.147,.145,pi/4);
    }
    archStrip(aisles, 0xd6b28a, cx, 4.57, 84.52, 2.68, 2.8, 26.2, 0.93);
    const sx = x + sign * 9.61;
    for (const [mid, length] of sign > 0
      ? [
          [63, 9.7],
          [79, 9.6],
        ]
      : [
          [65, 13.5],
          [81, 5.8],
        ]) {
      shell.box(red, sx, 2.16, mid, 0.37, 4.32, length);
      b.box(edge, sx, 4.4, mid, 0.57, 0.21, length);
      b.box(dark, sx, 0.28, mid, 0.53, 0.56, length);
      b.box(warm, sx, 4.55, mid, 0.65, 0.065, length);
      const n = Math.floor(length / 3.5);
      for (let i = 0; i < n; i++) {
        const p = mid + ((i + 0.5) / n - 0.5) * length;
        b.box(glass, sx - sign * 0.21, 2.7, p, 0.055, 3.12, 2.35);
        for (const side of [-1, 1]) b.box(edge, sx - sign * 0.28, 2.7, p + side * 1.2, 0.27, 3.21, 0.13);
        b.box(edge, sx - sign * 0.26, 1.1, p, 0.31, 0.15, 2.61);
      }
    }

    // Leave the front approach open.
    for (const j of [0, 1]) {
      shell.box(red, x + sign * (3.92 + 0.31 * j), 0.006, 73, 0.15 + 0.09 * j, 0.009, 8.65);
      shell.box(red, x, 0.006, 73 + sign * (3.92 + 0.31 * j), 7.8, 0.009, 0.15 + 0.09 * j);
    }
  }
  for (const z of [58.3, 65, 77.95, 83.96])
    archStrip(stonework, 0xd7c8ad, x, 4.3, z, 4.32, 3.015, 0.23, 0.87);
  mount(g, aisles, 'Milo side vaults', noise);
  const vault = mount(proxy, stonework, 'Milo barrel vault', noise);
  shell.finish(proxy, false);
  proxy.name = 'Milo proxy';
  g.add(proxy);
  // On direct arrival the download is already in flight. From an adjacent
  // passage, wait for the vault to be visible and close before doing any work.
  let pending = false, retry = 0, attempts = 0;
  function install(load?: MiloLoad) {
    pending = true;
    attempts++;
    installMilo(g, proxy, signal, load).then((loaded) => {
      if (!loaded) { attempts--; pending = false; }
    }).catch(err => {
      if (signal.aborted) return;
      console.warn('Room 345 retained the base mesh', err);
      retry = performance.now() + 15000;
      pending = false;
    });
  }
  if (entry) install(entry);
  vault.onBeforeRender = (_, _scene, camera) => {
    if (pending || signal.aborted || attempts >= 2 || performance.now() < retry) return;
    const { x, y, z } = camera.position;
    if (Math.abs(y) > 5 || (x - 139) ** 2 + (z - 73) ** 2 > 14 ** 2) return;
    install();
  };
}

function tribune(g: T.Group, b: Batch, signal: AbortSignal, noise: T.Texture) {
  const ivory = stone('#e0d2bc'),
    cream = stone('#f2e5ce'),
    shade = stone('#998876');
  const carving = new Relief();
  const columns = [133.75, 136.85, 141.15, 144.25];
  statue(
    g,
    signal,
    'maiden',
    columns.map((x) => [x, 0.54, 25.7, 3.45, x < 139 ? 0.09 : -0.09]),
  );
  for (const x of columns) {
    carving.turn(
      0xd9c9ad,
      x,
      25.7,
      [
        [0, 0.66],
        [0.1, 0.66],
        [0.13, 0.61],
        [0.17, 0.63],
        [0.24, 0.56],
        [0.43, 0.54],
        [0.47, 0.61],
        [0.54, 0.61],
      ],
      24,
      0.055,
    );
    b.box(ivory, x, 4.06, 24.65, 1, 0.16, 3.29);
  }
  // Recessed oak doors folded against the returns of the stair opening.
  const oak = stone('#513626');
  for (const sign of [-1, 1]) {
    b.box(oak, 139 + sign * 2.91, 2, 23.97, 0.13, 4, 1.6);
    for (const y of [0.6, 1.73, 3.08]) {
      b.box(shade, 139 + sign * 2.83, y, 23.97, 0.05, 0.99, 1.35);
      b.box(oak, 139 + sign * 2.8, y, 23.97, 0.05, 0.89, 1.25);
    }
    const core = 139 + sign * 4.82;
    b.box(shade, core, 2.78, 23.66, 2.38, 1.27, 0.2);
    b.box(oak, core, 2.78, 23.78, 2.13, 1.06, 0.12);
    for (let i = -10; i <= 10; i++) {
      const dx = i * 0.12;
      b.box(cream, core + dx, 3.57 - 0.14 * dx * dx, 23.71, 0.104, 0.12, 0.24);
    }
  }
  for (const sign of [-1, 1]) {
    const x = 139 + sign * 1.42;
    for (const z of [23.13, 24.55, 25.89]) b.box(shade, x, 0.45, z, 0.032, 0.9, 0.032);
    b.box(shade, x, 0.91, 24.53, 0.045, 0.04, 2.86);
  }
  b.box(oak, 139, 3.91, 23.59, 6, 0.19, 1.1);
  b.box(ivory, 139, 5.73, 23.29, 6.4, 3.51, 0.23);
  for (const sign of [-1, 1]) {
    for (const x of [139 + sign * 6.9, 139 + sign * 7.83]) {
      carving.turn(
        0xd6c6b2,
        x,
        24.54,
        [
          [0, 0.53],
          [0.25, 0.53],
          [0.34, 0.42],
          [0.42, 0.46],
          [0.52, 0.37],
          [3.8, 0.33],
          [3.98, 0.48],
          [4.19, 0.53],
        ],
        32,
        0.1,
      );
    }
    b.box(shade, 139 + sign * 5.36, 2.2, 23.34, 3.97, 4.4, 0.27);
    b.box(ivory, 139 + sign * 5.36, 2.2, 23.46, 3.88, 4.23, 0.22);
    b.box(cream, 139 + sign * 3.07, 2.05, 23.48, 0.26, 4.1, 0.32);
  }
  for (const [h, d, c] of [
    [4.1, 3.55, ivory],
    [4.22, 3.7, shade],
    [4.36, 3.73, cream],
    [4.49, 3.86, ivory],
    [4.62, 3.98, cream],
  ] as const)
    b.box(c, 139, h, 24.43, 12.87, 0.15, d);
  for (let i = -46; i <= 46; i++) b.box(ivory, 139 + 0.137 * i, 4.22, 26.32, 0.089, 0.12, 0.134);
  for (let i = -20; i <= 20; i++) {
    const x = 139 + i * 0.302;
    if (i % 10 === 0) b.box(cream, x, 5.08, 26, 0.33, 0.85, 0.39);
    else
      carving.turn(
        pale,
        x,
        26,
        [
          [4.66, 0.125],
          [4.78, 0.125],
          [4.83, 0.078],
          [4.94, 0.109],
          [5.2, 0.058],
          [5.35, 0.121],
          [5.4, 0.121],
        ],
        8,
      );
  }
  // Deep shadow behind the gallery balusters and carved fans above the figures.
  b.box(shade,139,5.06,25.72,12.35,.71,.055);
  for(let j=-17;j<=17;j++){
    for(let k=0;k<10;k++){
      const petal=(n:number,r:number):Point=>{
        const a=pi*n/10;
        return [139+j*.353+.172*r*Math.cos(a),4.313+.156*r*Math.sin(a),26.385+.045*r*(n%2)];
      };
      carving.quad(pale,petal(k,.06),petal(k+1,.06),petal(k+1,1),petal(k,1),.43,.94);
    }
  }
  for(const x of columns){
    for(let j=0;j<18;j++){
      const a=j*pi/9;
      const leaf=(angle:number,r:number,y:number):Point=>[x+r*Math.cos(angle),y,25.7+r*Math.sin(angle)];
      carving.quad(pale,leaf(a-.125,.267,3.86),leaf(a+.125,.267,3.86),leaf(a+.1,.398,4.052),leaf(a-.1,.398,4.052),.51,1.13);
    }
  }
  b.box(cream, 139, 5.47, 26, 12.6, 0.115, 0.45);
  archStrip(carving, pale, 139, 4.37, 58, 9.71, 3.07, 34.82);
  for (const z of [26.21, 33, 41, 49, 57.9])
    archStrip(carving, 0xc9b79d, 139, 4.37, z, 9.68, 3.03, 0.23);
  b.box(ivory, 139, 5.95, 58, 10, 3.1, 0.28);
  const window = windowLight();
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const x = 139 + s * 9.63,
        z = 28 + i * 6.4;
      b.box(ivory, x, 4.22, z, 0.62, 0.32, 6.4);
      b.box(window, x + s * 0.115, 2.48, z, 0.08, 3.1, 2.61);
      b.box(cream,x-s*.07,3.39,z,.25,.052,2.64);
      b.box(cream,x-s*.07,2.48,z,.23,3.09,.056);
      for(const k of [-1,1]){
        b.box(shade,x-s*.034,2.49,z+1.345*k,.53,3.08,.104);
        b.box(ivory,x-s*.18,2.49,z+1.48*k,.56,3.22,.194);
      }
      b.box(shade,x,.194,z,.44,.36,6.395);
      b.box(cream,x-.13*s,.41,z,.46,.073,6.39);
      b.box(cream, x - s * 0.19, 0.9, z, 0.31, 0.15, 2.88);
      for (const u of [-1, 1]) b.box(cream, x - s * 0.15, 2.5, z + 1.38 * u, 0.35, 3.12, 0.15);
    }
  mount(g, carving, 'Musicians gallery', noise);
}

function augustus(g: T.Group, b: Batch, signal: AbortSignal, noise: T.Texture) {
  const crimson = breccia(),
    basalt = stone('#393234', 0.31),
    ivory = stone('#f1e5d2'),
    bronze = stone('#b38445', 0.31, 0.63),
    glass = windowLight();
  const vitrine = displayGlass();
  b.box(crimson, 110, 2.37, 105.51, 17.54, 4.74, 0.48);
  const trim = new Relief();
  archStrip(trim, 0xf5deb9, 110, 4.71, 105.75, 8.68, 2.61, 20.5);
  const niche = new T.Mesh(new T.CircleGeometry(1, 36, 0, pi), ivory);
  niche.scale.set(1.78, 1.72, 1);
  niche.position.set(110, 2.6, 105.22);
  niche.material.side = T.DoubleSide;
  g.add(niche);
  b.box(ivory, 110, 1.3, 105.24, 3.56, 2.61, 0.05);
  for (const x of [104.42, 107.65, 112.35, 115.58]) {
    b.column(basalt, x, 2.24, 105, 0.46, 4.48);
    trim.turn(
      0xd4aa5a,
      x,
      105,
      [
        [4.18, 0.24],
        [4.26, 0.26],
        [4.34, 0.23],
        [4.58, 0.38],
        [4.71, 0.4],
      ],
      24,
      0.14,
    );
    b.box(bronze, x, 4.67, 105, 0.83, 0.18, 0.88);
  }
  b.box(ivory, 110, 0.12, 104.12, 15.4, 0.24, 2.64);
  for (const x of [105.9, 110, 114.1]) b.box(ivory, x, 0.44, 104.18, x === 110 ? 2 : 3.65, 0.42, 1.56);
  statue(g, signal, 'sar', [[105.9, 0.65, 104.18, 1.16, pi]]);
  statue(g, signal, 'tomb', [[114.1, 0.65, 104.18, 0.92, pi]]);
  statue(g, signal, 'torso', [[110, 0.65, 104.18, 2.74, pi]]);
  const gilded = new Relief();
  // Stepped gilt archivolts and recessed fan panels above the statue bays.
  for (const [cx, width, high] of [
    [110, 3.05, 2.24],
    [104.78, 1.91, 1.49],
    [115.22, 1.91, 1.49],
  ]) {
    const at = (a: number, r: number, depth: number): Point => [
      cx + width * r * Math.cos(a),
      4.77 + high * r * Math.sin(a),
      105.18 - depth,
    ];
    for (let k = 0; k < 40; k++) {
      const a = (k * pi) / 40,
        c = ((k + 1) * pi) / 40;
      for (const [r0, r1, p, q, color] of [
        [0, 0.51, 0, 0, 0x843c29],
        [0.51, 0.56, 0, 0.16, 0xe6bf68],
        [0.56, 0.89, 0.16, 0.04, 0xb88543],
        [0.89, 0.92, 0.04, 0.2, 0xffdf8e],
        [0.92, 0.98, 0.2, 0.13, 0xa6702e],
        [0.98, 1, 0.13, 0.25, 0xf5d282],
      ]) {
        gilded.quad(
          color,
          at(a, r0, p),
          at(a, r1, q),
          at(c, r1, q),
          at(c, r0, p),
          k % 2 ? 0.68 : 1.08,
          1,
        );
      }
      const [x, y, z] = at(a, 0.951, 0.196);
      b.box(bronze, x, y, z, 0.068, 0.081, 0.076);
    }
  }

  for (let i = 0; i <= 4; i++) {
    const z = 85.68 + i * 4.93;
    archStrip(gilded, 0xc79349, 110, 4.71, z, 8.67, 2.52, 0.39);
    for (const t of [-0.05, 0.4]) archStrip(gilded, 0xf4d391, 110, 4.71, z - t, 8.56, 2.45, 0.065);
  }
  for (const s of [-1, 1]) {
    const x = 110 + s * 8.62;
    b.box(crimson, x, 2.33, 95.44, 0.4, 4.66, 20.5);
    b.box(basalt, x - s * 0.17, 0.26, 95.45, 0.24, 0.52, 20.54);
    for (let j = 0; j < 4; j++) {
      const z = 87.92 + j * 4.93;
      b.box(glass, x - s * 0.21, 2.75, z, 0.11, 3.37, 2.62);
      b.box(ivory, x - s * 0.36, 1, z, 0.55, 0.15, 3.02);
      for (const k of [-1, 1]) b.box(ivory, x - s * 0.24, 2.75, z + k * 1.42, 0.58, 3.48, 0.22);
    }
    for (const y of [4.51, 4.69, 4.8]) {
      b.box(bronze, x - s * 0.22, y, 95.42, 0.61, 0.09, 20.47);
      if (s > 0) b.box(bronze, 110, y, 105.21, 17.4, 0.09, 0.83);
    }
    const px = 110 + s * 6;
    b.box(ivory, px, 0.13, 94, 1.26, 0.26, 1.26);
    b.box(ivory, px, 0.73, 94, 0.78, 1.12, 0.78);
    b.box(vitrine, px, 1.28, 94, 1.08, 2.02, 1.08);
    for (const u of [-0.54, 0.54]) {
      for (const v of [-0.54, 0.54]) b.box(basalt, px + u, 1.28, 94 + v, 0.009, 2.02, 0.009);
      b.box(bronze, px + u, 2.29, 94, 0.015, 0.018, 1.1);
      b.box(bronze, px, 2.29, 94 + u, 1.1, 0.018, 0.015);
    }
    const label = createMuseumPlaqueMesh(
      s > 0 ? '女性肖像 · 陈列示意' : '女祭司头像 · 陈列示意',
      s > 0 ? 'Portrait of a Woman · Abby Gancz' : 'Head of a Priestess · kemcclin',
      0.58,
      0.164,
    );
    label.position.set(px - s * 0.394, 1.045, 94);
    label.rotation.y = (-s * pi) / 2;
    g.add(label);
    statue(g, signal, s > 0 ? 'female' : 'priest', [[px, 1.29, 94, 0.73, (-s * pi) / 2]]);
  }
  mount(g, trim, 'Augustus shell', noise);
  mount(g, gilded, 'Gilt archivolts', noise, 0.56);
}

function atrium(g: T.Group, b: Batch) {
  pyramidStair(g,b);
  const rail = displayGlass();
  const stonework = stone('#c9b79e'),
    dark = stone('#61554b'),
    steel = stone('#353c41', 0.46, 0.34);
  for (const side of [-1, 1]) {
    for (const material of [steel, rail]) {
      const h = material === steel ? 0.052 : 0.91,
        y = material === steel ? 1.18 : 0.7;
      b.box(material, 0, y, side * 14, 28, h, 0.042);
      if (side < 0) for (const [z,length] of [[-8.5,11],[9.93,8.14]]) b.box(material, -14, y, z, 0.042, h, length);
      else b.box(material, 14, y, 0, 0.042, h, 28);
    }
    // Clear the west stair opening. Face the existing edge from below.
    const parts = side === -1 ? [-8.56, 8.56] : [0];
    for (const z of parts) b.box(stonework, side * 13.76, -0.91, z, 0.44, 1.82, z ? 10.88 : 28);
    b.box(stonework, 0, -0.91, side * 13.76, 27.7, 1.82, 0.44);
    for (let i = -6; i <= 6; i++) {
      b.box(dark, i * 2, -0.85, side * 13.52, 0.013, 1.69, 0.02);
      if (side === 1 || Math.abs(i) > 1) b.box(dark, side * 13.52, -0.85, i * 2, 0.02, 1.69, 0.013);
    }
    // Paired load-bearing blades and recessed beams outside the escalator path.
    for (const sign of [-1, 1]) {
      for (const off of [-0.47, 0.47])
        b.box(stonework, side * 14.52 + off, -5.61, sign * 14.48, 0.81, 8.78, 1.71);
      b.box(stonework, side * 14.52, -1.66, sign * 14.48, 2, 0.38, 2);
    }
    for (let i = 0; i < 10; i++)
      b.box(stonework, side * 20.86, -1.04, 2.94 * i - 13.23, 13.93, 0.86, 0.36);
    for (let i = 0; i < 6; i++) b.box(stonework, side * (14.28 + i * 2.64), -1.05, 0, 0.32, 0.83, 28);
  }
  // Nodes, tie rods and cable courses follow the same diamond lattice as the outer glazing.
  const joint = new T.OctahedronGeometry(.5);
  for (let f = 0; f < 4; f++) {
    const at = (i: number, j: number, inset = 0) =>
      new T.Vector3(
        -17.5 + (17.5 * j) / 18 + inset,
        (21 * j) / 18 - inset * 0.84,
        -17.5 + (35 * (i + j * 0.5)) / 18,
      ).applyAxisAngle(new T.Vector3(0, 1, 0), (f * pi) / 2);
    const start = f === 0 ? 4 : 0;
    for (let j = Math.max(1, start); j < 18; j++) {
      b.beam(steel, at(0, j, 0.035), at(18 - j, j, 0.035), 0.021);
      for (let i = 1; i < 18 - j; i++) {
        const p = at(i, j, 0.064);
        b.place(joint,steel,p.x,p.y,p.z,.21,.18,.21);
        if ((i + j) % 3 === 0) {
          const q = at(i, j, 0.46);
          b.place(joint,steel,q.x,q.y,q.z,.146,.146,.146);
          b.beam(steel,q,at(i,j+1,.046),.015);
          b.beam(steel,q,at(i+1,j-1,.046),.015);
          b.beam(steel, p, q, 0.04);
          b.beam(steel, q, at(i - 1, j, 0.04), 0.019);
          b.beam(steel, q, at(i + 1, j, 0.04), 0.019);
        }
      }
    }
  }
}
// Height, scan-to-front quarter turns and plinth height. The arrangement
// groups related subjects and is labelled separately from the permanent route.
type Study=[title:string,height:number,turn:number,base:number,artist:string,era:string,ark:string];
const scans:Record<string,Study>={
 '344c5cd0':['马恩河 · La Marne',2.16,0,.72,'Antoine Coysevox','18 世纪初','cl010094812'],
 '40b46675':['塞纳河 · La Seine',2.788,0,.64,'Antoine Coysevox','18 世纪初','cl010092012'],
 '556f5c70':['骑飞马的名望女神',3.15,0,.93,'Antoine Coysevox','约 1702','cl010092011'],
 'b1cd021c':['骑飞马的墨丘利',3.15,0,.93,'Antoine Coysevox','约 1702','cl010092009'],
 'e091d1ff':['海神尼普顿',1.855,0,.72,'Antoine Coysevox','18 世纪初','cl010094811'],
 'f7d231fd':['安菲特里忒',.97,-1,.95,'Jacques Prou','18 世纪初','cl010094828'],
 'fe0be7c5':['阿瑞图萨',.99,-1,.95,'Claude Poirier','18 世纪初','cl010095621'],
 '700acde1':['斯巴达克斯',2.125,-1,.52,'Denis Foyatier','1830','cl010089421'],
 'f21d998c':['菲洛皮门',2.297,0,.52,'David d’Angers','19 世纪','cl010091414'],
 '6af179b9':['埃涅阿斯与安喀塞斯',2.64,-1,.52,'Pierre Lepautre','18 世纪初','cl010092119'],
 'e5dc1871':['阿里娅与帕埃图斯',2.65,-1,.52,'Théodon / Lepautre','17–18 世纪','cl010092120'],
 '406f98c4':['休息的猎人',1.77,0,.67,'Nicolas Coustou','18 世纪初','cl010091987'],
 'da84d976':['狄安娜',1.8,0,.66,'Anselme Flamen','17 世纪末','cl010094785'],
 'e0440050':['猎人与野猪',2.1,-1,.54,'Nicolas Coustou','18 世纪初','cl010201524'],
 '660fb742':['大理石饰瓶',1,0,1.04,'作者待考','年代待考',''],
 'cf5d9dd9':['德摩斯梯尼',.455,0,1.35,'古代雕塑 · Ma 237','古典肖像','cl010276267']
};
function studyGuide(id:string,x:number,y:number,z:number):CulturalHotspot{
 const [title,,turn,,artist,year,ark]=scans[id];
 const room=y===-5?'102 马利中庭':id==='cf5d9dd9'?'345 维纳斯厅':'403 雕塑廊';
 const subtitle=room+(y===-5?' · 主题陈列':' · 跨厅对照');
 const summary=artist+' · '+year;
 const note='依据实物扫描制作的轻量模型。展示位置为场景编排。';
 const hint='拖动雕塑旋转，查看轮廓和背面的雕刻。';
 return {
  id:'paris-v2-study-'+id,title:subtitle+' · '+title,era:year,category:'馆藏真迹',
  position:[x,y,z],triggerRadius:2.75,summary,narration:note,bestTimeHint:hint,
  artwork:{id:'study-'+id,title,subtitle,artist,year,medium:'大理石',canvasStyle:'winged_victory',
   description:note,highlights:[hint],sculpture:{asset:id,title,yaw:turn*pi/2},
   catalogueUrl:ark?'https://collections.louvre.fr/ark:/53355/'+ark:undefined}
 };
}
function sculptureStudy(id:string,g:T.Group,b:Batch,signal:AbortSignal){
 const [,x,y,z,w,d]=displayBases.find(row=>row[0]===id)!;
 const [title,h,turn,base]=scans[id], dir=z<(y===0?74:-104)?1:-1;
 const angle=dir===1?0:pi, face=stone('#e3d7c3');
 b.box(stone('#756352'),x,y+.035,z,w-.12,.07,d-.12);
 b.box(face,x,y+base/2,z,w-.05,base-.11,d-.05);
 b.box(face,x,y+base-.037,z,w,.074,d);
 const label=createMuseumPlaqueMesh(title,y===0?'法国雕塑 · 对照陈列':'马利中庭 · 主题陈列',.66,.18);
 label.rotation.y=angle;label.position.set(x,y+base-.21,z+dir*(d/2-.021));g.add(label);
 const guide = studyGuide(id, x, y, z);
 statue(g, signal, id, [[x, y + base, z, h, angle + turn * pi / 2]], guide);
 return guide;
}
// Recessed stone bays surround the sculpture groups. Keep the doorway in
// the north wall of 403 and the cross-aisle at the east end of Marly clear.
function sculptureBays(b:Batch,marly:boolean) {
 const masonry=stone('#d9c7ab'), moulding=stone('#e9ddc8'), shadow=stone('#756457');
 const lower=windowLight();
 lower.color.set('#756f62');
 const light=windowLight();
 const pier=marly?7.2:4.02;
 const floor=marly?-5:0;
 const arch=new T.CircleGeometry(1,18,0,pi);
 const panel=new T.PlaneGeometry();
 for(const side of [-1,1]){
  const z=marly?(side===1?-124.73:-88.27):(side===1?64.28:84.72);
  const mid=marly?-43:-40;
  const yaw=side===1?0:pi;
  const gap=marly?8.9:8.7;
  const radius=marly?2.4:1.56;
  const start=floor+(marly?1.64:1.08);
  const spring=floor+pier;
  const top=spring+radius;
  const extent=marly?3:4;
  for(let j=marly?-2:-4;j<=extent;j++){
    const x=mid+gap*j;
    const fill=marly?lower:light;
    b.place(panel,fill,x,(start+spring)/2,z,2*radius,spring-start,1,yaw);
    b.place(arch,fill,x,spring,z,radius,radius,1,yaw);
    b.box(moulding,x,spring,z+side*.12,2*radius,.112,.18);
    b.box(moulding,x,start-.09,z+side*.135,2*radius+.64,.18,.59);
    b.box(masonry,x,floor+.33,z+side*.1,gap,.59,.31);
    b.box(moulding,x,top+.58,z+side*.14,gap,.24,.52);
    b.box(shadow,x,top+.39,z+side*.09,gap,.09,.31);
    for(const a of [-1,1]){
      const cx=x+a*(radius+.177);
      b.box(masonry,cx,(start+spring)/2,z+side*.147,.35,spring-start,.36);
      b.box(moulding,cx,spring,z+side*.2,.46,.24,.49);
      b.box(moulding,x+a*radius*.38,(start+spring)/2,z+side*.063,.066,spring-start,.11);
    }
    for(let k=0;k<16;k++){
      const angle=(k+.5)*pi/16;
      b.box(k===7||k===8?moulding:masonry,x+Math.cos(angle)*(radius+.145),
        spring+Math.sin(angle)*(radius+.145),z+side*.14,.348,(radius+.21)*.196,.35,0,
        new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),angle));
    }
    if(marly){
      b.box(moulding,x,top+1.26,z+side*.14,gap,.27,.64);
      b.box(light,x,top+3.49,z,3.12,3.4,.12);
      for(const off of [-1.62,0,1.62])b.box(masonry,x+off,top+3.49,z+side*.17,.15,3.49,.32);
      for(const off of [-1.8,1.8])b.box(moulding,x,top+3.49+off,z+side*.2,3.7,.2,.52);
    }
  }
 }
}
export function furnish(
  id: string,
  g: T.Group,
  signal: AbortSignal,
  noise: T.Texture,
  masonry: T.MeshStandardMaterial,
  entry?: MiloLoad,
) {
  const b = new Batch();
  const guide = scans[id]? sculptureStudy(id,g,b,signal) :
    id==='345'? studyGuide('cf5d9dd9',132,0,84.13) : undefined;
  if(id==='102'||id==='403')sculptureBays(b,id==='102');
  if (id === '635') oldKingdom(g,b,noise);
  if (id === '345') antiques(g, b, noise, signal, guide, entry);
  if (id === '348') tribune(g, b, signal, noise);
  if (id === '410') augustus(g, b, signal, noise);
  if (id === 'pyramid') atrium(g, b);
  if (id === '705') apolloGallery(g, b, windowLight());
  b.finish(g, false, masonry);
  return guide;
}
