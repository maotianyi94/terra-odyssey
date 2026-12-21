import * as T from 'three';

export const stone = (color: string, roughness = 0.8, metalness = 0) =>
  new T.MeshStandardMaterial({ color, roughness, metalness });
// Cache decoded images, not GPU textures. Each scene owns its UV transforms
// and can release its texture objects independently on departure.
const images = new Map<string, HTMLImageElement>();
export function tile(name: string, repeat: number) {
  const cached=images.get(name);
  const map=cached ? new T.Texture(cached) :
    new T.TextureLoader().load('./textures/pbr/'+name+'.jpg', texture=>{
      if(images.size>=4 && !images.has(name)) images.delete(images.keys().next().value!);
      images.set(name,texture.image);
    });
  if(cached) map.needsUpdate=true;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(repeat, repeat);
  if (!name.endsWith('_nor')) map.colorSpace = T.SRGBColorSpace;
  return map;
}
// One draw per primitive/material pair. Keep batches local to a wing or room
// so Three can reject an entire wing before touching its instances.
export class Batch {
  private batches = new Map<T.Material, Map<T.BufferGeometry, T.Matrix4[]>>();
  private cube = new T.BoxGeometry();
  private shaft = new T.CylinderGeometry(0.5, 0.55, 1, 12);
  private ball = new T.SphereGeometry(1, 8, 6);
  private spire = new T.ConeGeometry(1, 1, 8);
  private cylCache = new Map<string, T.BufferGeometry>();
  private obj = new T.Object3D();
  place(
    g: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    yaw = 0,
    q?: T.Quaternion
  ) {
    const b = this.batches.get(m) ?? new Map<T.BufferGeometry, T.Matrix4[]>();
    const list = b.get(g) ?? [];
    this.obj.position.set(x, y, z);
    this.obj.scale.set(w, h, d);
    this.obj.rotation.set(0, yaw, 0);
    if (q) this.obj.quaternion.copy(q);
    this.obj.updateMatrix();
    list.push(this.obj.matrix.clone());
    b.set(g, list);
    this.batches.set(m, b);
  }
  box(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    yaw = 0,
    q?: T.Quaternion
  ) {
    this.place(this.cube, m, x, y, z, w, h, d, yaw, q);
  }
  column(m: T.Material, x: number, y: number, z: number, d: number, h: number) {
    this.place(this.shaft, m, x, y, z, d, h, d);
  }
  cyl(
    m: T.Material,
    rTop: number,
    rBot: number,
    h: number,
    x: number,
    y: number,
    z: number,
    seg = 12,
    yaw = 0
  ) {
    if (Math.abs(rTop - rBot) / Math.max(0.01, rBot) < 0.22 && seg >= 8 && seg <= 14) {
      const d = (rTop + rBot);
      this.place(this.shaft, m, x, y, z, d, h, d, yaw);
      return;
    }
    const key = `${rTop.toFixed(2)}_${rBot.toFixed(2)}_${seg}`;
    let geo = this.cylCache.get(key);
    if (!geo) {
      geo = new T.CylinderGeometry(rTop, rBot, 1, seg);
      this.cylCache.set(key, geo);
    }
    this.place(geo, m, x, y, z, 1, h, 1, yaw);
  }
  sphere(m: T.Material, x: number, y: number, z: number, rx: number, ry = rx, rz = rx) {
    this.place(this.ball, m, x, y, z, rx, ry, rz);
  }
  cone(m: T.Material, x: number, y: number, z: number, r: number, h: number) {
    this.place(this.spire, m, x, y, z, r, h, r);
  }
  beam(m: T.Material, a: T.Vector3, b: T.Vector3, size: number) {
    const v = b.clone().sub(a),
      len = v.length(),
      p = a.clone().lerp(b, 0.5);
    this.place(
      this.cube,
      m,
      p.x,
      p.y,
      p.z,
      size,
      len,
      size,
      0,
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())
    );
  }
  finish(group: T.Object3D, shadow = true, masonry?: T.MeshStandardMaterial) {
    // Opaque stone trim shares geometry, BRDF and one instance colour per piece.
    if (masonry)
      for (const shape of [this.cube, this.shaft]) {
        const parts = [...this.batches].filter(
          ([m, b]) =>
            m instanceof T.MeshStandardMaterial &&
            !m.map &&
            !m.transparent &&
            !m.metalness &&
            !m.emissive.getHex() &&
            b.has(shape)
        );
        const count = parts.reduce((n, [, b]) => n + b.get(shape)!.length, 0);
        if (!count) continue;
        const mesh = new T.InstancedMesh(shape, masonry, count);
        let i = 0;
        for (const [m, b] of parts) {
          for (const matrix of b.get(shape)!) {
            mesh.setMatrixAt(i, matrix);
            mesh.setColorAt(i++, (m as T.MeshStandardMaterial).color);
          }
          b.delete(shape);
        }
        mesh.receiveShadow = true;
        mesh.castShadow = shadow;
        group.add(mesh);
      }
    for (const [m, b] of this.batches)
      for (const [g, list] of b) {
        const inst = new T.InstancedMesh(g, m, list.length);
        list.forEach((mat, i) => inst.setMatrixAt(i, mat));
        inst.castShadow = shadow && !m.transparent;
        inst.receiveShadow = true;
        group.add(inst);
      }
    this.batches.clear();
  }
}
export function floor(
  parent: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number
) {
  const geo = new T.PlaneGeometry(w, d);
  geo.rotateX(-Math.PI / 2);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, geo.attributes.position.getX(i) + x, geo.attributes.position.getZ(i) + z);
  const plane = new T.Mesh(geo, m);
  plane.position.set(x, y, z);
  plane.receiveShadow = true;
  parent.add(plane);
  return plane;
}
export function inRing(r: number[], x: number, z: number) {
  let hit = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    if (r[i + 1] > z != r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i])
      hit = !hit;
  }
  return hit;
}
export function polygon(poly: number[][]) {
  const ring = poly[0];
  let x0 = Infinity,
    x1 = -Infinity,
    z0 = Infinity,
    z1 = -Infinity;
  for (let i = 0; i < ring.length; i += 2) {
    x0 = Math.min(x0, ring[i]);
    x1 = Math.max(x1, ring[i]);
    z0 = Math.min(z0, ring[i + 1]);
    z1 = Math.max(z1, ring[i + 1]);
  }
  return (x: number, z: number) =>
    x >= x0 &&
    x <= x1 &&
    z >= z0 &&
    z <= z1 &&
    inRing(ring, x, z) &&
    !poly.slice(1).some((h) => inRing(h, x, z));
}
export function shape(poly: number[][]) {
  const points = (r: number[]) => {
    const result: T.Vector2[] = [];
    for (let i = 0; i < r.length; i += 2) result.push(new T.Vector2(r[i], -r[i + 1]));
    return result;
  };
  const outline = new T.Shape(points(poly[0]));
  outline.holes = poly.slice(1).map((h) => new T.Path(points(h)));
  return outline;
}
export function paving(group: T.Group, polys: number[][][], m: T.Material, y: number) {
  if (!polys.length) return;
  const geo = new T.ShapeGeometry(polys.map(shape));
  geo.rotateX(-Math.PI / 2);
  const mesh = new T.Mesh(geo, m);
  mesh.position.y = y;
  mesh.receiveShadow = true;
  group.add(mesh);
}
