import { paris, stops, type StopId } from './paris';
import { DISNEY_POS, ORIENTAL_PEARL_POS } from './shanghai';

export interface PhotoChallenge {
  id: string;
  destinationId?: 'louvre' | 'shanghai';
  title: string;
  badge: string;
  desc: string;
  hint: string;
  stopId?: StopId;
  coords?: [number, number, number];
  recommendedTime: number;
  check: (ctx: PhotoChallengeContext) => boolean;
}

export interface PhotoChallengeContext {
  destinationId: string;
  x: number;
  y: number;
  z: number;
  timeOfDay: number;
  aboardBoat: boolean;
  seated: boolean;
  vehicleMode?: 'none' | 'bike' | 'car' | 'heli';
  spectacleActive?: boolean;
}

const STORAGE_KEY = 'terra_photo_challenges_v1';

const isHourBetween = (t: number, start: number, end: number) => {
  const h = ((t % 24) + 24) % 24;
  return start <= end ? h >= start && h <= end : h >= start || h <= end;
};

export const PHOTO_CHALLENGES: PhotoChallenge[] = [
  {
    id: 'eiffel-sunset',
    title: '铁塔落日余晖',
    badge: '黄金时刻',
    desc: '17:00–20:30 在埃菲尔铁塔、战神广场或亚历山大三世桥拍摄金色日落',
    hint: '前往埃菲尔铁塔或亚历山大三世桥，并将时刻调至 18:15 左右',
    stopId: 'eiffel',
    recommendedTime: 18.2,
    check: (c) =>
      c.destinationId === 'louvre' &&
      isHourBetween(c.timeOfDay, 17, 20.5) &&
      (Math.hypot(c.x - paris.eiffel[0], c.z - paris.eiffel[1]) < 420 ||
        Math.hypot(c.x - paris.grandPalais[0], c.z - paris.grandPalais[1]) < 300),
  },
  {
    id: 'eiffel-summit',
    title: '云端俯瞰光之城',
    badge: '高空航拍',
    desc: '登上埃菲尔铁塔 1F / 2F 或 282m 塔顶俯拍 360° 巴黎全景',
    hint: '点击「登埃菲尔铁塔」乘梯上 1F / 2F / 282m 塔顶取景',
    stopId: 'eiffel',
    recommendedTime: 17.5,
    check: (c) => c.destinationId === 'louvre' && c.y > 45,
  },
  {
    id: 'louvre-night',
    title: '夜幕玻璃金字塔',
    badge: '华灯初上',
    desc: '19:30–05:30 在拿破仑广场拍下内部暖光点亮的玻璃金字塔',
    hint: '回到拿破仑广场并将时间调至 21:00 夜晚模式',
    stopId: 'entrance',
    recommendedTime: 21.0,
    check: (c) =>
      c.destinationId === 'louvre' &&
      isHourBetween(c.timeOfDay, 19.5, 5.5) &&
      Math.hypot(c.x, c.z) < 120,
  },
  {
    id: 'arc-axis',
    title: '香街凯旋门长明火',
    badge: '历史轴线',
    desc: '在凯旋门星形广场或香榭丽舍大道拍摄凯旋门全景',
    hint: '前往巴黎凯旋门或香榭丽舍大道任意位置拍摄',
    stopId: 'etoile',
    recommendedTime: 17.6,
    check: (c) =>
      c.destinationId === 'louvre' &&
      (Math.hypot(c.x - paris.etoile[0], c.z - paris.etoile[1]) < 320 ||
        Math.hypot(c.x - stops.champs.x, c.z - stops.champs.z) < 260),
  },
  {
    id: 'notredame-rose',
    title: '圣母院哥特玫瑰窗',
    badge: '西岱印记',
    desc: '在巴黎圣母院广场或新桥附近拍下双塔与彩绘玫瑰花窗',
    hint: '前往巴黎圣母院广场（黄昏或夜晚花窗会发出宝石般彩光）',
    stopId: 'notredame',
    recommendedTime: 19.8,
    check: (c) =>
      c.destinationId === 'louvre' &&
      (Math.hypot(c.x - paris.notreDame[0], c.z - paris.notreDame[1]) < 280 ||
        Math.hypot(c.x - paris.pontNeuf[0], c.z - paris.pontNeuf[1]) < 200),
  },
  {
    id: 'seine-cruise',
    title: '塞纳河游船视界',
    badge: '水上漫游',
    desc: '登上塞纳河双层游船（或沿河畔旧书摊）记录两岸风光',
    hint: '点击「登塞纳河游船」在甲板上或卡鲁塞尔桥岸边取景',
    stopId: 'bridge',
    recommendedTime: 18.0,
    check: (c) =>
      c.destinationId === 'louvre' &&
      (c.aboardBoat || Math.hypot(c.x - paris.bridge[0], c.z - paris.bridge[1]) < 150),
  },
  {
    id: 'cafe-paris',
    title: '巴黎露天咖啡慢时光',
    badge: '街头烟火',
    desc: '在巴黎任意露天咖啡座/长椅落座，或于香街/圣母院咖啡露台旁留念',
    hint: '走到红白雨棚露天咖啡座旁按 F 入座，或在其附近按下快门',
    stopId: 'champs',
    recommendedTime: 15.5,
    check: (c) =>
      c.destinationId === 'louvre' &&
      (c.seated ||
        Math.hypot(c.x - (-1965), c.z - (-140)) < 110 ||
        Math.hypot(c.x - 1155, c.z - 455) < 95 ||
        Math.hypot(c.x - (-210), c.z - 148) < 80),
  },
  {
    id: 'paris-moonlight',
    destinationId: 'louvre',
    title: '光之城月夜天际线',
    badge: '夜色巴黎',
    desc: '20:30–04:30 在巴黎户外拍摄月色、城市光晕与璀璨夜景',
    hint: '将时间调至 22:00 并在巴黎任意户外开阔处拍照',
    stopId: 'grandpalais',
    recommendedTime: 22.2,
    check: (c) => c.destinationId === 'louvre' && isHourBetween(c.timeOfDay, 20.5, 4.5),
  },
  {
    id: 'paris-heli-aerial',
    destinationId: 'louvre',
    title: '巴黎低空直升机航拍',
    badge: '低空飞行',
    desc: '驾驶巴黎观光直升机升空至 35m 以上，航拍历史轴线或塞纳河',
    hint: '点击「观光直升机」起飞升空并打开相机拍照',
    stopId: 'concorde',
    recommendedTime: 17.8,
    check: (c) => c.destinationId === 'louvre' && c.vehicleMode === 'heli' && c.y > 30,
  },
  {
    id: 'shanghai-bund-sunset',
    destinationId: 'shanghai',
    title: '外滩金色黄昏倒影',
    badge: '魔都黄金时',
    desc: '17:00–20:30 在上海外滩江景长椅或万国建筑群前拍下浦东日落',
    hint: '在上海外滩沿江步道或江景长椅入座，将时刻调至 18:15 拍照',
    coords: [-202, 1.85, 10],
    recommendedTime: 18.2,
    check: (c) =>
      c.destinationId === 'shanghai' &&
      isHourBetween(c.timeOfDay, 17, 20.5) &&
      c.x <= -180 &&
      c.x >= -300,
  },
  {
    id: 'shanghai-pearl-skywalk',
    destinationId: 'shanghai',
    title: '东方明珠 259m 云端悬廊',
    badge: '魔都之巅',
    desc: '登上东方明珠 259m 悬空玻璃观光廊或驾驶直升机飞抵 160m 以上航拍陆家嘴',
    hint: '点击「登259m悬空廊」或驾驶观光直升机升空至东方明珠高空拍照',
    coords: [ORIENTAL_PEARL_POS.x - 19, ORIENTAL_PEARL_POS.skywalkY, ORIENTAL_PEARL_POS.z],
    recommendedTime: 19.8,
    check: (c) => c.destinationId === 'shanghai' && c.y > 150,
  },
  {
    id: 'shanghai-huangpu-cruise',
    destinationId: 'shanghai',
    title: '黄浦江游轮两岸霓虹',
    badge: '浦江夜游',
    desc: '登上黄浦江双层观光游轮，在甲板或玻璃舱拍下浦西外滩与浦东摩天楼',
    hint: '在上海点击「登黄浦江游轮」并拍照留念',
    coords: [0, 0, 0],
    recommendedTime: 20.5,
    check: (c) => c.destinationId === 'shanghai' && c.aboardBoat,
  },
  {
    id: 'shanghai-disney-castle',
    destinationId: 'shanghai',
    title: '奇幻童话城堡烟花夜',
    badge: '星梦奇缘',
    desc: '前往上海迪士尼奇幻童话城堡广场（触发烟花秀或夜景拍摄更佳）',
    hint: '前往上海迪士尼城堡前广场，可点击「烟花秀」后按下快门',
    coords: [DISNEY_POS.castleX, 1.5, DISNEY_POS.castleZ + 32],
    recommendedTime: 21.0,
    check: (c) =>
      c.destinationId === 'shanghai' &&
      Math.hypot(c.x - DISNEY_POS.castleX, c.z - DISNEY_POS.castleZ) < 220,
  },
];

export function matchPhotoChallenges(ctx: PhotoChallengeContext): PhotoChallenge[] {
  return PHOTO_CHALLENGES.filter((ch) => ch.check(ctx));
}

export function loadCompletedChallenges(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = new Set(PHOTO_CHALLENGES.map((c) => c.id));
    return Array.from(new Set(parsed.filter((id): id is string => typeof id === 'string' && valid.has(id))));
  } catch {
    return [];
  }
}

export function saveCompletedChallenges(ids: string[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage quota
  }
}
