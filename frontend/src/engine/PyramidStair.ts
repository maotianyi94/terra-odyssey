import * as T from 'three';
import { helix, stairPoint } from '../data/pyramidStair';
import { Batch, stone } from './ParisGeometry';
import { Relief, type Point } from './PalaceStone';
import { displayGlass } from './RoyalGallery';

export function pyramidStair(g: T.Group, b: Batch) {
  const { steps, half, radius } = helix;
  const skin = new Relief(),
    glass = new Relief();
  const steel = stone('#58636d', 0.36, 0.58),
    slab = stone('#cebeab'),
    pane = displayGlass();
  pane.side = T.DoubleSide;
  pane.forceSinglePass = true;
  const point = (i: number, r: number, h = 0): Point => {
    const [x, z, y] = stairPoint(i / steps, r);
    return [x, y + h, z];
  };
  for (let i = 0; i < steps; i++) {
    const lo = radius - half,
      hi = radius + half,
      rise = 10 / steps;
    const a = point(i, lo),
      b0 = point(i, hi),
      c = point(i + 1, hi, rise),
      d = point(i + 1, lo, rise);
    skin.quad(0xd8cebc, a, b0, c, d, 0.96, 1.08);
    skin.quad(0x978c7e, d, c, point(i + 1, hi), point(i + 1, lo), 0.72, 0.48);
    skin.quad(
      0x626a71,
      point(i, lo, -0.31),
      point(i, hi, -0.31),
      point(i + 1, hi, -0.31),
      point(i + 1, lo, -0.31),
    );
    for (const r of [lo, hi]) {
      const band = (face: Relief, tint: number, h: number, top: number) =>
        face.quad(
          tint,
          point(i, r, h),
          point(i + 1, r, h),
          point(i + 1, r, top),
          point(i, r, top),
          0.68,
          1.04,
        );
      band(skin, 0x4c545b, -0.32, 0.19);
      band(skin, 0x929da2, 0.19, 0.22);
      band(glass, 0xffffff, 0.22, 1.11);
      band(skin, 0x394349, 1.11, 1.18);
      b.beam(steel, new T.Vector3(...point(i, r, 1.18)), new T.Vector3(...point(i + 1, r, 1.18)), 0.055);
      if (i % 3 === 0)
        b.beam(steel, new T.Vector3(...point(i, r, 0.2)), new T.Vector3(...point(i, r, 1.12)), 0.016);
    }
  }
  // Wrap the open well around a cylindrical lift enclosure.
  b.place(new T.CylinderGeometry(1.39, 1.39, 9.98, 32, 1, true), pane, helix.x, -5, helix.z, 1, 1, 1);
  const ring = new T.CylinderGeometry(1.43, 1.43, 1, 32);
  for (const y of [-9.88, -8.16, -0.18]) b.place(ring, steel, helix.x, y, helix.z, 1, 0.16, 1);
  for (let i = 0; i < 8; i++) {
    const [x, z] = stairPoint(i / 8, 1.39);
    b.box(steel, x, -5, z, 0.043, 9.87, 0.043);
  }
  b.box(slab, -13.53, -0.165, 4.61, 5.02, 0.33, 2.5);
  b.box(slab, -12.05, -0.165, 6.755, 2.1, 0.33, 1.79);
  for (const [x, z, w, d] of [
    [-11, 5.5, 0.026, 4.29],
    [-13.1, 6.75, 0.026, 1.8],
    [-13.55, 5.86, 0.9, 0.026],
    [-12.5, 3.36, 3, 0.026],
  ]) {
    b.box(pane, x, 0.57, z, w, 1.09, d);
    b.box(steel, x, 1.14, z, w + 0.024, 0.057, d + 0.024);
  }
  const cladding = new T.Mesh(
    skin.geometry(),
    new T.MeshStandardMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      roughness: 0.44,
      metalness: 0.23,
    }),
  );
  cladding.name = 'Pyramid helical stair';
  g.add(cladding, new T.Mesh(glass.geometry(), pane));
}
