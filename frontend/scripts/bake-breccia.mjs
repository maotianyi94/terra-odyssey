// Generate a seamless mineral mask once, outside the render loop. White traces the
// calcite network and the broken matrix of the stone.
import { execFileSync } from 'node:child_process';
const N = 512,
  data = Buffer.alloc(3 * N * N),
  table = new Float32Array(512 * 512);
let seed = 55441;
for (let i = 0; i < table.length; i++)
  table[i] = (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
function sample(x, y, k) {
  x *= k;
  y *= k;
  const a = Math.floor(x),
    b = Math.floor(y),
    wrap = k - 1;
  const v = (i, j) => table[(i & wrap) + 512 * (j & wrap)];
  let u = x - a,
    t = y - b;
  u *= u * (3 - 2 * u);
  t *= t * (3 - 2 * t);
  return (
    (1 - t) * (v(a, b) * (1 - u) + v(a + 1, b) * u) + t * (v(a, b + 1) * (1 - u) + v(a + 1, b + 1) * u)
  );
}
function cloud(x, y, f) {
  let v = 0,
    g = 1;
  for (; f <= 512; f *= 2, g *= 0.61) v += g * sample(x, y, f);
  return v;
}
const byte = (x) => Math.round(255 * Math.max(0, Math.min(1, x)));
for (let i = 0; i < N * N; i++) {
  const u = (i % N) / N,
    v = Math.floor(i / N) / N;
  const x = u + 0.105 * cloud(u, v, 4),
    y = v + 0.12 * cloud(v + 0.43, u, 4);
  const band = cloud(x, y + x, 4),
    fragment = cloud(x + y, y, 16),
    fine = cloud(u, v, 128);
  const edge = Math.exp(-Math.abs(band) * 31);
  const seam = Math.exp(-Math.abs(fragment) * 28);
  data[i * 3] = byte(
    0.09 +
      fragment * 0.1 +
      band * 0.06 +
      edge * 0.95 +
      seam * (0.38 + band) +
      Math.max(0, fragment - 0.35) * 1.6 +
      0.12 * fine,
  );
  data[i * 3 + 1] = data[i * 3];
  data[i * 3 + 2] = data[i * 3];
}
execFileSync('cwebp', ['-quiet', '-q', '87', '-o', 'public/textures/pbr/breccia.webp', '--', '-'], {
  input: Buffer.concat([Buffer.from('P6\n' + N + ' ' + N + '\n255\n'), data]),
});
