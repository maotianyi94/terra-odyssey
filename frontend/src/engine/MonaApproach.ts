import { slowLink } from './RenderBudget';
import { MathUtils, type PerspectiveCamera, type Scene, type Vector3 } from 'three';
import { levels } from '../data/paris';
import type { CulturalHotspot } from '../types';
import type { makeAudience } from './MonaCrowd';
import { getVrmProtoMode } from './VrmAvatarEngine';

export function atRail(x: number, y: number, z: number) {
  return Math.abs(y - levels['1F']) < 1 && Math.abs(x) < 3.45 && z >= 96.4 && z <= 97.06;
}

// At the edge of the crowd, transition from the shoulder camera to eye level.
export function immersion(p: Vector3) {
  if (getVrmProtoMode() !== 'off') return 0;
  if (Math.abs(p.y - levels['1F']) > 1.6 || p.z < 96.35) return 0;
  return (
    (1 - MathUtils.smoothstep(Math.abs(p.x), 3.85, 5.15)) *
    (1 - MathUtils.smoothstep(p.z, 101.35, 103.4))
  );
}

let waiting: CulturalHotspot | undefined;
export function queueHint(hs: CulturalHotspot): CulturalHotspot {
  if (waiting) return waiting;
  const hint = '向前走，挤到第一排的护栏边，就能看清《蒙娜丽莎》。';
  return (waiting = {
    ...hs,
    id: hs.id + '-queue',
    title: '蒙娜丽莎 · 挤到前排看画',
    summary: hint,
    narration: hint,
    bestTimeHint: '人群会侧身让路。沿两侧也能离开。',
    artwork: undefined,
  });
}

export class MonaAudience {
  private crowd?: Awaited<ReturnType<typeof makeAudience>>;
  private loading = false;
  private disposed = false;
  private retryAt = 0;

  update(scene: Scene, p: Vector3, camera: PerspectiveCamera, time: number, economy = false) {
    if (getVrmProtoMode() !== 'off') {
      if (this.crowd) this.crowd.group.visible = false;
      return;
    }
    const near = Math.abs(p.y - levels['1F']) < 2 && p.z > 91 && p.z < 128 && Math.abs(p.x) < 15;
    if (this.crowd) {
      this.crowd.group.visible = near;
      if (near) this.crowd.update(p, camera, time);
    } else if (near && !this.loading && time >= this.retryAt) {
      this.loading = true;
      import('./MonaCrowd')
        .then((m) => m.makeAudience(slowLink(), false))
        .then((crowd) => {
          if (this.disposed) {
            crowd.dispose();
            return;
          }
          this.crowd = crowd;
          scene.add(crowd.group);
        })
        .catch((e) => {
          console.warn('711 audience', e);
          this.retryAt = time + 6;
        })
        .finally(() => {
          this.loading = false;
        });
    }
  }
  dispose() {
    this.disposed = true;
    this.crowd?.dispose();
  }
}
