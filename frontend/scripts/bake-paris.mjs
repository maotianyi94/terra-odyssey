// Pre-triangulate the Paris map. Run after paris_map.py. Requires only Three.
import { readFileSync, writeFileSync } from 'node:fs';
import * as T from 'three';
writeFileSync('src/data/parisBanks.json', readFileSync('public/paris/banks.json'));
const data = JSON.parse(readFileSync('public/paris/streets.json', 'utf8'));
function shape(poly) {
  const points = (r) => {
    const pts = [];
    for (let i = 0; i < r.length; i += 2) pts.push(new T.Vector2(r[i], -r[i + 1]));
    return pts;
  };
  const outline = new T.Shape(points(poly[0]));
  outline.holes = poly.slice(1).map((r) => new T.Path(points(r)));
  return outline;
}
// Six layers of indexed triangles. 3 signed decimetres + 3 signed normal bytes per vertex.
// Offset the X origin by 1500 metres so all vertices fit in int16.
const chunks = [];
for (const key of ['grass', 'path', 'road', 0, 1, 2]) {
  const block = typeof key === 'number';
  const shapes = (block ? data.block.filter((_, j) => j % 3 === key) : data[key]).map(shape);
  const geo = block
    ? new T.ExtrudeGeometry(shapes, { depth: 14 + key * 4, bevelEnabled: false })
    : new T.ShapeGeometry(shapes);
  geo.rotateX(-Math.PI / 2);
  const { position: p, normal: n } = geo.attributes;
  const triangles = geo.index?.count ?? 0;
  if (p.count > 65535) throw Error('Layer exceeds uint16');
  const buffer = Buffer.alloc(8 + p.count * 9 + triangles * 2);
  buffer.writeUInt32LE(p.count);
  buffer.writeUInt32LE(triangles, 4);
  for (let i = 0; i < p.count; i++) {
    const off = 8 + i * 9;
    buffer.writeInt16LE(Math.round((p.getX(i) + 1500) * 10), off);
    buffer.writeInt16LE(Math.round(p.getY(i) * 10), off + 2);
    buffer.writeInt16LE(Math.round(p.getZ(i) * 10), off + 4);
    for (let j = 0; j < 3; j++) buffer.writeInt8(Math.round(127 * n.array[i * 3 + j]), off + 6 + j);
  }
  for (let i = 0; i < triangles; i++) buffer.writeUInt16LE(geo.index.getX(i), 8 + p.count * 9 + i * 2);
  chunks.push(buffer);
}
writeFileSync('public/paris/streets-v1.bin', Buffer.concat(chunks));
writeFileSync('public/paris/blocks-v1.json', JSON.stringify(data.block));
