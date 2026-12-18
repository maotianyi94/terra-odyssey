import {stairPoint} from '../data/pyramidStair';
import { floorAt, levels, stops, type StopId } from '../data/paris';
import { atRail } from './MonaApproach';

// [east along palace, south, elevation], metres. Junctions are shared by coordinate.
export type Point = [number, number, number];
type Walk = (...args: [...Point, ...Point]) => boolean;
const graph = new Map<Point, Point[]>();
const targets = new Map<StopId, Point>();
export const walkways: Point[][] = [];
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function line(...points: (Point | StopId)[]) {
  const way: Point[] = [];
  for (const input of points) {
    let p: Point;
    if (typeof input === 'string') {
      const { x, z, floor } = stops[input];
      p = [x, input === 'mona' ? 96.72 : z, levels[floor]];
    } else p = input;
    const node = [...graph.keys()].find((q) => distance(q, p) < 0.001) ?? p;
    if (!graph.has(node)) graph.set(node, []);
    if (typeof input === 'string') targets.set(input, node);
    const prev = way[way.length - 1];
    if (prev) {
      graph.get(prev)!.push(node);
      graph.get(node)!.push(prev);
    }
    way.push(node);
  }
  walkways.push(way);
}
line(
  'entrance',
  [-14, 0, 0],
  [6, 0, -10],
  'welcome',
  [11, 22, -10],
  [0, 22, -10],
  [0, 42, -10],
  [0, 52, -5],
  'denon',
  [0, 60, -5],
  [0, 70, 0],
  [0, 75, 0],
  [47, 75, 0],
  [50, 75, 0],
  [66, 75, 8],
  'victory',
  [70, 69, 8],
  [84, 69, 8],
  [84, 75, 8],
  [93, 75, 8],
  [93, 133, 8],
  [41, 133, 8],
  [9, 133, 8],
  [9, 113, 8],
  [9, 103.5, 8],
  [0, 103.5, 8],
  'mona'
);
line([41, 133, 8], 'grande');
line([9, 113, 8], 'cana', [0, 103.5, 8]);
line([9, 103.5, 8], [9, 88, 8], [0, 88, 8], [0, 75, 8], 'liberty', 'medusa');
line([0, 75, 8], 'ingres', [47, 75, 8], [47, 69, 8], [70, 69, 8]);
line([93, 75, 8], [106, 75, 8], 'apollo');
line(
  [106, 75, 8],
  [125, 75, 8],
  [125, 71, 8],
  [269, 71, 8],
  [269, 75, 8],
  [283, 75, 8],
  [283, 55, 8],
  [276, 55, 8],
  [276, -32, 8],
  'scribe'
);
line([0, 75, 0], 'sculptures', [-49, 74, 0], 'slave');
line([47, 75, 0], [47, 69, 0], [69, 69, 0], [69, 75, 0], [110, 75, 0], [134, 75, 0], [134, 71, 0], [139, 71, 0]);
line([110,75,0],[110,88,0],'augustus');
line('welcome', [58, 0, -10], [68, 0, -5], [139, 0, -5], 'moat', [205, 0, -5], [207, 0, -5], 'sphinx');
line([139, 0, -5], [139, 13, -5], [139, 23, 0], 'tribune', 'venus', [139, 71, 0], [276, 71, 0], [276, 55, 8]);
line('welcome', [11, -22, -10], [0, -22, -10], [0, -42, -10], [0, -52, -5], [0, -104, -5], 'marly');
line([0, -104, -5], [12, -104, -5], [22, -104, 0], [40, -104, 0], 'code');
line(
  [40, -104, 0],
  [40, -91, 0],
  [60, -91, 0],
  [60, -85, 0],
  [60, -73, 8],
  [60, -69, 8],
  [56, -69, 8],
  [36, -69, 19],
  [32, -69, 19],
  [0, -69, 19],
  'dutch'
);

// Keep the escalator as the short entrance route, but allow rejoining
// from any tread on the spiral. Chords stay inside the walkable annulus.
line([-14,0,0],[-15,0,0],[-15,4.6,0],[-12.05,4.6,0],
  ...Array.from({length:25},(_,i)=>stairPoint(i/24)),
  [-12.05,13,-10],[11,13,-10],'welcome');

// Side aisles also let a visitor rejoin from behind exhibits and stairwells.
line('marly', [-32, -110, -5], [-60, -110, -5], [-60,-119,-5],[-16,-119,-5]);
line('marly',[-43,-98,-5],[-60,-98,-5],[-60,-90,-5],[-16,-90,-5]);
line('sculptures',[-65,74,0],[-65,82.9,0],[-6,82.9,0],[-6,65.6,0],[-65,65.6,0]);
line('scribe',[282,-39,8],[292,-39,8],[292,-23,8],[282,-23,8],'scribe');
line([205, 0, -5], [205, -7, -5], [221, -7, -5], [221, 8, -5], [205, 8, -5], [205, 0, -5]);
line([40, -91, 0], [40, -78, 0], [-62, -78, 0]);
for (const x of [102.5,117.5]) line([110,88,0],[x,88,0],[x,100,0],[110,100,0],'augustus');
// The two handrails separate the side aisles from the central stair.
for (const side of [-1, 1]) {
  const x = 139 + side * 7;
  line('tribune', [x, 34, 0], [x, 24.1, 0], [139 + side * 2.7, 24.1, 0]);
}
line('apollo',[103,98,8],[103,117,8],[110.5,117,8]);
line('apollo', [110.5, 98, 8], [110.5, 133, 8], [93, 133, 8]);
line([9, 133, 8], [-9, 133, 8], [-85, 133, 8]);
line('cana', [-9, 113, 8], [-9, 133, 8]);
line([-9, 113, 8], [-9, 103.5, 8], [-9, 88, 8], [0, 88, 8]);
line([-9, 103.5, 8], [0, 103.5, 8]);
line([32, -69, 19], [32, -65.5, 19], [64, -65.5, 19]);
line([32, -69, 19], [32, -74, 19], [64, -74, 19]);

function project(p: Point, a: Point, b: Point): Point {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    dy = b[2] - a[2];
  const t = Math.min(
    1,
    Math.max(
      0,
      ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz + (p[2] - a[2]) * dy) / (dx * dx + dz * dz + dy * dy || 1)
    )
  );
  return [a[0] + t * dx, a[1] + t * dz, a[2] + t * dy];
}

export class Guide {
  private cost = new Map<Point, number>();
  private next = new Map<Point, Point>();
  private path: Point[] = [];
  private last?: Point;
  constructor(readonly id: StopId) {
    const todo = new Set(graph.keys());
    this.cost.set(targets.get(id)!, 0);
    // One reverse shortest-path tree per destination, reused on detours.
    while (todo.size) {
      let best = Infinity,
        node: Point | undefined;
      for (const p of todo) {
        const d = this.cost.get(p) ?? Infinity;
        if (d < best) {
          best = d;
          node = p;
        }
      }
      if (!node) break;
      todo.delete(node);
      for (const n of graph.get(node)!) {
        const d = best + distance(n, node);
        if (d < (this.cost.get(n) ?? Infinity)) {
          this.cost.set(n, d);
          this.next.set(n, node);
        }
      }
    }
  }
  private join(p: Point, walk: Walk) {
    this.last = p;
    this.path = [];
    const choices: { q: Point; node: Point; near: number; cost: number }[] = [];
    for (const [a, ends] of graph)
      for (const b of ends) {
        const q = project(p, a, b),
          near = distance(p, q);
        if (near > 65 || Math.abs(q[2] - p[2]) > 0.8) continue;
        choices.push({ q, node: b, near, cost: distance(q, b) + this.cost.get(b)! });
      }
    choices.sort((a, b) => a.near - b.near || a.cost - b.cost);
    for (const { q, node } of choices) {
      if (!walk(...p, ...q)) continue;
      this.path = [p];
      if (distance(p, q) > 0.15 && distance(q, node) > 0.15) this.path.push(q);
      for (let step: Point | undefined = node; step; step = this.next.get(step)) this.path.push(step);
      return;
    }
  }
  update(p: Point, walk: Walk) {
    const [x, z, y] = p;
    const goal = targets.get(this.id)!;
    const arrived = this.id === 'mona' ? atRail(x, y, z) : distance(p, goal) < 1.55;
    if (
      !arrived &&
      (this.path.length < 2
        ? !this.last || distance(this.last, p) > 1
        : distance(p, project(p, this.path[0], this.path[1])) > 2.4)
    )
      this.join(p, walk);
    while (this.path.length > 2 && distance(this.path[1], p) < 1.25) this.path.shift();
    const path = arrived ? [] : [p, ...this.path.slice(1)];
    const b = path[1];
    let remaining = 0,
      instruction = arrived ? '已到达' : '请先回到馆内或金字塔入口';
    if (b) {
      let bend = 0;
      for (let i = 1; i < path.length; i++) {
        const [a, c, d] = [path[i - 1], path[i], path[i + 1]];
        remaining += distance(a, c);
        if (bend) continue;
        if (Math.abs(a[2] - c[2]) > 0.65) {
          instruction =
            (i === 1 ? '' : Math.round(remaining - distance(a, c)) + ' m 后') +
            (a[2] < c[2] ? '上楼至 ' : '下楼至 ') +
            floorAt(c[2]);
          bend = i;
        } else if (d && Math.abs(c[2] - d[2]) < 0.65) {
          const cross =
            ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) /
            (distance(a, c) * distance(c, d));
          if (Math.abs(cross) > 0.55) {
            instruction = Math.round(remaining) + ' m 后' + (cross > 0 ? '右转' : '左转');
            bend = i;
          }
        }
      }
      if (!bend) instruction = '沿箭头前行';
      if (this.id === 'mona' && remaining < 9) instruction = '挤到第一排护栏前';
    }
    return { arrived, path, remaining, instruction, heading: b ? Math.atan2(b[0] - x, b[1] - z) : null };
  }
}
