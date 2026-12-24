import * as THREE from 'three';
import { paris } from '../data/paris';
import { DISNEY_POS, ORIENTAL_PEARL_POS } from '../data/shanghai';

/**
 * Synchronized Hourly / On-Demand Spectacle Shows (single pooled THREE.Points buffer — near-zero GPU cost):
 *  - Paris ('louvre'): Eiffel Tower iconic diamond strobe sparkle + Seine / Champ de Mars aerial fireworks!
 *  - Shanghai ('shanghai'): Disney Enchanted Castle + Huangpu River Bund aerial fireworks!
 *  - Other worlds: Sky celebration fireworks above landmark!
 */

const MAX_SPARKS = 540;
const FIREWORK_PALETTE = [
  new THREE.Color('#fde047'),
  new THREE.Color('#fb7185'),
  new THREE.Color('#38bdf8'),
  new THREE.Color('#c084fc'),
  new THREE.Color('#34d399'),
  new THREE.Color('#fb923c'),
];

interface Spark {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
  isEiffelStrobe: boolean;
}

function createGlowSprite(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,245,210,0.85)');
  grad.addColorStop(1, 'rgba(255,220,160,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class SpectacleShowManager {
  public readonly group = new THREE.Group();
  private points: THREE.Points;
  private geo: THREE.BufferGeometry;
  private mat: THREE.PointsMaterial;
  private positions = new Float32Array(MAX_SPARKS * 3);
  private colors = new Float32Array(MAX_SPARKS * 3);
  private sparks: Spark[] = [];
  private remainingSec = 0;
  private nextBurstIn = 0;
  private lastHourlyKey = -1;
  private showLabel = '';

  constructor() {
    this.group.name = 'spectacle-show-group';
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.mat = new THREE.PointsMaterial({
      size: 6.2,
      map: createGlowSprite(),
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.group.add(this.points);

    for (let i = 0; i < MAX_SPARKS; i++) {
      this.sparks.push({
        x: 0, y: -9999, z: 0,
        vx: 0, vy: 0, vz: 0,
        life: 0, maxLife: 1,
        r: 1, g: 1, b: 1,
        isEiffelStrobe: false,
      });
      this.positions[i * 3 + 1] = -9999;
    }
  }

  public trigger(destinationId: string, durationSec = 42): string {
    this.remainingSec = Math.max(this.remainingSec, durationSec);
    this.nextBurstIn = 0.05;
    this.points.visible = true;
    this.showLabel =
      destinationId === 'louvre'
        ? '埃菲尔铁塔钻石闪灯 & 塞纳河烟花秀'
        : destinationId === 'shanghai'
          ? '外滩黄浦江 & 迪士尼城堡烟花盛典'
          : '寰宇夜空烟花盛典';
    return this.showLabel;
  }

  public isActive(): boolean {
    return this.remainingSec > 0;
  }

  public getLabel(): string {
    return this.remainingSec > 0 ? this.showLabel : '';
  }

  private spawnFireworkBurst(cx: number, cy: number, cz: number, count = 48): void {
    const col = FIREWORK_PALETTE[Math.floor(Math.random() * FIREWORK_PALETTE.length)];
    const altCol = FIREWORK_PALETTE[Math.floor(Math.random() * FIREWORK_PALETTE.length)];
    let spawned = 0;
    for (let i = 0; i < MAX_SPARKS && spawned < count; i++) {
      const sp = this.sparks[i];
      if (sp.life > 0) continue;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 16 + Math.random() * 24;
      sp.x = cx;
      sp.y = cy;
      sp.z = cz;
      sp.vx = Math.sin(phi) * Math.cos(theta) * speed;
      sp.vy = Math.cos(phi) * speed + 6;
      sp.vz = Math.sin(phi) * Math.sin(theta) * speed;
      sp.maxLife = 1.6 + Math.random() * 1.1;
      sp.life = sp.maxLife;
      const useAlt = spawned % 3 === 0;
      sp.r = useAlt ? altCol.r : col.r;
      sp.g = useAlt ? altCol.g : col.g;
      sp.b = useAlt ? altCol.b : col.b;
      sp.isEiffelStrobe = false;
      spawned++;
    }
  }

  private spawnEiffelSparkles(count = 26): void {
    const [ex, ez] = paris.eiffel;
    let spawned = 0;
    for (let i = 0; i < MAX_SPARKS && spawned < count; i++) {
      const sp = this.sparks[i];
      if (sp.life > 0) continue;
      // Taper radius along the iconic 300m Eiffel Tower silhouette
      const h = 18 + Math.random() * 278;
      const frac = h / 300;
      const halfW = Math.max(2.5, 42 * Math.pow(1 - frac, 1.55));
      const a = Math.random() * Math.PI * 2;
      sp.x = ex + Math.cos(a) * halfW;
      sp.y = h;
      sp.z = ez + Math.sin(a) * halfW;
      sp.vx = 0;
      sp.vy = 0;
      sp.vz = 0;
      sp.maxLife = 0.22 + Math.random() * 0.25;
      sp.life = sp.maxLife;
      sp.r = 1.0;
      sp.g = 0.96;
      sp.b = 0.82;
      sp.isEiffelStrobe = true;
      spawned++;
    }
  }

  /**
   * Updates particles & checks synchronized hourly real-world top-of-hour trigger (minute 00..01).
   * Returns true on the exact frame a firework shell explodes (so audio engine can play a soft boom).
   */
  public update(
    dt: number,
    destinationId: string,
    playerX: number,
    playerZ: number
  ): { burstTriggered: boolean; autoStartedLabel: string | null } {
    let autoStartedLabel: string | null = null;
    // Synchronized real-world top-of-hour show across all clients in the world!
    const nowDate = new Date();
    const hourKey = nowDate.getUTCFullYear() * 100000 + nowDate.getUTCMonth() * 1000 + nowDate.getUTCDate() * 30 + nowDate.getUTCHours();
    if (nowDate.getUTCMinutes() === 0 && nowDate.getUTCSeconds() < 45 && this.lastHourlyKey !== hourKey) {
      this.lastHourlyKey = hourKey;
      autoStartedLabel = this.trigger(destinationId, 48);
    }

    if (this.remainingSec <= 0 && !this.points.visible) {
      return { burstTriggered: false, autoStartedLabel };
    }

    let burstTriggered = false;
    if (this.remainingSec > 0) {
      this.remainingSec = Math.max(0, this.remainingSec - dt);
      this.nextBurstIn -= dt;

      if (destinationId === 'louvre') {
        this.spawnEiffelSparkles(14);
      }

      if (this.nextBurstIn <= 0) {
        this.nextBurstIn = 0.75 + Math.random() * 0.85;
        burstTriggered = true;
        if (destinationId === 'louvre') {
          const [ex, ez] = paris.eiffel;
          // Alternate between Eiffel Tower Champ de Mars & near player's skyline view (Louvre/Seine)
          const nearPlayer = Math.hypot(playerX - ex, playerZ - ez) > 900 && Math.random() < 0.55;
          const bx = nearPlayer ? playerX + (Math.random() - 0.5) * 160 : ex + (Math.random() - 0.5) * 150;
          const bz = nearPlayer ? playerZ + (Math.random() - 0.5) * 160 : ez + (Math.random() - 0.5) * 150;
          this.spawnFireworkBurst(bx, 115 + Math.random() * 85, bz, 54);
        } else if (destinationId === 'shanghai') {
          // Burst both over Huangpu River/Oriental Pearl AND over Shanghai Disney Enchanted Castle!
          const atDisney =
            Math.hypot(playerX - DISNEY_POS.castleX, playerZ - DISNEY_POS.castleZ) < 420 ||
            Math.random() < 0.45;
          const cx = atDisney ? DISNEY_POS.castleX : (ORIENTAL_PEARL_POS.x + 20) * 0.5;
          const cz = atDisney ? DISNEY_POS.castleZ - 25 : ORIENTAL_PEARL_POS.z;
          this.spawnFireworkBurst(
            cx + (Math.random() - 0.5) * 130,
            105 + Math.random() * 85,
            cz + (Math.random() - 0.5) * 130,
            56
          );
        } else {
          this.spawnFireworkBurst(
            playerX + (Math.random() - 0.5) * 90,
            55 + Math.random() * 35,
            playerZ - 45 + (Math.random() - 0.5) * 60,
            48
          );
        }
      }
    }

    let alive = 0;
    for (let i = 0; i < MAX_SPARKS; i++) {
      const sp = this.sparks[i];
      if (sp.life <= 0) {
        this.positions[i * 3 + 1] = -9999;
        continue;
      }
      alive++;
      sp.life -= dt;
      if (!sp.isEiffelStrobe) {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.z += sp.vz * dt;
        sp.vy -= 11.5 * dt; // gravity arc
        sp.vx *= 1 - 0.85 * dt;
        sp.vz *= 1 - 0.85 * dt;
      }
      const fade = Math.max(0, sp.life / sp.maxLife);
      this.positions[i * 3] = sp.x;
      this.positions[i * 3 + 1] = sp.y;
      this.positions[i * 3 + 2] = sp.z;
      this.colors[i * 3] = sp.r * fade;
      this.colors[i * 3 + 1] = sp.g * fade;
      this.colors[i * 3 + 2] = sp.b * fade;
    }

    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
    this.points.visible = alive > 0 || this.remainingSec > 0;
    return { burstTriggered, autoStartedLabel };
  }

  public dispose(): void {
    this.geo.dispose();
    this.mat.map?.dispose();
    this.mat.dispose();
  }
}
