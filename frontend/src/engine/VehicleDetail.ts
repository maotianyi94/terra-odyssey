// Near tier only. Metres, Y up, +Z forward. All opaque parts share one batch.
// Window panels form a second, single-pass batch with a real cabin behind them.
import * as T from 'three';
import { carLayout, type CarKind, type CloseKind } from './VehicleLayout';
export type { CloseKind, RailKind } from './VehicleLayout';
import { loadCabin } from './VehicleCabin';
export { cabinBatch } from './VehicleCabin';
import { Coachwork, type Point, paint, chrome, head, tail, trim, rubber, led, cream } from './VehicleAssets';
import { twoWheeler, tramModule } from './VehicleSpecial';
import layout from './fleet-atlas.json';
const { columns, rows, size, gutter, slot } = layout;
const width = columns * size,
  height = rows * size;
const span = size - 2 * gutter - 1;
const alloy = 0x98a1a8,
  seat = 0x293442,
  dark = 0x0c1118,
  white = 0xdfe5e6,
  signal = 0xff8219;
const pi = Math.PI,
  mix = T.MathUtils.lerp,
  sides = [-1, 1];
type Param = (u: number, v: number) => Point;
export class Shell extends Coachwork {
  private uv: number[] = [];
  constructor(readonly small = false) {
    super();
  }
  override rod(m: number, a: Point, b: Point, r: number, n = 7) {
    super.rod(m, a, b, r, this.small ? Math.max(4, Math.ceil(n * 0.6)) : n);
  }
  // Work in a common cross section with independent station offsets. Wheels
  // use matching Y/Z scales so rolling the tyre never changes its radius.
  private scale = new T.Vector3(1, 1, 1);
  private offset = new T.Vector3();
  frame(x = 1, y = 1, z = 1, dy = 0, dz = 0) {
    this.scale.set(x, y, z);
    this.offset.set(0, dy, dz);
  }
  protected vertex(m: number, u?: number, v?: number, tile?: number) {
    this.p.multiply(this.scale).add(this.offset);
    this.n.divide(this.scale).normalize();
    super.vertex(m);
    const t =
      tile ??
      (m === paint
        ? slot.paint
        : m === chrome
          ? slot.chrome
          : m === head || m === tail || m === signal
            ? slot.light
            : m === alloy
              ? slot.alloy
              : m === cream || m === white
                ? slot.enamel
                : m === seat
                  ? slot.seat
                  : slot.trim);
    const { x, y, z } = this.p;
    const a = u ?? 0.5 + 0.45 * Math.sin(4 * (x + z)),
      b = v ?? 0.5 + 0.45 * Math.sin(5 * y + z);
    this.uv.push(
      ((t % columns) * size + gutter + 0.5 + span * a) / width,
      (Math.floor(t / columns) * size + gutter + 0.5 + span * b) / height
    );
  }
  // Smooth indexed patch. Orient by one representative surface normal.
  sheet(m: number, n: number, k: number, f: Param, out: Point, tile?: number) {
    // Coarser tessellation on small devices; retain outlines, wheel contacts
    // and identical atlas coordinates at the edge of each patch.
    if (this.small) {
      if (n >= 8) n = Math.max(6, 2 * Math.round(n * 0.3));
      if (k >= 5) k = Math.max(3, Math.round(k * 0.6));
    }
    const start = this.positions.length / 3,
      stride = n + 1;
    const points: T.Vector3[] = [];
    for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) points.push(new T.Vector3(...f(i / n, j / k)));
    const du = new T.Vector3(),
      dv = new T.Vector3();
    const normal = (a: number, i: number, j: number) => {
      du.subVectors(points[a + (i < n ? 1 : 0)], points[a - (i > 0 ? 1 : 0)]);
      dv.subVectors(points[a + (j < k ? stride : 0)], points[a - (j > 0 ? stride : 0)]);
      return this.n.crossVectors(du, dv).normalize();
    };
    const flip = normal((k >> 1) * stride + (n >> 1), n >> 1, k >> 1).dot(new T.Vector3(...out)) < 0;
    for (let j = 0; j <= k; j++)
      for (let i = 0; i <= n; i++) {
        const a = j * stride + i;
        this.p.copy(points[a]);
        normal(a, i, j);
        if (flip) this.n.negate();
        this.vertex(m, i / n, j / k, tile);
        if (i < n && j < k) {
          const b = a + start,
            c = b + stride;
          if (flip) this.index.push(b, c, b + 1, c, c + 1, b + 1);
          else this.index.push(b, b + 1, c, c, b + 1, c + 1);
        }
      }
  }
  build() {
    const g = super.build();
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    return g;
  }
}
function* wheels(b: Shell, bus: boolean, axles: number[], scale: number) {
  const r = bus ? 0.49 : 0.33,
    w = bus ? 1.26 : 0.92,
    h = bus ? 0.29 : 0.225;
  for (const s of sides)
    for (const z of axles) {
      b.pivot = [r * scale, z * scale];
      // Revolve the actual shoulder, contact band, sidewall and machined rim about X.
      const p = (x: number, radius: number, a: number): Point => [
        s * (w + x),
        r + radius * r * Math.cos(a),
        z + radius * r * Math.sin(a),
      ];
      const band = (m: number, x: number, y: number, X: number, Y: number, tile?: number) => {
        b.sheet(m, 32, 1, (u, v) => p(mix(x, X, v), mix(y, Y, v), u * pi * 2), [s * (y - Y), x - X, 0], tile);
      };
      band(rubber, -h, 0.81, -h + 0.018, 0.96);
      band(rubber, -h + 0.018, 0.96, -h + 0.044, 1);
      band(rubber, -h + 0.044, 1, -0.065, 1, slot.tread);
      band(rubber, -0.065, 1, -0.038, 0.97);
      band(rubber, -0.038, 0.97, -0.016, 0.87);
      band(0x202128, -0.016, 0.87, -0.022, 0.7);
      band(rubber, -0.022, 0.7, -0.032, 0.645);
      band(chrome, -0.032, 0.645, -0.023, 0.61);
      band(alloy, -0.023, 0.61, -0.07, 0.57);
      const drum = (m: number, x: number, X: number, rad: number) =>
        b.rod(m, p(x, 0, 0), p(X, 0, 0), rad * r, 24);
      drum(dark, -h, -0.075, 0.64);
      drum(0x545860, -0.075, -0.069, 0.49);
      drum(alloy, -0.069, -0.018, bus ? 0.35 : 0.21);
      drum(chrome, -0.018, -0.01, bus ? 0.19 : 0.112);
      for (let i = 0; i < (bus ? 10 : 5); i++) {
        const a = (i * pi * 2) / (bus ? 10 : 5);
        if (bus) b.rod(0x414952, p(-0.068, 0.46, a), p(-0.059, 0.46, a), 0.038, 8);
        else
          for (const d of sides)
            b.sheet(
              alloy,
              2,
              2,
              (u, v) =>
                p(
                  -0.028 - 0.015 * (2 * u - 1) ** 2 - 0.013 * v,
                  0.15 + 0.46 * v,
                  a + d * (0.05 + 0.14 * v) + (0.5 - u) * (0.32 - 0.2 * v)
                ),
              [s, 0, 0]
            );
        b.rod(
          chrome,
          p(-0.02, bus ? 0.265 : 0.155, a),
          p(-0.01, bus ? 0.265 : 0.155, a),
          bus ? 0.016 : 0.009,
          6
        );
      }
      b.pivot = [0, 0];
      yield;
    }
}
// Open wheel wells, recessed liners and rolled edges, joined to the lower side skins.
function* flanks(
  b: Shell,
  bus: boolean,
  axles: number[],
  scale = 1,
  limit = bus ? 5.78 : 2.065,
  top = bus ? 1.115 : 0.91
) {
  const width = bus ? 1.26 : 0.92,
    r = bus ? 0.49 : 0.33,
    arch = r + 0.061;

  const half = (y: number) =>
    width - (bus ? 0.014 : 0.061) * (((bus ? y : (y * 0.91) / top) - 0.68) / 0.56) ** 2;
  for (const s of sides) {
    const side = (z: number, y: number, offset = 0): Point => [s * (half(y) + offset), y, z];
    const panel = (z: (u: number) => number, lower: (u: number) => number, n: number) => {
      b.sheet(bus ? cream : paint, n, 5, (u, v) => side(z(u), mix(lower(u), top, v)), [s, 0, 0]);
    };
    let a = -limit;
    for (const z of [...axles, limit + arch]) {
      const end = z - arch;
      panel(
        (u) => mix(a, end, u),
        () => 0.194,
        3
      );
      b.sheet(trim, 4, 2, (u, v) => side(mix(a, end, u), 0.157 + 0.072 * v, 0.009 - 0.016 * (1 - v) ** 2), [
        s,
        0,
        0,
      ]);
      if (!bus) b.sheet(chrome, 4, 1, (u, v) => side(mix(a, end, u), 0.212 + 0.009 * v, 0.012), [s, 0, 0]);
      if (z > limit) break;
      const curve = (u: number) => z - arch * Math.cos(u * pi);
      panel(curve, (u) => r + arch * Math.sin(u * pi), 18);
      const edge = (u: number, dr: number, off: number) =>
        side(z - (arch + dr) * Math.cos(u * pi), r + (arch + dr) * Math.sin(u * pi), off);
      b.sheet(dark, 18, 1, (u, v) => edge(u, -0.009, bus ? 0.036 - 0.34 * v : -0.3 * v), [0, -1, 0]);
      b.sheet(
        dark,
        18,
        1,
        (u, v) => [s * (width - 0.28), r + v * Math.max(0.001, arch * Math.sin(u * pi)), curve(u)],
        [s, 0, 0]
      );
      b.sheet(
        bus ? trim : paint,
        18,
        3,
        (u, v) => edge(u, 0.037 * v - 0.013, (bus ? 0.028 : 0.007) + 0.009 * Math.sin(v * pi)),
        [s, 0, 0]
      );
      for (const d of sides) b.rod(trim, side(z + d * arch, 0.19), side(z + d * arch, r), 0.015, 5);
      a = z + arch;
    }
    yield;
  }
  b.box(dark, 0, 0.38, 0, (width - 0.29) * 2, 0.39, limit * 2);
  yield* wheels(b, bus, axles, scale);
}
function plate(b: Shell, z: number, y: number, s: number) {
  b.box(dark, 0, y, z, 0.556, 0.144, 0.025);
  b.box(0xe6e9e2, 0, y, z + 0.016 * s, 0.516, 0.112, 0.012);
  for (const d of sides) b.box(0x174284, d * 0.237, y, z + 0.024 * s, 0.041, 0.109, 0.005);
  // Small EU-format identifier, legible from either end. Three-by-five glyphs.
  const glyphs = [
    '111100110100100',
    '110101110101101',
    '000000111000000',
    '111001111100111',
    '101101111001001',
    '111101111101111',
    '000000111000000',
    '110101101101110',
    '101101010101101',
  ];
  glyphs.forEach((glyph, i) => {
    for (let j = 0; j < 15; j++)
      if (glyph[j] === '1') {
        const u = s * ((i - 4) * 0.046 + ((j % 3) - 1) * 0.012),
          v = y + 0.014 * (2 - Math.floor(j / 3)),
          d = z + s * 0.023;
        b.quad(
          trim,
          [u - 0.006, v - 0.007, d],
          [u + 0.006, v - 0.007, d],
          [u + 0.006, v + 0.007, d],
          [u - 0.006, v + 0.007, d]
        );
      }
  });
}
function wheelGrip(b: Shell, x: number, y: number, z: number, scale: number) {
  const grip = (a: number): Point => [
    x + 0.163 * scale * Math.sin(a),
    y + 0.142 * scale * Math.cos(a),
    z + 0.06 * scale * Math.cos(a),
  ];
  for (let i = 0; i < 16; i++) b.rod(trim, grip((i * pi) / 8), grip(((i + 1) * pi) / 8), 0.016, 6);
}
function busCabin(b: Shell) {
  for (const d of sides) {
    for (const p of [-4.99, -4.21, -3.43, -2.65, -1.87, -1.09, -0.31, 0.47, 1.25, 2.03, 2.81, 3.59, 4.61]) {
      if (d < 0 && (Math.abs(p - 0.72) < 0.8 || Math.abs(p) > 4.05)) continue;
      b.box(seat, d * 0.67, 1.2, p, 0.73, 0.64, 0.14);
      b.box(0x1c252d, d * 0.67, 1.555, p, 0.275, 0.197, 0.14);
      b.rod(0xd9b654, [d * 0.89, 1.18, p], [d * 0.89, 2.55, p], 0.016, 6);
      b.box(0x177d81, d * 0.67, 1.25, p + 0.079, 0.54, 0.37, 0.03);
    }
  }
  wheelGrip(b, 0.67, 1.532, 5.255, 1);
  b.box(trim, 0, 1.19, 5.65, 2.31, 0.145, 0.4);
}
function* saloon(b: Shell, g: Shell, kind: CarKind) {
  const {
    W,
    L,
    H,
    r,
    van,
    sport,
    hatch,
    waist,
    nose,
    rear,
    roofStart,
    roofEnd,
    scale,
    hip,
    front: driver,
    row,
    offset,
  } = carLayout(kind);
  const sx = W / 1.84,
    sy = waist / 0.91,
    rise = (H - waist) / 0.53;
  const extension = L / 2 - 2.325;
  const axle = L / 2 - (van ? 0.96 : 0.395 + 1.43 * r);
  // Adapt the radius to the wheel, not to the height of the cargo compartment.
  const tyreScale = r / 0.33;
  b.frame(sx, tyreScale, tyreScale);
  yield* flanks(
    b,
    false,
    [-axle / tyreScale, axle / tyreScale],
    tyreScale,
    (L / 2 - 0.26) / tyreScale,
    waist / tyreScale
  );
  b.frame();
  for (const d of sides) {
    for (const z of van || sport ? [driver] : [driver, row]) {
      b.box(seat, d * offset, hip + 0.32 * scale, z - 0.21, 0.52, 0.48 * scale, 0.145);
      b.oval(seat, d * offset, hip + 0.61 * scale, z - 0.215, 0.139, 0.107, 0.08);
    }
    if (kind === 'estate' || kind === 'suv') {
      for (const z of [roofStart + 0.2, roofEnd - 0.24])
        b.box(trim, d * 0.57, H - 0.012, z, 0.068, 0.116, 0.14);
      b.rod(chrome, [d * 0.57, H + 0.035, roofStart + 0.16], [d * 0.57, H + 0.035, roofEnd - 0.2], 0.026, 8);
    }
  }
  if (hatch && !van) {
    b.box(paint, 0, H - 0.039, roofStart, 0.73 * W, 0.046, 0.147);
    b.box(tail, 0, H - 0.049, roofStart - 0.074, 0.52, 0.026, 0.011);
  }
  wheelGrip(b, offset, hip + scale * 0.42, driver + scale * 0.38, scale);
  b.box(trim, 0, waist - 0.064, nose - 0.145, W * 0.82, 0.157, 0.35);
  b.box(dark, 0, waist - 0.214, 0, W * 0.92, 0.35, L - 0.91);
  if (kind === 'taxi') {
    b.box(trim, 0, H + 0.004, -0.16, 0.574, 0.057, 0.23);
    b.box(cream, 0, H + 0.106, -0.16, 0.502, 0.155, 0.2);
    for (const d of sides) {
      b.box(0x008768, 0, H + 0.11, -0.16 + d * 0.105, 0.47, 0.12, 0.014);
      for (const [i, glyph] of [
        '111010010010010',
        '010101111101101',
        '101101010101101',
        '111010010010111',
      ].entries()) {
        for (let j = 0; j < 15; j++)
          if (glyph[j] === '1')
            b.box(
              head,
              d * ((i - 1.5) * 0.097 + ((j % 3) - 1) * 0.022),
              H + 0.11 + (2 - Math.floor(j / 3)) * 0.02,
              -0.16 + d * 0.114,
              0.021,
              0.019,
              0.005
            );
      }
    }
  }
  yield;
  // Curved front and rear fascias with inset grilles and wraparound light clusters.
  for (const s of sides) {
    b.frame(sx, sy, 1, 0, s * extension);
    const z = (x: number, y: number) =>
      s *
      (2.325 -
        0.063 * (x / 0.9) ** 2 -
        0.076 * (x / 0.9) ** 10 -
        0.041 * ((y - 0.54) / 0.39) ** 2 -
        0.071 * Math.max(0, (y - 0.7) / 0.21) ** 2);
    const front = (x: number, y: number, d = 0): Point => [x, y, z(x, y) + s * d];
    const extent = (y: number) => 0.92 - 0.061 * ((y - 0.68) / 0.56) ** 2;
    b.sheet(
      paint,
      32,
      12,
      (u, v) => {
        const y = 0.194 + v * 0.716;
        return front((2 * u - 1) * extent(y), y);
      },
      [0, 0, s]
    );
    for (const d of sides) {
      b.sheet(
        paint,
        5,
        12,
        (u, v) => {
          const y = 0.194 + v * 0.716,
            x = extent(y) * d;
          return [x, y, mix(s * 2.065, z(x, y), u)];
        },
        [d, 0, 0]
      );
      const lens = (m: number, a: number, w: number, y: number, h: number, depth: number) =>
        b.sheet(m, 8, 2, (u, v) => front(d * (a + w * u), y + (a + w * u - 0.325) * 0.136 + v * h, depth), [
          0,
          0,
          s,
        ]);
      lens(dark, 0.325, 0.533, 0.563, 0.167, 0.012);
      lens(s > 0 ? alloy : 0x690818, 0.344, 0.494, 0.581, 0.121, 0.022);
      lens(s > 0 ? head : tail, 0.36, 0.46, 0.656, 0.037, 0.032);
      lens(s > 0 ? head : tail, 0.675, 0.134, 0.589, 0.02, 0.033);
      for (let j = 0; j < 3; j++)
        lens(s > 0 ? 0xc7ddec : tail, 0.392 + j * 0.083, 0.051, 0.605, 0.031, 0.031);
      lens(signal, 0.79, 0.043, 0.613, 0.034, 0.035);
      if (s > 0) {
        lens(trim, 0.557, 0.238, 0.276, 0.117, 0.016);
        lens(chrome, 0.562, 0.229, 0.28, 0.018, 0.024);
      } else b.rod(chrome, [d * 0.631, 0.216, -2.135], [d * 0.631, 0.216, -2.256], 0.05, 12);
    }
    const zz = (s > 0 ? nose : rear) - extension;
    const hood = (u: number, v: number): Point => {
      const x = (2 * u - 1) * mix(0.882, extent(0.91), v);
      return [
        x,
        0.91 +
          0.057 * (1 - v) +
          0.018 * Math.sin(v * pi) +
          0.028 * (1 - v) * (1 - (x / 0.882) ** 2) +
          0.009 * Math.sin(v * pi) * Math.cos(x * 12),
        mix(s * zz, z(x, 0.91), v),
      ];
    };
    b.sheet(paint, 18, 7, hood, [0, 1, 0]);
    for (const d of sides)
      b.sheet(
        paint,
        7,
        2,
        (u, v) => {
          const p = hood(d > 0 ? 1 : 0, u);
          return [d * mix(extent(0.91), Math.abs(p[0]), v), mix(0.909, p[1], v), p[2]];
        },
        [d, 1, 0]
      );
    if (s > 0)
      for (const d of sides) {
        b.sheet(
          trim,
          2,
          8,
          (u, v) => {
            const p = hood(0.5 + d * (0.309 + 0.097 * v + 0.003 * u), v);
            p[1] += 0.002;
            return p;
          },
          [0, 1, 0]
        );
      }
    yield;
    const bar = (m: number, w: number, y: number, h: number, d: number) =>
      b.sheet(m, 12, 1, (u, v) => front((u * 2 - 1) * w, y + v * h, d), [0, 0, s]);
    bar(trim, 0.48, 0.243, 0.16, 0.013);
    if (s > 0) {
      bar(dark, 0.343, 0.482, 0.242, 0.013);
      if (sport || kind === 'suv') {
        for (let i = -7; i <= 7; i++) {
          const x = i * 0.044;
          b.sheet(
            sport ? trim : chrome,
            1,
            3,
            (u, v) => front(x + 0.011 * u, 0.492 + 0.214 * v, 0.024),
            [0, 0, 1]
          );
        }
      } else for (let i = 0; i < 5; i++) bar(i === 4 ? chrome : alloy, 0.336, 0.51 + i * 0.048, 0.009, 0.022);
      for (let i = 0; i < 3; i++) bar(trim, 0.463, 0.267 + i * 0.049, 0.012, 0.028);
    } else bar(chrome, 0.789, 0.788, 0.015, 0.013);
    b.sheet(
      trim,
      20,
      3,
      (u, v) => {
        const y = 0.149 + 0.074 * v;
        return front((2 * u - 1) * extent(y), y, 0.01 + 0.023 * Math.sin(v * pi));
      },
      [0, 0, s]
    );
    bar(chrome, 0.57, 0.219, 0.009, 0.019);
    for (const d of sides)
      b.sheet(
        trim,
        5,
        2,
        (u, v) => {
          const y = 0.149 + 0.074 * v;
          return [
            d * extent(y),
            y,
            mix(s * 2.065, z(extent(y), y) + s * (0.01 + 0.023 * Math.sin(v * pi)), u),
          ];
        },
        [d, 0, 0]
      );
    plate(b, s * 2.349, s > 0 ? 0.422 : 0.547, s);
    yield;
  }
  const upper = () => b.frame(sx, rise, 1, waist - 0.91 * rise);
  upper();
  g.frame(sx, rise, 1, waist - 0.91 * rise);
  const rim = (u: number, v: number, s: number): Point => {
    const a = mix(-rear, roofStart, v),
      z = mix(a, mix(nose, roofEnd, v), u);
    return [
      s * (0.81 - 0.12 * v + 0.029 * Math.sin(pi * v)),
      0.966 + 0.403 * v + 0.034 * Math.sin(pi * u),
      z,
    ];
  };
  for (const s of sides) {
    b.sheet(
      paint,
      14,
      5,
      (u, v) => [
        s * (mix(0.91, 0.81, v) + 0.02 * Math.sin(pi * v)),
        mix(0.91, rim(u, 0, s)[1], v),
        mix(-rear, nose, u),
      ],
      [s, 0, 0]
    );
    b.sheet(
      trim,
      14,
      1,
      (u, v) => {
        const p = rim(u, 0, s);
        p[0] += s * 0.009;
        p[1] += (v - 0.15) * 0.029;
        return p;
      },
      [s, 0, 0]
    );
    const divider = van ? 0.675 : sport ? 0.37 : hatch ? 0.555 : 0.511;
    g.sheet(white, 12, 4, (u, v) => rim(van ? mix(divider, 1, u) : u, v, s), [s, 0, 0]);
    if (van) {
      b.sheet(paint, 10, 6, (u, v) => rim(u * divider, v, s), [s, 0, 0]);
      b.sheet(
        trim,
        12,
        1,
        (u, v) => {
          const p = rim(0.07 + 0.51 * u, 0.154 + 0.019 * v, s);
          p[0] += 0.008 * s;
          return p;
        },
        [s, 0, 0]
      );
      b.sheet(
        trim,
        1,
        5,
        (u, v) => {
          const p = rim(0.565 + 0.002 * u, v, s);
          p[0] += 0.007 * s;
          return p;
        },
        [s, 0, 0]
      );
    }
    for (const [a, c, m] of [
      [0, 0.061, paint],
      ...(!sport && !van ? [[0.239, 0.254, trim]] : []),
      [divider, divider + 0.046, trim],
      [0.965, 1, paint],
    ])
      b.sheet(
        m,
        2,
        5,
        (u, v) => {
          const p = rim(mix(a, c, u), v, s);
          p[0] += 0.009 * s;
          return p;
        },
        [s, 0, 0]
      );
    for (const t of [0, 1])
      b.sheet(
        t ? paint : chrome,
        12,
        1,
        (u, v) => {
          const p = rim(u, t, s);
          p[0] += 0.012 * s;
          p[1] += (v - 0.5) * (t ? 0.052 : 0.019);
          return p;
        },
        [s, 0, 0]
      );
    b.frame(sx, sy, 1);
    for (const h of sport ? [driver - 0.54] : [row - 0.38, driver - 0.4]) {
      b.oval(trim, s * 0.917, 0.817, h, 0.014, 0.028, 0.114);
      b.box(chrome, s * 0.933, 0.82, h, 0.027, 0.026, 0.156);
    }
    for (const h of [mix(-rear, nose, divider), nose - 0.17]) {
      b.sheet(
        trim,
        1,
        6,
        (u, v) => [
          s * (0.924 - 0.061 * ((0.24 + v * 0.67 - 0.68) / 0.56) ** 2),
          0.24 + 0.67 * v,
          h + 0.062 * (1 - v) + 0.008 * u,
        ],
        [s, 0, 0]
      );
    }
    upper();
    b.sheet(
      trim,
      12,
      1,
      (u, v) => {
        const p = rim(u, 1, s);
        p[0] -= 0.039 * s * v;
        p[1] -= 0.035;
        return p;
      },
      [0, -1, 0]
    );
    b.frame(sx, 1, 1, waist - 0.91, nose - 1.196);
    b.rod(trim, [s * 0.793, 0.992, 0.873], [s * 0.96, 1.055, 0.809], 0.035);
    b.oval(paint, s * 0.997, 1.078, 0.811, 0.137, 0.069, 0.09);
    b.oval(dark, s * 0.997, 1.071, 0.767, 0.127, 0.063, 0.055);
    b.oval(alloy, s * 0.997, 1.075, 0.742, 0.111, 0.048, 0.037);
    yield;
    upper();
    const wind = (u: number, v: number): Point => {
      const p = rim(s > 0 ? 1 : 0, v, 1),
        t = 2 * u - 1;
      return [t * p[0], p[1] + 0.03 * (1 - t * t), p[2] + s * 0.052 * (1 - t * t) * Math.sin(pi * v)];
    };
    if (s > 0 || (hatch && !van)) {
      for (const d of s > 0 ? sides : [1]) {
        const wiper = (u: number, v: number): Point => {
          const p = wind(u, v);
          p[2] += 0.014 * s;
          return p;
        };
        const u = s > 0 ? 0.5 + d * 0.209 : 0.49;
        b.rod(trim, wiper(u - 0.12, 0.026), wiper(u, 0.093), 0.007, 6);
        b.rod(trim, wiper(u - 0.18, 0.076), wiper(u + 0.18, 0.11), 0.009, 6);
      }
    }
    if (van && s < 0) {
      b.sheet(paint, 12, 6, wind, [0, 0, -1]);
      b.sheet(
        trim,
        1,
        6,
        (u, v) => {
          const p = wind(0.495 + 0.01 * u, v);
          p[2] -= 0.009;
          return p;
        },
        [0, 0, -1]
      );
    } else g.sheet(white, 12, 6, wind, [0, 1, s]);
    b.sheet(
      trim,
      12,
      1,
      (u, v) => {
        const p = wind(u, 1);
        p[1] -= 0.018 * v;
        p[2] += s * 0.004;
        return p;
      },
      [0, 0, s]
    );
    for (const d of sides)
      b.sheet(
        paint,
        2,
        6,
        (u, v) => {
          const p = wind(d > 0 ? 1 - u * 0.04 : u * 0.04, v);
          p[2] += s * 0.009;
          return p;
        },
        [0, 1, s]
      );
    b.sheet(
      paint,
      12,
      2,
      (u, v) => {
        const p = wind(u, 0);
        // Join the window sill to the actual bonnet edge even on high roofs.
        const hoodHeight = sy * (0.057 + 0.028 * (1 - (2 * u - 1) ** 2));
        p[0] = mix(p[0], (2 * u - 1) * 0.882, v);
        p[1] = mix(p[1], 0.91 + hoodHeight / rise, v);
        return p;
      },
      [0, 1, 0]
    );
  }
  b.sheet(
    paint,
    16,
    14,
    (u, v) => {
      const a = 2 * u - 1;
      return [
        0.69 * a,
        1.369 + 0.034 * Math.sin(pi * v) + (0.03 + 0.007 * Math.sin(pi * v)) * (1 - a * a),
        mix(roofStart, roofEnd, v),
      ];
    },
    [0, 1, 0]
  );
}

function* cityBus(b: Shell, g: Shell) {
  yield* flanks(b, true, [-3.4, 3.23]);
  busCabin(b);
  yield;
  b.box(trim, 0, 0.741, 0, 2.38, 0.216, 11.8);
  b.hull([
    [2.54, 1.25, -6, 5.96, 0.19, trim],
    [2.765, 1.24, -5.993, 5.921, 0.182, dark],
    [2.84, 1.232, -5.982, 5.89, 0.18, paint],
    [2.926, 1.201, -5.95, 5.872, 0.155, paint],
    [2.98, 1.13, -5.876, 5.796, 0.14, white],
  ]);
  b.box(0x839194, 0, 3.058, -0.4, 1.92, 0.203, 6.97);
  for (const s of sides) {
    b.box(paint, s * 1.26, 1.084, 0, 0.018, 0.082, 11.53);
    for (const [from, to] of [
      [-5.765, -3.79],
      [-3.01, 2.84],
      [3.62, 5.765],
    ])
      b.box(paint, s * 1.26, 0.956, (from + to) / 2, 0.018, 0.069, to - from);
    for (const z of [-3.4, 3.23])
      b.sheet(
        paint,
        18,
        1,
        (u, v) => {
          const dz = 0.78 * u - 0.39;
          return [s * 1.269, mix(Math.max(0.921, 0.49 + Math.sqrt(0.55 ** 2 - dz * dz)), 1.046, v), z + dz];
        },
        [s, 0, 0]
      );
    b.box(paint, s * 1.252, 0.444, -0.085, 0.037, 0.142, 5.46);
    b.box(trim, s * 1.25, 1.146, 0, 0.035, 0.056, 11.55);
    b.box(dark, s * 1.239, 2.477, 0, 0.033, 0.14, 11.52);
    b.box(chrome, s * 1.258, 2.607, 0, 0.019, 0.03, 11.51);
    for (let j = 0; j < 14; j++) b.box(trim, s * 0.966, 3.06, -2.44 + j * 0.235, 0.027, 0.133, 0.137);
    for (let j = 0; j < 10; j++) {
      const z = -5.76 + j * 1.152;
      if (Math.abs(z + 3.4) < 0.57 || Math.abs(z - 3.23) < 0.57) continue;
      if (s === -1 && (j === 0 || j === 1 || j === 5 || j >= 8)) continue;
      b.box(trim, s * 1.246, 0.635, z, 0.027, 0.563, 0.014);
      b.box(alloy, s * 1.26, 0.787, z + 0.449, 0.016, 0.031, 0.097);
    }
    for (const z of [-5.62, -2.26, 2.23, 5.64]) b.box(signal, s * 1.274, 0.695, z, 0.021, 0.059, 0.134);
    const door = (z: number) => {
      b.box(dark, s * 1.264, 1.412, z, 0.053, 2.28, 1.344);
      b.box(alloy, s * 1.281, 0.252, z, 0.082, 0.064, 1.326);
      for (const d of sides) {
        const a = z + d * 0.314;
        b.box(0x1d3441, s * 1.298, 1.431, a, 0.018, 2.106, 0.537);
        b.box(0x95a8ae, s * 1.309, 1.164, a, 0.008, 0.026, 0.484);
        b.box(0x45606a, s * 1.309, 1.831, a, 0.009, 1.13, 0.482);
        b.box(0xc8cecf, s * 1.316, 1.322, a, 0.009, 0.022, 0.482);
        b.box(trim, s * 1.301, 0.871, a, 0.012, 0.809, 0.036);
      }
      b.rod(signal, [s * 1.256, 1.338, z - 0.765], [s * 1.29, 1.338, z - 0.765], 0.055, 12);
    };
    if (s < 0) for (const z of [-4.84, 0.72, 4.94]) door(z);
    const posts =
      s < 0
        ? [-5.77, -5.523, -4.161, -2.776, -1.381, 0.04, 1.4, 2.81, 4.262, 5.62, 5.77]
        : [-5.77, -4.47, -3.17, -1.87, -0.57, 0.73, 2.03, 3.33, 4.63, 5.77];
    for (let i = 0; i < posts.length; i++) {
      const z = posts[i];
      b.box(dark, s * 1.24, 1.834, z, 0.067, 1.463, 0.091);
      if (!i || (s < 0 && [2, 6, 9].includes(i))) continue;
      const from = posts[i - 1];
      g.sheet(white, 2, 2, (u, v) => [s * 1.251, 1.15 + 1.36 * v, mix(from, z, u)], [s, 0, 0]);
      b.box(trim, s * 1.253, 2.228, (z + from) / 2, 0.019, 0.026, z - from);
    }
    yield;
    // Radiused front/rear corners around the lower deck and inset windshield.
    const end = (u: number, v: number): Point => [
      (u * 2 - 1) * 1.035,
      0.191 + v * 0.955,
      s * (5.99 - 0.047 * (2 * u - 1) ** 2 - 0.029 * (1 - v)),
    ];
    b.sheet(cream, 12, 4, end, [0, 0, s]);
    b.sheet(
      paint,
      12,
      1,
      (u, v) => {
        const p = end(u, 0.769 + v * 0.21);
        p[2] += 0.012 * s;
        return p;
      },
      [0, 0, s]
    );
    for (const d of sides) {
      b.sheet(
        cream,
        6,
        4,
        (u, v) => [
          d * (1.035 + 0.222 * Math.cos((u * pi) / 2)),
          0.191 + v * 0.955,
          s * (5.77 + (0.144 + 0.03 * v) * Math.sin((u * pi) / 2)),
        ],
        [d, 0, s]
      );
      b.sheet(
        trim,
        6,
        3,
        (u, v) => [
          d * (1.035 + 0.216 * Math.cos((u * pi) / 2)),
          1.13 + v * 1.45,
          s * (5.75 + (0.206 - 0.058 * v) * Math.sin((u * pi) / 2)),
        ],
        [d, 0, s]
      );
      b.box(dark, d * 0.862, 0.648, s * 5.964, 0.389, 0.261, 0.082);
      b.box(alloy, d * 0.862, 0.653, s * 6.012, 0.349, 0.21, 0.018);
      for (const x of [0.781, 0.923])
        b.rod(s > 0 ? head : tail, [d * x, 0.656, s * 6.02], [d * x, 0.656, s * 6.041], 0.061, 16);
      b.box(signal, d * 0.861, 0.734, s * 6.043, 0.311, 0.027, 0.014);
      b.box(s > 0 ? head : tail, d * 0.858, 0.531, s * 6.024, 0.327, 0.022, 0.014);
    }
    b.box(dark, 0, 0.457, s * 5.993, 1.23, 0.27, 0.042);
    b.box(trim, 0, 0.211, s * 5.951, 2.137, 0.081, 0.064);
    b.box(alloy, 0, 0.812, s * 5.992, 1.895, 0.021, 0.027);
    for (let j = 0; j < 4; j++) b.box(trim, 0, 0.354 + j * 0.06, s * 6.019, 1.214, 0.016, 0.013);
    plate(b, s * 6.025, 0.523, s);
    yield;
    b.rod(trim, [s * 1.132, 2.552, 5.802], [s * 1.493, 2.46, 5.952], 0.033);
    b.box(dark, s * 1.493, 2.249, 5.952, 0.184, 0.433, 0.102);
    b.box(alloy, s * 1.493, 2.249, 5.894, 0.154, 0.389, 0.022);
    b.rod(dark, [s * 0.168, 1.14, 6.017], [s * 0.803, 1.388, 5.998], 0.015);
    b.rod(trim, [s * 0.217, 1.263, 6.014], [s * 0.934, 1.394, 5.998], 0.018);
  }
  g.sheet(
    white,
    12,
    4,
    (u, v) => [(u * 2 - 1) * 1.057, 1.12 + v * 1.31, 5.951 + 0.049 * (1 - (u * 2 - 1) ** 2) - 0.06 * v],
    [0, 0, 1]
  );
  b.box(trim, 0, 1.881, -5.89, 2.081, 1.511, 0.164);
  for (let j = 0; j < 15; j++) b.box(0x455059, 0, 1.264 + j * 0.081, -5.983, 1.879, 0.032, 0.029);
  b.box(dark, 0, 2.511, 5.938, 2.169, 0.401, 0.13);
  // Generic Paris LED sign. No invented service number.
  const letters = [
    '110101110101110',
    '101101101101111',
    '111100111001111',
    '000000000000000',
    '111101111100100',
    '010101111101101',
    '110101110101101',
    '111010010010111',
    '111100111001111',
  ];
  letters.forEach((c, i) => {
    for (let j = 0; j < 15; j++)
      if (c[j] === '1') {
        const x = -0.867 + (4 * i + (j % 3)) * 0.051,
          y = 2.613 - Math.floor(j / 3) * 0.052;
        b.quad(
          led,
          [x - 0.019, y - 0.019, 6.01],
          [x + 0.019, y - 0.019, 6.01],
          [x + 0.019, y + 0.019, 6.01],
          [x - 0.019, y + 0.019, 6.01]
        );
      }
  });
}

export function* detailed(kind: CloseKind, small = false) {
  const body = new Shell(small),
    glazing = new Shell(small);
  if (kind === 'bus') yield* cityBus(body, glazing);
  else if (kind === 'bicycle' || kind === 'motorcycle') yield* twoWheeler(body, glazing, kind === 'bicycle');
  else if (kind === 'cab' || kind === 'power' || kind === 'joint' || kind === 'coach')
    yield* tramModule(body, glazing, kind);
  else yield* saloon(body, glazing, kind);
  yield;
  return { body: body.build(), glass: glazing.build() };
}

// Yield between component groups so a cold build cannot monopolise a frame.
// Share a single idle callback across street and tram builds. Round-robin
// component groups so three simultaneous requests do not triple the slice.
const jobs: Array<() => void> = [];
let scheduled = false;
function runJobs(idle?: IdleDeadline) {
  const until = performance.now() + 2.5;
  do {
    jobs.shift()!();
  } while (jobs.length && performance.now() < until && (!idle?.timeRemaining || idle.timeRemaining() > 0.5));
  scheduled = false;
  if (jobs.length) scheduleNext();
}
function scheduleNext() {
  scheduled = true;
  if (window.requestIdleCallback) window.requestIdleCallback(runJobs, { timeout: 80 });
  else window.setTimeout(runJobs, 0);
}
function enqueue(job: () => void) {
  jobs.push(job);
  if (!scheduled) scheduleNext();
}
export function prepareModel(kind: CloseKind, signal: AbortSignal, watching: () => boolean, small = false) {
  const parts = detailed(kind, small);
  return new Promise<{ body: T.BufferGeometry; glass: T.BufferGeometry } | undefined>((resolve, reject) => {
    const next = () => {
      if (signal.aborted || !watching()) {
        resolve(undefined);
        return;
      }
      try {
        const part = parts.next();
        if (part.done) resolve(part.value);
        else enqueue(next);
      } catch (error) {
        reject(error);
      }
    };
    enqueue(next);
  });
}

// Three ships the parser as JavaScript without type declarations.
// @ts-expect-error no declarations for Three's bundled KTX2 reader
import { read, VK_FORMAT_ETC2_R8G8B8_UNORM_BLOCK } from 'three/examples/jsm/libs/ktx-parse.module.js';
async function texture(name: string, etc: boolean, signal: AbortSignal): Promise<T.Texture> {
  const url = './textures/fleet/' + name + '-v1';
  if (etc)
    try {
      const res = await fetch(url + '.ktx2', { signal });
      if (!res.ok) throw Error('KTX2 ' + res.status);
      const k = read(new Uint8Array(await res.arrayBuffer()));
      if (
        k.vkFormat !== VK_FORMAT_ETC2_R8G8B8_UNORM_BLOCK ||
        k.pixelWidth !== width ||
        k.pixelHeight !== height ||
        k.supercompressionScheme !== 0 ||
        k.levels.length !== 1 + Math.floor(Math.log2(Math.max(width, height)))
      )
        throw Error('fleet atlas');
      const levels = k.levels.map(({ levelData: data }: { levelData: Uint8Array }, i: number) => {
        const width = Math.max(1, k.pixelWidth >> i),
          height = Math.max(1, k.pixelHeight >> i);
        if (data.length !== Math.ceil(width / 4) * Math.ceil(height / 4) * 8) throw Error('ETC2 blocks');
        return { data, width, height };
      });
      const map = new T.CompressedTexture(levels, width, height, T.RGB_ETC2_Format);
      map.needsUpdate = true;
      return map;
    } catch (err) {
      if (signal.aborted) throw err;
    }
  const response = await fetch(url + '.png', { signal });
  if (!response.ok) throw Error('fleet fallback ' + response.status);
  const image = new Image(),
    src = URL.createObjectURL(await response.blob());
  try {
    image.src = src;
    await image.decode();
    const map = new T.Texture(image);
    map.flipY = false;
    map.needsUpdate = true;
    return map;
  } finally {
    URL.revokeObjectURL(src);
  }
}
async function maps(etc: boolean, signal: AbortSignal) {
  const [n, o, c] = await Promise.allSettled([
    texture('normal', etc, signal),
    texture('orm', etc, signal),
    loadCabin(signal),
  ]);
  if (signal.aborted || n.status === 'rejected' || o.status === 'rejected' || c.status === 'rejected') {
    for (const r of [n, o, c]) if (r.status === 'fulfilled') r.value.dispose();
    throw Error('Vehicle detail unavailable');
  }
  return { normal: n.value, orm: o.value, cabin: c.value };
}
// Share across simultaneous district streams. Last release cancels unfinished loads.
const cache = new Map<
  boolean,
  { refs: number; controller: AbortController; ready: ReturnType<typeof maps> }
>();
export function acquire(etc: boolean, signal: AbortSignal) {
  signal.throwIfAborted();
  let entry = cache.get(etc);
  if (!entry) {
    const controller = new AbortController();
    entry = { refs: 0, controller, ready: maps(etc, controller.signal) };
    cache.set(etc, entry);
  }
  const lease = entry;
  lease.refs++;
  signal.addEventListener(
    'abort',
    () => {
      if (--lease.refs) return;
      cache.delete(etc);
      lease.controller.abort();
      lease.ready.then(
        ({ normal, orm, cabin }) => {
          cabin.dispose();
          normal.dispose();
          orm.dispose();
        },
        () => {}
      );
    },
    { once: true }
  );
  return lease.ready;
}
