import { beyondWall } from './PalaceSight';
import * as THREE from 'three';
import { AvatarConfig, DestinationConfig, TravelerPose } from '../types';
import { faceShapes, tops } from './TravelerStyle';
import {
  disposeTravelerRig,
  TravelerRig,
  animateTravelerRig,
  buildTravelerRig,
  setRigChatBubble,
} from './AvatarBuilder';
import { BuiltWorldBiome } from './WorldArchitectures';

import type { makeAudience } from './MonaCrowd';
import { louvreRoutes } from './LouvreVisitors';
import {
  applyVrmShadingMode,
  getVrmProtoMode,
  syncVrmUrbanNightLight,
  type VrmProtoMode,
} from './VrmAvatarEngine';

export interface NpcWaypoint {
  x: number;
  z: number;
  y?: number;
  lookAt?: [number, number];
  pauseSec: number;
  pose?: TravelerPose;
}

interface NpcAgent {
  rig: TravelerRig;
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  cruiseSpeed: number;
  pose: TravelerPose;
  waypoints: NpcWaypoint[];
  wpIndex: number;
  waitTimer: number;
  greetTimer: number;
  greetingLine: string;
  partner?: NpcAgent;
  animationTime: number;
}

const NPC_PRESETS: Array<{
  bodyModel: 'female' | 'male';
  primaryColor: string;
  hatColor: string;
  accentColor: string;
  hairStyle: 'natural' | 'beret' | 'explorerHat';
  accessory: 'none' | 'camera' | 'backpack' | 'scarf';
  greeting: string;
}> = [
  {
    bodyModel: 'female',
    primaryColor: '#8c5e3c',
    hatColor: '#7f1d1d',
    accentColor: '#e9c46a',
    hairStyle: 'beret',
    accessory: 'camera',
    greeting: 'Bonjour！这里的光影太迷人了',
  },
  {
    bodyModel: 'male',
    primaryColor: '#2b3a4a',
    hatColor: '#334155',
    accentColor: '#38bdf8',
    hairStyle: 'natural',
    accessory: 'backpack',
    greeting: '你好旅人！一起慢慢逛吧',
  },
  {
    bodyModel: 'female',
    primaryColor: '#6b2737',
    hatColor: '#9e2a2b',
    accentColor: '#f4a261',
    hairStyle: 'natural',
    accessory: 'scarf',
    greeting: '馆里的藏品细节真的太震撼了！',
  },
  {
    bodyModel: 'male',
    primaryColor: '#4a5d4e',
    hatColor: '#5c4738',
    accentColor: '#e9c46a',
    hairStyle: 'explorerHat',
    accessory: 'camera',
    greeting: '刚才拍到一张绝美角度！',
  },
  {
    bodyModel: 'female',
    primaryColor: '#3b4d6b',
    hatColor: '#1e293b',
    accentColor: '#93c5fd',
    hairStyle: 'natural',
    accessory: 'none',
    greeting: '嗨！你也来这里旅行呀',
  },
  {
    bodyModel: 'male',
    primaryColor: '#5c4033',
    hatColor: '#475569',
    accentColor: '#fbbf24',
    hairStyle: 'natural',
    accessory: 'scarf',
    greeting: '站在这儿看风景心情都变好了',
  },
  {
    bodyModel: 'female',
    primaryColor: '#7c6a58',
    hatColor: '#8b2635',
    accentColor: '#fde68a',
    hairStyle: 'beret',
    accessory: 'backpack',
    greeting: '这边的建筑比例真是艺术品！',
  },
  {
    bodyModel: 'male',
    primaryColor: '#1f2937',
    hatColor: '#374151',
    accentColor: '#60a5fa',
    hairStyle: 'natural',
    accessory: 'camera',
    greeting: 'Hello！祝你旅途愉快',
  },
];

function buildBiomeRoutes(biome: DestinationConfig['biomeType']): NpcWaypoint[][] {
  if (biome === 'parisian_plaza') return louvreRoutes();

  if (biome === 'shanghai_metropolis') {
    return [
      // 1-3. 外滩亲水观景长廊与中山东一路漫步（远眺380米黄浦江与陆家嘴摩天群，仰望万国建筑）
      [
        { x: -196, z: -18, lookAt: [365, -92], pauseSec: 4.5, pose: 'photo' },
        { x: -197, z: 14, lookAt: [515, 22], pauseSec: 3.8, pose: 'idle' },
        { x: -196, z: 52, lookAt: [552, 128], pauseSec: 4.2, pose: 'photo' },
      ],
      [
        { x: -202, z: 68, lookAt: [-256, 82], pauseSec: 4.0, pose: 'photo' },
        { x: -195, z: 28, lookAt: [365, -92], pauseSec: 4.8, pose: 'photo' },
        { x: -201, z: -8, lookAt: [-256, -42], pauseSec: 3.6, pose: 'idle' },
      ],
      [
        { x: -221, z: 96, lookAt: [-258, 96], pauseSec: 4.4, pose: 'photo' },
        { x: -221, z: 64, lookAt: [-258, 64], pauseSec: 4.1, pose: 'idle' },
        { x: -221, z: -38, lookAt: [-258, -42], pauseSec: 4.3, pose: 'photo' },
      ],
      // 4-5. 上海新天地石库门弄堂与露天咖啡街区
      [
        { x: -416, z: 72, lookAt: [-401, 82], pauseSec: 4.0, pose: 'idle' },
        { x: -423, z: 102, lookAt: [-434, 102], pauseSec: 4.4, pose: 'photo' },
        { x: -415, z: 132, lookAt: [-418, 102], pauseSec: 3.8, pose: 'idle' },
      ],
      // 6. 浦东陆家嘴滨江大道（西望1.1公里金色外滩，东仰东方明珠）
      [
        { x: 202, z: -56, lookAt: [-256, 20], pauseSec: 4.5, pose: 'photo' },
        { x: 214, z: -82, lookAt: [365, -92], pauseSec: 4.6, pose: 'photo' },
        { x: 204, z: 12, lookAt: [-256, 68], pauseSec: 4.0, pose: 'idle' },
      ],
      // 7-8. 上海迪士尼奇想花园、奇幻童话城堡与创极速光轮
      [
        { x: 1036, z: 36, lookAt: [1045, -45], pauseSec: 4.8, pose: 'photo' },
        { x: 1054, z: 32, lookAt: [1045, -45], pauseSec: 4.2, pose: 'idle' },
        { x: 972, z: 42, lookAt: [948, 68], pauseSec: 3.8, pose: 'photo' },
      ],
      [
        { x: 1112, z: 32, lookAt: [1158, 38], pauseSec: 4.5, pose: 'photo' },
        { x: 1124, z: 46, lookAt: [1158, 38], pauseSec: 3.9, pose: 'idle' },
        { x: 1106, z: 26, lookAt: [1045, -45], pauseSec: 4.0, pose: 'idle' },
      ],
    ];
  }

  if (biome === 'royal_garden') {
    return [
      // Inside Hall of Mirrors
      [
        { x: -16, z: -15.5, lookAt: [-16, -23], pauseSec: 4.2, pose: 'idle' },
        { x: -4, z: -16.2, lookAt: [0, 20], pauseSec: 4.0, pose: 'photo' },
        { x: 14, z: -15.8, lookAt: [14, -23], pauseSec: 4.5, pose: 'idle' },
      ],
      [
        { x: 18, z: -17.0, lookAt: [18, -8.5], pauseSec: 3.8, pose: 'idle' },
        { x: 3, z: -14.8, lookAt: [0, -23], pauseSec: 4.5, pose: 'idle' },
        { x: -12, z: -16.5, lookAt: [-12, -8.5], pauseSec: 3.8, pose: 'photo' },
      ],
      // Garden Parterres & Fountains
      [
        { x: -5.2, z: 5, lookAt: [0, 10], pauseSec: 3.8, pose: 'photo' },
        { x: -5.5, z: 18, lookAt: [0, 32], pauseSec: 3.2, pose: 'idle' },
        { x: -7.2, z: 30, lookAt: [0, 32], pauseSec: 4.8, pose: 'photo' },
      ],
      [
        { x: 5.4, z: 28, lookAt: [0, 32], pauseSec: 4.5, pose: 'idle' },
        { x: 5.2, z: 14, lookAt: [0, 10], pauseSec: 3.5, pose: 'idle' },
        { x: 4.5, z: -2, lookAt: [0, -16], pauseSec: 4.0, pose: 'photo' },
      ],
      [
        { x: -19, z: 15, lookAt: [0, 10], pauseSec: 3.2, pose: 'idle' },
        { x: -8, z: 25, lookAt: [0, 32], pauseSec: 4.0, pose: 'idle' },
        { x: 8, z: 25, lookAt: [0, 32], pauseSec: 3.8, pose: 'photo' },
      ],
    ];
  }

  // Scenic Open-World Landmarks (Tromsø, Santorini, Fuji, Giza, Wilderness)
  return [
    [
      { x: -8, z: 12, lookAt: [0, 28], pauseSec: 4.5, pose: 'photo' },
      { x: -3, z: 18, lookAt: [0, 34], pauseSec: 4.2, pose: 'idle' },
      { x: 6, z: 15, lookAt: [-10, 4], pauseSec: 3.6, pose: 'idle' },
    ],
    [
      { x: 9, z: 10, lookAt: [0, -12], pauseSec: 4.0, pose: 'photo' },
      { x: 4, z: 20, lookAt: [0, 35], pauseSec: 4.8, pose: 'idle' },
      { x: -5, z: 16, lookAt: [12, 6], pauseSec: 3.5, pose: 'idle' },
    ],
    [
      { x: -12, z: 16, lookAt: [-14, 4], pauseSec: 4.2, pose: 'idle' },
      { x: -6, z: 8, lookAt: [0, -14], pauseSec: 3.8, pose: 'photo' },
      { x: 3, z: 11, lookAt: [0, 28], pauseSec: 3.6, pose: 'idle' },
    ],
    [
      { x: 11, z: 17, lookAt: [0, 32], pauseSec: 4.4, pose: 'idle' },
      { x: 14, z: 12, lookAt: [-12, -8], pauseSec: 3.9, pose: 'photo' },
      { x: 5, z: 9, lookAt: [0, 26], pauseSec: 3.4, pose: 'idle' },
    ],
    [
      { x: -2, z: 21, lookAt: [0, 38], pauseSec: 5.0, pose: 'idle' },
      { x: -9, z: 19, lookAt: [0, 35], pauseSec: 3.8, pose: 'photo' },
      { x: 2, z: 14, lookAt: [0, -10], pauseSec: 3.2, pose: 'idle' },
    ],
  ];
}

export class NpcCrowdManager {
  public group = new THREE.Group();
  private agents: NpcAgent[] = [];

  private routes: NpcWaypoint[][] = [];
  private museum = false;
  private nextCheck = 0;
  private centre = new THREE.Vector3(Infinity, 0, 0);
  private capacity = 12;
  private gatherings?: Awaited<ReturnType<typeof makeAudience>>;
  private loading = false;
  private generation = 0;
  private retry = 0;

  public rebuildForDestination(dest: DestinationConfig, biome: BuiltWorldBiome): void {
    this.clear();
    this.museum = dest.biomeType === 'parisian_plaza';
    this.routes = buildBiomeRoutes(dest.biomeType);
    this.capacity = this.museum
      ? typeof window !== 'undefined' && window.innerWidth < 820
        ? 9
        : 12
      : this.routes.length;
    this.centre.x = Infinity;
    this.nextCheck = 0;
    if (!this.museum) for (const route of this.routes) this.spawn(route, biome);
  }

  private spawn(route: NpcWaypoint[], biome: BuiltWorldBiome) {
    const idx = this.agents.length;
    const preset = NPC_PRESETS[idx % NPC_PRESETS.length];
    const portrait = (['lin', 'classic', 'chen', 'arya', 'lin', 'chen'] as const)[idx % 6];
    const npcFemale = (preset.bodyModel ?? 'female') !== 'male';
    const npcCuts = npcFemale ? (['original', 'lob', 'sleek'] as const) : (['original', 'crop'] as const);
    const config: AvatarConfig = {
      ...preset,
      nickname: '',
      title: '',
      portrait,
      faceShape: faceShapes[(idx * 3) % faceShapes.length],
      facialHair: idx % 3 === 0 ? 'full' : 'light',
      hairCut: npcCuts[Math.floor(idx / 2) % npcCuts.length],
      topStyle: tops[(idx + Math.floor(idx / 2)) % tops.length],
      skinColor: ['#f3cfb6', '#bb927c', '#deb597', '#916c59', '#f4dac9'][idx % 5],
      outfitStyle: 'parisian',
      hairColor: portrait !== 'classic' ? ['#231d1c', '#36221b', '#4a3a36'][idx % 3] : this.museum
        ? ['#533a29', '#38281c', '#dfbf93', '#603c26', '#a19893'][idx % 5]
        : '#2c221e',
    };
    if (this.museum) {
      config.primaryColor = [
        '#593936',
        '#26374b',
        '#84323f',
        '#3e4a41',
        '#baa68f',
        '#42383a',
        '#566671',
        '#293039',
        '#b2ac97',
        '#754044',
        '#364b4b',
        '#88725b',
      ][idx];
      if (idx >= 8) {
        config.accessory = 'none';
        config.hairStyle = 'natural';
      }
    }
    const rig = buildTravelerRig(config, false, true);
    rig.root.scale.setScalar(
      this.museum ? 0.93 + ((idx * 37) % 13) * 0.01 : 0.96 + ((idx * 37) % 9) * 0.01
    );
    this.group.add(rig.root);
    const agent: NpcAgent = {
      rig,
      x: 0,
      y: 0,
      z: 0,
      heading: 0,
      speed: 0,
      cruiseSpeed: this.museum ? 0.84 + (idx % 5) * 0.11 : 1.25 + (idx % 4) * 0.11,
      pose: 'idle',
      waypoints: route,
      wpIndex: 0,
      waitTimer: 0,
      greetTimer: 0,
      greetingLine: preset.greeting,
      animationTime: 0,
    };
    this.agents.push(agent);
    this.assign(agent, route, biome);
  }

  private assign(ag: NpcAgent, route: NpcWaypoint[], biome: BuiltWorldBiome) {
    const index = this.routes.indexOf(route);
    const start = index % route.length;
    const p = route[start],
      y = p.y ?? 0;
    const safe = biome.resolveMovement(p.x, p.z, p.x, p.z, 0.46, y);
    ag.x = safe.x;
    ag.z = safe.z;
    ag.y = biome.getGroundHeight(safe.x, safe.z, y);
    if (ag.partner) ag.partner.partner = undefined;
    ag.partner = undefined;
    ag.waypoints = route;
    ag.wpIndex = (start + 1) % route.length;
    if (!ag.rig.root.parent) this.group.add(ag.rig.root);
    ag.rig.root.visible = true;
    ag.speed = ag.greetTimer = ag.animationTime = 0;
    ag.pose = p.pose ?? 'idle';
    ag.waitTimer = index % 4 === 0 ? 0 : p.pauseSec * (0.36 + (index % 6) * 0.1);
    ag.heading = p.lookAt ? Math.atan2(p.lookAt[0] - ag.x, p.lookAt[1] - ag.z) : 0;
    if (!this.museum) {
      ag.heading = (index * 1.4) % (Math.PI * 2);
      ag.waitTimer = (index % 3) * 1.1;
      ag.pose = 'idle';
    }
    ag.rig.root.position.set(ag.x, ag.y, ag.z);
    ag.rig.root.rotation.y = ag.heading;
    ag.rig.root.visible = true;
    setRigChatBubble(ag.rig, null);
  }

  // Reuse a bounded pool across all wings. Retain visitors on their existing
  // paths as the player moves. A teleport or floor change repopulates immediately.
  private populate(player: THREE.Vector3, biome: BuiltWorldBiome, dt: number) {
    this.nextCheck -= dt;
    if (this.nextCheck > 0 && player.distanceToSquared(this.centre) < 9) return;
    this.centre.copy(player);
    this.nextCheck = 0.55;
    const occupied = new Set(this.agents.map((a) => a.waypoints));
    const candidates: { route: NpcWaypoint[]; score: number }[] = [];
    for (const route of this.routes) {
      if (Math.abs((route[0].y ?? 0) - player.y) > 3.3) continue;
      let d2 = Infinity;
      for (const p of route) d2 = Math.min(d2, (p.x - player.x) ** 2 + (p.z - player.z) ** 2);
      if (d2 < 42 * 42) candidates.push({ route, score: d2 - (occupied.has(route) ? 70 : 0) });
    }
    candidates.sort((a, b) => a.score - b.score);
    const wanted = new Set(candidates.slice(0, this.capacity).map((c) => c.route));
    const free: NpcAgent[] = [];
    for (const ag of this.agents) {
      if (!wanted.delete(ag.waypoints)) {
        ag.rig.root.visible = false;
        ag.rig.root.removeFromParent();
        free.push(ag);
      } else ag.rig.root.visible = true;
    }
    // One new skeleton at most per frame, even if both assets are cached.
    let created = false;
    for (const route of wanted) {
      const ag = free.pop();
      if (ag) this.assign(ag, route, biome);
      else if (!created) {
        this.spawn(route, biome);
        created = true;
      } else {
        this.nextCheck = 0;
        break;
      }
    }
    this.pairs();
  }

  public onPlayerWave(playerPos: THREE.Vector3): void {
    for (const ag of this.agents) {
      if (!ag.rig.root.visible || Math.abs(ag.y - playerPos.y) > 2.2) continue;
      const d = Math.hypot(ag.x - playerPos.x, ag.z - playerPos.z);
      if (d < 5.2) {
        ag.greetTimer = 3.6;
        ag.heading = Math.atan2(playerPos.x - ag.x, playerPos.z - ag.z);
        setRigChatBubble(ag.rig, ag.greetingLine);
      }
    }
  }

  // Match resting neighbours at the existing low-frequency population tick.
  private pairs() {
    for (const a of this.agents) a.partner = undefined;
    for (const a of this.agents) {
      if (!a.rig.root.visible || a.partner || a.waitTimer < 1.5 || a.greetTimer > 0) continue;
      let best = 3.2 ** 2;
      for (const b of this.agents) {
        if (
          a === b ||
          b.partner ||
          !b.rig.root.visible ||
          b.waitTimer < 1.5 ||
          b.greetTimer > 0 ||
          Math.abs(a.y - b.y) > 0.45
        )
          continue;
        const d = (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
        if (d > 0.9 && d < best) {
          best = d;
          a.partner = b;
        }
      }
      if (a.partner) a.partner.partner = a;
    }
  }

  public update(
    dt: number,
    elapsed: number,
    biome: BuiltWorldBiome,
    waterLevel: number,
    playerPos: THREE.Vector3,
    camera?: THREE.PerspectiveCamera,
    economy = false,
    nightUrban = 0
  ): void {
    if (this.museum) {
      this.populate(playerPos, biome, dt);
      const vrmActive = getVrmProtoMode() !== 'off';
      if (vrmActive) {
        if (this.gatherings) this.gatherings.group.visible = false;
      } else if (camera && this.gatherings) {
        this.gatherings.group.visible = true;
        this.gatherings.update(playerPos, camera, elapsed, economy);
      } else if (
        camera &&
        !this.loading &&
        elapsed >= this.retry &&
        (this.agents.some((a) => a.rig.ready) || playerPos.y < -0.5) &&
        playerPos.y < 2 &&
        Math.abs(playerPos.x) < 96 &&
        Math.abs(playerPos.z) < 65
      ) {
        const ticket = this.generation;
        this.loading = true;
        import('./MonaCrowd')
          .then((m) => m.makeAudience(true, true))
          .then((crowd) => {
            if (ticket !== this.generation) {
              crowd.dispose();
              return;
            }
            this.gatherings = crowd;
            this.group.add(crowd.group);
          })
          .catch(() => {
            if (ticket === this.generation) this.retry = elapsed + 15;
          })
          .finally(() => {
            if (ticket === this.generation) this.loading = false;
          });
      }
    }
    for (let i = 0; i < this.agents.length; i++) {
      const ag = this.agents[i];

      if (!ag.rig.root.visible) continue;
      const seat = ag.waypoints.length===1 && ag.waypoints[0].pose==='sit';
      if (seat) {
        ag.speed=0;
        ag.pose='sit';
        if(ag.greetTimer>0 && (ag.greetTimer-=dt)<=0) setRigChatBubble(ag.rig,null);
        const view=ag.waypoints[0].lookAt!;
        const glance = ag.partner && Math.sin(elapsed*.69+Math.round(ag.x/3))>.35;
        const aim = ag.greetTimer>0 ? Math.atan2(playerPos.x-ag.x,playerPos.z-ag.z) :
          Math.atan2(view[0]-ag.x,view[1]-ag.z)+(glance? Math.sign(ag.partner!.x-ag.x)*.28 : 0);
        const turn=aim-ag.heading;
        ag.heading+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*3);
      } else if (ag.greetTimer > 0) {
        ag.greetTimer -= dt;
        ag.speed = THREE.MathUtils.lerp(ag.speed, 0, Math.min(1, dt * 10));
        ag.pose = 'wave';
        if (ag.greetTimer <= 0) {
          setRigChatBubble(ag.rig, null);
          ag.pose = 'idle';
        }
      } else if (ag.waitTimer > 0) {
        ag.waitTimer -= dt;
        ag.speed = THREE.MathUtils.lerp(ag.speed, 0, Math.min(1, dt * 8));
        const curWp = ag.waypoints[(ag.wpIndex + ag.waypoints.length - 1) % ag.waypoints.length];
        const friend = ag.partner;
        const chatting =
          friend &&
          friend.rig.root.visible &&
          friend.greetTimer <= 0 &&
          friend.waitTimer > 0.55 &&
          ag.waitTimer > 0.55 &&
          Math.sin(elapsed * 1.07 + (friend.x + ag.x) * 0.45) > 0.12;
        if (this.museum) {
          const pause = ag.waitTimer / curWp.pauseSec;
          ag.pose = chatting
            ? Math.sin(elapsed * 2.4 + i) > 0
              ? 'wave'
              : 'idle'
            : curWp.pose === 'photo' && pause > 0.18 && pause < 0.71
              ? 'photo'
              : 'idle';
        }
        if (curWp.lookAt) {
          const desiredYaw = chatting
            ? Math.atan2(friend.x - ag.x, friend.z - ag.z)
            : Math.atan2(curWp.lookAt[0] - ag.x, curWp.lookAt[1] - ag.z);
          let diff = desiredYaw - ag.heading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          ag.heading += diff * Math.min(1, dt * 5);
        }
        if (ag.waitTimer <= 0) {
          ag.pose = 'walk';
        }
      } else {
        const target = ag.waypoints[ag.wpIndex];
        const dx = target.x - ag.x;
        const dz = target.z - ag.z;
        const dist = Math.hypot(dx, dz);

        // Polite personal-space pause/sidestep if local player stands right in front of passerby on same floor
        const sameFloorPlayer = Math.abs(playerPos.y - ag.y) < 2.2;
        const distToPlayer = sameFloorPlayer ? Math.hypot(playerPos.x - ag.x, playerPos.z - ag.z) : 999;

        if (dist < 0.55) {
          ag.waitTimer = target.pauseSec;
          ag.pose = target.pose || 'idle';
          ag.wpIndex = (ag.wpIndex + 1) % ag.waypoints.length;
        } else if (distToPlayer < (this.museum ? 0.56 : 1.05)) {
          ag.speed = THREE.MathUtils.lerp(ag.speed, 0, Math.min(1, dt * 9));
          ag.pose = 'idle';
        } else {
          let dirX = dx / dist;
          let dirZ = dz / dist;

          // Subtle soft avoidance from player & sibling NPCs on the same floor
          if (distToPlayer < 2.1 && distToPlayer > 0.01) {
            const awayX = (ag.x - playerPos.x) / distToPlayer;
            const awayZ = (ag.z - playerPos.z) / distToPlayer;
            const sidestep = this.museum
              ? Math.max(0, 1.7 - distToPlayer) * Math.max(0, -awayX * dirX - awayZ * dirZ)
              : 0;
            const turn = awayX * dirZ - awayZ * dirX > 0 ? 1 : -1;
            dirX += awayX * (0.55 + sidestep) + awayZ * turn * sidestep;
            dirZ += awayZ * (0.55 + sidestep) - awayX * turn * sidestep;
          }
          for (let j = 0; j < this.agents.length; j++) {
            if (i === j) continue;
            const other = this.agents[j];
            if (!other.rig.root.visible || Math.abs(ag.y - other.y) > 2.2) continue;
            const dNpc = Math.hypot(ag.x - other.x, ag.z - other.z);
            if (dNpc < 1.35 && dNpc > 0.01) {
              if(this.museum && dNpc<1.1 && (other.x-ag.x)*dirX+(other.z-ag.z)*dirZ>0){
                // Bias to one's right during a face-to-face pass to avoid a deadlock.
                const yieldBy = (1.1-dNpc)*1.34;
                const lateralX=-dirZ;
                dirZ+=dirX*yieldBy;
                dirX+=lateralX*yieldBy;
              }
              dirX += ((ag.x - other.x) / dNpc) * 0.5;
              dirZ += ((ag.z - other.z) / dNpc) * 0.5;
            }
          }

          const len = Math.hypot(dirX, dirZ) || 1;
          dirX /= len;
          dirZ /= len;

          ag.speed = THREE.MathUtils.lerp(ag.speed, ag.cruiseSpeed, Math.min(1, dt * 6));
          const step = ag.speed * dt;
          const resolved = biome.resolveMovement(
            ag.x,
            ag.z,
            ag.x + dirX * step,
            ag.z + dirZ * step,
            0.46,
            ag.y
          );
          const gy = biome.getGroundHeight(resolved.x, resolved.z, ag.y);
          const inWater = !this.museum && gy < waterLevel - 0.05 && resolved.z > 22;
          if (!inWater) {
            const moved = Math.hypot(resolved.x - ag.x, resolved.z - ag.z);
            ag.x = resolved.x;
            ag.z = resolved.z;
            ag.y = gy;
            // If blocked by corner, advance waypoint cleanly
            if (moved < step * 0.15 && ag.speed > 0.6) {
              ag.wpIndex = (ag.wpIndex + 1) % ag.waypoints.length;
            }
          } else {
            ag.wpIndex = (ag.wpIndex + 1) % ag.waypoints.length;
          }

          const desiredYaw = Math.atan2(dirX, dirZ);
          let diff = desiredYaw - ag.heading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          ag.heading += diff * Math.min(1, dt * 8);
          ag.pose = 'walk';
        }
      }

      ag.y = biome.getGroundHeight(ag.x, ag.z, ag.y);
      ag.rig.root.position.set(ag.x, ag.y, ag.z);
      ag.rig.root.rotation.y = ag.heading;
      const d2 = (ag.x - playerPos.x) ** 2 + (ag.z - playerPos.z) ** 2;
      const rig = ag.rig;
      if (this.museum && camera) {
        const dx = ag.x - camera.position.x,
          dz = ag.z - camera.position.z;
        const forward = -(dx * camera.matrixWorld.elements[8] + dz * camera.matrixWorld.elements[10]);
        const lateral = dx * camera.matrixWorld.elements[0] + dz * camera.matrixWorld.elements[2];
        const extent = forward / camera.projectionMatrix.elements[0] + 0.75;
        const visible =
          forward > 0 &&
          d2 > 0.42 &&
          Math.abs(lateral) < extent &&
          (forward > 2.6 || Math.abs(lateral) > 0.57) &&
          (Math.abs(ag.y - playerPos.y) > 0.5 ||
            !beyondWall(camera.position.x, ag.y, camera.position.z, ag.x, ag.z, 0.42));
        // Detach invisible skeletons so Three also skips matrix propagation to their bones.
        if (!visible) rig.root.removeFromParent();
        else if (!rig.root.parent) this.group.add(rig.root);
        if (rig.chatSprite) rig.chatSprite.visible = visible;
        if (rig.modelRoot) rig.modelRoot.visible = visible;
        rig.contactShadow.visible = visible && rig.ready;
        if (!visible) continue;
      }
      ag.animationTime += dt;
      if (!this.museum || d2 < 100 || ag.animationTime >= (d2 > 400 ? 0.1 : 0.05)) {
        if (rig.vrmState && rig.ready) {
          syncVrmUrbanNightLight(rig.vrmState, nightUrban);
        }
        animateTravelerRig(rig, ag.pose, ag.speed, ag.animationTime, elapsed, 0);
        ag.animationTime = 0;
      }
    }
  }

  public applyVrmShadingInPlace(mode: Exclude<VrmProtoMode, 'off'>): boolean {
    if (this.agents.length === 0) return false;
    let allVrm = true;
    for (const { rig } of this.agents) {
      if (rig.vrmState) {
        applyVrmShadingMode(rig.vrmState.vrm, mode, rig.vrmState.palette, true);
        rig.vrmState.nightUrbanMix = -1;
      } else {
        allVrm = false;
      }
    }
    return allVrm;
  }

  public clear(): void {
    this.generation++;
    this.loading = false;
    this.retry = 0;
    this.gatherings?.dispose();
    this.gatherings = undefined;
    for (const { rig } of this.agents) disposeTravelerRig(rig);
    this.routes = [];
    this.group.clear();
    this.agents = [];
  }
}
