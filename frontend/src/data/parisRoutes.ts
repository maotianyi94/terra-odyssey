import { stops, type StopId } from './paris';

export interface ParisCitywalkStop {
  stopId: StopId;
  title: string;
  x: number;
  z: number;
  heading: number;
  story: string;
}

export interface ParisCitywalkRoute {
  id: string;
  name: string;
  subtitle: string;
  recommendedTime: number;
  durationHint: string;
  stops: ParisCitywalkStop[];
}

function makeStop(stopId: StopId, title: string, story: string): ParisCitywalkStop {
  const s = stops[stopId];
  return { stopId, title, x: s.x, z: s.z, heading: s.heading, story };
}

export const PARIS_CITYWALK_ROUTES: ParisCitywalkRoute[] = [
  {
    id: 'seine-sunset',
    name: '塞纳河浪漫日落线',
    subtitle: '从卢浮宫金字塔沿左岸旧书摊、奥赛大钟一路走到埃菲尔铁塔',
    recommendedTime: 18.15,
    durationHint: '5 站 · 约 3.1 km',
    stops: [
      makeStop(
        'entrance',
        '卢浮宫玻璃金字塔',
        '拿破仑广场是巴黎历史轴线的起点，黄昏时分贝聿铭的玻璃立面把夕阳折射成温暖的金箔。'
      ),
      makeStop(
        'bridge',
        '卡鲁塞尔桥 · 塞纳旧书摊',
        '河畔墨绿色铁箱是列入非遗的塞纳旧书摊（Bouquinistes），数百年来收藏着古籍与巴黎版画。'
      ),
      makeStop(
        'orsay',
        '奥赛博物馆大钟',
        '由 1900 年世博会火车站改造的奥赛博物馆，馆内收藏着莫奈、梵高与雷诺阿最耀眼的印象派杰作。'
      ),
      makeStop(
        'grandpalais',
        '亚历山大三世桥 · 大皇宫',
        '镀金飞马柱与新艺术风格青铜灯座，被称为巴黎最华丽的桥梁，正对荣军院金顶与大皇宫玻璃穹顶。'
      ),
      makeStop(
        'eiffel',
        '埃菲尔铁塔 · 战神广场',
        '抵达铁娘子脚下！不妨乘观光电梯直上 282m 塔顶，俯瞰 360° 整座光之城入夜华灯。'
      ),
    ],
  },
  {
    id: 'royal-axis',
    name: '香榭丽舍—凯旋门轴线',
    subtitle: '穿越杜乐丽花园与协和方尖碑，沿法国梧桐大道直抵星形广场',
    recommendedTime: 17.25,
    durationHint: '5 站 · 约 3.5 km',
    stops: [
      makeStop(
        'entrance',
        '卢浮宫 · 卡鲁塞尔起点',
        '自卡鲁塞尔凯旋门向西望去，一条跨越 8 公里的皇家笔直视线直通凯旋门与拉德芳斯新凯旋门。'
      ),
      makeStop(
        'tuileries',
        '杜乐丽皇家花园',
        '勒诺特尔设计的法式对称园林，两排修剪齐整的栗树大道与八角水池是巴黎人午后小憩的客厅。'
      ),
      makeStop(
        'concorde',
        '协和广场 · 卢克索方尖碑',
        '拥有三千三百年历史的古埃及红花岗岩方尖碑矗立中央，两侧海神与河神青铜喷泉水雾翻涌。'
      ),
      makeStop(
        'champs',
        '香榭丽舍露天咖啡大道',
        '漫步「世界最美大道」，不妨在路边红白条纹雨棚下的藤椅按 F 落座，感受巴黎街头的松弛烟火气。'
      ),
      makeStop(
        'etoile',
        '星形广场 · 大凯旋门',
        '12 条奥斯曼林荫大道在此呈放射状汇聚，拱门下无名烈士墓的长明火自 1923 年起从未熄灭。'
      ),
    ],
  },
  {
    id: 'medieval-cite',
    name: '西岱岛中世纪溯源线',
    subtitle: '跨过巴黎最古老的新桥，步入哥特圣礼拜堂与巴黎圣母院广场',
    recommendedTime: 16.6,
    durationHint: '4 站 · 约 1.6 km',
    stops: [
      makeStop(
        'entrance',
        '卢浮宫东翼出发',
        '离开古典宫殿向东折向塞纳河，巴黎最古老的心脏——西岱岛就静卧在南北两道河湾之间。'
      ),
      makeStop(
        'bridge',
        '卡鲁塞尔河岸画摊',
        '沿塞纳河右岸前行，路过街头写生画家与墨绿旧书摊，远处已可见西岱岛船头般的绿荫尖角。'
      ),
      makeStop(
        'pontneuf',
        '新桥 · 亨利四世像',
        '虽名“新桥”，实为巴黎现存最古老的石拱桥（1607 年竣工），半圆形桥墩观景台可近赏水波。'
      ),
      makeStop(
        'notredame',
        '巴黎圣母院广场',
        '脚下即是法国公路里程原点（Point Zéro），抬头仰望 69 米双塔、飞扶壁与夜色下如宝石般发光的玫瑰花窗。'
      ),
    ],
  },
];
