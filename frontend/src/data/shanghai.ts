import { DestinationConfig } from '../types';

/**
 * 上海开放世界 1:1 真实视觉尺度地理坐标系
 * - 黄浦江外滩—陆家嘴段真实江宽 380m（X ∈ [-190, +190]）
 * - 浦西（X < -190）：外滩亲水花岗岩防洪长廊（X ∈ [-218, -190]）、中山东一路林荫大道（X ∈ [-246, -218]）、
 *   外滩 1–33 号万国建筑博览群连续街墙与苏州河口外白渡桥/上海大厦（X ∈ [-288, -246], Z ∈ [-285, +285]）、
 *   浦西二线摩天天际线（外滩中心金冠大厦等 X ∈ [-355, -298]）、新天地石库门街区（X ∈ [-475, -375]）
 * - 浦东（X > +190）：陆家嘴滨江大道（X ∈ [+190, +242]）、东方明珠（X=+365, Z=-92, 塔高468m）与国际会议中心双球、
 *   正大广场、震旦金屏大厦、花旗大厦、国金双子塔，以及金茂大厦(420.5m) / 环球金融中心(492m) / 上海中心大厦(632m) 真实南北方位群峰；
 *   东侧经迎宾大道衔接上海迪士尼度假区（X ∈ [+850, +1240]）。
 */
export const SHANGHAI_ORIGIN = { lat: 31.2397, lng: 121.4952 };

export const SHANGHAI_WATER_Y = -1.35;

export const SHANGHAI_RIVER = {
  westBankX: -190,
  eastBankX: 190,
} as const;

export const SHANGHAI_BOUNDS = {
  minX: -535,
  maxX: 1260,
  minZ: -370,
  maxZ: 350,
} as const;

export const ORIENTAL_PEARL_POS = {
  x: 385,
  z: -76,
  podiumY: 1.8,
  skywalkY: 259.0,
  skywalkInnerR: 15.2,
  skywalkOuterR: 21.8,
} as const;

export const XINTIANDI_POS = {
  x: -418,
  z: 102,
} as const;

export const DISNEY_POS = {
  mickeyPlazaX: 878,
  mickeyPlazaZ: 0,
  carouselX: 948,
  carouselZ: 68,
  castleX: 1045,
  castleZ: -45,
  castleFloorY: 1.5,
  tronX: 1158,
  tronZ: 38,
  tronPlazaY: 2.2,
} as const;

export function shanghaiLocationAt(x: number, z: number): { lat: number; lng: number } {
  return {
    lat: SHANGHAI_ORIGIN.lat - z / 111132,
    lng: SHANGHAI_ORIGIN.lng + x / 95010,
  };
}

export interface ShanghaiStop {
  id: string;
  shortLabel: string;
  label: string;
  badge: string;
  x: number;
  y: number;
  z: number;
  heading: number;
  detail: string;
}

const EAST = Math.PI / 2;
const WEST = -Math.PI / 2;
const NORTH = Math.PI;

export const SHANGHAI_STOPS: ShanghaiStop[] = [
  {
    id: 'bund',
    shortLabel: '外滩江景台',
    label: '黄浦江畔 · 外滩亲水观景长廊',
    badge: '浦西江岸',
    x: -198,
    y: 1.85,
    z: 6,
    heading: EAST,
    detail: '隔380米黄浦江全景远眺东方明珠、金茂、环球金融中心、上海中心与震旦花旗摩天群',
  },
  {
    id: 'bund_palaces',
    shortLabel: '万国建筑群',
    label: '中山东一路 · 外滩万国建筑博览群',
    badge: '百年外滩',
    x: -196,
    y: 1.85,
    z: 162,
    heading: -2.28,
    detail: '沿中山东一路斜向饱览汇丰银行罗马穹顶、江海关79米大钟楼、和平饭店绿铜金字塔顶与中国银行连续街墙',
  },
  {
    id: 'waibaidu',
    shortLabel: '外白渡桥',
    label: '苏州河口 · 外白渡桥与上海大厦',
    badge: '北外滩源',
    x: -216,
    y: 2.3,
    z: -183,
    heading: NORTH,
    detail: '站立百年铆接钢桁架外白渡桥，北望上海大厦红砖阶梯立面，东揽人民英雄纪念塔与陆家嘴',
  },
  {
    id: 'xintiandi',
    shortLabel: '新天地',
    label: '上海新天地 · 石库门弄堂与屋里厢',
    badge: '海派街区',
    x: -418,
    y: 0.06,
    z: 138,
    heading: NORTH,
    detail: '青红砖巴洛克门楣、法桐露天咖啡座与可步入的石库门天井客堂间',
  },
  {
    id: 'pearl_plaza',
    shortLabel: '陆家嘴滨江',
    label: '浦东陆家嘴 · 滨江大道回望外滩全景',
    badge: '浦东江岸',
    x: 204,
    y: 0.55,
    z: 52,
    heading: WEST,
    detail: '西望380米江对岸1.1公里金色外滩万国建筑长卷，转身即仰468米东方明珠与632米上海中心',
  },
  {
    id: 'pearl_skywalk',
    shortLabel: '259m悬空廊',
    label: '东方明珠 · 259米全透明悬空观光廊',
    badge: '259m高空',
    x: 366.8,
    y: 259.0,
    z: -76,
    heading: WEST,
    detail: '脚踏360°全透明钢化玻璃云端栈道，高空俯瞰380米黄浦江游轮船队与外滩历史街墙',
  },
  {
    id: 'disney_castle',
    shortLabel: '迪士尼城堡',
    label: '上海迪士尼 · 奇想花园与奇幻童话城堡',
    badge: '童话奇境',
    x: 1045,
    y: 0.2,
    z: 48,
    heading: NORTH,
    detail: '跨过护城河步入60米城堡皇家马赛克穹顶大厅，入夜上演3D璀璨烟花秀',
  },
  {
    id: 'disney_tron',
    shortLabel: '创极速光轮',
    label: '明日世界 · 创极速光轮流光穹顶',
    badge: '明日世界',
    x: 1102,
    y: 2.2,
    z: 38,
    heading: EAST,
    detail: '半透明波浪脉冲光带穹顶与高速飞驰的蓝橙霓虹光轮轨道',
  },
];

/**
 * 黄浦江主观光游轮航线（在 380m 宽江心 X ∈ [-45, +45], Z ∈ [-245, +245] 往返巡航）
 */
const BOAT_Z0 = -235;
const BOAT_Z1 = 235;
const BOAT_ROUTE_LEN = BOAT_Z1 - BOAT_Z0;
const BOAT_SPEED = 5.2;
const BOAT_DWELL = 18;

export function huangpuBoatTransform(time: number): {
  x: number;
  y: number;
  z: number;
  yaw: number;
} {
  const travel = BOAT_ROUTE_LEN / BOAT_SPEED;
  const period = 2 * (travel + BOAT_DWELL);
  const t = (((time + 32) % period) + period) % period;

  let s = 0;
  let southBound = true;
  let turn = 0;
  if (t < travel) {
    s = t * BOAT_SPEED;
    southBound = true;
  } else if (t < travel + BOAT_DWELL) {
    s = BOAT_ROUTE_LEN;
    southBound = true;
    turn = (t - travel) / BOAT_DWELL;
  } else if (t < 2 * travel + BOAT_DWELL) {
    s = BOAT_ROUTE_LEN - (t - travel - BOAT_DWELL) * BOAT_SPEED;
    southBound = false;
  } else {
    s = 0;
    southBound = false;
    turn = (t - 2 * travel - BOAT_DWELL) / BOAT_DWELL;
  }

  const z = BOAT_Z0 + s;
  const x = -18 + Math.sin((s / BOAT_ROUTE_LEN) * Math.PI) * 28;
  const dx = ((Math.PI * 28) / BOAT_ROUTE_LEN) * Math.cos((s / BOAT_ROUTE_LEN) * Math.PI);
  const dirX = southBound ? dx : -dx;
  const dirZ = southBound ? 1 : -1;
  let yaw = Math.atan2(-dirZ, dirX);
  yaw += Math.PI * (turn * turn * (3 - 2 * turn));

  return {
    x,
    y: SHANGHAI_WATER_Y + 0.12 + 0.045 * Math.sin(time * 1.45),
    z,
    yaw,
  };
}

export function huangpuLanding(x: number, z: number): [number, number, number, number] {
  const clampedZ = Math.max(-165, Math.min(220, z));
  if (x <= 0) {
    return [-198, 1.85, clampedZ, EAST];
  }
  return [204, 0.55, clampedZ, WEST];
}

export const shanghaiDestination: DestinationConfig = {
  id: 'shanghai',
  name: '上海 · 黄浦江畔与璀璨魔都',
  englishName: 'Shanghai · The Bund, Lujiazui, Xintiandi & Disneyland',
  country: '中国 · 上海',
  regionTag: '海派风华与摩天童话之城',
  lat: SHANGHAI_ORIGIN.lat,
  lng: SHANGHAI_ORIGIN.lng,
  timezoneOffset: 8,
  recommendedTime: 19.35,
  recommendedSeason: 'autumn',
  auroraCapable: false,
  waterLevel: SHANGHAI_WATER_Y,
  spawnPoint: [-198, 1.85, 6],
  spawnHeading: EAST,
  tagline:
    '饱览380米黄浦江两岸1.1公里外滩万国建筑长卷与陆家嘴真实天际线，穿梭新天地石库门，登顶东方明珠259米全透明悬空廊，畅游上海迪士尼',
  intro:
    '严格依据黄浦江380米真实江宽与两岸空间比例打造：浦西沿中山东一路完整铺展从苏州河外白渡桥、上海大厦、人民英雄纪念塔、中国银行、和平饭店南北楼、字林大楼、江海关大钟、汇丰银行罗马穹顶到有利大楼与气象信号塔的连续万国建筑群及外滩中心二线天际线；浦东按真实方位耸立东方明珠（支持乘电梯登259米全透明玻璃悬空廊）、国际会议中心双球、国金双子塔、正大广场、震旦金屏、花旗及金茂/环球/上海中心632米摩天群峰；西接新天地石库门，东连上海迪士尼城堡与创极速光轮。',
  biomeType: 'shanghai_metropolis',
  accentHex: '#f43f5e',
  hotspots: [
    {
      id: 'shanghai-huangpu-bund',
      title: '黄浦江与外滩万国建筑博览群 (The Bund 1–33 & Huangpu River)',
      era: '19世纪末–1930年代 · 1.1公里连续古典主义石材建筑长卷',
      category: '建筑奇迹',
      position: [-194, 1.85, -2],
      triggerRadius: 38,
      summary:
        '西岸肩并肩矗立外滩1至33号20余座新古典、巴洛克与装饰艺术巨构，隔380米宽黄浦江与东方明珠及陆家嘴632米摩天群峰遥相对话。',
      narration:
        '你正站在外滩亲水花岗岩观景长廊。转身向西望去，中山东一路沿线18座经典地标肩并肩绵延一公里：北起苏州河口的外白渡桥与红砖阶梯状上海大厦，向南依次是中国银行中式琉璃攒尖顶、和平饭店北楼氧化绿铜金字塔顶与南楼红砖双白穹顶、江海关大楼79米大钟楼、外滩最宏伟的原汇丰银行罗马万神庙穹顶、有利大楼巴洛克转角亭，直至南端外滩气象信号塔，背后更托起外滩中心璀璨的金色莲花皇冠；而向东隔着380米宽的黄浦江，东方明珠与上海中心、环球、金茂、震旦、花旗构成的陆家嘴金融半岛尽收眼底！',
      bestTimeHint: '推荐时刻 19:20 外滩2700K暖金洗墙灯与浦东全景天际线同框 / 可点「万国建筑群」近观石雕立面',
      artwork: {
        id: 'art-shanghai-skyline',
        title: '黄浦江两岸 · 外滩1–33号古典街墙与陆家嘴摩天群峰真实尺度图谱',
        subtitle: '380米真实江宽黄金视距 × 浦西连续石材柱廊 × 浦东阶梯天际线',
        artist: '上海近代建筑史与当代超高层城市设计',
        year: '1907（外白渡桥）– 2015（632m 上海中心大厦）',
        medium: '金山花岗岩古典柱廊 · 氧化铜穹顶与金字塔顶 · 螺旋双层玻璃幕墙',
        canvasStyle: 'shanghai_skyline',
        description:
          '外滩之所以被誉为世界级滨水空间典范，关键在于380米江宽与西岸30–80米连续石材街墙、东岸180–632米多层次摩天簇群形成了完美的天际线仰角比例。',
        highlights: [
          '浦西连续街墙：从上海大厦、中国银行、和平饭店、江海关、汇丰穹顶到气象信号塔严密咬合',
          '浦东真实方位：北翼东方明珠与国际会议中心双球领衔，南翼金茂、环球与632m上海中心拾级而上',
          '水陆空三栖视点：外滩凭栏平视、黄浦江游轮江心环视、东方明珠259米透明玻璃廊云端俯视',
        ],
      },
    },
    {
      id: 'shanghai-xintiandi',
      title: '上海新天地 · 石库门弄堂与“屋里厢”天井客堂间 (Xintiandi Shikumen)',
      era: '19世纪中叶–1920年代 · 中西合璧海派里弄建筑',
      category: '建筑奇迹',
      position: [-424, 0.1, 102],
      triggerRadius: 22,
      summary:
        '保留青砖红砖交错墙体、巴洛克雕花山花门楣与乌漆大门铜环，悬铃木浓荫下融合露天咖啡座，更可推门步入石库门天井客堂间。',
      narration:
        '欢迎走进最地道的上海城市肌理——新天地石库门弄堂。“石库门”意为“用花岗石条箍住乌漆厚木大门”，巧妙融合江南传统三合院天井格局与欧洲巴洛克雕花山花门头。试着从西侧敞开的乌漆铜环大门走进「屋里厢」石库门民居内部，看看采光天井、红木八仙桌与留声机。',
      bestTimeHint: '切换至「秋季」看金黄法桐落叶铺满青砖弄堂，或入夜欣赏石库门暖黄串灯',
      artwork: {
        id: 'art-shikumen-heritage',
        title: '海派石库门里弄建筑构造与巴洛克山花门头解剖图谱',
        subtitle: '江南天井院落与西洋古典雕花门楣的跨文化融合',
        artist: '近代上海海派营造匠师与城市更新设计',
        year: '1870年代 – 2001年（新天地保护性活化）',
        medium: '清水青砖与红砖腰线 · 宁波石门框 · 巴洛克卷草山花浮雕 · 乌漆实木铜环门',
        canvasStyle: 'shikumen_heritage',
        description:
          '石库门曾占近代上海民居总数的六成以上，是海派文化真正的摇篮。新天地首创“整旧如旧、内部现代活化”的历史街区更新范式。',
        highlights: [
          '门头密码：门楣半圆或三角山花雕有西洋莨苕叶与江南花卉，中西纹样浑然一体',
          '天井微气候：石板天井既引入天光雨水，又拔风散热适应江南气候',
          '清水砖艺：青砖沉静、红砖明快，白灰勾缝平整如线',
        ],
      },
    },
    {
      id: 'shanghai-oriental-pearl',
      title: '陆家嘴金融城与东方明珠广播电视塔 (Lujiazui & Oriental Pearl 468m)',
      era: '1994–2015年 · 468米东方明珠与632米陆家嘴超高层簇群',
      category: '建筑奇迹',
      position: [212, 0.55, -50],
      triggerRadius: 32,
      summary:
        '前临国际会议中心双地球仪玻璃球与正大广场、震旦金屏、花旗大厦，中耸468米东方明珠与国金双子塔，后立金茂、环球与632米上海中心。',
      narration:
        '你已抵达浦东陆家嘴滨江大道！向西回望，380米黄浦江对岸一字排开长达1.1公里的外滩万国建筑金色长卷与外滩中心皇冠；转身向东仰望，纤秀挺拔的468米东方明珠以“大珠小珠落玉盘”串联11颗球体，江畔簇拥着上海国际会议中心两颗巨大的玻璃地球仪、震旦大厦金色巨幕与花旗大厦，东南侧金茂大厦88层银灰八角宝塔、环球金融中心492米风洞天桥与632米螺旋上升的上海中心大厦共同勾勒出中国第一摩天天际线！',
      bestTimeHint: '步入东方明珠塔心发光电梯圈或点右上角「登259m悬空廊」一键升至259米云端玻璃廊！',
    },
    {
      id: 'shanghai-pearl-skywalk',
      title: '东方明珠 · 259米全透明悬空观光廊 (259m Transparent Glass Skywalk)',
      era: '云端海拔 259 米 · 360° 环形全透明钢化玻璃栈道',
      category: '建筑奇迹',
      position: [368.0, 259.0, -70],
      triggerRadius: 28,
      summary:
        '嵌于东方明珠上球体底部的360°全透明悬空观光廊，低头即可透过玻璃俯瞰380米黄浦江游轮船队、1.1公里外滩建筑群与陆家嘴群峰。',
      narration:
        '欢迎来到离地259米的云端全透明悬空观光廊！透过脚下钢化夹胶玻璃向下俯瞰：脚下是国际会议中心双球与陆家嘴环岛花园，西侧380米宽的黄浦江上双层游轮与货轮犁开银色航迹，江对岸从上海大厦、外白渡桥、和平饭店、海关大钟、汇丰罗马穹顶一直延伸到气象信号塔的整条外滩建筑带清晰可辨！',
      bestTimeHint: '推荐时刻 18:15 云端落日熔金 / 19:40 俯瞰外滩金色长廊与陆家嘴璀璨灯海',
    },
    {
      id: 'shanghai-disney-castle',
      title: '上海迪士尼 · 奇幻童话城堡与夜间幻影烟花盛典 (Enchanted Storybook Castle)',
      era: '2016年启幕 · 塔高60米 · 全球最高最大迪士尼城堡',
      category: '皇家园林',
      position: [1045, 1.5, -24],
      triggerRadius: 28,
      summary:
        '融合欧洲古典城堡与中式牡丹莲花金顶尖塔，前拥奇想花园与幻想曲旋转木马，可跨桥步入城堡皇家穹顶大厅，入夜绽放3D烟花。',
      narration:
        '欢迎来到全球最高最大的上海迪士尼奇幻童话城堡！60米主塔金顶装饰着中国金色牡丹与白玉兰纹样。跨过护城河白玉石桥即可走进城堡中央「迎宾阁皇家穹顶大厅」；入夜后城堡上空更将绽放绚丽的3D奇梦幻影烟花秀！',
      bestTimeHint: '调至 20:00 观赏城堡上空3D幻影烟花盛典，或走进城堡拱门探索穹顶大厅！',
      artwork: {
        id: 'art-disney-castle',
        title: '奇幻童话城堡建筑美学与中式金色牡丹塔冠图谱',
        subtitle: '60米哥特文艺复兴层叠塔群 × 江南祥云牡丹鎏金顶饰',
        artist: '华特迪士尼幻想工程与上海工匠团队联合营造',
        year: '2016 年落成',
        medium: '暖粉巴伐利亚饰面石材 · 皇家钴蓝琉璃瓦锥顶 · 24K鎏金牡丹宝顶',
        canvasStyle: 'disney_castle',
        description:
          '上海奇幻童话城堡汇聚了所有童话故事篇章，正面与许愿星湖护城河倒影构成对称奇观。',
        highlights: [
          '中西合璧宝顶：主塔尖冠以盛放的金色中国牡丹与莲花托座',
          '水镜舞台设计：许愿星湖护城河将晚霞与漫天烟花双倍映亮',
          '可步入皇家穹顶：穿过正门即可仰望马赛克壁画、水晶吊灯与金色童话宝典',
        ],
      },
    },
    {
      id: 'shanghai-disney-tron',
      title: '明日世界 · 创极速光轮脉冲穹顶 (TRON Lightcycle Power Run)',
      era: '未来主义参数化建筑 · 半透明流光天幕',
      category: '建筑奇迹',
      position: [1132, 2.2, 38],
      triggerRadius: 26,
      summary:
        '巨型波浪状ETFE半透明双曲面穹顶随节拍涌动电光蓝脉冲光带，光轮列车在穹顶下大倾角悬空弯道高速飞驰。',
      narration:
        '眼前这座极具未来科幻张力的流线型建筑正是上海迪士尼全球首发的明日世界「创极速光轮」！数十道白色钢结构肋拱撑起横跨近百米的半透明波浪天幕，青蓝色与炽橙色光轮摩托沿着穹顶下方悬空弯道电掣飞驰！',
      bestTimeHint: '推荐时刻 19:45–22:00 欣赏半透明天幕电光蓝脉冲波纹与高速光轮流光同框',
    },
  ],
};
