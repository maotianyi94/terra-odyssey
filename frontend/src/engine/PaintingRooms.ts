import type { CulturalHotspot } from '../types';
import * as T from 'three';
import { galleryCollection, type GalleryWork } from '../data/galleryCollection';
import { Batch, stone } from './ParisGeometry';

const path = './artworks/collection/';
// Atlas UVs depend on the ordered room inventory. Give returning visitors
// a fresh URL when the pixels change, without disabling browser caching.
const previews: Record<string, string> = {
  '700': '409b1b9617cc-700.webp',
  '702': 'f7b53205bfe7-702.webp',
  '710': '3eae94067787-710.webp',
  '711': '3f100acdd59f-711.webp',
  '837': 'c4c7f6046ee4-837.webp',
};
const rooms: Record<string, number[]> = {
  '837': [-67, 67, -85, -64, 19],
  '700': [-88, -13, 64, 85, 8],
  '702': [13, 66, 64, 85, 8],
  '710': [-88, 98, 125, 141, 8],
  '711': [-13, 13, 85, 125, 8],
};
export function placement(
  room: string,
  [wall, at, ark, title, artist, width, height, year, medium, hint]: GalleryWork,
) {
  const horizontal = wall === 'N' || wall === 'S';
  const [west, east, north, south, level] = rooms[room];
  const x = horizontal ? at : wall === 'E' ? east-.28 : west+.28;
  const z = !horizontal ? at : wall === 'N' ? north + 0.28 : south - 0.28;
  const yaw = { N: 0, S: Math.PI, W: Math.PI / 2, E: -Math.PI / 2 }[wall];
  const w = width / 100,
    h = height / 100;
  const rim = Math.min(0.19, 0.045 + 0.047 * Math.min(w, h));
  const y = level + Math.max(1.64, h / 2 + rim + (room === '710' && wall === 'N' ? 1.47 : 1.08));
  const summary = artist + ' · ' + height + ' × ' + width + ' cm（高 × 宽）';
  const guide: CulturalHotspot = {
    id: 'paris-v2-art-' + ark,
    title: (level === 19 ? '2F · ' : '1F · ') + room + ' · ' + title,
    era: level === 19 ? '黎塞留馆' : '德农馆',
    category: '馆藏真迹',
    position: [x, level, z],
    triggerRadius: 2.45,
    summary,
    narration: artist + '，' + year + '，' + medium + '。',
    bestTimeHint: hint,
    artwork: {
      id: 'art-' + ark,
      title,
      artist,
      subtitle: room + ' 厅',
      year,
      catalogueUrl: 'https://collections.louvre.fr/ark:/53355/' + ark,
      medium: medium + ' · ' + height + ' × ' + width + ' cm',
      description: '卢浮宫馆藏记录 ' + ark + '。' + (hint.includes('主题编排') ? hint : '画作按原作尺寸陈列，墙面位置为场景复原。'),
      highlights: [hint.includes('主题编排') ? '原作高 ' + height + ' 厘米，宽 ' + width + ' 厘米。' : hint],
      photoUrl: path + ark + '.webp',
      canvasStyle: 'mona_lisa',
    },
  };
  return { x, y, z, yaw, w, h, rim, ark, title, artist, guide };
}
type Picture = ReturnType<typeof placement>;
// One draw per sheet. The inset keeps adjacent cells out of the mip-filtered edges.
function sheet(items: Picture[], map: T.Texture, label = false) {
  const pos: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const columns = !label && items.length > 32 ? 8 : 4;
  const rows = Math.ceil(items.length / columns);
  items.forEach(({ x, y, z, yaw, w, h, rim }, i) => {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const u = a * (label ? 0.19 : w / 2),
        v = label ? -h / 2 - rim - 0.121 + b * 0.061 : (b * h) / 2;
      pos.push(x + c * u, y + v, z - s * u);
      uv.push(((i % columns) + 0.5 + a * 0.491) / columns, 1 - (Math.floor(i / columns) + 0.5 - b * 0.491) / rows);
    }
    const k = i * 4;
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ map, toneMapped: false }));
  if (!label) {
    mesh.userData.sheetArtworks = items.map((it) => it.guide.artwork);
  }
  return mesh;
}

function hang(group: T.Group, room: string, items: Picture[], preview: T.Texture) {
  const frames = new Batch(),
    gold = stone('#d9aa61', 0.38, 0.5),
    shadow = stone('#412614', 0.62),
    gilt = stone('#a26b2e', 0.54, 0.37);
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.ceil(items.length / 4) * 84;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f2ead8';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  items.forEach(({ x, y, z, yaw, w, h, rim, title, artist }, i) => {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    // Stepped wood, bole and gilding, inset towards the wall.
    for (const [m, scale, depth] of [
      [shadow, 1.12, -0.062],
      [gold, 1, -0.036],
      [gilt, 0.81, -0.024],
      [shadow, 0.39, -0.016],
      [gold, 0.22, -0.009],
    ] as const) {
      const t = rim * scale;
      frames.box(m, x + s * depth, y, z + c * depth, w + 2 * t, h + 2 * t, 0.015, yaw);
    }
    ctx.save();
    ctx.translate((i % 4) * 256 + 11, Math.floor(i / 4) * 84);
    ctx.fillStyle = '#241e18';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(title, 0, 34, 232);
    ctx.fillStyle = '#524134';
    ctx.font = '18px Georgia, serif';
    ctx.fillText(room + '   ·   ' + artist, 0, 65, 232);
    ctx.restore();
  });
  frames.finish(group, false);
  group.add(sheet(items, preview), sheet(items, new T.CanvasTexture(canvas), true));
}

// Throttle proximity checks. At most two near-detail requests in flight across all rooms.
// Attach detail only after decoding, so an error leaves the sheet visible.
export function paintingRooms(parent: T.Group, signal: AbortSignal) {
  const loader = new T.TextureLoader();
  const groups = new Map<string, T.Group>();
  const works = new Map<string, Picture[]>();
  const retry = new Map<string, number>();
  const pending = new Set<string>();
  const details = new Map<Picture, T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>>();
  let next = 0;
  let active: CulturalHotspot | undefined;
  const wanted = new Set<Picture>();
  function drop(item: Picture) {
    const m = details.get(item)!;
    m.removeFromParent();
    m.geometry.dispose();
    m.material.map?.dispose();
    m.material.dispose();
    details.delete(item);
  }
  signal.addEventListener('abort', () => details.forEach((_, item) => drop(item)), { once: true });
  return (x: number, y: number, z: number, economy: boolean) => {
    const now = performance.now();
    if (signal.aborted) return;
    if (
      now < next &&
      (!active ||
        (Math.abs(y - active.position[1]) < 2 &&
          (x - active.position[0]) ** 2 + (z - active.position[2]) ** 2 < active.triggerRadius ** 2))
    )
      return active;
    active = undefined;
    next = now + 130;
    const nearest: { item: Picture; d: number; group: T.Group }[] = [];
    for (const [id, [a, b, c, d, level]] of Object.entries(rooms)) {
      let g = groups.get(id);
      const near = Math.abs(y - level) < 3.8 && x >= a - 3 && x <= b + 3 && z >= c - 3 && z <= d + 3;
      if (g) g.visible = near;
      if (!near) continue;
      if (!g) {
        if (pending.has(id) || now < (retry.get(id) ?? 0)) continue;
        pending.add(id);
        loader.load(
          path + previews[id],
          (tex) => {
            pending.delete(id);
            if (signal.aborted) {
              tex.dispose();
              return;
            }
            const group = new T.Group();
            group.name = 'paintings:' + id;
            group.visible = false;
            const items = galleryCollection[id].map((entry) => placement(id, entry));
            hang(group, id, items, tex);
            works.set(id, items);
            groups.set(id, group);
            parent.add(group);
            next = 0;
          },
          undefined,
          () => {
            pending.delete(id);
            retry.set(id, performance.now() + 15000);
          },
        );
        continue;
      }
      for (const item of works.get(id)!) {
        if (
          x < a ||
          x > b ||
          z < c ||
          z > d ||
          Math.abs(y - level) > 2 ||
          (x - item.x) * Math.sin(item.yaw) + (z - item.z) * Math.cos(item.yaw) < 0
        )
          continue;
        const dist = (x - item.x) ** 2 + (z - item.z) ** 2;
        if (dist < (economy ? 2.7 : Math.max(4.6, item.w * 2)) ** 2)
          nearest.push({ item, d: dist, group: g });
      }
    }
    nearest.sort((a, b) => a.d - b.d);
    nearest.length = Math.min(economy ? 1 : 3, nearest.length);
    wanted.clear();
    for (const { item } of nearest) wanted.add(item);
    for (const item of details.keys()) if (!wanted.has(item)) drop(item);
    if (nearest[0] && nearest[0].d < nearest[0].item.guide.triggerRadius ** 2)
      active = nearest[0].item.guide;
    for (const { item, group } of nearest) {
      const { ark, yaw, x: cx, y: cy, z: cz, w, h } = item;
      if (pending.size >= 2 || details.has(item) || pending.has(ark) || now < (retry.get(ark) ?? 0))
        continue;
      pending.add(ark);
      loader.load(
        path + ark + '.webp',
        (tex) => {
          pending.delete(ark);
          if (signal.aborted || !group.visible || !wanted.has(item)) {
            tex.dispose();
            return;
          }
          tex.colorSpace = T.SRGBColorSpace;
          tex.anisotropy = 4;
          const mesh = new T.Mesh(
            new T.PlaneGeometry(w, h),
            new T.MeshBasicMaterial({
              map: tex,
              toneMapped: false,
              polygonOffset: true,
              polygonOffsetFactor: -1,
              polygonOffsetUnits: -2,
            }),
          );
          mesh.position.set(cx + 0.008 * Math.sin(yaw), cy, cz + 0.008 * Math.cos(yaw));
          mesh.rotation.y = yaw;
          mesh.userData.inspectArtwork = item.guide.artwork;
          group.add(mesh);
          details.set(item, mesh);
        },
        undefined,
        () => {
          pending.delete(ark);
          retry.set(ark, performance.now() + 15000);
        },
      );
    }
    return active;
  };
}
