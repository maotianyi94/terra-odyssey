import type { PerspectiveCamera, Scene, Vector3 } from 'three';
import { levels } from '../data/paris';
import type { CulturalHotspot } from '../types';

export function atRail(x: number, y: number, z: number) {
  return Math.abs(y - levels['1F']) < 1 && Math.abs(x) < 3.45 && z >= 96.4 && z <= 97.06;
}

// Legacy 2D-photo faceted crowd (`MonaCrowd`) permanently retired in favor of full-3D SSS-PBR visitors.
export function immersion(_p: Vector3) {
  return 0;
}

let waiting: CulturalHotspot | undefined;
export function queueHint(hs: CulturalHotspot): CulturalHotspot {
  if (waiting) return waiting;
  const hint = '向前走近护栏边，即可近距离鉴赏《蒙娜丽莎》真迹细节。';
  return (waiting = {
    ...hs,
    id: hs.id + '-queue',
    title: '蒙娜丽莎 · 走近护栏看画',
    summary: hint,
    narration: hint,
    bestTimeHint: '点击画作可开启超清微距鉴赏面板。',
    artwork: undefined,
  });
}

export class MonaAudience {
  update(_scene: Scene, _p: Vector3, _camera: PerspectiveCamera, _time: number, _economy = false) {
    // No-op: Room 711 visitors are now rendered natively by NpcCrowdManager's SSS-PBR 3D travelers.
  }
  dispose() {
    // No-op
  }
}
