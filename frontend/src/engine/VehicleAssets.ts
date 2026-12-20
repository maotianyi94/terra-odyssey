// Local metres, tyres touch y=0, nose +Z. One indexed mesh per silhouette / LOD.
// A finish mask keeps glass, rubber, chrome, clothing and lamps independent of the paint.
import * as T from 'three';
export const fleet = {
  compact: { L: 3.64, W: 1.71, H: 1.48, r: 0.3, v: 10 },
  sedan: { L: 4.65, W: 1.84, H: 1.44, r: 0.33, v: 12 },
  estate: { L: 4.81, W: 1.86, H: 1.5, r: 0.34, v: 11 },
  suv: { L: 4.53, W: 1.94, H: 1.76, r: 0.39, v: 11 },
  coupe: { L: 4.34, W: 1.9, H: 1.27, r: 0.33, v: 13 },
  taxi: { L: 4.75, W: 1.86, H: 1.55, r: 0.34, v: 11 },
  van: { L: 5.38, W: 2.02, H: 2.54, r: 0.37, v: 9 },
  bus: { L: 12, W: 2.52, H: 3.04, r: 0.49, v: 8 },
  bicycle: { L: 1.78, W: 0.6, H: 1.82, r: 0.34, v: 4.4 },
  motorcycle: { L: 2.14, W: 0.81, H: 1.59, r: 0.32, v: 11 },
};
export type Kind = keyof typeof fleet;
export type Point = [number, number, number];
export const paint = -1,
  glass = -2,
  chrome = -3,
  head = -4,
  tail = -5,
  led = -6,
  rubber = 0x181a20,
  trim = 0x242831,
  cream = 0xf0f1e9;
const finishes = [0xffffff, 0x304553, 0xadb9bf, 0xfff6de, 0xad0e1e, 0xffb242];
const primitive = new Map<string, T.BufferGeometry>();
function shape(key: string, make: () => T.BufferGeometry) {
  let geo = primitive.get(key);
  if (!geo) {
    geo = make();
    primitive.set(key, geo);
  }
  return geo;
}
export class Coachwork {
  protected positions: number[] = [];
  private normals: number[] = [];
  protected index: number[] = [];
  private colors: number[] = [];
  private finish: number[] = [];
  private pivots: number[] = [];
  pivot: [number, number] = [0, 0];
  private tint = new T.Color();
  protected p = new T.Vector3();
  protected n = new T.Vector3();
  private q = new T.Quaternion();
  private dir = new T.Vector3();
  private up = new T.Vector3(0, 1, 0);
  constructor(public fine = true) {}
  protected vertex(m: number) {
    this.positions.push(this.p.x, this.p.y, this.p.z);
    this.normals.push(this.n.x, this.n.y, this.n.z);
    const c = this.tint.setHex(m < 0 ? finishes[-1 - m] : m);
    this.colors.push(c.r, c.g, c.b);
    this.finish.push(
      m === paint ? 1 : 0,
      m === chrome ? 0.85 : m === glass ? 0.76 : m === paint ? 0.52 : 0.04,
      m === head ? 1 : m === tail ? -1 : m === led ? 2 : 0
    );
    this.pivots.push(...this.pivot);
  }
  private part(
    g: T.BufferGeometry,
    m: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    q?: T.Quaternion
  ) {
    const i = this.positions.length / 3,
      pos = g.attributes.position,
      norm = g.attributes.normal;
    for (let k = 0; k < pos.count; k++) {
      this.p.set(pos.getX(k) * w, pos.getY(k) * h, pos.getZ(k) * d);
      this.n.set(norm.getX(k) / w, norm.getY(k) / h, norm.getZ(k) / d).normalize();
      if (q) {
        this.p.applyQuaternion(q);
        this.n.applyQuaternion(q);
      }
      this.p.x += x;
      this.p.y += y;
      this.p.z += z;
      this.vertex(m);
    }
    for (const j of g.index!.array) this.index.push(i + j);
  }
  box(m: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    this.part(
      shape('box', () => new T.BoxGeometry()),
      m,
      x,
      y,
      z,
      w,
      h,
      d
    );
  }
  oval(m: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    const k = this.fine ? 10 : 5;
    this.part(
      shape('oval' + k, () => new T.SphereGeometry(1, k, k / 2 + 1)),
      m,
      x,
      y,
      z,
      w,
      h,
      d
    );
  }
  rod(m: number, a: Point, b: Point, r: number, n = this.fine ? 7 : 4) {
    this.dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = this.dir.length();
    if (len < 0.0001) return;
    this.q.setFromUnitVectors(this.up, this.dir.normalize());
    this.part(
      shape('tube' + n, () => new T.CylinderGeometry(1, 1, 1, n)),
      m,
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      r,
      len,
      r,
      this.q
    );
  }
  ring(m: number, y: number, z: number, r: number, t: number) {
    const k = this.fine ? 20 : 9;
    this.part(
      shape('ring' + k, () => new T.TorusGeometry(1, 0.058, 4, k)),
      m,
      0,
      y,
      z,
      t / 0.058,
      r,
      r,
      this.q.setFromAxisAngle(this.up, Math.PI / 2)
    );
  }
  // Each section is [height, half width, rear, front, corner bevel]. Material spans down.
  hull(rows: [number, number, number, number, number, number][]) {
    let prev: Point[] = [];
    for (const [y, w, a, b, k, m] of rows) {
      const next: Point[] = [
        [-w + k, y, a],
        [w - k, y, a],
        [w, y, a + k],
        [w, y, b - k],
        [w - k, y, b],
        [-w + k, y, b],
        [-w, y, b - k],
        [-w, y, a + k],
      ];
      if (prev.length)
        for (let j = 0; j < 8; j++) {
          const h = (j + 1) % 8;
          this.quad(m, prev[j], next[j], next[h], prev[h]);
        }
      if (!prev.length || y === rows[rows.length - 1][0]) {
        const i = this.positions.length / 3;
        this.n.set(0, prev.length ? 1 : -1, 0);
        for (const v of next) {
          this.p.set(...v);
          this.vertex(m);
        }
        for (let j = 1; j < 7; j++) this.index.push(i, ...(prev.length ? [i + j + 1, i + j] : [i + j, i + j + 1]));
      }
      prev = next;
    }
  }
  quad(m: number, a: Point, b: Point, c: Point, d: Point) {
    const i = this.positions.length / 3;
    this.n
      .set(b[0] - a[0], b[1] - a[1], b[2] - a[2])
      .cross(this.dir.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]))
      .normalize();
    for (const v of [a, b, c, d]) {
      this.p.set(...v);
      this.vertex(m);
    }
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  build() {
    const g = new T.BufferGeometry();
    for (const [key, arr, size] of [
      ['position', this.positions, 3],
      ['normal', this.normals, 3],
      ['color', this.colors, 3],
      ['finish', this.finish, 3],
      ['axle', this.pivots, 2],
    ] as const)
      g.setAttribute(key, new T.Float32BufferAttribute(arr, size));
    g.setIndex(this.index);
    return g;
  }
}
function wheels(b: Coachwork, w: number, r: number, z: number) {
  const bike = w === 0;
  for (const side of bike ? [1] : [-1, 1]) {
    const x = side * (bike ? 0 : w - 0.077),
      d = bike ? 0.085 : 0.125;
    const disk = (m: number, half: number, rad: number) =>
      b.rod(m, [x - half, r, z], [x + half, r, z], rad, b.fine ? 20 : 8);
    disk(rubber, d, r);
    if (!b.fine) continue;
    disk(chrome, d + 0.006, r * 0.65);
    disk(trim, d + 0.009, r * 0.54);
    disk(chrome, d + 0.017, r * 0.21);
    b.pivot = [r, z];
    for (let j = 0; j < 5; j++) {
      const angle = j * Math.PI * 0.4;
      const xx = x + side * (d + 0.014);
      b.rod(chrome, [xx, r, z], [xx, r + 0.57 * r * Math.cos(angle), z + 0.57 * r * Math.sin(angle)], 0.026, 4);
    }
    b.pivot = [0, 0];
  }
}
function auto(b: Coachwork, k: Kind) {
  const { L, W, H, r } = fleet[k],
    w = W / 2,
    l = L / 2,
    van = k === 'van',
    sport = k === 'coupe';
  const wagon = ['estate', 'compact', 'suv', 'van'].includes(k);
  const waist = van ? 1.23 : H * 0.64,
    rear = wagon ? -l + 0.055 : -l * 0.8,
    front = van ? l - 0.55 : l * 0.55;
  const topA = wagon ? rear + 0.14 : rear + 0.71,
    topB = front - (van ? 0.43 : sport ? 0.92 : 0.72);
  b.hull([
    [0.15, w - 0.1, -l + 0.12, l - 0.12, 0.16, trim],
    [0.26, w - 0.03, -l, l, 0.16, trim],
    [waist * 0.75, w, -l, l, 0.14, paint],
    [waist, w - 0.035, -l + 0.04, l - 0.11, 0.15, paint],
    [waist + 0.038, w - 0.07, rear, front, 0.1, paint],
    [H - 0.1, w - 0.18, topA, topB, 0.09, glass],
    [H - 0.04, w - 0.2, topA + 0.015, topB - 0.015, 0.1, paint],
    [H, w - 0.29, topA + 0.09, topB - 0.11, 0.1, paint],
  ]);
  for (const s of [-1, 1]) {
    wheels(b, w, r, s * (l - (van ? 0.96 : 0.395 + r * 1.43)));
    const y = waist * 0.666;
    b.box(trim, 0, y, s * (l + 0.006), W * 0.821, 0.142, 0.024);
    b.box(s > 0 ? head : tail, 0, y, s * (l + 0.022), W * 0.8, 0.091, 0.015);
    b.box(s > 0 ? trim : paint, 0, y, s * (l + 0.033), W * 0.39, 0.117, 0.02);
    if (!b.fine) continue;
    b.box(trim, 0, 0.361, s * (l + 0.01), W * 0.71, 0.148, 0.036);
    b.box(cream, 0, 0.375, s * (l + 0.036), 0.46, 0.105, 0.015);
    b.box(0x214087, -0.206, 0.375, s * (l + 0.046), 0.04, 0.101, 0.008);
    b.box(trim, s * (w - 0.023), 0.245, 0, 0.045, 0.082, L * 0.53);
    const post = (m: number, z: number, t: number, radius: number) =>
      b.rod(m, [s * (w - 0.07), waist + 0.035, z], [s * (w - 0.18), H - 0.077, t], radius, 5);
    post(paint, front - 0.105, topB - 0.1, 0.049);
    post(paint, rear + 0.1, topA + 0.104, 0.079);
    const mid = van ? front - 1.21 : sport ? -0.52 : -0.16;
    post(trim, mid, mid - 0.09, 0.051);
    if (wagon && !van) post(trim, rear + 0.59, topA + 0.57, 0.035);
    if (van) {
      b.box(paint, 0, (H + waist) / 2, (rear + mid) / 2, W - 0.115, H - waist - 0.013, mid - rear + 0.09);
      b.box(trim, s * (w - 0.055), 1.31, mid - 0.68, 0.017, 0.055, 1.32);
      b.box(trim, 0, 1.36, -l + 0.001, 0.019, 2.17, 0.028);
    }
    if (k === 'estate' || k === 'suv')
      b.box(chrome, s * (w - 0.34), H + 0.018, (topA + topB) / 2, 0.05, 0.047, topB - topA - 0.32);
    b.rod(
      chrome,
      [s * (w - 0.066), waist + 0.04, rear + 0.115],
      [s * (w - 0.066), waist + 0.04, front - 0.115],
      0.014,
      4
    );
    b.box(chrome, s * (w - 0.017), waist * 0.89, mid + 0.19, 0.036, 0.036, 0.18);
    if (!sport && !van) b.box(chrome, s * (w - 0.017), waist * 0.89, mid - 0.73, 0.036, 0.036, 0.18);
    b.rod(trim, [s * w, waist * 0.75, mid], [s * (w - 0.023), 0.268, mid + 0.066], 0.009, 4);
    b.oval(trim, s * (w + 0.038), waist + 0.14, front - 0.23, 0.133, 0.067, 0.092);
    b.oval(paint, s * (w + 0.038), waist + 0.154, front - 0.21, 0.132, 0.059, 0.086);
  }
  if (k === 'taxi') {
    b.box(trim, 0, H + 0.03, 0, 0.55, 0.061, 0.22);
    b.box(cream, 0, H + 0.122, 0, 0.47, 0.13, 0.18);
    b.box(0x00ae77, 0, H + 0.12, 0.093, 0.34, 0.059, 0.018);
  }
}
function rider(b: Coachwork, bike: boolean) {
  const rear: Point = [0, 0.34, -0.55],
    crank: Point = [0, 0.31, 0],
    saddle: Point = [0, 0.96, -0.14],
    stem: Point = [0, 0.88, 0.39];
  for (const s of [-1, 1]) {
    if (bike) {
      b.ring(rubber, 0.34, s * 0.55, 0.322, 0.019);
      b.rod(chrome, [-0.063, 0.34, s * 0.55], [0.063, 0.34, s * 0.55], 0.044);
      b.pivot = [0.34, s * 0.55];
      if (b.fine)
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 8;
          b.rod(
            chrome,
            [0, 0.34 + 0.31 * Math.sin(a), s * 0.55 + 0.31 * Math.cos(a)],
            [0, 0.34 - 0.31 * Math.sin(a), s * 0.55 - 0.31 * Math.cos(a)],
            0.005,
            3
          );
        }
      b.pivot = [0, 0];
    } else wheels(b, 0, 0.32, s * 0.75);
  }
  if (bike) {
    for (const [a, c] of [
      [rear, crank],
      [rear, saddle],
      [saddle, crank],
      [saddle, stem],
      [crank, stem],
      [stem, [0, 0.34, 0.55] as Point],
      [stem, [0, 1.07, 0.39] as Point],
    ])
      b.rod(paint, a, c, 0.025);
    b.oval(0x482e22, 0, 0.975, -0.14, 0.097, 0.044, 0.154);
    b.box(trim, 0, 0.71, -0.55, 0.22, 0.04, 0.39);
    b.box(tail, 0, 0.688, -0.743, 0.08, 0.045, 0.025);
  } else {
    b.rod(trim, [0, 0.32, -0.75], [0, 0.49, 0.12], 0.095);
    b.hull([
      [0.208, 0.129, -0.22, 0.23, 0.055, trim],
      [0.35, 0.21, -0.31, 0.31, 0.084, trim],
      [0.64, 0.215, -0.26, 0.31, 0.08, trim],
    ]);
    b.rod(chrome, [-0.218, 0.38, 0], [0.218, 0.38, 0], 0.098, 10);
    b.oval(paint, 0, 0.77, 0.21, 0.257, 0.24, 0.38);
    b.oval(rubber, 0, 0.78, -0.22, 0.204, 0.098, 0.43);
    b.oval(paint, 0, 0.79, -0.65, 0.192, 0.136, 0.31);
    b.box(tail, 0, 0.81, -0.947, 0.22, 0.07, 0.049);
    b.rod(chrome, [-0.185, 0.32, -0.85], [-0.185, 0.27, 0], 0.052);
    b.oval(paint, 0, 0.91, 0.64, 0.22, 0.212, 0.17);
    b.oval(glass, 0, 1.044, 0.64, 0.175, 0.166, 0.083);
    for (const s of [-1, 1]) {
      b.rod(chrome, [s * 0.122, 0.32, 0.75], [s * 0.122, 1.04, 0.467], 0.038);
      if (b.fine) for (let i = 0; i < 5; i++) b.box(chrome, s * 0.215, 0.44 + i * 0.045, 0.06, 0.03, 0.019, 0.295);
    }
  }
  const bar = bike ? 0.39 : 0.46,
    hip = bike ? 1.04 : 0.905;
  b.rod(trim, [-0.31, 1.07, bar], [0.31, 1.07, bar], 0.021);
  b.oval(head, 0, bike ? 0.9 : 0.89, bike ? 0.457 : 0.788, 0.088, 0.078, 0.052);
  b.rod(bike ? 0x354762 : trim, [0, hip, -0.115], [0, hip + 0.431, 0.087], 0.165, 9);
  b.oval(trim, 0, hip, -0.13, 0.165, 0.109, 0.152);
  if (b.fine) b.oval(0x614236, 0, hip + 0.306, -0.175, 0.164, 0.216, 0.106);
  b.rod(trim, [0, hip + 0.38, 0.08], [0, hip + 0.62, 0.143], 0.078);
  b.oval(trim, 0, hip + 0.4, 0.085, 0.19, 0.089, 0.155);
  b.oval(bike ? 0xc18b6b : rubber, 0, hip + 0.622, 0.15, 0.121, 0.151, 0.135);
  b.oval(bike ? cream : paint, 0, hip + 0.69, 0.136, 0.145, bike ? 0.089 : 0.142, 0.174);
  if (bike && b.fine) {
    b.oval(0x46332a, 0, hip + 0.62, 0.101, 0.127, 0.133, 0.129);
    b.oval(glass, 0, hip + 0.64, 0.236, 0.126, 0.044, 0.063);
    b.oval(0xb97b57, 0, hip + 0.594, 0.278, 0.021, 0.023, 0.02);
    b.oval(trim, 0, hip + 0.557, 0.26, 0.027, 0.005, 0.005);
    b.oval(cream, 0, hip + 0.675, 0.226, 0.13, 0.022, 0.119);
  }
  if (!bike) b.oval(glass, 0, hip + 0.632, 0.209, 0.14, 0.09, 0.123);
  for (const s of [-1, 1]) {
    const elbow: Point = [0.236 * s, hip + 0.229, 0.19],
      hand: Point = [s * 0.274, 1.07, bar];
    b.rod(trim, [s * 0.108, hip + 0.415, 0.073], elbow, 0.072);
    if (b.fine) b.oval(trim, ...elbow, 0.071, 0.07, 0.072);
    b.rod(trim, elbow, hand, 0.055);
    b.oval(rubber, ...hand, 0.056, 0.055, 0.067);
    const foot: Point = [s * (bike ? 0.127 : 0.264), bike ? 0.36 + s * 0.16 : 0.385, bike ? 0 : -0.062];
    const knee: Point = [foot[0], bike ? 0.71 + s * 0.113 : 0.743, bike ? 0.198 : 0.255];
    // Negative pivot codes identify crank, thigh, shin and shoe. The vertex shader
    // moves the pedal in a circle and bends both leg segments toward it.
    if (bike) {
      b.pivot = [-1, s];
      b.rod(chrome, crank, foot, 0.019);
      b.pivot = [-2, s];
    }
    b.rod(0x232935, [s * 0.098, hip, -0.123], knee, 0.09);
    if (b.fine) b.oval(0x232935, ...knee, 0.086, 0.085, 0.088);
    if (bike) b.pivot = [-3, s];
    b.rod(0x232935, knee, foot, 0.067);
    if (bike) b.pivot = [-4, s];
    b.oval(trim, foot[0], foot[1], foot[2] + 0.03, 0.063, 0.055, 0.126);
    b.pivot = [0, 0];
  }
}
// Common low-floor glazing, split doors and roof equipment. Tram modules are
// oriented independently on the line. The rear cab reverses with its own nose.
export function transit(b: Coachwork, part: 'bus' | 'cab' | 'coach' | 'power') {
  const bus = part === 'bus',
    cab = part === 'cab',
    w = bus ? 1.26 : 1.31,
    l = bus ? 6 : 3.04;
  const tip = cab ? l - 0.65 : l - 0.06;
  b.hull([
    [0.18, w - 0.16, -l + 0.08, l - 0.15, 0.1, rubber],
    [0.32, w - 0.045, -l, l - 0.04, 0.12, trim],
    [0.84, w, -l, l, cab ? 0.46 : 0.13, cream],
    [1.03, w, -l, l, cab ? 0.46 : 0.13, paint],
    [2.59, w - 0.016, -l, tip, cab ? 0.39 : 0.13, glass],
    [2.79, w - 0.04, -l, tip - 0.04, 0.12, trim],
    [2.97, w - 0.139, -l + 0.05, tip - 0.14, 0.135, paint],
  ]);
  b.box(0x79878a, 0, 3.052, -0.4, 1.94, 0.23, bus ? 6.98 : 3.8);
  if (bus) for (const z of [-3.4, 3.23]) wheels(b, w, 0.49, z);
  else {
    b.box(trim, 0, 0.195, 0, 2.24, 0.305, 4.35);
    for (const z of [-1, 1]) b.rod(rubber, [-0.79, 0.246, z], [0.79, 0.246, z], 0.246, 10);
  }
  for (const s of [-1, 1]) {
    for (let z = -l + 1.27; z < tip - 0.26; z += 1.29) b.box(trim, s * (w - 0.006), 1.81, z, 0.036, 1.58, 0.067);
    b.box(paint, s * (w - 0.011), 0.465, -0.21, 0.039, 0.162, 2 * l - 1.03);
    if (!bus || s === -1)
      for (const z of bus ? [-4.84, 0.72, 4.945] : [cab ? -1.28 : 0]) {
        b.box(trim, s * w, 1.445, z, 0.049, 2.306, 1.38);
        for (const t of [-1, 1]) {
          b.box(glass, s * (w + 0.026), 1.486, z + t * 0.316, 0.014, 2.033, 0.562);
          if (b.fine) b.box(chrome, s * (w + 0.037), 1.38, z + t * 0.316, 0.012, 0.049, 0.556);
        }
      }
    if (!bus && !cab) continue;
    b.box(trim, s * 0.702, 0.653, l + 0.008, 0.41, 0.199, 0.028);
    b.box(head, s * 0.702, 0.659, l + 0.026, 0.34, 0.103, 0.019);
    if (b.fine) {
      b.box(chrome, s * (w - 0.008), 1.07, -0.32, 0.028, 0.032, 2 * l - 1.35);
      b.rod(trim, [s * 0.15, 1.1, l - 0.044], [s * 0.92, 1.28, l - (cab ? 0.124 : 0.05)], 0.019, 4);
      for (let j = 0; j < 6; j++) b.box(trim, s * 0.974, 3.05, -1.83 + j * 0.36, 0.028, 0.127, 0.13);
    }
    if (bus) {
      b.box(tail, s * 0.937, 0.72, -l - 0.006, 0.167, 0.398, 0.025);
      if (b.fine) {
        b.rod(trim, [s * w, 2.5, 5.6], [s * 1.502, 2.42, 5.95], 0.04);
        b.box(trim, s * 1.502, 2.25, 5.95, 0.161, 0.37, 0.114);
      }
    }
  }

  if (bus || cab) {
    b.box(trim, 0, 2.492, tip + 0.035, 1.8, 0.384, 0.148);
    b.box(trim, 0, 0.447, l + 0.001, 1.15, 0.146, 0.032);
    if (b.fine) {
      for (const [j, pattern] of (cab
        ? ['111010010010010', '111001111001111', '100100111101111']
        : ['110101110101110', '101101101101111', '111100111001111']
      ).entries())
        for (let i = 0; i < 15; i++)
          if (pattern[i] === '1')
            b.box(
              led,
              -0.748 + j * 0.197 + (i % 3) * 0.046,
              2.597 - Math.floor(i / 3) * 0.048,
              tip + 0.114,
              0.041,
              0.042,
              0.017
            );
      for (let k = 0; k < 4; k++)
        b.box(led, 0.379, 2.579 - k * 0.051, tip + 0.114, 0.645 - k * 0.067, 0.021, 0.016);
    }
  }
  if (part === 'power') {
    for (const s of [-0.37, 0.37]) {
      b.rod(trim, [s, 3.16, -1.1], [s, 4.37, 1.05], 0.05);
      b.rod(trim, [s, 4.37, 1.05], [s, 5.39, -0.39], 0.042);
    }
    b.rod(chrome, [-0.91, 5.39, -0.39], [0.91, 5.39, -0.39], 0.044);
  }
}
export function vehicle(k: Kind, fine = true) {
  const b = new Coachwork(fine);
  if (k === 'bus') transit(b, 'bus');
  else if (k === 'motorcycle' || k === 'bicycle') rider(b, k === 'bicycle');
  else auto(b, k);
  return b.build();
}
