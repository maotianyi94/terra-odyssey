import * as THREE from 'three';
import { paris, stops } from '../data/paris';
import { DISNEY_POS, ORIENTAL_PEARL_POS } from '../data/shanghai';
import type { PlayerVehicleMode } from './PlayerVehicles';

export interface RingCheckpoint {
  x: number;
  y: number;
  z: number;
  radius: number;
  label: string;
}

export interface RingChallengeCourse {
  id: string;
  destinationId: 'louvre' | 'shanghai';
  title: string;
  subtitle: string;
  recommendedVehicle: PlayerVehicleMode;
  color: string;
  startHeading: number;
  checkpoints: RingCheckpoint[];
}

export const RING_COURSES: RingChallengeCourse[] = [
  {
    id: 'paris-axis-drive',
    destinationId: 'louvre',
    title: '巴黎历史轴线兜风计时赛',
    subtitle: '敞篷车 / 单车 · 卢浮宫 → 协和广场 → 香榭丽舍 → 凯旋门',
    recommendedVehicle: 'car',
    color: '#f59e0b',
    startHeading: -Math.PI / 2,
    checkpoints: [
      { x: -305, y: 1.8, z: -12, radius: 10, label: '杜乐丽花园入口' },
      { x: -660, y: 1.8, z: -26, radius: 11, label: '杜乐丽中央喷泉' },
      { x: -1150, y: 1.8, z: -65, radius: 13, label: '协和广场方尖碑' },
      { x: -1780, y: 1.8, z: -130, radius: 13, label: '香榭丽舍林荫道' },
      { x: -2520, y: 1.8, z: -215, radius: 14, label: '香街星形冲刺段' },
      { x: paris.etoile[0] + 62, y: 1.8, z: paris.etoile[1] + 6, radius: 16, label: '凯旋门终点！' },
    ],
  },
  {
    id: 'paris-heli-tour',
    destinationId: 'louvre',
    title: '巴黎低空铁塔穿环飞行赛',
    subtitle: '观光直升机 · 穿行卢浮宫、协和、凯旋门、埃菲尔铁塔与圣母院',
    recommendedVehicle: 'heli',
    color: '#38bdf8',
    startHeading: -Math.PI / 2,
    checkpoints: [
      { x: -280, y: 42, z: -10, radius: 16, label: '卢浮宫金字塔上空' },
      { x: paris.concorde[0], y: 55, z: paris.concorde[1], radius: 18, label: '协和广场上空' },
      { x: paris.etoile[0], y: 78, z: paris.etoile[1], radius: 20, label: '凯旋门拱顶上空' },
      { x: paris.eiffel[0] + 55, y: 135, z: paris.eiffel[1] - 40, radius: 22, label: '埃菲尔铁塔 2F 环绕' },
      { x: stops.pontneuf.x, y: 48, z: stops.pontneuf.z, radius: 18, label: '塞纳河新桥低空' },
      { x: paris.notreDame[0] - 45, y: 62, z: paris.notreDame[1], radius: 20, label: '巴黎圣母院双塔终点！' },
    ],
  },
  {
    id: 'shanghai-bund-drive',
    destinationId: 'shanghai',
    title: '中山东一路外滩兜风计时赛',
    subtitle: '敞篷跑车 / 单车 · 万国建筑群 → 外滩钟楼 → 和平饭店 → 外白渡桥',
    recommendedVehicle: 'car',
    color: '#fb7185',
    startHeading: Math.PI,
    checkpoints: [
      { x: -232, y: 2.0, z: 185, radius: 11, label: '外滩南段 · 汇丰穹顶' },
      { x: -232, y: 2.0, z: 75, radius: 11, label: '海关大钟楼前大道' },
      { x: -232, y: 2.0, z: -25, radius: 11, label: '和平饭店林荫段' },
      { x: -226, y: 2.1, z: -118, radius: 11, label: '北外滩源弯道' },
      { x: -216, y: 2.5, z: -183, radius: 13, label: '百年外白渡桥终点！' },
    ],
  },
  {
    id: 'shanghai-heli-tour',
    destinationId: 'shanghai',
    title: '魔都天际线高空穿环赛',
    subtitle: '观光直升机 · 外滩 → 东方明珠 → 陆家嘴三件套 → 迪士尼城堡',
    recommendedVehicle: 'heli',
    color: '#c084fc',
    startHeading: Math.PI / 2,
    checkpoints: [
      { x: -205, y: 52, z: 20, radius: 18, label: '外滩万国建筑上空' },
      { x: 0, y: 72, z: -30, radius: 18, label: '黄浦江江心上空' },
      { x: ORIENTAL_PEARL_POS.x - 32, y: 165, z: ORIENTAL_PEARL_POS.z, radius: 22, label: '东方明珠高空球体' },
      { x: 520, y: 195, z: 45, radius: 24, label: '陆家嘴摩天楼群' },
      { x: 780, y: 110, z: 10, radius: 22, label: '川沙航道冲刺' },
      { x: DISNEY_POS.castleX, y: 72, z: DISNEY_POS.castleZ - 25, radius: 24, label: '奇幻童话城堡终点！' },
    ],
  },
];

export interface RingChallengeStatus {
  active: boolean;
  courseId: string;
  title: string;
  checkpointIndex: number;
  totalCheckpoints: number;
  nextLabel: string;
  distanceM: number;
  elapsedSec: number;
  bestSec: number | null;
}

const BEST_STORAGE_KEY = 'terra_ring_best_v1';

export function loadRingBestTimes(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(BEST_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function saveRingBestTime(courseId: string, sec: number): number {
  const map = loadRingBestTimes();
  const prev = map[courseId];
  const best = prev === undefined || sec < prev ? sec : prev;
  map[courseId] = Number(best.toFixed(2));
  try {
    window.localStorage.setItem(BEST_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
  return best;
}

/** Lightweight 2-mesh 3D checkpoint ring & light-pillar visualizer for timed challenges. */
export class RingChallengeManager {
  public readonly group = new THREE.Group();
  private activeRing: THREE.Mesh;
  private activeBeam: THREE.Mesh;
  private nextRing: THREE.Mesh;
  private activeMat: THREE.MeshBasicMaterial;
  private beamMat: THREE.MeshBasicMaterial;
  private nextMat: THREE.MeshBasicMaterial;

  private course: RingChallengeCourse | null = null;
  private index = 0;
  private elapsedSec = 0;
  private bestTimes: Record<string, number> = loadRingBestTimes();

  constructor() {
    this.group.name = 'ring-challenge-group';
    this.group.visible = false;

    this.activeMat = new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    this.activeRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.085, 10, 32), this.activeMat);
    this.group.add(this.activeRing);

    this.beamMat = new THREE.MeshBasicMaterial({
      color: '#fde68a',
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamGeo = new THREE.CylinderGeometry(0.42, 0.42, 42, 12, 1, true);
    beamGeo.translate(0, 21, 0);
    this.activeBeam = new THREE.Mesh(beamGeo, this.beamMat);
    this.group.add(this.activeBeam);

    this.nextMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
    });
    this.nextRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 24), this.nextMat);
    this.group.add(this.nextRing);
  }

  public start(course: RingChallengeCourse): void {
    this.course = course;
    this.index = 0;
    this.elapsedSec = 0;
    this.activeMat.color.set(course.color);
    this.beamMat.color.set(course.color);
    this.nextMat.color.set(course.color);
    this.group.visible = true;
    this.syncMeshes();
  }

  public stop(): void {
    this.course = null;
    this.group.visible = false;
  }

  public isActive(): boolean {
    return this.course !== null;
  }

  private syncMeshes(): void {
    if (!this.course) return;
    const cur = this.course.checkpoints[this.index];
    if (!cur) return;
    const visualR = Math.min(cur.radius * 0.55, 10);
    this.activeRing.position.set(cur.x, cur.y, cur.z);
    this.activeRing.scale.setScalar(visualR);
    this.activeBeam.position.set(cur.x, Math.max(0, cur.y - 20), cur.z);
    this.activeBeam.visible = cur.y < 10;

    const nxt = this.course.checkpoints[this.index + 1];
    if (nxt) {
      this.nextRing.visible = true;
      this.nextRing.position.set(nxt.x, nxt.y, nxt.z);
      this.nextRing.scale.setScalar(Math.min(nxt.radius * 0.45, 8));
      this.activeRing.lookAt(nxt.x, cur.y, nxt.z);
    } else {
      this.nextRing.visible = false;
    }
  }

  public update(
    dt: number,
    elapsed: number,
    px: number,
    py: number,
    pz: number
  ): {
    status: RingChallengeStatus | null;
    passedCheckpoint?: { index: number; total: number; label: string };
    finished?: { course: RingChallengeCourse; timeSec: number; bestSec: number; isNewBest: boolean };
  } {
    if (!this.course) return { status: null };
    this.elapsedSec += dt;

    const cur = this.course.checkpoints[this.index];
    if (!cur) return { status: null };

    // Subtle pulsing animation
    const pulse = 1 + Math.sin(elapsed * 5.2) * 0.05;
    const visualR = Math.min(cur.radius * 0.55, 10);
    this.activeRing.scale.setScalar(visualR * pulse);
    this.activeRing.rotation.z = elapsed * 0.9;
    this.beamMat.opacity = 0.16 + 0.08 * Math.sin(elapsed * 4.0);

    const horizD = Math.hypot(px - cur.x, pz - cur.z);
    const vertD = Math.abs(py + 1.1 - cur.y);
    const hit = cur.y < 10 ? horizD <= cur.radius : Math.hypot(horizD, vertD) <= cur.radius;

    let passedCheckpoint: { index: number; total: number; label: string } | undefined;
    let finished: { course: RingChallengeCourse; timeSec: number; bestSec: number; isNewBest: boolean } | undefined;

    if (hit) {
      passedCheckpoint = {
        index: this.index + 1,
        total: this.course.checkpoints.length,
        label: cur.label,
      };
      this.index += 1;
      if (this.index >= this.course.checkpoints.length) {
        const prevBest = this.bestTimes[this.course.id];
        const finalSec = Number(this.elapsedSec.toFixed(2));
        const bestSec = saveRingBestTime(this.course.id, finalSec);
        this.bestTimes[this.course.id] = bestSec;
        finished = {
          course: this.course,
          timeSec: finalSec,
          bestSec,
          isNewBest: prevBest === undefined || finalSec < prevBest,
        };
        this.stop();
        return { status: null, passedCheckpoint, finished };
      }
      this.syncMeshes();
    }

    const activeTarget = this.course.checkpoints[this.index];
    const distM = Math.round(
      Math.hypot(px - activeTarget.x, py - activeTarget.y, pz - activeTarget.z)
    );

    return {
      status: {
        active: true,
        courseId: this.course.id,
        title: this.course.title,
        checkpointIndex: this.index,
        totalCheckpoints: this.course.checkpoints.length,
        nextLabel: activeTarget.label,
        distanceM: distM,
        elapsedSec: this.elapsedSec,
        bestSec: this.bestTimes[this.course.id] ?? null,
      },
      passedCheckpoint,
    };
  }

  public dispose(): void {
    this.activeRing.geometry.dispose();
    this.activeBeam.geometry.dispose();
    this.nextRing.geometry.dispose();
    this.activeMat.dispose();
    this.beamMat.dispose();
    this.nextMat.dispose();
  }
}
