import * as T from 'three';
import type { AvatarConfig, HumanBodyModel } from '../types';
import { animateTravelerRig, buildTravelerRig, disposeTravelerRig, type TravelerRig } from './AvatarBuilder';
import type { RoadGraph } from './ParisTraffic';

// Passers-by on the Paris sidewalks: lightweight visitor rigs (visitor_*.mo.glb) walking the
// pavement beside the road graph, both directions, turning at junctions. Only a small pool
// near the player is alive (desktop 22, phones 8); far walkers are recycled ahead of the player.

interface Walker {
  rig: TravelerRig;
  e: number;
  dir: 1 | -1;
  side: 1 | -1;
  s: number;
  v: number;
  yaw: number;
  x: number;
  z: number;
}

const TOPS = ['#2b2b2e', '#3c4a5e', '#7a6a58', '#8a3b34', '#e2ddd2', '#4d5b47', '#6b6f75', '#c9a77a', '#1f2f45', '#5c4033'];
const SKIN = ['#f3cfb6', '#bb927c', '#deb597', '#916c59', '#f4dac9', '#7a5442'];
const HAIR = ['#231d1c', '#36221b', '#4a3a36', '#8a6b4a', '#c9b089', '#6b6b6b'];

export function createPedestrians(
  graph: RoadGraph,
  parent: T.Group,
  groundAt: (x: number, z: number) => number,
  small: boolean
) {
  const group = new T.Group();
  group.name = 'paris-pedestrians';
  parent.add(group);
  const edges = graph.edges.map((e) => {
    const n = e.p.length / 2;
    const cum = [0];
    for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(e.p[2 * i] - e.p[2 * i - 2], e.p[2 * i + 1] - e.p[2 * i - 1]));
    return { ...e, cum, len: cum[n - 1], mx: e.p[2 * Math.floor(n / 2)], mz: e.p[2 * Math.floor(n / 2) + 1] };
  });
  const POOL = small ? 12 : 34;
  const RADIUS = small ? 100 : 140;
  let seed = 9001;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const walkers: Walker[] = [];

  function config(i: number): AvatarConfig {
    const model: HumanBodyModel = i % 2 ? 'male' : 'female';
    return {
      nickname: '',
      title: '',
      bodyModel: model,
      skinColor: SKIN[i % SKIN.length],
      hairStyle: 'natural',
      hairColor: HAIR[(i * 7) % HAIR.length],
      hatColor: '#2c2c2c',
      outfitStyle: 'parisian',
      primaryColor: TOPS[(i * 3) % TOPS.length],
      accentColor: TOPS[(i * 5 + 2) % TOPS.length],
      accessory: i % 4 === 0 ? 'backpack' : 'none',
    };
  }

  function sample(ei: number, s: number, dir: 1 | -1) {
    const e = edges[ei];
    const d = dir === 1 ? s : e.len - s;
    let i = 1;
    while (i < e.cum.length - 1 && e.cum[i] < d) i++;
    const l = e.cum[i] - e.cum[i - 1] || 1, t = Math.min(1, Math.max(0, (d - e.cum[i - 1]) / l));
    const x0 = e.p[2 * i - 2], z0 = e.p[2 * i - 1], x1 = e.p[2 * i], z1 = e.p[2 * i + 1];
    return { x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, ux: ((x1 - x0) / l) * dir, uz: ((z1 - z0) / l) * dir };
  }

  function place(w: Walker, px: number, pz: number, near: boolean) {
    for (let tries = 0; tries < 30; tries++) {
      const ei = Math.floor(rand() * edges.length);
      const e = edges[ei];
      if (e.len < 20) continue;
      // Nearest vertex of this street to the player (long avenues have far midpoints).
      let best = 0, bd = Infinity;
      for (let i = 0; i < e.p.length; i += 2) {
        const d = Math.hypot(e.p[i] - px, e.p[i + 1] - pz);
        if (d < bd) { bd = d; best = i / 2; }
      }
      if (bd > RADIUS * 0.8) continue;
      const s = Math.min(e.len - 2, Math.max(2, e.cum[best] + (rand() - 0.5) * 120));
      w.e = ei;
      w.dir = rand() < 0.5 ? 1 : -1;
      w.side = rand() < 0.5 ? 1 : -1;
      w.s = w.dir === 1 ? s : e.len - s;
      w.v = 1.15 + rand() * 0.4;
      const p = sample(ei, w.s, w.dir);
      // recycled walkers appear out of the immediate view
      if (!near && Math.hypot(p.x - px, p.z - pz) < 55) continue;
      return true;
    }
    return false;
  }

  let built = false;
  function build(px: number, pz: number) {
    built = true;
    for (let i = 0; i < POOL; i++) {
      const rig = buildTravelerRig(config(i), false, true);
      rig.root.scale.setScalar(0.94 + ((i * 37) % 11) * 0.01);
      group.add(rig.root);
      const w: Walker = { rig, e: 0, dir: 1, side: 1, s: 0, v: 1.3, yaw: 0, x: 0, z: 0 };
      place(w, px, pz, true);
      walkers.push(w);
    }
  }

  function tick(dt: number, elapsed: number, px: number, pz: number, visible: boolean) {
    group.visible = visible;
    if (!visible) return;
    if (!built) build(px, pz);
    dt = Math.min(dt, 0.1);
    for (const w of walkers) {
      let e = edges[w.e];
      w.s += w.v * dt;
      if (w.s > e.len) {
        // Continue onto another street at the junction (any direction: it's a pavement).
        const node = w.dir === 1 ? e.b : e.a;
        const opts = graph.nodes[node].e.filter((k) => k !== w.e && edges[k].len > 8);
        const next = opts.length ? opts[Math.floor(rand() * opts.length)] : w.e;
        const ne = edges[next];
        w.dir = next === w.e ? ((-w.dir) as 1 | -1) : ne.a === node ? 1 : -1;
        w.s = 0;
        w.e = next;
        e = ne;
      }
      const p = sample(w.e, w.s, w.dir);
      // Pavement: beyond the curb on the walker's side of the carriageway.
      const lat = (e.w + 2.3) * w.side;
      const x = p.x - p.uz * lat, z = p.z + p.ux * lat;
      if (Math.hypot(x - px, z - pz) > RADIUS + 40) {
        place(w, px, pz, false);
        continue;
      }
      const target = Math.atan2(p.ux, p.uz);
      let dy = target - w.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      w.yaw += dy * Math.min(1, dt * 5);
      w.x = x;
      w.z = z;
      w.rig.root.position.set(x, groundAt(x, z), z);
      w.rig.root.rotation.y = w.yaw;
      const seen = Math.hypot(x - px, z - pz) < RADIUS;
      w.rig.root.visible = seen && w.rig.ready;
      if (w.rig.root.visible) animateTravelerRig(w.rig, 'walk', w.v, dt, elapsed, 0);
    }
  }

  return {
    group,
    tick,
    dispose() {
      for (const w of walkers) disposeTravelerRig(w.rig);
      walkers.length = 0;
    },
  };
}
