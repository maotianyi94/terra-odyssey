// node scripts/bake-fleet-pbr.mjs (Node 22, Android SDK etc1tool).
// ETC1 blocks are a subset of ETC2 RGB8. No Basis decoder or runtime canvas.
import {
  KTX2Container,
  write,
  KHR_DF_MODEL_ETC2,
  KHR_DF_TRANSFER_LINEAR,
  VK_FORMAT_ETC2_R8G8B8_UNORM_BLOCK,
} from 'three/examples/jsm/libs/ktx-parse.module.js';
import { crc32, deflateSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync, readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
const out = 'public/textures/fleet',
  tmp = mkdtempSync(tmpdir() + '/fleet-');
mkdirSync(out, { recursive: true });
function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(key, data) {
  const bytes = Buffer.concat([Buffer.from(key), data]);
  return Buffer.concat([u32(data.length), bytes, u32(crc32(bytes))]);
}
function png(w, h, rgb) {
  const rows = Buffer.alloc((3 * w + 1) * h);
  for (let y = 0; y < h; y++) rgb.copy(rows, y * (3 * w + 1) + 1, 3 * w * y, 3 * w * (y + 1));
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(w), u32(h), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
const { columns, rows, size, gutter, slot } = JSON.parse(
  readFileSync(new URL('../src/engine/fleet-atlas.json', import.meta.url), 'utf8')
);
const width = columns * size,
  height = rows * size;
const material = {
  [slot.paint]: [253, 59, 105, 5],
  [slot.chrome]: [244, 43, 228, 3],
  [slot.tread]: [227, 204, 0, 19],
  [slot.trim]: [238, 163, 9, 11],
  [slot.light]: [252, 48, 33, 3],
  [slot.alloy]: [238, 99, 186, 6],
  [slot.enamel]: [254, 85, 45, 5],
  [slot.seat]: [220, 207, 0, 18],
};
function bake(key, data) {
  const k = new KTX2Container();
  k.pixelWidth = width;
  k.pixelHeight = height;
  k.vkFormat = VK_FORMAT_ETC2_R8G8B8_UNORM_BLOCK;
  Object.assign(k.dataFormatDescriptor[0], {
    colorModel: KHR_DF_MODEL_ETC2,
    transferFunction: KHR_DF_TRANSFER_LINEAR,
    colorPrimaries: 0,
    texelBlockDimension: [3, 3, 0, 0],
    bytesPlane: [8, 0, 0, 0, 0, 0, 0, 0],
    samples: [
      {
        bitOffset: 0,
        bitLength: 63,
        channelType: 2,
        samplePosition: [0, 0, 0, 0],
        sampleLower: 0,
        sampleUpper: 0xffffffff,
      },
    ],
  });
  writeFileSync(out + '/' + key + '.png', png(width, height, data));
  for (let w = width, h = height; ; w = Math.max(w >> 1, 1), h = Math.max(h >> 1, 1)) {
    writeFileSync(tmp + '/m.png', png(w, h, data));
    execFileSync('etc1tool', [tmp + '/m.png', '--encodeNoHeader', '-o', tmp + '/m.raw']);
    const raw = readFileSync(tmp + '/m.raw');
    if (raw.length !== Math.ceil(w / 4) * Math.ceil(h / 4) * 8) throw Error('block count');
    k.levels.push({ levelData: new Uint8Array(raw), uncompressedByteLength: raw.length });
    if (w === 1) break;
    const next = Buffer.alloc((w / 2) * Math.max(1, h / 2) * 3);
    for (let i = 0; i < next.length; i++) {
      const j = 3 * (((2 * Math.floor(i / 3)) % w) + 2 * w * Math.floor(i / (w * 1.5))) + (i % 3),
        dy = h > 1 ? w * 3 : 0;
      next[i] = Math.round((data[j] + data[j + 3] + data[j + dy] + data[j + dy + 3]) / 4);
    }
    data = next;
  }
  writeFileSync(out + '/' + key + '.ktx2', write(k));
}
// 4 x 2 tiles, four texels of gutter. Normal and ORM use linear data.
const normal = Buffer.alloc(width * height * 3),
  orm = Buffer.alloc(normal.length);
let seed = 171;
const noise = () => ((seed = Math.imul(seed, 16807) >>> 0) % 997) / 997 - 0.5;
const byte = (x) => Math.round(Math.min(255, Math.max(0, x)));
for (let y = 0; y < height; y++)
  for (let x = 0; x < width; x++) {
    const tile = Math.floor(x / size) + columns * Math.floor(y / size);
    const local = (n) => Math.max(0, Math.min(size - 2 * gutter - 1, (n % size) - gutter));
    const u = local(x),
      v = local(y);
    const g = noise(),
      i = (y * width + x) * 3;
    let [a, r, m, b] = material[tile];
    let dx = noise() * b,
      dy = noise() * b;
    if (tile === slot.tread) {
      // Alternating diagonal sipes, with circumferential drainage channels.
      const h = (u, v) =>
        Math.abs(((u + 2) % 14) - 7) < 1.3 || (v + Math.abs(u - 28) * 0.46) % 9.3 < 1.9 ? 0 : 1;
      a -= 95 * (1 - h(u, v));
      dx += 62 * (h(u - 1, v) - h(u + 1, v));
      dy += 62 * (h(u, v - 1) - h(u, v + 1));
    }
    if (tile === slot.light) {
      dx += 44 * Math.sin((u * Math.PI) / 3);
      dy += 24 * Math.cos((v * Math.PI) / 3);
    }
    if (tile === slot.alloy) {
      dy += 7 * Math.sin(v * 4.7);
    }
    if (tile === slot.seat) {
      dx += 8 * Math.sin(u * 3.4);
      dy += 9 * Math.sin(v * 3.4);
    }
    normal.set(
      [byte(128 + dx), byte(128 + dy), byte(128 + Math.sqrt(Math.max(0, 127 ** 2 - dx * dx - dy * dy)))],
      i
    );
    orm.set([byte(a + g * b), byte(r + g * b * 2), byte(m + g * b)], i);
  }
try {
  bake('normal-v1', normal);
  bake('orm-v1', orm);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
