import { stops, type StopId } from './paris';

export interface ParisLandmarkStamp {
  id: string;
  name: string;
  french: string;
  desc: string;
  stopId: StopId;
  cx: number;
  cz: number;
  radius: number;
  checkHeight?: boolean;
}

export const PARIS_STAMPS: ParisLandmarkStamp[] = [
  {
    id: 'pyramid',
    name: '卢浮宫玻璃金字塔',
    french: 'Pyramide du Louvre',
    desc: '贝聿铭几何光影 · 历史轴线起点',
    stopId: 'entrance',
    cx: 0,
    cz: 0,
    radius: 58,
  },
  {
    id: 'tuileries',
    name: '杜乐丽花园',
    french: 'Jardin des Tuileries',
    desc: '法式几何花坛 · 皇家轴线水池',
    stopId: 'tuileries',
    cx: -680,
    cz: -35,
    radius: 120,
  },
  {
    id: 'concorde',
    name: '协和广场',
    french: 'Place de la Concorde',
    desc: '卢克索方尖碑 · 河海双喷泉',
    stopId: 'concorde',
    cx: -1186,
    cz: -87,
    radius: 105,
  },
  {
    id: 'grandpalais',
    name: '大皇宫 · 亚历山大三世桥',
    french: 'Grand Palais & Pont Alexandre III',
    desc: '青铜玻璃穹顶 · 眺望荣军院金顶',
    stopId: 'grandpalais',
    cx: -1720,
    cz: 155,
    radius: 155,
  },
  {
    id: 'orsay',
    name: '奥赛博物馆',
    french: "Musée d'Orsay",
    desc: '左岸火车站大钟 · 印象派殿堂',
    stopId: 'orsay',
    cx: -599,
    cz: 260,
    radius: 165,
  },
  {
    id: 'arc',
    name: '巴黎凯旋门',
    french: "Arc de Triomphe de l'Étoile",
    desc: '星形十二大道 · 无名烈士长明火',
    stopId: 'etoile',
    cx: -3302,
    cz: -282,
    radius: 125,
  },
  {
    id: 'eiffel',
    name: '埃菲尔铁塔',
    french: 'Tour Eiffel · 282m',
    desc: '战神广场钢铁蕾丝 · 乘梯登顶全景',
    stopId: 'eiffel',
    cx: -2735,
    cz: 1349,
    radius: 145,
    checkHeight: true,
  },
  {
    id: 'notredame',
    name: '巴黎圣母院',
    french: 'Cathédrale Notre-Dame',
    desc: '西岱岛哥特双塔 · 法国零公里原点',
    stopId: 'notredame',
    cx: 1210,
    cz: 468,
    radius: 170,
  },
];

const STORAGE_KEY = 'terra_paris_stamps_v1';

export function loadParisStamps(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function saveParisStamps(ids: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage quota
  }
}

export function getStampTarget(stamp: ParisLandmarkStamp) {
  return stops[stamp.stopId];
}
