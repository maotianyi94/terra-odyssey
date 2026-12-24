import * as T from 'three';
import type { AvatarConfig, HumanBodyModel } from '../types';
import { animateTravelerRig, buildTravelerRig, disposeTravelerRig, type TravelerRig } from './AvatarBuilder';
import type { RoadGraph } from './ParisTraffic';

// Passers-by on the Paris sidewalks: lightweight visitor rigs (visitor_*.mo.glb) walking the
// pavement beside the road graph, both directions, turning at junctions.
// Performance-tuned pool (desktop 20, phones 8) with distance-throttled animation updates,
// cached ground height, rain-triggered Parisian umbrellas, and friendly horn/wave reactions.

interface Walker {
  rig: TravelerRig;
  umbrella: T.Group;
  umbrellaOpen: number;
  e: number;
  dir: 1 | -1;
  side: 1 | -1;
  s: number;
  v: number;
  yaw: number;
  x: number;
  z: number;
  groundY: number;
  lastGx: number;
  lastGz: number;
  animAccum: number;
  waveTimer: number;
  waveTargetX: number;
  waveTargetZ: number;
}

const TOPS = ['#2b2b2e', '#3c4a5e', '#7a6a58', '#8a3b34', '#e2ddd2', '#4d5b47', '#6b6f75', '#c9a77a', '#1f2f45', '#5c4033'];
const SKIN = ['#f3cfb6', '#bb927c', '#deb597', '#916c59', '#f4dac9', '#7a5442'];
const HAIR = ['#231d1c', '#36221b', '#4a3a36', '#8a6b4a', '#c9b089', '#6b6b6b'];
const UMBRELLA_COLORS = ['#1d2430', '#7c2029', '#203b4a', '#3a4a3c', '#d8cfbe', '#4a2e4d'];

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
  const POOL = small ? 8 : 20;
  const RADIUS = small ? 78 : 98;
  let seed = 9001;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const walkers: Walker[] = [];

  // Shared geometries & materials for rain umbrellas (zero per-walker geo bloat!)
  const canopyGeo = new T.ConeGeometry(0.56, 0.22, 10, 1, true);
  canopyGeo.translate(0, 0.11, 0);
  const shaftGeo = new T.CylinderGeometry(0.012, 0.012, 0.86, 6);
  shaftGeo.translate(0, -0.32, 0);
  const handleMat = new T.MeshStandardMaterial({ color: '#2b241d', roughness: 0.65, metalness: 0.2 });
  const canopyMats = UMBRELLA_COLORS.map(
    (c) => new T.MeshStandardMaterial({ color: c, roughness: 0.48, metalness: 0.08, side: T.DoubleSide })
  );

  function createUmbrella(idx: number): T.Group {
    const u = new T.Group();
    const canopy = new T.Mesh(canopyGeo, canopyMats[idx % canopyMats.length]);
    const shaft = new T.Mesh(shaftGeo, handleMat);
    u.add(canopy, shaft);
    u.position.set(0.24, 1.98, 0.12);
    u.rotation.z = -0.14;
    u.rotation.x = 0.08;
    u.visible = false;
    u.scale.setScalar(0.01);
    return u;
  }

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
    for (let tries = 0; tries < 24; tries++) {
      const ei = Math.floor(rand() * edges.length);
      const e = edges[ei];
      if (e.len < 20) continue;
      let best = 0, bd = Infinity;
      for (let i = 0; i < e.p.length; i += 2) {
        const d = Math.hypot(e.p[i] - px, e.p[i + 1] - pz);
        if (d < bd) { bd = d; best = i / 2; }
      }
      if (bd > RADIUS * 0.85) continue;
      const s = Math.min(e.len - 2, Math.max(2, e.cum[best] + (rand() - 0.5) * 95));
      w.e = ei;
      w.dir = rand() < 0.5 ? 1 : -1;
      w.side = rand() < 0.5 ? 1 : -1;
      w.s = w.dir === 1 ? s : e.len - s;
      w.v = 1.15 + rand() * 0.4;
      const p = sample(ei, w.s, w.dir);
      if (!near && Math.hypot(p.x - px, p.z - pz) < 42) continue;
      w.lastGx = Infinity;
      w.lastGz = Infinity;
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
      const umbrella = createUmbrella(i);
      rig.root.add(umbrella);
      group.add(rig.root);
      const w: Walker = {
        rig,
        umbrella,
        umbrellaOpen: 0,
        e: 0,
        dir: 1,
        side: 1,
        s: 0,
        v: 1.3,
        yaw: 0,
        x: 0,
        z: 0,
        groundY: 0.15,
        lastGx: Infinity,
        lastGz: Infinity,
        animAccum: (i % 4) * 0.025,
        waveTimer: 0,
        waveTargetX: 0,
        waveTargetZ: 0,
      };
      place(w, px, pz, true);
      walkers.push(w);
    }
  }

  function notifyGreet(px: number, pz: number, radius = 14) {
    for (const w of walkers) {
      if (!w.rig.root.visible) continue;
      if (Math.hypot(w.x - px, w.z - pz) <= radius) {
        w.waveTimer = 2.4;
        w.waveTargetX = px;
        w.waveTargetZ = pz;
      }
    }
  }

  function tick(dt: number, elapsed: number, px: number, pz: number, visible: boolean, raining = false) {
    group.visible = visible;
    if (!visible) return;
    if (!built) build(px, pz);
    dt = Math.min(dt, 0.1);
    const speedBoost = raining ? 1.24 : 1.0;

    for (const w of walkers) {
      if (w.waveTimer > 0) {
        w.waveTimer = Math.max(0, w.waveTimer - dt);
      }

      if (w.waveTimer <= 0) {
        let e = edges[w.e];
        w.s += w.v * speedBoost * dt;
        if (w.s > e.len) {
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
        const lat = (e.w + 2.3) * w.side;
        const x = p.x - p.uz * lat, z = p.z + p.ux * lat;
        const dist = Math.hypot(x - px, z - pz);
        if (dist > RADIUS + 32) {
          place(w, px, pz, false);
          w.rig.root.visible = false;
          continue;
        }
        // Gently pause/yield if about to walk directly into the player so walkers don't clip through!
        if (dist < 0.85) {
          w.s = Math.max(0, w.s - w.v * speedBoost * dt);
        } else {
          const target = Math.atan2(p.ux, p.uz);
          let dy = target - w.yaw;
          dy = Math.atan2(Math.sin(dy), Math.cos(dy));
          w.yaw += dy * Math.min(1, dt * 5);
          w.x = x;
          w.z = z;
        }
      } else {
        const target = Math.atan2(w.waveTargetX - w.x, w.waveTargetZ - w.z);
        let dy = target - w.yaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        w.yaw += dy * Math.min(1, dt * 7);
      }

      const dist = Math.hypot(w.x - px, w.z - pz);
      const seen = dist < RADIUS && w.rig.ready;
      w.rig.root.visible = seen;
      if (!seen) continue;

      // Cache ground height unless moved >= 0.35m (saves triangle scans!)
      if (Math.abs(w.x - w.lastGx) + Math.abs(w.z - w.lastGz) > 0.35) {
        w.groundY = groundAt(w.x, w.z);
        w.lastGx = w.x;
        w.lastGz = w.z;
      }
      w.rig.root.position.set(w.x, w.groundY, w.z);
      w.rig.root.rotation.y = w.yaw;

      // Smooth rain umbrella open/close animation
      const wantUmbrella = raining ? 1 : 0;
      if (Math.abs(w.umbrellaOpen - wantUmbrella) > 0.005) {
        w.umbrellaOpen = T.MathUtils.lerp(w.umbrellaOpen, wantUmbrella, Math.min(1, dt * 5.5));
      } else {
        w.umbrellaOpen = wantUmbrella;
      }
      w.umbrella.visible = w.umbrellaOpen > 0.04;
      if (w.umbrella.visible) {
        w.umbrella.scale.set(w.umbrellaOpen, 0.55 + 0.45 * w.umbrellaOpen, w.umbrellaOpen);
      }

      // Distance-throttled skeletal animation for smooth FPS
      w.animAccum += dt;
      const interval = dist < 30 ? 0 : dist < 60 ? 0.055 : 0.11;
      if (w.animAccum >= interval) {
        const pose = w.waveTimer > 0 ? 'wave' : 'walk';
        const spd = w.waveTimer > 0 ? 0 : w.v * speedBoost;
        animateTravelerRig(w.rig, pose, spd, w.animAccum, elapsed, 0);
        w.animAccum = 0;
      }
    }
  }

  function pushOut(x: number, z: number, r: number): { x: number; z: number } {
    let ox = x;
    let oz = z;
    const minD = r + 0.36;
    const minD2 = minD * minD;
    for (const w of walkers) {
      if (!w.rig.root.visible) continue;
      const dx = ox - w.x;
      const dz = oz - w.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD2 && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        const push = minD - d;
        ox += (dx / d) * push;
        oz += (dz / d) * push;
      } else if (d2 <= 1e-6) {
        ox += minD;
      }
    }
    return { x: ox, z: oz };
  }

  return {
    group,
    tick,
    notifyGreet,
    pushOut,
    dispose() {
      for (const w of walkers) disposeTravelerRig(w.rig);
      walkers.length = 0;
      canopyGeo.dispose();
      shaftGeo.dispose();
      handleMat.dispose();
      for (const m of canopyMats) m.dispose();
    },
  };
}
