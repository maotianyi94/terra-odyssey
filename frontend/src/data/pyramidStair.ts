// One turn underneath the west landing. Both levels share the radial seam,
// so use the incoming foot height to choose the upper or lower exit there.
export const helix = { x: -8.75, z: 7.65, radius: 3.3, half: 1.05, steps: 60 };
export function stairPoint(t: number, r = helix.radius): [number, number, number] {
  const a = t * 2 * Math.PI;
  return [helix.x - r * Math.cos(a), helix.z + r * Math.sin(a), -10 * t];
}
export function spiralHeight(x: number, z: number, y: number) {
  if (x < -16 || x > -4 || z < 1.4 || z > 12.1) return;
  // The footbridge branches off before the escalator handrail.
  if (
    Math.abs(y) < 0.65 &&
    ((x >= -15.85 && x <= -14 && z <= 5.65) ||
      (x >= -15.85 && x <= -11.3 && z >= 3.56 && z <= 5.65) ||
      (x >= -12.82 && x <= -11.3 && z >= 5.65 && z <= helix.z))
  )
    return 0;
  const dx = helix.x - x,
    dz = z - helix.z;
  if (Math.abs(Math.hypot(dx, dz) - helix.radius) > helix.half - 0.29) return;
  const angle = Math.atan2(dz, dx);
  const h = -10 * (angle / (2 * Math.PI) + (angle < 0 ? 1 : 0));
  if (Math.abs(h - y) < 0.55) return h;
}
