// Sculpture meshes face local +Z. The pedestal footprint is in world axes.
type Exhibit = {
  asset: string;
  title: string;
  caption: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  height: number;
  base: number;
  width: number;
  depth: number;
};
const east = Math.PI / 2;
export const sculptures = {
  great_sphinx_tanis: {
    asset: 'tanis',
    title: '塔尼斯大斯芬克斯',
    caption: '338 · Sphinx de Tanis · 复原',
    x: 213,
    y: -5,
    z: 1,
    yaw: -east,
    height: 1.83,
    base: 0.42,
    width: 5.08,
    depth: 1.82,
  },
  chevaux_de_marly: {
    asset: 'marly',
    title: '马利骏马',
    caption: '102 · Guillaume Coustou',
    x: -43,
    y: -5,
    z: -104,
    yaw: east,
    height: 3.4,
    base: 1.18,
    width: 2,
    depth: 3.35,
  },
  psyche_cupid_canova: {
    asset: 'psyche',
    title: '爱神之吻唤醒普赛克',
    caption: '403 · Antonio Canova',
    x: -40,
    y: 0,
    z: 68,
    yaw: 0,
    height: 1.55,
    base: 0.83,
    width: 1.86,
    depth: 1.21,
  },
  dying_slave_michelangelo: {
    asset: 'slave',
    title: '垂死的奴隶',
    caption: '403 · Michelangelo',
    x: -49,
    y: 0,
    z: 68,
    yaw: 0,
    height: 2.277,
    base: 0.64,
    width: 1.1,
    depth: 0.96,
  },
  venus_de_milo: {
    asset: 'milo',
    title: '米洛的维纳斯',
    caption: '345 · Aphrodite de Milo',
    x: 139,
    y: 0,
    z: 73,
    yaw: Math.PI,
    height: 2.04,
    base: 0.88,
    width: 1.24,
    depth: 1.24,
  },
  hammurabi: {
    asset: 'stele',
    title: '汉谟拉比法典',
    caption: '227 · Code de Hammurabi · 复原',
    x: 40,
    y: 0,
    z: -112,
    yaw: 0,
    height: 2.25,
    base: 0.29,
    width: 1.1,
    depth: 0.79,
  },
  winged_victory: {
    asset: 'samothrace',
    title: '萨莫色雷斯的胜利女神',
    caption: '703 · Victoire de Samothrace',
    x: 76,
    y: 8,
    z: 75,
    yaw: -east - .46,
    height: 3.28,
    base: 2.72,
    width: 5.12,
    depth: 4.08,
  },
  seated_scribe: {
    asset: 'scribe',
    title: '书吏坐像',
    caption: '635 · Le Scribe accroupi · 复原',
    x: 285,
    y: 8,
    z: -32,
    yaw: -east,
    height: 0.537,
    base: 1.16,
    width: 0.74,
    depth: 0.78,
  },
} satisfies Record<string, Exhibit>;
export type SculptureId = keyof typeof sculptures;
export function sculptureUrl(asset: string, far = false) {
  return './models/sculptures/louvre/' + asset + (far ? '.far.glb' : '.mo.glb');
}
