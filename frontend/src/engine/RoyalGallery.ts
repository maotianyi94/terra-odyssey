import * as T from 'three';
import { Batch, stone } from './ParisGeometry';
import { Relief, type Point } from './PalaceStone';
const pi = Math.PI;
const gold = 0xd5aa61,
  ivory = 0xf3e4c6;

// Fresnel and soft reflected window mullions, single pass, no transmission buffer.
export function displayGlass() {
  const m = new T.MeshStandardMaterial({
    color: 0xc1daed,
    transparent: true,
    opacity: 0.08,
    roughness: 0.16,
    depthWrite: false,
  });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
     vec3 view=normalize(vViewPosition);
     vec3 r=inverseTransformDirection(reflect(-view,normal),viewMatrix);
     float edge=1.-abs(dot(view,normal));
     float x=fract((r.x+r.z+.18*r.y)*1.95);
     float light=smoothstep(.07,.1,x)*(1.-smoothstep(.34,.38,x))*smoothstep(-.21,.29,r.y);
     light*=.53+.47*smoothstep(.0,.023,abs(x-.222));
     outgoingLight=mix(vec3(.24,.33,.37),vec3(.95,1.2,1.5),light);
     diffuseColor.a=.093+.39*edge*edge+.27*light;
     #include <opaque_fragment>`,
    );
  };
  return m;
}
function ornament(g: T.Group, form: Relief, name: string) {
  const detail = new T.Mesh(
    form.geometry(),
    new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      metalness: 0.52,
      roughness: 0.335,
      envMapIntensity: 1.55,
    }),
  );
  detail.name = name;
  g.add(detail);
}

// A historical display, not a scan. Openwork arches leave the velvet cap
// visible between the eight ribs, including when viewed from the short sides.
function crown(g: T.Group, b: Batch, metal: T.Material, oak: T.Material) {
  const x = 107,
    z = 107;
  const form = new Relief(),
    gems = new T.IcosahedronGeometry(1),
    ruby = stone('#9c1624', 0.17, 0.31),
    crystal = stone('#ecf3ef', 0.15, 0.36),
    blue = stone('#185078', 0.12, 0.38);
  const glass = displayGlass();
  const table = stone('#652332', 0.9);
  b.box(oak, x, 8.83, z, 3.52, 0.23, 1.43);
  b.box(metal, x, 8.96, z, 3.63, 0.065, 1.55);
  b.box(table, x, 9, z, 3.4, 0.05, 1.33);
  for (const side of [-1, 1]) {
    for (const k of [-1, 1]) {
      const u = x + k * 1.5,
        v = z + side * 0.53;
      form.turn(
        gold,
        u,
        v,
        [
          [8, 0.08],
          [8.05, 0.09],
          [8.12, 0.047],
          [8.19, 0.08],
          [8.53, 0.066],
          [8.63, 0.123],
          [8.67, 0.101],
          [8.77, 0.15],
        ],
        10,
        0.16,
      );
      b.box(metal, x + k * 1.72, 9.55, z + side * 0.69, 0.027, 1.14, 0.027);
    }
    b.box(metal, x, 8.23, z + side * 0.53, 3, 0.05, 0.05);
    b.box(metal, x + side * 1.5, 8.23, z, 0.05, 0.05, 1.07);
    b.box(metal, x, 10.12, z + side * 0.69, 3.47, 0.029, 0.03);
    b.box(metal, x + side * 1.72, 10.12, z, 0.035, 0.029, 1.4);
    for (let i = -15; i <= 15; i++)
      b.place(gems, metal, x + i * 0.11, 8.84, z + side * 0.721, 0.046, 0.065, 0.031);
  }
  // Carve the apron in the existing gilded batch. A ribbed shell at each
  // corner picks up grazing light through the glass.
  for(const sign of [-1,1]){
    const face=z+sign*.734;
    for(let j=-2;j<=2;j++){
      const center=x+j*.643;
      for(let k=0;k<18;k++){
        const leaf=(i:number,t:number):Point=>{
          const a=pi*(i/18);
          return [center+.326*t*Math.cos(a),8.789-.165*t*Math.sin(a),face+sign*t*(.03+.023*(i%2))];
        };
        form.quad(k%2 ? gold : 0xbb863e,leaf(k,.16),leaf(k+1,.16),leaf(k+1,1),leaf(k,1),1.25,.68);
      }
    }
    for(const dx of [-1,1]){
      b.beam(metal,new T.Vector3(x+dx*1.5,8.21,z+sign*.53),new T.Vector3(x,8.16,z),.044);
      for(let i=0;i<9;i++){
        const v=i*.17;
        b.place(gems,metal,x+dx*(1.5-.135*Math.sin(v)),8.69-.134*Math.cos(v),z+sign*(.56+.12*Math.sin(v)),.043,.047,.038);
      }
    }
  }
  // Fine bead courses and the moulded lip belong to the case, not the crown.
  for (const side of [-1, 1]) {
    for (const h of [8.76, 8.92]) b.box(metal, x, h, z + side * 0.722, 3.52, 0.029, 0.025);
    for (let k = 0; k < 18; k++)
      b.place(gems, metal, x + side * 1.5, 8.23 + 0.019 * k, z, 0.044, 0.025, 0.031);
  }
  b.box(glass, x, 9.57, z, 3.435, 1.1, 1.38);
  form.turn(
    0x522039,
    x,
    z,
    [
      [9.025, 0.38],
      [9.09, 0.38],
      [9.11, 0.32],
      [9.17, 0.245],
      [9.19, 0.235],
      [9.2, 0],
    ],
    32,
  );
  form.turn(
    gold,
    x,
    z,
    [
      [9.19, 0.206],
      [9.21, 0.224],
      [9.24, 0.211],
      [9.32, 0.231],
      [9.334, 0.247],
      [9.35, 0.238],
    ],
    40,
  );
  form.turn(
    0x742c40,
    x,
    z,
    [
      [9.33, 0.211],
      [9.45, 0.262],
      [9.54, 0.233],
      [9.6, 0.148],
      [9.61, 0],
    ],
    32,
    0.075,
  );
  const point = (angle: number, h: number, r: number): Point => [
    x + r * Math.sin(angle),
    h,
    z + r * Math.cos(angle),
  ];
  for (let i = 0; i < 48; i++) {
    const a = (i * pi) / 24;
    for (const h of [9.23, 9.337])
      b.place(gems, crystal, ...point(a, h, h < 9.3 ? 0.218 : 0.245), 0.012, 0.011, 0.012);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * pi) / 4;
    const profile = [
      [9.33, 0.232],
      [9.43, 0.288],
      [9.51, 0.299],
      [9.57, 0.266],
      [9.61, 0.179],
      [9.62, 0.075],
      [9.64, 0.011],
    ];
    for (let k = 1; k < profile.length; k++) {
      const [h, r] = profile[k - 1],
        [y, d] = profile[k];
      form.quad(
        gold,
        point(a - 0.09, h, r),
        point(a + 0.09, h, r),
        point(a + 0.09, y, d),
        point(a - 0.09, y, d),
      );
      b.place(gems, crystal, ...point(a, h, r + 0.003), 0.022, 0.024, 0.022);
    }
    for (let k = -1; k < 2; k++) {
      b.place(
        gems,
        k === 0 ? (i % 2 ? blue : ruby) : crystal,
        ...point(a + k * 0.237, 9.275, 0.226),
        0.033,
        0.045,
        0.033,
      );
      b.place(
        gems,
        metal,
        ...point(a + pi / 8 + k * 0.1, 9.377, 0.249),
        0.033,
        k ? 0.049 : 0.088,
        0.033,
      );
    }
  }
  form.turn(
    gold,
    x,
    z,
    [
      [9.6, 0.045],
      [9.65, 0.059],
      [9.69, 0.04],
      [9.71, 0.016],
      [9.8, 0],
    ],
    12,
  );
  for (let k = -1; k < 2; k++)
    b.place(gems, crystal, x + k * 0.038, 9.735, z, 0.021, k ? 0.038 : 0.064, 0.023);
  for (const s of [-1, 1]) {
    form.turn(
      gold,
      x + s * 1.06,
      z,
      [
        [9.02, 0.15],
        [9.06, 0.163],
        [9.09, 0.057],
        [9.22, 0.04],
        [9.26, 0.152],
        [9.4, 0.196],
        [9.43, 0.187],
        [9.45, 0.064],
        [9.48, 0.033],
        [9.53, 0],
      ],
      16,
      0.08,
    );
    for (let k = 0; k < 10; k++)
      b.place(
        gems,
        k % 2 ? blue : ruby,
        x + s * 1.06 + 0.177 * Math.cos(k * 0.628),
        9.36,
        z + 0.177 * Math.sin(k * 0.628),
        0.032,
        0.042,
        0.032,
      );
  }
  ornament(g, form, 'Louis XV – openwork crown');
}

export function apolloGallery(g: T.Group, b: Batch, windowLight: T.Material) {
  const metal = stone('#d1a260', 0.34, 0.59),
    oak = stone('#523a2c'),
    plaster = stone('#dfcfb1'),
    bronze = stone('#8e6536', 0.5, 0.37);
  const ribs = new Relief();
  metal.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 trimPos;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n trimPos=(instanceMatrix*vec4(position,1.)).xyz;',
      );
    s.fragmentShader =
      'varying vec3 trimPos;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
     #include <color_fragment>
     float u=dot(trimPos,vec3(43.,84.,57.));
     float scale=1.-smoothstep(.25,3.,fwidth(u));
     diffuseColor.rgb*=.88+scale*(.23*sin(u)+.14*sin(u*1.23));
   `,
      );
  };

  const panels = new Map<string, T.MeshBasicMaterial>();
  function panel(name: string) {
    const old = panels.get(name);
    if (old) return old;
    const tex = new T.TextureLoader().load('./artworks/apollo-' + name + '.webp');
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    const mat = new T.MeshBasicMaterial({ map: tex, color: 0xdbc9ba, side: T.DoubleSide });
    panels.set(name, mat);
    return mat;
  }
  const section = (a: number, z: number, r = 5.52): Point => [
    107 + r * Math.sin(a),
    17.3 + r * Math.cos(a),
    z,
  ];
  // Local U is arc length, V follows the palace axis. The viewer can see the
  // stepped frames stand clear of the painted surface at a grazing angle.
  const surfaces = new Map<string, T.PlaneGeometry>();
  function fresco(name: string, start: number, end: number, l: number, r: number) {
    const key = l + ',' + r;
    let mesh = surfaces.get(key);
    if (!mesh) {
      mesh = new T.PlaneGeometry(1, 1, 32, 1);
      const uv = mesh.getAttribute('uv'),
        pos = mesh.getAttribute('position');
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i),
          v = uv.getY(i);
        pos.setXYZ(i, ...section(l + (r - l) * u, v));
        uv.setXY(i, 1 - u, v);
      }
      mesh.computeVertexNormals();
      surfaces.set(key, mesh);
    }
    b.place(mesh, panel(name), 0, 0, start, 1, 1, end - start);
  }
  const breaks = [78.16, 86.1, 94, 103.1, 114.25, 123.35, 131.25, 139.18];
  const names = ['night', 'spring', 'sleep', 'sun', 'summer', 'fall', 'night'];
  for (let i = 0; i < 7; i++) {
    const a = breaks[i],
      z = breaks[i + 1];
    fresco(names[i], a, z, -0.998, 0.998);
    for (const side of [-1, 1]) {
      fresco('mural', a, z, side * 0.998, (side * pi) / 2);
      // Curved gilt cartouches on the springing of the vault. Coordinates
      // follow the arched plaster, so the frames stay raised in oblique views.
      for (const end of [-1,1]){
        const center=(a+z)*.5+end*(z-a)*.315;
        const oval=(j:number,t:number,r:number)=>{
          const angle=j*pi/16;
          const scallop=t*(1+.044*Math.cos(8*angle));
          return section(side*(1.263+.166*scallop*Math.cos(angle)),center+1.02*scallop*Math.sin(angle),r);
        };
        for(let j=0;j<32;j++){
          for(const [lo,hi,r1,r2,tint] of [
            [.84,.9,5.52,5.39,0x754521],[.9,.97,5.39,5.35,gold],
            [.97,1.03,5.35,5.39,ivory],[1.03,1.13,5.39,5.52,gold]
          ]){
            ribs.quad(tint,oval(j,lo,r1),oval(j+1,lo,r1),oval(j+1,hi,r2),oval(j,hi,r2),.71,1.21);
          }
        }
        for(const k of [-1,1])for(let j=0;j<20;j++){
          const curl=(n:number,edge:number)=>{
            const theta=n*.37, rad=.57-.023*n+edge*.036;
            return section(side*(1.26+k*.115+rad*Math.sin(theta)*.131),
              center-end*(1.34+rad*Math.cos(theta)),5.4+edge*.038);
          };
          ribs.quad(gold,curl(j,-1),curl(j+1,-1),curl(j+1,1),curl(j,1),.54,1.35);
        }
      }
      for (const off of [0.978, 1, 1.041, 1.485]) {
        const k = side * off;
        ribs.quad(
          off === 1 ? ivory : gold,
          section(k, a, 5.43),
          section(k + 0.018, a, 5.43),
          section(k + 0.018, z, 5.43),
          section(k, z, 5.43),
        );
      }
    }
  }
  for (const z of breaks) {
    for (let i = -24; i < 24; i++) {
      const pt = (i: number, off: number, r: number) => section((i * pi) / 48, z + off, r);
      for (const [a, d, r, r2, t] of [
        [-0.23, -0.18, 5.53, 5.39, gold],
        [-0.18, -0.091, 5.39, 5.39, ivory],
        [-0.091, -0.04, 5.39, 5.31, bronze.color.getHex()],
        [-0.04, 0.04, 5.31, 5.31, gold],
        [0.04, 0.091, 5.31, 5.39, gold],
        [0.091, 0.18, 5.39, 5.39, ivory],
        [0.18, 0.23, 5.39, 5.53, gold],
      ]) {
        ribs.quad(t, pt(i, a, r), pt(i + 1, a, r), pt(i + 1, d, r2), pt(i, d, r2), 0.73, 1.12);
      }
    }
  }
  ornament(g, ribs, 'Apollo transverse ribs');
  const inset = new T.PlaneGeometry();
  // Repeated carved panel frames, deep window linings and a continuous cornice.
  for (const sign of [-1, 1]) {
    const side = 107 + sign * 5.47;
    for (const [y, w, h, m] of [
      [8.16, 0.32, 0.32, oak],
      [8.43, 0.33, 0.095, metal],
      [10.26, 0.38, 0.11, metal],
      [10.38, 0.35, 0.09, bronze],
      [16.23, 0.41, 0.17, metal],
      [16.47, 0.46, 0.17, plaster],
      [16.68, 0.57, 0.24, bronze],
      [16.91, 0.73, 0.135, metal],
      [17.1, 0.78, 0.13, plaster],
      [17.24, 0.81, 0.15, metal],
    ] as const)
      b.box(m, side, y, 108.67, w, h, 61);
    for (let j = 0; j < 14; j++) {
      const z = 78 + ((j + 0.5) * 61.34) / 14;
      if (sign < 0 && Math.abs(z - 133) < 3.8) continue;
      const lit = sign > 0 && j % 2 === 0;
      b.box(visual(lit), side, 13.3, z, 0.14, 5.67, 3.4);
      for (const k of [-1, 1]) {
        for (const [off, w, d, m] of [
          [1.75, 0.16, 0.39, metal],
          [1.9, 0.17, 0.28, plaster],
          [2.03, 0.12, 0.43, bronze],
        ] as const)
          b.box(m, side - sign * 0.04, 12.4, z + k * off, d, 7.7, w);
        b.box(metal, side - sign * 0.18, 13.3 + k * 2.78, z, 0.21, 0.122, 3.51);
        b.box(metal, side - sign * 0.14, 9.34 + k * 0.73, z, 0.13, 0.075, 3.48);
        b.box(metal, side - sign * 0.14, 9.34, z + k * 1.7, 0.13, 1.47, 0.075);
        b.box(bronze, side - sign * 0.16, 9.34, z + k * 1.54, 0.12, 1.27, 0.035);
      }
      if (lit) {
        b.box(plaster, side - sign * 0.18, 10.48, z, 0.55, 0.18, 3.48);
        for (const dz of [-0.8, 0, 0.8])
          b.box(plaster, side - sign * 0.1, 13.29, z + dz, 0.24, 5.45, 0.055);
      } else {
        const motif = j % 3 === 0 ? 'mural' : j % 3 === 1 ? 'detail39' : 'detail21';
        b.place(inset, panel(motif), side - sign * 0.09, 13.3, z, 3.31, 5.5, 1, (-sign * pi) / 2);
      }
      for (const k of [-1, 1])
        b.place(
          inset,
          panel('detail10'),
          side - sign * 0.16,
          9.34,
          z + 0.782 * k,
          1.49,
          1.25,
          1,
          (-sign * pi) / 2,
        );
      for (let k = -6; k <= 6; k++)
        b.box(metal, side - sign * 0.25, 16.66, z + k * 0.338, 0.18, 0.29, 0.16);
    }
  }
  function visual(lit: boolean) {
    return lit ? windowLight : oak;
  }
  for (const end of [78.39, 138.95]) {
    const s = end < 100 ? 1 : -1;
    b.box(metal, 107, 16.69, end, 11.24, 0.4, 0.5);
    for (const k of [-1, 1]) {
      b.box(metal, 107 + k * 2.61, 12.47, end, 0.23, 8.87, 0.4);
      b.place(inset, panel('mural'), 107 + k * 4.08, 13.29, end, 2.37, 5.71, 1, end < 100 ? 0 : pi);
    }
    const lunette = new T.CircleGeometry(5.38, 48, 0, pi);
    const uv = lunette.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) - 0.5) * 2);
    b.place(lunette, panel(end < 100 ? 'night' : 'sleep'), 107, 17.26, end, 1, 1, 1, end < 100 ? 0 : pi);
    if (s < 0) b.box(windowLight, 107, 12.78, end, 4.9, 7, 0.23);
  }
  crown(g, b, metal, oak);
}
