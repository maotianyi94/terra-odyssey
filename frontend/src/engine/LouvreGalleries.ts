import { beginMilo, discardMilo } from './MiloLoad';
import type { ArtworkDetail, CulturalHotspot } from '../types';
import { displayBases } from '../data/louvreDisplays';
import { denon, escalator } from './NapoleonHall';
import { powered } from '../data/escalators';
import { daru } from './Daru';
import { mineralMap } from './PalaceStone';
import { dressedStone, loadFloor, polishedFloor } from './GalleryMaterials';
import { beyondWall } from './PalaceSight';
import * as T from 'three';
import { sculptures, type SculptureId } from '../data/sculptures';
import { louvre } from '../data/louvreGuide';
import { atRail } from './MonaApproach';
import { levels, Floor } from '../data/paris';

import { rooms, walls, stairs, Rect, daruLight } from '../data/palace';
import { Batch, stone, floor } from './ParisGeometry';
import {
  createMuseumPlaqueMesh,
  exhibitModel,
  mountFramedLouvreMasterpiece,
} from './LouvreMasterpieceCollection';

const pi = Math.PI;
// Positions refer to the painted surface, with width and height excluding the frame.
type Painting = [string, string, string, Floor, number, number, number, number, number, number];
export const paintings: Painting[] = [
  ['mona_lisa', '蒙娜丽莎', '711 · Léonard de Vinci', '1F', 0, 93.09, 0, 0.534, 0.794, 1.55],
  ['wedding_at_cana', '迦拿的婚礼', '711 · Véronèse', '1F', 0, 124.73, pi, 9.94, 6.77, 4.38],
  ['virgin_of_rocks', '岩间圣母', '710 · Léonard de Vinci', '1F', 41, 140.7, pi, 1.22, 1.99, 1.85],
  [
    'belle_ferronniere',
    '美丽的费隆妮叶夫人',
    '710 · Léonard de Vinci',
    '1F',
    34,
    140.7,
    pi,
    0.45,
    0.63,
    1.5,
  ],
  ['liberty_leading', '自由引导人民', '700 · Eugène Delacroix', '1F', -43, 64.28, 0, 3.25, 2.6, 2.52],
  ['raft_of_medusa', '梅杜萨之筏', '700 · Théodore Géricault', '1F', -65, 84.72, pi, 7.16, 4.91, 3.54],
  ['grande_odalisque', '大宫女', '702 · J. A. D. Ingres', '1F', 39, 64.28, 0, 1.62, 0.91, 1.65],
  [
    'napoleon_coronation',
    '拿破仑加冕',
    '702 · Jacques-Louis David',
    '1F',
    27,
    84.72,
    pi,
    9.79,
    6.21,
    4.22,
  ],
  [
    'oath_of_horatii',
    '荷拉斯兄弟之誓',
    '702 · Jacques-Louis David',
    '1F',
    23,
    64.28,
    0,
    4.25,
    3.3,
    2.85,
  ],
  ['sabine_women_david', '萨宾妇女', '702 · Jacques-Louis David', '1F', 43, 84.72, pi, 5.22, 3.85, 3.1],
  ['lacemaker_vermeer', '花边女工', '837 · Johannes Vermeer', '2F', -35, -84.71, 0, 0.21, 0.245, 1.55],
  [
    'bathsheba_rembrandt',
    '浴中的拔示巴',
    '北欧绘画 · Rembrandt',
    '2F',
    -18,
    -64.28,
    pi,
    1.42,
    1.42,
    1.78,
  ],
];

function pieces(parent: T.Group, rect: Rect, cuts: Rect[], y: number, mat: T.Material) {
  let parts = [rect];
  for (const [u, v, w, h] of cuts) {
    const next: Rect[] = [];
    for (const [a, b, c, d] of parts) {
      if (a >= v || b <= u || c >= h || d <= w) {
        next.push([a, b, c, d]);
        continue;
      }
      const l = Math.max(a, u),
        r = Math.min(b, v),
        t = Math.max(c, w),
        s = Math.min(d, h);
      next.push([a, l, c, d], [r, b, c, d], [l, r, c, t], [l, r, s, d]);
    }
    parts = next.filter(([a, b, c, d]) => b > a && d > c);
  }
  for (const [a, b, c, d] of parts) floor(parent, mat, (a + b) / 2, y, (c + d) / 2, b - a, d - c);
}
export function buildGalleries(root: T.Group, sharedNoise?: T.Texture) {
  const grey = stone('#827c75'),
    ivory = stone('#d3c4aa'),
    trim = stone('#efe3c7'),
    red = stone('#853432'),
    navy = stone('#243954'),
    oak = stone('#463126'),
    gold = stone('#bb8a44', 0.34, 0.7);
  const noise = sharedNoise ?? mineralMap();
  const masonry = dressedStone(noise);
  if (!sharedNoise) masonry.addEventListener('dispose', () => noise.dispose());
  const sky = new T.MeshStandardMaterial({
    color: '#fff8ee',
    emissive: '#fff3dc',
    emissiveIntensity: 1.25,
  });
  const marble = polishedFloor(false);
  const wood = polishedFloor(true);
  const halls = new Map<number, T.Group>();
  for (const y of Object.values(levels)) {
    const g = new T.Group();
    root.add(g);
    halls.set(y, g);
  }
  // Keep structural shells continuous through doors. Finer meshes and 2D
  // canvases are constructed only once, as their zone comes into view.
  const zones: ((x: number, z: number, height: number) => void)[] = [];
  function zone(
    id: string,
    y: number,
    [a, b, c, d]: Rect,
    range: number,
    build: (batch: Batch, g: T.Group) => void
  ) {
    const hall = halls.get(y)!;
    let g: T.Group | undefined;
    zones.push((x, z, height) => {
      const near =
        hall.visible &&
        (id !== 'Denon' || height < -1) &&
        x >= a - range &&
        x <= b + range &&
        z >= c - range &&
        z <= d + range;
      if (near && !g) {
        g = new T.Group();
        g.name = 'detail:' + id;
        const batch = new Batch();
        build(batch, g);
        batch.finish(g, false, masonry);
        hall.add(g);
      }
      if (g) g.visible = near;
    });
  }
  const wallBatch = new Map([...halls.keys()].map((y) => [y, new Batch()]));

  for (const {
    box: [a, b, c, d],
    floor: level,
    height,
    name,
  } of rooms) {
    const y = levels[level],
      hall = halls.get(y)!,
      batch = wallBatch.get(y)!;
    const cuts: Rect[] = [];
    if (name === '702') cuts.push([50, 66, 71, 79]);
    if (name === '403') cuts.push([-3.5, 3.5, 64, 70]);
    if (name === 'Orient') cuts.push([12, 22, -107, -101]);
    if (name === 'Sully' && level === '1F') cuts.push([273, 279, 61, 71]);
    if (name === '837') cuts.push([36, 56, -71.5, -66.5]);
    if (name === '635') cuts.push([273, 279, 55, 61]);
    pieces(
      hall,
      [a, b, c, d],
      cuts,
      y,
      (level === '1F' && name !== '703') || level === '2F' ? wood : marble
    );
    const x = (a + b) / 2,
      z = (c + d) / 2,
      w = b - a,
      depth = d - c;
    const open: Rect[] = [];
    if (name === 'Hall Napoléon') open.push([-14, 14, -14, 14]);
    if (name === 'Daru') open.push([50, 66, 71, 79]);
    if (name === 'Égypte') open.push([273, 279, 61, 71]);
    if (name === 'Palier') open.push([36, 56, -71.5, -66.5]);
    if (name === 'Richelieu' && level === '0F') open.push([35, 64, -85, -65]);
    if (level === 'B1' && name === '133') open.push([136, 142, 12, 14]);
    const ceiling = new T.Group();
    hall.add(ceiling);
    pieces(ceiling, [a, b, c, d], open, y + height, trim);
    ceiling.children.forEach((m) => {
      m.rotation.x = Math.PI;
    });
    // Skylight bays with stepped reveals and transverse glazing bars.
    if (
      (level === '1F' || level === '2F' || name === '102') &&
      name !== 'Palier' &&
      name !== '705' && name !== 'Passage' &&
      name !== '703'
    ) {
      const vertical = w < depth,
        long = Math.max(w, depth),
        span = Math.min(w, depth) * 0.49;
      const count = Math.max(1, Math.round(long / 16));
      for (let i = 0; i < count; i++) {
        const off = long * ((i + 0.5) / count - 0.5),
          sx = x + (vertical ? 0 : off),
          sz = z + (vertical ? off : 0);
        const sw = vertical ? span : long / count - 3,
          sd = vertical ? long / count - 3 : span;
        for (const [margin, lift, mat] of [
          [1.2, 0.22, trim],
          [0.65, 0.36, gold],
          [0.5, 0.41, ivory],
          [0, 0.46, sky],
        ] as const)
          batch.box(mat, sx, y + height - lift, sz, sw + margin, 0.14, sd + margin);
        for (let j = 1; j < 8; j++)
          batch.box(trim, sx + sw * (j / 8 - 0.5), y + height - 0.57, sz, 0.07, 0.13, sd);
      }
    }
  }
  // Keep gallery-specific code and meshes out of the courtyard entry bundle.
  // The room may be left or the entire scene disposed while the import resolves.
  const lifetime = new AbortController();
  const studies:CulturalHotspot[]=[];
  masonry.addEventListener('dispose',()=>lifetime.abort());
  for(const [id,level,rect,range] of [
    ...displayBases.map(([key,x,y,z])=>[key,y,[x,x,z,z],18] as const),
    ['102',-5,[-67,12,-125,-88],3],
    ['403',0,[-88,50,64,85],3],
    ['635',8,[276,292,-37,-27],12],
    ['705',8,[101,113,78,139.34],4],
    ['345',0,[129,149,58,85],9],
    ['348',0,[129,149,23,58],5],
    ['410',0,[101,119,85,106],4],
    ['pyramid',-10,[-20,20,-20,20],3]
  ] as const){
    zone(id,level,[rect[0],rect[1],rect[2],rect[3]],range,(_,g)=>{
      let pending=false, done=false, retry=0, attempts=0;
      zones.push((x,z,height)=>{
        if(!g.visible || done || pending || lifetime.signal.aborted || attempts>=3 || performance.now()<retry)return;
        pending=true;
        attempts++;
        const entry = id === '345' && Math.abs(height) < 4 &&
          x >= 129 && x <= 149 && z >= 58 && z <= 85 && (x-139)**2+(z-73)**2 < 196
          ? beginMilo(g,lifetime.signal) : undefined;
        import('./MuseumRooms').then(({furnish})=>{
          if(!lifetime.signal.aborted && g.visible){
            const guide=furnish(id,g,lifetime.signal,noise,masonry,entry);
            if(guide)studies.push(guide);
            done=true;
          } else {
            discardMilo(entry);
            attempts--;
          }
        }).catch(error=>{
          discardMilo(entry);
          retry=performance.now()+2500;
          console.warn('Gallery unavailable',id,error);
        }).finally(()=>{pending=false});
      });
    });
  }
  for (const {
    box: [a, b, c, d],
    y,
    h,
  } of walls) {
    const base = [...halls.keys()].find((f) => Math.abs(y - f) < 0.1 || y - f === 5.5)!;
    const batch = wallBatch.get(base)!,
      x = (a + b) / 2,
      z = (c + d) / 2;
    const wall =
      base === 8 && Math.abs(Math.abs(x) - 13) < 0.05 && z >= 85 && z <= 125
        ? navy
        : base === 8 && x < 65.5 && z <= 85.1
          ? red
          : ivory;
    const wide = b - a > d - c;
    const eps = wide ? 0.004 : 0;
    if (y === base && base >= 0 && h >= 6) {
      for (const sign of [-1, 1]) {
        const px = x + (wide ? sign * ((b - a) * 0.5 - 0.16) : 0),
          pz = z + (wide ? 0 : sign * ((d - c) * 0.5 - 0.16));
        batch.box(
          wall === red ? oak : ivory,
          px,
          y + h * 0.46 + eps,
          pz,
          (wide ? 0.25 : 0.52) - eps,
          h * 0.92 - eps * 2,
          (wide ? 0.52 : 0.25) + eps
        );
        batch.box(
          trim,
          px,
          y + h - 0.95 + eps,
          pz,
          (wide ? 0.46 : 0.63) - eps,
          0.36,
          (wide ? 0.63 : 0.46) + eps
        );
      }
      batch.box(
        wall === navy ? navy : grey,
        x,
        y + 0.37 + eps,
        z,
        b - a + 0.04 - eps * 2,
        0.42,
        d - c + 0.04 - eps * 2
      );
      batch.box(
        wall === red ? oak : ivory,
        x,
        y + 0.61 + eps,
        z,
        b - a + 0.14 - eps * 2,
        0.065,
        d - c + 0.14 - eps * 2
      );
    }
    batch.box(wall, x, y + h / 2, z, b - a - eps * 2, h - eps, d - c);
    for (const t of [0.16, h - 0.42, h - 0.17])
      batch.box(
        t < 1 ? oak : trim,
        x,
        y + t + eps,
        z,
        b - a + 0.18 - eps * 2,
        0.18,
        d - c + 0.18 - eps * 2
      );
    if (base === 8) batch.box(gold, x, y + h - 0.67 + eps, z, b - a + 0.12 - eps * 2, 0.06, d - c + 0.12 - eps * 2);
  }
  const first = wallBatch.get(8)!;
  // Non-coplanar inner gallery cladding on two-color shared walls (711 navy vs 701 red / 710 ivory, and 702 red vs 703 ivory).
  // Every cladding face sits cleanly between the structural core and projecting mouldings/pilasters so panning never Z-fights.
  for (const [lo, hi, y0, ch] of [
    [-12.82, -3, 8, 10.6],
    [3, 12.82, 8, 10.6],
    [-3, 3, 13.5, 5.1],
  ] as const) {
    first.box(navy, (lo + hi) * 0.5, y0 + ch * 0.5, 85.19, hi - lo, ch - 0.02, 0.04);
    if (y0 === 8) {
      first.box(navy, (lo + hi) * 0.5, 8.37, 85.2, hi - lo, 0.41, 0.036);
    }
  }
  for (const [lo, hi, y0, ch] of [
    [-12.82, -11.5, 8, 10.6],
    [-6.5, 6.5, 8, 10.6],
    [11.5, 12.82, 8, 10.6],
    [-11.5, -6.5, 13.5, 5.1],
    [6.5, 11.5, 13.5, 5.1],
  ] as const) {
    first.box(navy, (lo + hi) * 0.5, y0 + ch * 0.5, 124.81, hi - lo, ch - 0.02, 0.04);
    if (y0 === 8) {
      first.box(navy, (lo + hi) * 0.5, 8.37, 124.8, hi - lo, 0.41, 0.036);
    }
  }
  // Salle 702 (Salles Rouges) red inner cladding on the west side of the shared x = 66 Daru wall
  for (const [lo, hi, y0, ch] of [
    [64.18, 67.5, 8, 10.58],
    [70.5, 71, 8, 10.58],
    [79, 84.82, 8, 10.58],
    [67.5, 70.5, 13.5, 5.08],
    [71, 79, 13.5, 5.08],
  ] as const) {
    first.box(red, 65.81, y0 + ch * 0.5, (lo + hi) * 0.5, 0.04, ch - 0.02, hi - lo);
  }
  for (const x of [-12.6, 12.6])
    for (const z of [87, 96, 105, 114, 123]) {
      first.box(navy, x, 13.2, z, 0.52, 10, 0.95);
      first.box(trim, x, 18.12, z, 0.74, 0.33, 1.4);
      first.box(oak, x, 8.22, z, 0.8, 0.44, 1.48);
    }
  for (const x of [-85, -74, -34, -19, 18, 48]) {
    for (const z of [64.46, 84.54]) {
      first.column(trim, x, 12.96, z, 0.63, 9.95);
      first.box(trim, x, 17.89, z, 1.15, 0.56, 1.1);
      first.box(ivory, x, 8.4, z, 1.05, 0.8, 1.05);
    }
  }
  const basement = wallBatch.get(-10)!;
  basement.box(ivory,58,-3.14,0,.31,5.28,7.04);
  for (const x of [-20, 20])
    for (const z of [-34, -23, -12, 12, 23, 34]) {
      basement.column(ivory, x, -5.2, z, 1.55, 9.6);
      basement.column(trim, x, -0.93, z, 2.75, 0.86);
      basement.column(sky, x, -1.45, z, 1.8, 0.18);
    }
  for (const z of [-36, -26, 26, 36]) basement.box(sky, 0, -0.65, z, 38, 0.2, 0.55);
  zone('Denon', -10, [-12, 12, 31, 42], 16, (batch, g) => denon(g, batch));
  const signs: [number, number, number, number, string, string][] = [
    [-10, 0, -41.65, 0, 'RICHELIEU   ↑  黎塞留馆', 'Cour Marly    ·    102'],
    [-10, 29.6, 0, -pi / 2, 'SULLY   ↑  叙利馆', 'Louvre médiéval    ·    133'],
    [0, 8, 74, -pi / 2, '↑  达鲁阶梯    Escalier Daru', 'Victoire de Samothrace    ·    703'],
    [0, -8, 74, pi / 2, '↑   雕塑廊    Galerie Michel-Ange', 'Sculptures    ·    403'],
    [8, 93, 84, pi, '↑   大画廊    Grande Galerie', 'Peinture italienne   ·   710'],
    [8, 9, 125.22, 0, '711   La Joconde   蒙娜丽莎', 'Salle des États'],
    [8, -9, 125.22, 0, '711   La Joconde   蒙娜丽莎', 'Salle des États'],
    [8, 0, 85.25, 0, '↑  法国绘画    Salles rouges', '700   ←     ·     →   702'],
  ];
  for (const [y, x, z, angle, title, subtitle] of signs) {
    zone(title, y, [x, x, z, z], 35, (_, g) => {
      const sign = createMuseumPlaqueMesh(title, subtitle, 3.85, 1.08);
      sign.rotation.y = angle;
      sign.position.set(x, y + 3.92, z);
      g.add(sign);
    });
    for (const off of [-1.5, 1.5]) {
      const top = y === 8 ? 10.45 : y === 0 ? 7.45 : 9.45;
      wallBatch
        .get(y)!
        .column(
          oak,
          x + Math.cos(angle) * off,
          y + (top + 4.45) / 2,
          z - Math.sin(angle) * off,
          0.035,
          top - 4.45
        );
    }
  }
  zone('711', 8, [-13, 13, 85, 125], 12, (first) => {
    first.box(navy, 0, 11.2, 92.75, 14, 6.4, 0.5);
    for (const x of [-3.6, -1.8, 0, 1.8, 3.6]) first.column(oak, x, 8.48, 96, 0.07, 0.96);
    first.box(oak, 0, 8.96, 96, 7.4, 0.09, 0.12);
    for (const x of [-3.6, 3.6]) first.box(oak, x, 8.96, 94.5, 0.12, 0.09, 3);
    for (const x of [-11, 11])
      for (const z of [102, 114]) {
        first.box(oak, x, 8.44, z, 1, 0.17, 3.4);
        for (const j of [-1, 1]) first.box(oak, x, 8.2, z + j * 1.3, 0.72, 0.4, 0.24);
      }
    // Deep display surround and recessed metalwork on the freestanding 711 wall.
    first.box(oak, 0, 8.11, 93.035, 14, 0.22, 0.12);
    for (const side of [-1, 1]) {
      first.box(oak, side * 0.548, 9.55, 93.095, 0.096, 1.46, 0.16);
      first.box(gold, side * 0.5, 9.55, 93.18, 0.018, 1.29, 0.038);
      first.box(oak, 0, 9.55 + side * 0.687, 93.095, 1.08, 0.086, 0.16);
      first.box(gold, 0, 9.55 + side * 0.639, 93.18, 1.01, 0.018, 0.038);
      for (let i = 1; i <= 3; i++) first.box(navy, i * side * 1.86, 11.27, 93.014, 0.026, 6.19, 0.045);
    }
    first.box(sky, 0, 10.192, 93.175, 0.97, 0.012, 0.03);
    for (const x of [-3.6, -1.8, 0, 1.8, 3.6]) {
      first.column(gold, x, 8.89, 96, 0.094, 0.088);
      first.column(oak, x, 8.034, 96, 0.34, 0.068);
    }
    for (const side of [-1, 1]) {
      first.box(gold, side * 6.96, 11.2, 93.022, 0.027, 6.3, 0.05);
      if (side === 1) first.box(gold, 0, 8.25, 93.043, 13.94, 0.018, 0.038);
      for (const z of [91.67, 105, 118.33]) {
        first.box(navy, side * 6.91, 18.05, z, 0.45, 0.57, 10.96);
        first.box(ivory, side * 7.2, 18.18, z, 0.21, 0.38, 11.32);
        for (const dz of [-2.6, 0, 2.6]) first.box(trim, side * 3.2, 17.99, z + dz, 6.4, 0.065, 0.048);
      }
    }
  });
  const ash=stone('#615853');
  zone('703', 8, [50, 89, 64, 85], 16, (batch, landing) => daru(landing, batch, noise));
  // Recessed bays and dado on the Grande Galerie picture wall.
  zone('710', 8, [-88, 98, 125, 141], 17, (pictureWall) => {
    const walnut = stone('#634234');
    pictureWall.box(walnut,-87.76,8.48,133,.115,.96,15.3);
    pictureWall.box(trim,-87.71,8.98,133,.19,.095,15.3);
    pictureWall.box(trim,-87.67,14.31,133,.34,.23,15.3);
    pictureWall.box(gold,-87.62,14.13,133,.28,.076,15.3);
    for(const dz of [-5.47,-1.78,1.78,5.47]){
      pictureWall.box(trim,-87.67,11.54,133+dz,.32,5.23,.32);
      pictureWall.box(gold,-87.57,13.98,133+dz,.38,.15,.49);
    }
    for (let j = -17; j <= 7; j++) {
      const x = 41 + 7 * j;
      pictureWall.box(ash, x, 8.33, 140.77, 7, 0.66, 0.14);
      pictureWall.box(trim, x, 8.7, 140.69, 7, 0.08, 0.16);
      pictureWall.box(trim, x, 14.63, 140.7, 7, 0.29, 0.18);
      pictureWall.box(gold, x, 14.42, 140.64, 7, 0.058, 0.18);
      for (const side of [-1, 1]) {
        pictureWall.box(trim, x + side * 3.32, 11.55, 140.6, 0.28, 5.8, 0.44);
        pictureWall.box(grey, x + side * 3.32, 14.25, 140.5, 0.55, 0.26, 0.56);
        pictureWall.box(ash, x + side * 2.96, 11.58, 140.81, 0.033, 5.32, 0.06);
      }
      // North wall interrupted by the entrances to 711 and 709.
      if (Math.abs(x) > 15 && x < 89) {
        pictureWall.box(walnut, x, 8.56, 125.23, 6.99, 1.12, 0.14);
        pictureWall.box(trim, x, 9.15, 125.29, 7, 0.065, 0.19);
        for (const side of [-1, 1]) {
          pictureWall.box(ivory, x + side * 3.22, 11.79, 125.33, 0.32, 5.6, 0.39);
          pictureWall.box(oak, x + side * 1.56, 8.57, 125.31, 2.95, 0.8, 0.06);
          pictureWall.box(walnut, x + side * 1.56, 8.57, 125.36, 2.72, 0.61, 0.045);
        }
      }
    }
    for (const side of [-1, 1]) {
      for (const [h, offset, w, r] of [
        [14.28, 7.56, 0.11, 0.29],
        [14.56, 7.55, 0.35, 0.5],
        [14.85, 7.4, 0.2, 0.61],
        [15.08, 7.25, 0.31, 0.76],
        [17.91, 4.28, 0.21, 0.43],
      ])
        pictureWall.box(h === 14.28 ? gold : trim, 5, h, 133 + side * offset, 185.45, w, r);
      for (let i = 0; i < 12; i++) {
        const a = (pi * (i + 0.5)) / 24;
        const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), side * (pi / 2 - a));
        pictureWall.box(
          ivory,
          5,
          14.86 + Math.sin(a) * 3.38,
          133 + side * (4.1 + 3.38 * Math.cos(a)),
          185.6,
          0.18,
          0.46,
          0,
          q
        );
      }
      for (let j = 0; j <= 12; j++) {
        const x = -87.5 + j * 15.4;
        // Paired piers stay within the wall trim except at open doors.
        if (side > 0 || (Math.abs(x) > 13 && x < 89)) {
          for (const dx of [-0.38, 0.38]) {
            const z = 133 + 7.24 * side;
            pictureWall.column(ash, x + dx, 11.68, z, 0.51, 5.75);
            pictureWall.column(trim, x + dx, 14.25, z, 0.69, 0.34);
            pictureWall.box(trim, x + dx, 8.45, z, 0.68, 0.9, 0.72);
          }
        }
        for (let i = 0; i < 9; i++) {
          const a = (pi * i) / 18,
            b = a + pi / 18;
          const at = (t: number) =>
            new T.Vector3(x, 14.86 + Math.sin(t) * 3.23, 133 + side * (4.1 + 3.23 * Math.cos(t)));
          pictureWall.beam(trim, at(a), at(b), 0.38);
        }
        if (side === 1) pictureWall.box(trim, x, 18.01, 133, 0.38, 0.38, 8.32);
      }
    }
  });
  // Stone stringers close the exposed gap between the stair and upper floor.
  for (const z of [70.88, 79.12]) {
    first.box(ivory, 58, 7.77, z, 16, 0.49, 0.24);
    first.box(grey, 58, 7.54, z, 16, 0.08, 0.28);
  }
  const poweredFlights: ((t: number) => void)[] = [];
  const flights: [number, number, T.Group][] = [];
  for (const stair of stairs) {
    const { x, z, dx, dz, from, to, width } = stair;
    const moving = powered(stair);
    const stairsBatch = new Batch(),
      flight = new T.Group();
    flights.push([x + dx / 2, z + dz / 2, flight]);
    root.add(flight);
    const count = Math.round(Math.abs(to - from) / 0.165);
    if (to <= 0 && from < 0) {
      const low = Math.min(from, to),
        high = Math.max(from, to),
        cx = x + dx / 2,
        cz = z + dz / 2;
      for (const side of [-1, 1]) {
        stairsBatch.box(
          ivory,
          cx + (dz ? side * (width / 2 + 0.19) : 0),
          (low + high + 4.3) / 2,
          cz + (dx ? side * (width / 2 + 0.19) : 0),
          dx ? Math.abs(dx) : 0.36,
          high + 4.3 - low,
          dz ? Math.abs(dz) : 0.36
        );
      }
      if (moving && from === -10) {
        stairsBatch.box(ivory, cx, -0.57, cz, width, 0.34, 10.21);
        stairsBatch.box(ivory, 0, -0.87, 51.86, width, 1.36, 0.28);
      } else {
        const lid = (t: number) => new T.Vector3(x + dx * t, from + (to - from) * t + 4.1, z + dz * t);
        const axis = new T.Vector3(dx, to - from, dz);
        const panel = new T.BoxGeometry(dx ? axis.length() : width, 0.22, dz ? axis.length() : width);
        if (dx) panel.rotateZ(Math.atan((to - from) / dx));
        else panel.rotateX(-Math.atan((to - from) / dz));
        const cover = new T.Mesh(panel, trim);
        if (x === 139 && dz === 10) {
          // Break up the sloping soffit seen through the tribune doorway.
          const lining = new T.MeshStandardMaterial({ color: '#c6b498', roughness:.79 });
          lining.onBeforeCompile = shader => {
            shader.vertexShader = 'varying vec3 soffit;\n'+shader.vertexShader.replace(
              '#include <begin_vertex>','#include <begin_vertex>\n soffit=position;'
            );
            shader.fragmentShader = 'varying vec3 soffit;\n'+shader.fragmentShader.replace(
              '#include <color_fragment>',`
              #include <color_fragment>
              vec2 uv = vec2(soffit.x,soffit.z*1.118);
              vec2 seam = abs(fract(uv+.5)-.5);
              float panel = smoothstep(.003,.019,min(seam.x,seam.y));
              float light = .32+.68*smoothstep(.0,3.,3.-abs(uv.x));
              diffuseColor.rgb *= (.54+.46*panel)*light*(.72+.26*cos(uv.y*.67));
              `
            );
          };
          cover.material=lining;
          const slope=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.atan(.5));
          for(const sign of [-1,1]){
            const at=lid(.5);
            stairsBatch.box(sky,x+sign*2.6,at.y-.19,at.z,.085,.085,10.94,0,slope);
            for(let i=0;i<=4;i++){
              const point=lid(.05+i*.225);
              stairsBatch.box(ivory,x+sign*1.5,point.y-.19,point.z,3,.18,.14,0,slope);
            }
          }
        }
        cover.position.copy(lid(0.5));
        flight.add(cover);
      }
    }
    if (moving) {
      stairsBatch.finish(flight, false, masonry);
      const g = new T.Group();
      flight.add(g);
      let run: ReturnType<typeof escalator> | undefined;
      poweredFlights.push((t) => {
        if (!flight.visible) return;
        run ??= escalator(g, stair, noise);
        run(t);
      });
      continue;
    }
    const step = (i: number) => from + ((to - from) * i) / count;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      stairsBatch.box(
        ivory,
        x + dx * t,
        Math.max(step(i), step(i + 1)) - 0.12,
        z + dz * t,
        dx ? Math.abs(dx) / count : width,
        0.24,
        dz ? Math.abs(dz) / count : width
      );
    }
    for (const side of [-1, 1]) {
      const edge = (t: number, h: number) =>
        new T.Vector3(
          x + dx * t + (dz ? (side * width) / 2 : 0),
          from + (to - from) * t + h,
          z + dz * t + (dx ? (side * width) / 2 : 0)
        );
      if (from === 0 && to === 8 && x === 50) {
        for (const h of [0.12, 0.38, 0.64, 0.91])
          stairsBatch.beam(h > 0.9 ? trim : ivory, edge(0, h), edge(1, h), 0.31);
        stairsBatch.beam(grey, edge(0, 0.78), edge(1, 0.78), 0.32);
      }
      stairsBatch.beam(oak, edge(0, 1), edge(1, 1), 0.085);
      for (let j = 0; j <= 12; j++) stairsBatch.beam(trim, edge(j / 12, 0), edge(j / 12, 1), 0.09);
    }
    stairsBatch.finish(flight, false, masonry);
  }
  zone('338', -5, [180, 218, -12, 5], 18, (b1) => {
    for (let i = 0; i < 8; i++) b1.column(i % 2 ? ivory : grey, 189, -4.74 + i * 0.52, -12, 17, 0.51);
    // Barrel vault of the Sully crypt, open at the west end. All stone
    // courses share the existing B1 batches, including the arch at the front.
    for (const z of [-2.3, 4.3]) b1.box(ivory, 213, -2.675, z, 10, 4.65, 0.3);
    b1.box(ivory, 217.85, -2.675, 1, 0.3, 4.65, 6.3);
    for (let i = 0; i < 32; i++) {
      const a = (pi * (i + 0.5)) / 32;
      const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), pi / 2 - a);
      for (const [x, w, r, thickness] of [
        [213, 10, 3.21, 0.14],
        [208.15, 0.35, 3.12, 0.18],
        [217.55, 0.3, 3.12, 0.18],
        [211.28, 0.12, 3.11, 0.1],
        [214.43, 0.12, 3.11, 0.1],
      ])
        b1.box(
          w === 10 ? ivory : trim,
          x,
          -3.67 + Math.sin(a) * r,
          1 + Math.cos(a) * r,
          w,
          thickness,
          0.322,
          0,
          q
        );
    }
    for (const y of [-4.69, -4.17, -3.65]) {
      b1.box(grey, 213, y, -2.144, 9.8, 0.024, 0.02);
      b1.box(grey, 213, y, 4.144, 9.8, 0.024, 0.02);
      b1.box(grey, 217.69, y, 1, 0.024, 0.03, 6.3);
    }
  });

  for (const { asset, x, y, z, width, depth, base } of Object.values(sculptures)) {
    if (asset === 'samothrace') continue;
    if(asset==='milo'){wallBatch.get(y)!.box(ash,x,y+base/2,z,width-.034,base-.012,depth-.034); continue;}
    const b = wallBatch.get(y)!;
    b.box(asset === 'scribe' ? oak : ivory, x, y + base / 2, z, width - 0.08, base - 0.1, depth - 0.08);
    b.box(trim, x, y + base - 0.035, z, width, 0.07, depth);
    b.box(grey, x, y + 0.04, z, width, 0.08, depth);
  }
  for (const [y, batch] of wallBatch) batch.finish(halls.get(y)!, false, masonry);
  const lamp = new T.PointLight('#fff1d7', 35, 18, 2);
  root.add(lamp);
  const artworkLookup = new Map<string, ArtworkDetail>();
  for (const hs of louvre.hotspots) {
    if (hs.artwork) {
      artworkLookup.set(hs.artwork.id.replace(/^art-/, ''), hs.artwork);
    }
  }
  const extraPaintingNotes: Record<string, { year: string; desc: string; highlights: string[] }> = {
    virgin_of_rocks: {
      year: '1483–1486 年',
      desc: '达·芬奇米兰时期祭坛画代表作（卢浮宫第一版）。幽暗湿润的岩洞中，圣母、施洗约翰、圣婴与天使构成经典金字塔构图，天使指向施洗约翰的手势仅见于卢浮宫原版。',
      highlights: [
        '达·芬奇首次在大型祭坛画中成熟运用晕涂法（Sfumato）与空气透视岩石背景',
        '天使右手食指轻点幼年施洗约翰的精妙手势，是区分卢浮宫版与伦敦版的标志',
      ],
    },
    belle_ferronniere: {
      year: '约 1490–1496 年',
      desc: '达·芬奇为米兰斯福尔扎宫廷贵妇绘制的肖像杰作。人物身体微侧而双眸骤然转向画外右侧，额间系着黑色宝石细带（Ferronnière），神情冷静而极具戏剧张力。',
      highlights: [
        '红色天鹅绒礼服在石栏下投射出微妙暖色反光，展现达·芬奇对光学反射的痴迷',
        '身体朝向与视线方向的错位转折，赋予静态肖像瞬间捕捉的生命感',
      ],
    },
    napoleon_coronation: {
      year: '1805–1807 年',
      desc: '新古典主义大师雅克-路易·大卫奉命创作的近十米鸿篇巨制，记录1804年12月2日巴黎圣母院加冕盛典：拿破仑高举皇冠正要为跪在祭坛前的约瑟芬皇后加冕。',
      highlights: [
        '宽 979 cm、高 621 cm 的卢浮宫第二大油画，画中两百余位历史人物皆按真人写生',
        '大卫巧妙避开拿破仑自戴皇冠的敏感瞬间，改画为皇后加冕以彰显帝王骑士风度',
      ],
    },
    oath_of_horatii: {
      year: '1784 年',
      desc: '法国新古典主义绘画的开山宣言。古罗马荷拉斯三兄弟在出征前向老父手中的三柄利剑庄严宣誓，左侧刚毅的直线三角构图与右侧悲泣女眷的柔美曲线形成震撼对比。',
      highlights: [
        '三道多立克拱门将画面精准划分为宣誓武士、举剑老父与悲伤家眷三个戏剧空间',
        '摒弃洛可可浮华装饰，以雕塑般清晰的轮廓与冷峻光线呼唤公民责任与英雄主义',
      ],
    },
    sabine_women_david: {
      year: '1799 年',
      desc: '大卫在大革命动荡之后呼吁民族和解的力作。萨宾妇女赫西利亚张开双臂挺身挡在罗马丈夫罗穆卢斯与萨宾兄长塔提乌斯的标枪之间，怀抱幼子的母亲们令干戈止息。',
      highlights: [
        '白衣女主角张开双臂的十字造型成为全场视觉风暴眼，瞬间凝固两军厮杀',
        '大卫自称回归纯正古希腊雕塑美学，人物线条比《荷拉斯兄弟之誓》更显柔韧优雅',
      ],
    },
    bathsheba_rembrandt: {
      year: '1654 年',
      desc: '伦勃朗晚期最具心理深度的杰作。沐浴中的拔示巴手中低垂着大卫王召见的书信，明暗交织的暖金光线抚过她真实而略带忧思的躯体，将道德困境与宿命叹息刻画得入木三分。',
      highlights: [
        '不以理想化女神修饰人体，而以厚重温暖的油彩肌理呈现真实生命的脆弱与尊严',
        '微垂的眼帘与手中折起的信纸，无声传达出顺从王命与背离丈夫之间的内心挣扎',
      ],
    },
  };

  const behindGlass = { value: 1 };
  const loaded = new Map<number, T.Object3D>();
  const visits: [number, number, number, () => T.Object3D][] = [];
  for (const [key, title, subtitle, l, x, z, angle, w, h, at] of paintings) {
    const y = levels[l];
    const extra = extraPaintingNotes[key];
    const artwork: ArtworkDetail | undefined =
      artworkLookup.get(key) ??
      (extra
        ? {
            id: 'art-' + key,
            title,
            subtitle: `${l} · ${subtitle}`,
            artist: subtitle.split('·').pop()!.trim(),
            year: extra.year,
            medium: `布面/木板油画 · ${(h * 100).toFixed(0)} × ${(w * 100).toFixed(0)} cm`,
            photoUrl: './artworks/' + key + '.jpg',
            canvasStyle: 'mona_lisa',
            description: extra.desc,
            highlights: extra.highlights,
          }
        : undefined);
    visits.push([
      x,
      y,
      z,
      () =>
        mountFramedLouvreMasterpiece({
          parent: halls.get(y)!,
          x,
          y: y + at,
          z,
          rotY: angle,
          width: w,
          height: h,
          photoUrl: './artworks/' + key + '.jpg',
          titleCn: title,
          subtitle,
          gildedMat: gold,
          armoredGlass: key === 'mona_lisa',
          obscured: key === 'mona_lisa' ? behindGlass : undefined,
          floorY: y,
          artwork,
        }),
    ]);
  }
  // Soft contact under the low limestone plinth, independent of shadow maps.
  let contact: T.MeshBasicMaterial | undefined;
  function contactMaterial() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.shadowColor = 'rgba(42,26,16,0.68)';
    ctx.fillStyle = '#382716';
    ctx.shadowBlur = 10;
    ctx.fillRect(15, 15, 98, 98);
    return new T.MeshBasicMaterial({
      map: new T.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
    });
  }
  const exhibits = Object.entries(sculptures) as [SculptureId, (typeof sculptures)[SculptureId]][];
  const displays = exhibits.map(([sculptureKey, item]) => {
    const { asset, x, y, z, yaw, base, height, width, depth, title, caption } = item;
    const group = new T.Group();
    group.name = 'louvre:' + asset;
    group.position.set(x, y + base, z);
    group.rotation.y = yaw;
    group.visible = false;
    group.userData.inspectArtwork = artworkLookup.get(sculptureKey) ?? {
      id: 'art-' + sculptureKey,
      title,
      subtitle: caption,
      artist: caption.includes('·') ? caption.split('·').pop()!.trim() : '卢浮宫馆藏雕塑',
      year: '古典雕塑真迹',
      medium: `立体石雕 · 高 ${(height * 100).toFixed(0)} cm`,
      sculpture: sculptureKey,
      photoUrl: './artworks/' + sculptureKey + '.jpg',
      canvasStyle: 'mona_lisa',
      description: `《${title}》（${caption}），支持在左侧 3D 检视台 360° 拖拽旋转与缩放审视立体雕塑细节。`,
      highlights: [
        '在左侧 3D 检视台中按住拖动即可 360° 环绕观察雕塑背面与衣纹立体层次',
        `按真实馆藏高度 ${(height * 100).toFixed(0)} cm 与展台基座尺寸原位陈列`,
      ],
    };
    halls.get(y)!.add(group);
    // Each level shares the canonical cached geometry. Never remove the current
    // representation until its replacement is ready, including out-of-order loads.
    const level = () => ({ model: null as T.Group | null, attempts: 0, retry: 0, pending: false });
    const full = level(),
      far = level();
    let distant = false;
    function select() {
      const active = distant ? (far.model ?? full.model) : (full.model ?? far.model);
      if (far.model) far.model.visible = active === far.model;
      if (full.model) full.model.visible = active === full.model;
    }
    const load = (target: ReturnType<typeof level>) => {
      if (target.model || target.pending || target.attempts >= 3 || performance.now() < target.retry)
        return;
      target.attempts++;
      target.pending = true;
      exhibitModel(asset, target === far)
        .then((model) => {
          // All eight meshes are pre-centred on the bottom face offline.
          const bounds = new T.Box3().setFromObject(model);
          const scale = height / (bounds.max.y - bounds.min.y);
          model.scale.setScalar(scale);
          model.position.set(
            (-scale * (bounds.max.x + bounds.min.x)) / 2,
            -scale * bounds.min.y,
            (-scale * (bounds.max.z + bounds.min.z)) / 2
          );
          model.traverse((m) => {
            if (m instanceof T.Mesh) m.receiveShadow = true;
          });
          // The figure faces down the steps while the prow projects diagonally.
          if (asset === 'samothrace') model.rotation.y += -pi / 2 - yaw;
          group.add(model);
          target.model = model;
          select();
        })
        .catch((error) => {
          target.retry = performance.now() + 1600 * target.attempts;
          console.warn('Sculpture unavailable', asset, error);
        })
        .finally(() => {
          target.pending = false;
        });
    };
    return (px: number, py: number, pz: number, economy: boolean) => {
      const d2 = (px - x) ** 2 + (pz - z) ** 2;
      const approach =
        asset === 'samothrace' && px >= 41 && px <= 66 && py >= 0 && py <= 8 && Math.abs(pz - 75) < 5;
      group.visible =
        approach ||
        (Math.abs(py - y) < 4.1 &&
          d2 < 45 ** 2 &&
          !beyondWall(px, y, pz, x, z, Math.max(width, depth) / 2));
      const near = approach || (group.visible && Math.abs(py - y) < 3 && d2 < 32 ** 2);
      if (near && !group.children.length) {
        const plaque = createMuseumPlaqueMesh(
          title,
          caption,
          Math.min(0.74, (yaw === 0 || yaw === pi ? width : depth) * 0.85),
          0.185
        );
        plaque.position.set(
          0,
          asset === 'samothrace' ? 0.155 - base : -base / 2,
          asset === 'samothrace' ? 2.168 : (yaw === 0 || yaw === pi ? depth : width) / 2 + 0.022
        );
        group.add(plaque);
        const side = Math.abs(yaw) === pi / 2;
        const shadow = new T.Mesh(
          new T.PlaneGeometry(
            (asset === 'samothrace' ? 2.36 : side ? depth : width) * 1.31,
            (asset === 'samothrace' ? 4.31 : side ? width : depth) * 1.31
          ),
          (contact ??= contactMaterial())
        );
        shadow.rotation.x = -pi / 2;
        shadow.position.y = 0.014 - base;
        group.add(shadow);
      }
      if (!group.visible) {
        full.attempts = far.attempts = 0;
        return;
      }
      const threshold = (economy ? 9 : 14) + (distant ? 0 : 2);
      distant = d2 > threshold ** 2;
      if (near) {
        const target = distant ? far : full;
        load(target);
        if (target.attempts && !target.model && !target.pending) load(distant ? full : far);
      }
      select();
    };
  });
  let paintingsTick: ReturnType<typeof import('./PaintingRooms').paintingRooms> | undefined;
  let retryPaintings = 0;
  const lightTarget = new T.Vector3(),
    daylight = new T.Color('#f6f7ff'),
    skylight = new T.Vector3(72.7, 17.85, 72.1);
  return (x: number, y: number, z: number, economy = false, time = 0) => {
    for (const [a, b, g] of flights) {
      const d2 = (x - a) ** 2 + (z - b) ** 2;
      // Keep a distant staircase in view through the opposite door at B2,
      // but do not animate the belts through the ground-floor ceiling.
      g.visible = d2 < 45 ** 2 || (y < -5 && (Math.abs(b) === 47 || a === 63) && d2 < 94 ** 2);
      if (y > 2 && a === 0 && (b === 47 || b === 65)) g.visible = false;
    }

    for (const tick of poweredFlights) tick(time);
    behindGlass.value = atRail(x, y, z) ? 0 : 1;
    for (const [base, g] of halls)
      g.visible =
        Math.abs(base - y) < 4.1 ||
        (base === 8 && x >= 41 && x < 66 && Math.abs(z - 75) < 5 && y >= 0) ||
        stairs.some(
          (t) =>
            (t.from === base || t.to === base) &&
            Math.hypot(t.x + t.dx * 0.5 - x, t.z + t.dz * 0.5 - z) < 19 &&
            Math.abs(y - base) < 12
        );
    if (y < -1 && z > 22 && z < 61 && Math.abs(x) < 24) {
      halls.get(-5)!.visible = true;
      halls.get(0)!.visible = true;
      halls.get(-10)!.visible = true;
    }
    // The entrance void opens into B2. A ground-floor hall here would project
    // its interior lining through the arcade and hide the exterior windows.
    if (Math.abs(x) < 28 && Math.abs(z) < 22) {
      halls.get(0)!.visible = false;
      halls.get(-10)!.visible = true;
    }
    if (halls.get(8)!.visible || halls.get(19)!.visible) loadFloor(wood, true);
    if (
      halls.get(-10)!.visible ||
      halls.get(-5)!.visible ||
      halls.get(0)!.visible ||
      halls.get(8)!.visible
    )
      loadFloor(marble, false);
    for (const update of zones) update(x, z, y);
    if (!paintingsTick && (
      (Math.abs(y-8)<3.8 && x>=-91 && x<=101 && z>=61 && z<=144) ||
      (Math.abs(y-19)<3.8 && x>=-70 && x<=70 && z>=-88 && z<=-61)
    ) && performance.now()>=retryPaintings) {
      retryPaintings=Infinity;
      import('./PaintingRooms').then(({paintingRooms})=>{
        if (!lifetime.signal.aborted) paintingsTick=paintingRooms(root,lifetime.signal);
      }).catch(error=>{
        retryPaintings=performance.now()+5000;
        console.warn('Painting rooms unavailable',error);
      });
    }
    const stairLight = daruLight(x, y, z);
    const lobby = y < -1 && z>22 && z<63 && Math.abs(x)<20;
    lamp.intensity = (lobby ? 48 : 33) + stairLight * 43;
    lamp.color.set(lobby ? '#ffdeb0' : '#fff1d7').lerp(daylight,stairLight);
    if (y < -3 && x > 201 && x < 220 && Math.abs(z - 1) < 7) lightTarget.set(210.1, -1.72, 1.98);
    else if (y > 6 && Math.abs(x) < 14 && z > 85 && z < 125)
      lightTarget.set(0, 13.2, z < 109 ? 96 : 121);
    else if (y > 6 && z >= 125) lightTarget.set(7 * Math.round((x - 41) / 7) + 41, 12.4, 137.7);
    else {
      let best = 18 * 18;
      lightTarget.set(Math.round(x / 12) * 12, y + 5.6, Math.round(z / 12) * 12);
      for (const [, piece] of exhibits) {
        const d = (x - piece.x) ** 2 + (z - piece.z) ** 2;
        if (d < best && Math.abs(y - piece.y) < 2) {
          best = d;
          lightTarget.set(
            piece.x + 2.6 * Math.sin(piece.yaw) + 1.25,
            piece.y + piece.base + piece.height + 1.7,
            piece.z + 2.6 * Math.cos(piece.yaw)
          );
        }
      }
    }
    if(y>=0 && y<3 && x>129 && x<149 && z>61){
      lightTarget.set(142.85,4.52,70.73);
      lamp.intensity=54;
      lamp.color.set('#e4efff');
    }
    if(y>=0 && y<3 && x>101 && x<119 && z>85){
      lightTarget.set(112,5.8,99);
      if(Math.abs(z-94)<3 && Math.abs(x-110)>2) lightTarget.set(x>110?114.5:105.5,4.05,92.4);
    }
    if(y>=0 && y<3 && x>129 && x<149 && z<58){
      lightTarget.set(144,4.63,Math.max(28,z-4));lamp.intensity=46;lamp.color.set('#e1ecff');
    }
    if(y>=8 && y<11 && x>101 && x<113 && z>78) lightTarget.set(109,13.2,Math.min(136,Math.max(82,z+4)));
    if(lobby) lightTarget.set(-1,-4.16,39);
    if (stairLight) lightTarget.lerp(skylight, stairLight);
    if (lamp.position.distanceToSquared(lightTarget) > 32 ** 2) lamp.position.copy(lightTarget);
    else lamp.position.lerp(lightTarget, 0.16);
    for (const display of displays) display(x, y, z, economy);
    visits.forEach(([a, b, c, load], i) => {
      const distance = (a - x) ** 2 + (c - z) ** 2;
      const exhibit = loaded.get(i);
      const half = (paintings[i]?.[7] ?? 1.25) / 2;
      const visible = Math.abs(y - b) < 4.1 && distance < 48 ** 2 && !beyondWall(x, b, z, a, c, half);
      if (exhibit) exhibit.visible = visible;
      else if (visible && distance < (economy && half < 2 ? 22 : 38) ** 2) loaded.set(i, load());
    });
    const nearby = paintingsTick?.(x, y, z, economy);
    if(y<2 && studies.length){
      for(const guide of studies){
        const p=guide.position;
        if(Math.abs(p[1]-y)<2 && (p[0]-x)**2+(p[2]-z)**2<guide.triggerRadius**2)return guide;
      }
    }
    if (nearby) {
      const distance = (x-nearby.position[0])**2+(z-nearby.position[2])**2;
      // Keep the original artwork when standing directly in front of its frame.
      if (!paintings.some(p => levels[p[3]]===nearby.position[1] && (p[4]-x)**2+(p[5]-z)**2 < distance)) return nearby;
    }
  };
}
