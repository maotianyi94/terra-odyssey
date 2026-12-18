import * as T from 'three';

// Shared in metres by walls, paving, reveals and vaulted surfaces. A small
// periodic noise field supplies both mineral grain and broad moisture stains.
export function mineralMap() {
  const size = 128,
    data = new Uint8Array(size * size);
  let seed = 48301;
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 16807) % 2147483647;
    data[i] = seed >>> 23;
  }
  const map = new T.DataTexture(data, size, size, T.RedFormat);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export const limestoneGLSL = `
uniform sampler2D uMineral;
float mineral(vec2 p) {
  return texture2D(uMineral,p/128.).r-.5;
}
float mortar(vec2 grid, vec2 width){
  vec2 d=abs(fract(grid+.5)-.5), aa=max(.001*vec2(1.),fwidth(grid));
  vec2 seams=1.-smoothstep(width*.28,width+aa*.65,d);
  seams*=min(vec2(1.),width*2.4/aa);
  return max(seams.x,seams.y);
}
vec3 limestone(vec2 p,float base,float exterior) {
  vec2 grid=p/vec2(1.23,.49);
  vec2 cell = vec2(grid.x+.5*mod(floor(grid.y),2.),grid.y);
  float slab=mineral(floor(cell)+.5);
  float joint=mortar(grid+vec2(.5*mod(floor(grid.y),2.),0.),vec2(.004,.009));
  float vein=mineral(p*vec2(.82,5.3))*.095 + mineral(p*vec2(3.1,30.))*.052;
  float patina=mineral(p*.47)*.19+mineral(p*8.)*.093+mineral(p*66.)*.18;
  float runoff=max(0.,mineral(p*vec2(13.,.6))+.03);
  float foot=1.-smoothstep(.08,1.52+.65*mineral(p*2.),base);
  float pores=mineral(p*103.);
  float dirt=exterior*(.07+.32*runoff+(.31+.25*pores)*foot);
  patina+=.12*pores+.08*mineral(p*vec2(2.4,13.));
  return vec3(max(.18,1.+vein+slab*.18+patina*(.53+exterior)-joint*.26-dirt))+
    vec3(.038,.006,-.058)*(slab+patina);
}
`;

export type Point = [number, number, number];
// Author static masonry as strips. Each module is one indexed geometry, with
// local recess shading baked into the vertex colours and UVs reserved for glass.
export class Relief {
  private points: number[] = [];
  private indices: number[] = [];
  private colors: number[] = [];
  private uv: number[] = [];
  private palette = new Map<number, T.Color>();
  quad(tint: number, a: Point, b: Point, c: Point, d: Point, shade = 1, top = shade, glass = 0) {
    const n = this.points.length / 3;
    this.points.push(...a, ...b, ...c, ...d);
    this.indices.push(n, n + 1, n + 2);
    if (c[0] !== d[0] || c[1] !== d[1] || c[2] !== d[2]) this.indices.push(n, n + 2, n + 3);
    let k = this.palette.get(tint);
    if (!k) {
      k = new T.Color(tint);
      this.palette.set(tint, k);
    }
    for (const s of [shade, shade, top, top]) this.colors.push(k.r * s, k.g * s, k.b * s);
    if (glass) this.uv.push(0, 0, 1, 0, 1, glass, 0, glass);
    else this.uv.push(-1, 0, -1, 0, -1, 0, -1, 0);
  }
  // Front, two reveals, lintel and soffit. The back is inside the wall.
  block(
    tint: number,
    x: number,
    y: number,
    front: number,
    w: number,
    h: number,
    depth: number,
    shade = 1
  ) {
    const a = x - w / 2,
      b = x + w / 2,
      c = y - h / 2,
      d = y + h / 2,
      z = front,
      r = z - depth;
    this.quad(tint, [a, c, z], [b, c, z], [b, d, z], [a, d, z], shade);
    if (!depth) return;
    this.quad(tint, [a, c, r], [a, c, z], [a, d, z], [a, d, r], shade * 0.74);
    this.quad(tint, [b, c, z], [b, c, r], [b, d, r], [b, d, z], shade * 0.74);
    this.quad(tint, [a, c, r], [b, c, r], [b, c, z], [a, c, z], shade * 0.48);
    this.quad(tint, [a, d, z], [b, d, z], [b, d, r], [a, d, r], shade * 0.86);
  }
  turn(tint: number, x: number, z: number, profile: number[][], segments: number, flutes = 0) {
    const at = (j: number, [y, r, off = 0]: number[]): Point => {
      const a = (j * Math.PI * 2) / segments,
        radius = r * (1 - (j % 2) * flutes);
      return [x + off + radius * Math.sin(a), y, z + radius * Math.cos(a)];
    };
    for (let i = 1; i < profile.length; i++) {
      const a = profile[i - 1],
        b = profile[i];
      const shade = b[0] === a[0] && b[1] > a[1] ? 0.46 : 1;
      for (let j = 0; j < segments; j++)
        this.quad(tint, at(j, a), at(j + 1, a), at(j + 1, b), at(j, b), shade);
    }
  }
  geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.points, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    g.computeBoundingBox();
    return g;
  }
}
