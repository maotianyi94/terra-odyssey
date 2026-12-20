import type { Shell } from './VehicleDetail';
import type { RailKind } from './VehicleLayout';
import { type Point, paint, chrome, head, tail, trim, rubber, led, cream } from './VehicleAssets';
import layout from './fleet-atlas.json';

const sides = [-1, 1],
  pi = Math.PI,
  alloy = 0x98a1a8,
  cloth = 0x293442;

// Revolve a rounded tyre profile, then bind the entire wheel to the same
// odometer pivot as the low tier. Mudguards and fork remain stationary.
export function* twoWheeler(b: Shell, g: Shell, bike: boolean) {
  const r = bike ? 0.34 : 0.32,
    span = bike ? 0.55 : 0.75,
    hub = bike ? 0.043 : 0.091;
  const hip = bike ? 1.04 : 0.905;
  for (const end of sides) {
    const z = span * end;
    b.pivot = [r, z];
    const point = (a: number, rad: number, x = 0): Point => [x, r + rad * Math.cos(a), z + rad * Math.sin(a)];
    const section = bike ? 0.021 : 0.072;
    b.sheet(
      rubber,
      40,
      10,
      (u, v) =>
        point(2 * pi * u, r - section + section * Math.cos(2 * pi * v), section * Math.sin(2 * pi * v)),
      [0, 1, 0],
      layout.slot.tread
    );
    b.sheet(
      alloy,
      36,
      6,
      (u, v) =>
        point(
          2 * pi * u,
          r - section * 2 + 0.015 * Math.cos(2 * pi * v),
          section * 0.82 * Math.sin(2 * pi * v)
        ),
      [0, 1, 0]
    );
    const disc = (m: number, x: number, w: number, rad: number) =>
      b.rod(m, [x - w, r, z], [x + w, r, z], rad, 24);
    disc(trim, 0, hub, bike ? 0.022 : 0.065);
    disc(chrome, 0, hub + 0.015, bike ? 0.012 : 0.031);
    const spokes = bike ? 24 : 8;
    for (let i = 0; i < spokes; i++) {
      const a = (i * 2 * pi) / spokes;
      b.rod(
        bike ? chrome : alloy,
        point(a, 0.02, (i % 2 ? 1 : -1) * hub * 0.61),
        point(a + 0.12, r - 2 * section),
        bike ? 0.0028 : 0.016,
        bike ? 4 : 7
      );
    }
    disc(alloy, hub, 0.005, bike ? 0.076 : 0.127);
    for (let j = 0; j < 12; j++) {
      const a = (j * pi) / 6;
      b.rod(
        trim,
        point(a, bike ? 0.06 : 0.1, hub + 0.005),
        point(a, bike ? 0.06 : 0.1, hub + 0.007),
        bike ? 0.006 : 0.009,
        6
      );
    }
    b.pivot = [0, 0];
    for (const s of sides) {
      const fork: Point = [s * (hub + 0.026), r, z];
      const top: Point = [s * (bike ? 0.034 : 0.085), end < 0 ? hip - 0.08 : 0.99, end < 0 ? -0.15 : 0.394];
      b.rod(end > 0 ? chrome : paint, fork, top, bike ? 0.014 : 0.037, 10);
      if (end < 0) b.rod(trim, fork, [s * 0.072, 0.345, 0.04], bike ? 0.013 : 0.048);
      else b.rod(paint, fork, [s * (hub + 0.019), 0.59, bike ? 0.49 : 0.604], bike ? 0.021 : 0.048, 10);
    }
    b.sheet(
      bike ? trim : paint,
      18,
      6,
      (u, v) =>
        point(
          (u - 0.5) * 1.85 + end * 0.25,
          r + 0.036 - 0.022 * (2 * v - 1) ** 2,
          (2 * v - 1) * (section + 0.022)
        ),
      [0, 1, 0]
    );
    yield;
  }
  if (bike) {
    const crank: Point = [0, 0.36, 0],
      stem: Point = [0, 0.901, 0.395],
      post: Point = [0, 0.91, -0.138];
    b.rod(paint, crank, stem, 0.034, 12);
    b.rod(paint, crank, post, 0.025, 10);
    b.rod(paint, stem, post, 0.021, 10);
    b.rod(chrome, post, [0, 0.99, -0.14], 0.018);
    b.rod(trim, stem, [0, 1.214, 0.351], 0.02);
    b.oval(0x613927, 0, 0.975, -0.131, 0.098, 0.045, 0.17);
    for (const s of sides) {
      b.rod(trim, [-0.075, 0.34 + s * 0.04, -0.55], [-0.075, 0.36 + s * 0.084, 0], 0.006);
      b.rod(alloy, [s * 0.065, 0.34, -0.55], [s * 0.086, 0.746, -0.677], 0.008);
      b.rod(chrome, [s * 0.086, 0.746, -0.777], [s * 0.086, 0.746, -0.339], 0.009);
    }
    for (let i = 0; i < 6; i++)
      b.rod(trim, [-0.086, 0.746, -0.76 + i * 0.08], [0.086, 0.746, -0.76 + i * 0.08], 0.008);
    b.rod(alloy, [-0.082, 0.36, 0], [-0.06, 0.36, 0], 0.086, 22);
    b.box(tail, 0, 0.749, -0.774, 0.091, 0.042, 0.024);
  } else {
    b.oval(paint, 0, 0.759, 0.208, 0.239, 0.218, 0.319);
    b.oval(rubber, 0, 0.797, -0.226, 0.18, 0.084, 0.424);
    b.oval(paint, 0, 0.776, -0.659, 0.171, 0.112, 0.3);
    b.oval(tail, 0, 0.797, -0.944, 0.131, 0.04, 0.036);
    b.box(trim, 0, 0.487, 0.029, 0.36, 0.414, 0.48);
    for (const s of sides) {
      for (let j = 0; j < 7; j++) b.box(alloy, s * 0.184, 0.417 + j * 0.039, 0.082, 0.038, 0.016, 0.275);
      b.rod(trim, [0, 0.416, -0.02], [s * 0.22, 0.416, -0.02], 0.104, 18);
      b.rod(chrome, [s * 0.133, 0.55, 0.271], [s * 0.151, 0.238, 0.323], 0.035, 10);
      b.rod(chrome, [s * 0.151, 0.238, 0.323], [s * 0.181, 0.235, -0.339], 0.031, 10);
      b.rod(alloy, [s * 0.181, 0.235, -0.339], [s * 0.187, 0.506, -0.914], 0.066, 16);
      b.rod(rubber, [s * 0.187, 0.506, -0.914], [s * 0.187, 0.513, -0.93], 0.047, 12);
      b.rod(trim, [s * 0.18, 0.35, -0.062], [s * 0.294, 0.35, -0.062], 0.019);
      b.rod(alloy, [s * 0.161, 1.095, 0.34], [s * 0.343, 1.225, 0.365], 0.011);
      b.oval(trim, s * 0.343, 1.225, 0.365, 0.085, 0.045, 0.027);
      b.oval(chrome, s * 0.343, 1.225, 0.347, 0.079, 0.04, 0.014);
      b.oval(0xff8219, s * 0.204, 0.82, 0.625, 0.043, 0.026, 0.037);
    }
    b.oval(paint, 0, 0.88, 0.579, 0.202, 0.192, 0.182);
    g.sheet(
      cream,
      10,
      5,
      (u, v) => [(u - 0.5) * 0.35, 0.989 + 0.22 * v, 0.694 - 0.144 * v - 0.05 * (u * 2 - 1) ** 2],
      [0, 0, 1]
    );
  }
  yield;
  const barY = hip + 0.218;
  yield;
  b.rod(trim, [0, 0.95, 0.39], [0, barY, 0.363], 0.023);
  b.rod(chrome, [-0.221, barY, 0.35], [0.221, barY, 0.35], 0.014);
  b.oval(head, 0, 0.897, bike ? 0.455 : 0.741, bike ? 0.051 : 0.135, bike ? 0.051 : 0.099, 0.045);
  b.oval(cloth, 0, hip, -0.123, 0.161, 0.096, 0.14);
  for (const s of sides) {
    b.rod(rubber, [s * 0.112, barY, 0.35], [s * 0.223, barY, 0.35], 0.023);
    b.rod(alloy, [s * 0.108, barY, 0.35], [s * 0.218, barY - 0.021, 0.402], 0.007);
    const foot: Point = [s * (bike ? 0.127 : 0.264), bike ? 0.36 + s * 0.16 : 0.385, bike ? 0 : -0.062];
    const knee: Point = [foot[0], bike ? 0.71 + s * 0.113 : 0.743, bike ? 0.198 : 0.255];
    if (bike) {
      b.pivot = [-1, s];
      b.rod(alloy, [0, 0.36, 0], foot, 0.016);
      b.pivot = [-2, s];
    }
    b.rod(cloth, [s * 0.087, hip, -0.123], knee, 0.089, 12);
    b.oval(cloth, ...knee, 0.09, 0.094, 0.092);
    if (bike) b.pivot = [-3, s];
    b.rod(cloth, knee, foot, 0.061, 10);
    if (bike) b.pivot = [-4, s];
    b.oval(trim, foot[0], foot[1], foot[2] + 0.038, 0.058, 0.051, 0.128);
    b.oval(bike ? cream : rubber, foot[0], foot[1] - 0.034, foot[2] + 0.038, 0.058, 0.017, 0.124);
    if (bike) b.box(trim, foot[0], foot[1] - 0.06, 0, 0.093, 0.018, 0.082);
    b.pivot = [0, 0];
  }
  // Helmet and visor around the forward-leaning rider.
  const cy = hip + 0.616;
  // Open the shell over the eyes. A recessed curved visor follows the brow.
  const helmet = (u: number, v: number): Point => {
    const a = 2 * pi * u,
      theta = 0.04 + v * (bike ? 1.28 - 0.29 * Math.cos(a) : 2.41 - 1.31 * Math.max(0, Math.cos(a)));
    return [
      0.132 * Math.sin(theta) * Math.sin(a),
      cy + 0.17 * Math.cos(theta),
      0.14 + 0.166 * Math.sin(theta) * Math.cos(a),
    ];
  };
  b.sheet(bike ? cream : trim, 28, 10, helmet, [0, 0.5, -1]);
  if (bike) {
    for (let i = -2; i <= 2; i++)
      b.oval(trim, i * 0.039, cy + 0.165 - 0.008 * i * i, 0.132, 0.009, 0.007, 0.065);
    for (const s of sides) {
      b.rod(trim, [s * 0.111, cy + 0.067, 0.162], [s * 0.068, cy - 0.073, 0.195], 0.006);
      b.rod(trim, [s * 0.068, cy - 0.073, 0.195], [0, cy - 0.092, 0.197], 0.006);
    }
  } else {
    for (const s of sides) {
      b.rod(alloy, [s * 0.13, cy + 0.04, 0.161], [s * 0.139, cy + 0.04, 0.161], 0.022, 12);
    }
    b.sheet(
      paint,
      24,
      6,
      (u, v) => {
        const a = (u - 0.5) * pi;
        return [0.128 * Math.sin(a), cy - 0.094 + 0.075 * v, 0.143 + (0.159 + 0.019 * v) * Math.cos(a)];
      },
      [0, 0, 1]
    );
  }
  const visor = (u: number, v: number): Point => {
    const a = (u - 0.5) * pi;
    return [
      (bike ? 0.109 : 0.135) * Math.sin(a),
      cy + (bike ? -0.015 + 0.053 * v : -0.021 + 0.105 * v),
      0.147 + (bike ? 0.105 : 0.174) * Math.cos(a),
    ];
  };
  g.sheet(cream, 20, 5, visor, [0, 0, 1]);
  for (let i = 0; i < 10; i++) b.rod(trim, visor(i / 10, 1), visor((i + 1) / 10, 1), 0.006);
}

export function* tramModule(b: Shell, g: Shell, kind: RailKind) {
  if (kind === 'joint') {
    b.box(trim, 0, 1.53, 0, 2.29, 2.54, 0.86);
    for (let j = -5; j <= 5; j++) b.box(0x55595b, 0, 1.53, j * 0.067, 2.38, 2.6, 0.026);
    return;
  }
  const cab = kind === 'cab',
    tip = cab ? 2.39 : 2.98,
    door = cab ? -1.28 : 0;
  b.hull([
    [0.18, 1.15, -2.96, 2.89, 0.1, rubber],
    [0.32, 1.265, -3.04, 3, 0.12, trim],
    [0.84, 1.31, -3.04, 3.04, cab ? 0.46 : 0.13, cream],
    [1.03, 1.31, -3.04, 3.04, cab ? 0.46 : 0.13, paint],
  ]);
  b.hull([
    [2.59, 1.294, -3.04, tip, cab ? 0.39 : 0.13, trim],
    [2.79, 1.27, -3.04, tip - 0.04, 0.12, trim],
    [2.97, 1.17, -2.99, tip - 0.14, 0.135, paint],
  ]);
  b.box(alloy, 0, 3.05, -0.4, 1.94, 0.23, 3.8);
  b.box(trim, 0, 0.195, 0, 2.24, 0.305, 4.35);
  b.box(0x424b51, 0, 1.033, -0.17, 2.53, 0.014, 5.31);
  b.box(trim, 0, 1.82, -2.976, 2.55, 1.6, 0.1);
  if (!cab) b.box(trim, 0, 1.82, 2.931, 2.55, 1.6, 0.1);
  for (const s of sides) {
    b.rod(rubber, [-0.79, 0.246, s], [0.79, 0.246, s], 0.246, 16);
    b.box(paint, s * 1.3, 0.465, -0.21, 0.039, 0.162, 5.05);
    for (let j = 0; j < 8; j++) b.box(trim, s * 0.976, 3.05, -1.8 + j * 0.38, 0.029, 0.11, 0.19);
    const end = cab ? 2.58 : 2.91;
    g.sheet(
      cream,
      8,
      3,
      (u, v) => [s * (1.31 - 0.016 * v), 1.03 + 1.56 * v, -2.91 + (end + 2.91 - (cab ? 0.58 * v : 0)) * u],
      [s, 0, 0]
    );
    for (const z of [-2.91, door - 0.69, door, door + 0.69, cab ? 0.69 : 2.1, end]) {
      b.rod(trim, [s * 1.301, 1.03, z], [s * 1.29, 2.59, z - (cab && z === end ? 0.58 : 0)], 0.057, 7);
    }
    for (const z of [door - 0.66, door, door + 0.66]) {
      b.box(trim, s * 1.315, 1.44, z, 0.04, 2.32, 0.066);
      b.box(chrome, s * 1.34, 1.409, z, 0.019, 0.51, 0.021);
    }
    b.box(trim, s * 1.317, 1.029, door, 0.03, 0.045, 1.39);
    b.box(chrome, s * 1.315, 1.071, 0, 0.023, 0.023, 4.93);
    for (const z of cab ? [-2.42, 0.04] : [-2.67, -1.89, 0.86, 1.67]) {
      b.box(cloth, s * 0.82, 1.285, z, 0.67, 0.65, 0.124);
      b.box(0x17606b, s * 0.82, 1.082, z + 0.24, 0.653, 0.093, 0.45);
      b.box(0x1a807d, s * 0.82, 1.297, z + 0.073, 0.59, 0.5, 0.027);
      b.rod(0xcfaa5b, [s * 0.435, 1.054, z], [s * 0.435, 2.564, z], 0.021);
    }
  }
  yield;
  if (cab) {
    const face = (u: number, v: number): Point => [
      (2 * u - 1) * (0.85 + 0.055 * v),
      1.03 + v * 1.56,
      3.04 - 0.65 * v,
    ];
    g.sheet(cream, 12, 5, face, [0, 1, 1]);
    for (const s of sides) {
      g.sheet(
        cream,
        4,
        4,
        (u, v) => [
          s * ((0.85 + 0.055 * v) * (1 - u) + (1.31 - 0.016 * v) * u),
          1.03 + 1.56 * v,
          3.04 - 0.65 * v - u * (0.46 - 0.07 * v),
        ],
        [s, 0, 1]
      );
      b.rod(trim, [s * 0.85, 1.03, 3.04], [s * 0.905, 2.59, 2.39], 0.042);
      b.box(trim, s * 0.607, 0.661, 3.038, 0.455, 0.181, 0.034);
      b.box(head, s * 0.607, 0.651, 3.061, 0.399, 0.079, 0.021);
      b.rod(trim, [s * 0.09, 1.077, 3.058], [s * 0.79, 1.208, 2.99], 0.014);
    }
    b.box(trim, 0, 1.49, 2.21, 1.54, 0.19, 0.47);
    b.box(0x343e47, 0, 1.253, 2.21, 1.39, 0.45, 0.36);
    b.box(0x151b21, 0, 1.245, 1.11, 2.46, 0.434, 0.106);
    b.box(alloy, 0, 2.519, 1.11, 2.46, 0.135, 0.106);
    for (const side of sides) {
      b.box(trim, side * 0.582, 1.966, 1.11, 0.054, 1.125, 0.106);
      b.box(0x202829, side * 0.42, 1.612, 2.22, 0.335, 0.089, 0.159);
      b.rod(trim, [side * 0.168, 1.57, 2.08], [side * 0.168, 1.627, 2.017], 0.023);
      b.box(0x213441, side * 1.298, 0.395, -1.28, 0.048, 0.131, 1.34);
    }
    b.box(cloth, 0, 1.416, 1.436, 0.56, 0.744, 0.19);
    b.box(trim, 0, 2.466, 2.464, 1.83, 0.3, 0.154);
    for (const [k, pattern] of ['111010010010010', '111001111001111', '100100111101111'].entries()) {
      for (let i = 0; i < 15; i++)
        if (pattern[i] === '1')
          b.box(
            led,
            -0.778 + k * 0.184 + (i % 3) * 0.046,
            2.566 - Math.floor(i / 3) * 0.046,
            2.567,
            0.04,
            0.04,
            0.016
          );
    }
    for (let k = 0; k < 3; k++) b.box(led, 0.33, 2.55 - k * 0.067, 2.562, 0.781 - k * 0.085, 0.018, 0.017);
  }
  if (kind === 'power') {
    for (const s of sides) {
      b.rod(trim, [s * 0.37, 3.16, -1.1], [s * 0.37, 4.37, 1.05], 0.05);
      b.rod(trim, [s * 0.37, 4.37, 1.05], [s * 0.37, 5.39, -0.39], 0.042);
      b.rod(chrome, [s * 0.37, 3.16, -0.78], [s * 0.37, 4.37, 1.05], 0.018);
    }
    b.rod(chrome, [-0.91, 5.39, -0.39], [0.91, 5.39, -0.39], 0.044);
  }
}
