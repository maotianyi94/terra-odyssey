import { DestinationConfig } from '../types';

/**
 * 上海开放世界地理坐标系（以黄浦江西岸外滩陈毅广场亲水平台附近为原点）
 * +X 向东（横跨黄浦江 → 陆家嘴东方明珠 → 上海迪士尼度假区）
 * -X 向西（外滩万国建筑博览群 → 新天地石库门弄堂街区）
 * -Z 向北（外白渡桥方向）  +Z 向南（十六铺与世博滨江方向）
 */
export const SHANGHAI_ORIGIN = { lat: 31.2397, lng: 121.4902 };

export const SHANGHAI_WATER_Y = -1.35;

export const SHANGHAI_BOUNDS = {
  minX: -410,
  maxX: 940,
  minZ: -290,
  maxZ: 290,
} as const;

export const ORIENTAL_PEARL_POS = {
  x: 235,
  z: -15,
  podiumY: 1.8,
  skywalkY: 259.0,
  skywalkInnerR: 15.8,
  skywalkOuterR: 22.4,
} as const;

export const XINTIANDI_POS = {
  x: -268,
  z: 102,
} as const;

export const DISNEY_POS = {
  mickeyPlazaX: 568,
  mickeyPlazaZ: 0,
  carouselX: 638,
  carouselZ: 68,
  castleX: 735,
  castleZ: -45,
  castleFloorY: 1.5,
  tronX: 848,
  tronZ: 38,
  tronPlazaY: 2.2,
} as const;

export function shanghaiLocationAt(x: number, z: number): { lat: number; lng: number } {
  // 1 deg lat ≈ 111,132 m; 1 deg lng at 31.24°N ≈ 95,010 m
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
const SOUTH = 0;

export const SHANGHAI_STOPS: ShanghaiStop[] = [
  {
    id: 'bund',
    shortLabel: '黄浦江·外滩',
    label: '黄浦江畔 · 外滩亲水观景台',
    badge: '浦西江岸',
    x: -61,
    y: 1.6,
    z: 18,
    heading: EAST,
    detail: '凭栏远眺黄浦江游轮、东方明珠与陆家嘴天际线',
  },
  {
    id: 'waibaidu',
    shortLabel: '外白渡桥',
    label: '黄浦江 · 外白渡钢桁架桥',
    badge: '跨江大桥',
    x: -44,
    y: 1.8,
    z: -195,
    heading: EAST,
    detail: '百年铆接钢桁架桥，可步行或骑单车横跨黄浦江直达浦东',
  },
  {
    id: 'xintiandi',
    shortLabel: '新天地',
    label: '上海新天地 · 石库门弄堂与屋里厢',
    badge: '海派街区',
    x: -268,
    y: 0.06,
    z: 138,
    heading: NORTH,
    detail: '青红砖巴洛克门楣、法桐露天咖啡座与可步入的石库门天井客堂间',
  },
  {
    id: 'pearl_plaza',
    shortLabel: '东方明珠',
    label: '浦东陆家嘴 · 东方明珠滨江仰景台',
    badge: '浦东地标',
    x: 132,
    y: 0.4,
    z: -15,
    heading: EAST,
    detail: '仰望468米大小十一个球体与陆家嘴三件套，步入塔心可乘观光电梯',
  },
  {
    id: 'pearl_skywalk',
    shortLabel: '259m悬空廊',
    label: '东方明珠 · 259米全透明悬空观光廊',
    badge: '259m高空',
    x: 215.8,
    y: 259.0,
    z: -15,
    heading: WEST,
    detail: '脚踏360°全透明钢化玻璃云端栈道，高空俯瞰黄浦江两岸与外滩万国建筑',
  },
  {
    id: 'disney_castle',
    shortLabel: '迪士尼城堡',
    label: '上海迪士尼 · 奇想花园与奇幻童话城堡',
    badge: '童话奇境',
    x: 735,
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
    x: 792,
    y: 2.2,
    z: 38,
    heading: EAST,
    detail: '半透明波浪脉冲光带穹顶与高速飞驰的蓝橙霓虹光轮轨道',
  },
];

/**
 * 黄浦江“水晶公主号”双层观光游轮航线（在外白渡桥南侧 Z=-148 至十六铺 Z=+212 之间往返巡航）
 */
const BOAT_Z0 = -142;
const BOAT_Z1 = 208;
const BOAT_ROUTE_LEN = BOAT_Z1 - BOAT_Z0;
const BOAT_SPEED = 4.5;
const BOAT_DWELL = 18;

export function huangpuBoatTransform(time: number): {
  x: number;
  y: number;
  z: number;
  yaw: number;
} {
  const travel = BOAT_ROUTE_LEN / BOAT_SPEED;
  const period = 2 * (travel + BOAT_DWELL);
  const t = (((time + 22) % period) + period) % period;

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
  // Gentle S-curve drift along the 170m-wide Huangpu River channel (x ∈ [22, 42])
  const x = 32 + Math.sin((s / BOAT_ROUTE_LEN) * Math.PI) * 7.5;
  const dx = ((Math.PI * 7.5) / BOAT_ROUTE_LEN) * Math.cos((s / BOAT_ROUTE_LEN) * Math.PI);
  const dirX = southBound ? dx : -dx;
  const dirZ = southBound ? 1 : -1;
  // Boat local +u (+X) is bow forward; Three.js rotation.y maps local +X to (cos(yaw), 0, -sin(yaw))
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
  // Returns [x, y, z, heading] on whichever bank (Puxi Bund or Pudong Lujiazui) is closer
  const clampedZ = Math.max(-150, Math.min(180, z));
  if (x <= 33) {
    return [-60, 1.6, clampedZ, EAST];
  }
  return [128, 0.4, clampedZ, WEST];
}

export const shanghaiDestination: DestinationConfig = {
  id: 'shanghai',
  name: '上海 · 黄浦江畔与璀璨魔都',
  englishName: 'Shanghai · Huangpu River, Xintiandi, Oriental Pearl & Disneyland',
  country: '中国 · 上海',
  regionTag: '海派风华与摩天童话之城',
  lat: SHANGHAI_ORIGIN.lat,
  lng: SHANGHAI_ORIGIN.lng,
  timezoneOffset: 8,
  recommendedTime: 19.35,
  recommendedSeason: 'autumn',
  auroraCapable: false,
  waterLevel: SHANGHAI_WATER_Y,
  spawnPoint: [-61, 1.6, 18],
  spawnHeading: EAST,
  tagline:
    '漫步黄浦江外滩与外白渡桥、穿梭新天地石库门弄堂、乘电梯登顶东方明珠259米全透明悬空廊，再探访上海迪士尼奇幻童话城堡与创极速光轮',
  intro:
    '在一张无缝衔接的真实方位上海开放世界地图中，西岸是流光溢彩的外滩万国建筑博览群与新天地青红砖石库门里弄，江心有可登船上下漫步的黄浦江双层游轮与百年外白渡桥，东岸拔地而起468米东方明珠（支持乘电梯直达259米全透明玻璃悬空观光廊高空俯瞰全城）与陆家嘴摩天三件套，向东沿迎宾花海大道更可步入上海迪士尼奇幻童话城堡大厅、旋转木马与创极速光轮流光穹顶。',
  biomeType: 'shanghai_metropolis',
  accentHex: '#f43f5e',
  hotspots: [
    {
      id: 'shanghai-huangpu-bund',
      title: '黄浦江与外滩万国建筑博览群 (The Bund & Huangpu River)',
      era: '19世纪末–1930年代 · 远东华尔街与母亲河',
      category: '建筑奇迹',
      position: [-55.5, 1.6, 12],
      triggerRadius: 22,
      summary:
        '西岸矗立海关大楼大钟、和平饭店绿铜金字塔顶等新古典与装饰艺术巨构，江面双层游轮穿梭，对岸则是陆家嘴摩天奇迹。',
      narration:
        '你正站在上海的灵魂坐标——黄浦江外滩亲水平台。身后一字排开的花岗岩大厦浓缩了近百年世界建筑史：正中江海关大楼顶部的“亚洲第一大钟”每逢整点奏响钟声，北侧和平饭店深绿色的氧化铜金字塔屋顶曾接待过卓别林等无数名流；而眼前宽阔的黄浦江波光潋滟，将百年海派历史与对岸陆家嘴的未来天际线定格在同一幅画卷里。点击右上角「登黄浦江游轮」即可登船漫游江心！',
      bestTimeHint: '推荐时刻 19:20 华灯初上外滩金光与陆家嘴霓虹同框 / 可登黄浦江游轮',
      artwork: {
        id: 'art-shanghai-skyline',
        title: '黄浦江两岸 · 外滩百年古典立面与陆家嘴摩天天际线对景图谱',
        subtitle: '浦西历史轴线 × 浦东超高层建筑群的空间对话',
        artist: '上海城市建筑与滨水空间营造史',
        year: '1927（江海关大楼）– 2015（上海中心大厦）',
        medium: '苏州金山花岗岩古典柱廊 · 钢桁架拱桥 · 螺旋双层玻璃幕墙',
        canvasStyle: 'shanghai_skyline',
        description:
          '黄浦江在此形成一道优美的弧形江湾，约170米至400米的江面宽度恰好构成城市天际线的黄金观赏视距：西岸20–80米尺度的石材柱廊天际线温润厚重，东岸420–632米阶梯递进的超高层群峰直入云霄。',
        highlights: [
          '百年江海门户：外白渡桥采用铆接钢桁架结构，自1907年起横跨苏州河与黄浦江交汇口',
          '光影冷暖对仗：入夜后外滩采用2700K暖金洗墙投光，与浦东冷艳流彩的LED幕墙交相辉映',
          '立体水岸漫游：支持步行跨桥、骑行滨江或登乘双层玻璃游轮从江心360°仰望两岸',
        ],
      },
    },
    {
      id: 'shanghai-xintiandi',
      title: '上海新天地 · 石库门弄堂与“屋里厢”天井客堂间 (Xintiandi Shikumen)',
      era: '19世纪中叶–1920年代 · 中西合璧海派里弄建筑',
      category: '建筑奇迹',
      position: [-274, 0.1, 102],
      triggerRadius: 18,
      summary:
        '保留青砖红砖交错墙体、巴洛克雕花山花门楣与乌漆大门铜环，悬铃木浓荫下融合露天咖啡座，更可推门步入石库门天井客堂间。',
      narration:
        '欢迎走进最地道的上海城市肌理——新天地石库门弄堂。“石库门”意为“用花岗石条箍住乌漆厚木大门”，它巧妙融合了江南传统三合院天井格局与欧洲巴洛克三角形、半圆形雕花山花门头，成就了独一无二的海派建筑美学。试着从西侧敞开的乌漆铜环大门走进「屋里厢」石库门民居内部，看看采光天井、红木八仙桌与留声机；或者在法国梧桐串灯下的露天咖啡座坐下小憩。',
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
          '石库门曾占近代上海民居总数的六成以上，是海派文化真正的摇篮。新天地首创“整旧如旧、内部现代活化”的历史街区更新范式，让百年清水砖墙与当代公共生活共生。',
        highlights: [
          '门头密码：门楣半圆或三角山花上常雕有西洋莨苕叶与江南吉祥花卉，中西纹样浑然一体',
          '天井微气候：紧凑的石板天井既把阳光与雨水引入客堂间，又拔风散热适应江南梅雨盛夏',
          '清水砖艺：青砖沉静、红砖明快，白灰勾缝平整如线，历经百年风雨愈显温润质感',
        ],
      },
    },
    {
      id: 'shanghai-oriental-pearl',
      title: '东方明珠广播电视塔 · 塔下广场与大珠小珠落玉盘',
      era: '1994年落成 · 塔高468米 · 现代上海精神图腾',
      category: '建筑奇迹',
      position: [192, 1.8, -15],
      triggerRadius: 22,
      summary:
        '以白居易《琵琶行》“大珠小珠落玉盘”为设计意象，由三根直径9米擎天立柱、三根7米巨型斜撑与大小11个球体串联直指苍穹。',
      narration:
        '在你眼前拔地而起468米的正是上海最深入人心的地标——东方明珠塔。建筑师江欢成团队从唐代诗人白居易“大珠小珠落玉盘”的诗句中汲取灵感：三根直径7米的巨型斜撑像稳固的鼎足扎根大地，托起直径50米的下球体、螺旋上升的五个小球、直径45米的上球体与350米高的太空舱，背后更簇拥着金茂大厦、环球金融中心与632米上海中心大厦！直接走入塔心发光电梯圈或点击右上角「登259m悬空廊」，即可乘高速电梯直达云端！',
      bestTimeHint: '步入塔心发光电梯圈或点右上角「登259m悬空廊」一键升至259米高空玻璃栈道！',
    },
    {
      id: 'shanghai-pearl-skywalk',
      title: '东方明珠 · 259米全透明悬空观光廊 (259m Transparent Glass Skywalk)',
      era: '云端海拔 259 米 · 360° 环形全透明钢化玻璃栈道',
      category: '建筑奇迹',
      position: [216.5, 259.0, -9],
      triggerRadius: 28,
      summary:
        '嵌于东方明珠上球体底部的全球唯一360°全透明广播电视塔悬空观光廊，周长150米，低头即可透过玻璃俯瞰脚下259米深的黄浦江与陆家嘴车流。',
      narration:
        '欢迎来到离地259米的云端！脚下每一块扇形地板均由多层高强度夹胶钢化透明玻璃铺就——试着低头向下看，陆家嘴的环岛花园、黄浦江上缓缓驶过的游轮都变成了精致的微缩模型。沿着这条360°环形玻璃长廊漫步一圈：向西是外滩万国建筑与新天地红瓦里弄，向南紧邻螺旋上升的上海中心大厦，向东远眺还能望见上海迪士尼奇幻童话城堡的蔚蓝塔尖！',
      bestTimeHint: '推荐时刻 18:15 云端落日熔金 / 20:00 俯瞰魔都万家灯火与江面霓虹',
    },
    {
      id: 'shanghai-disney-castle',
      title: '上海迪士尼 · 奇幻童话城堡与夜间幻影烟花盛典 (Enchanted Storybook Castle)',
      era: '2016年启幕 · 塔高60米 · 全球最高最大迪士尼城堡',
      category: '皇家园林',
      position: [735, 1.5, -24],
      triggerRadius: 26,
      summary:
        '融合欧洲古典城堡与中式牡丹莲花金顶尖塔，前拥奇想花园与旋转的幻想曲旋转木马，可跨桥步入城堡皇家马赛克穹顶大厅，入夜绽放璀璨3D烟花。',
      narration:
        '欢迎来到全球最高、最大、也是最具互动性的迪士尼城堡——上海迪士尼奇幻童话城堡！细看最高处60米的主塔金顶，装饰着融合中国传统吉祥寓意的金色牡丹花与上海市花白玉兰纹样。你可以跨过护城河白玉石桥，穿过宏伟的鎏金拱门真正走进城堡中央的「迎宾阁皇家穹顶大厅」欣赏四季公主马赛克壁画与金色童话书；别忘了把时间拨到晚上19:30以后，整座城堡上空将绽放绚丽夺目的3D奇梦幻影烟花秀！',
      bestTimeHint: '将时间调至 20:00 观赏城堡上空3D幻影烟花盛典，或走进城堡拱门探索穹顶大厅！',
      artwork: {
        id: 'art-disney-castle',
        title: '奇幻童话城堡建筑美学与中式金色牡丹塔冠图谱',
        subtitle: '60米哥特文艺复兴层叠塔群 × 江南祥云牡丹鎏金顶饰',
        artist: '华特迪士尼幻想工程与上海工匠团队联合营造',
        year: '2016 年落成',
        medium: '暖粉巴伐利亚饰面石材 · 皇家钴蓝琉璃瓦锥顶 · 24K鎏金牡丹莲花宝顶 · 彩色镶嵌马赛克',
        canvasStyle: 'disney_castle',
        description:
          '不同于专属于单一公主的传统城堡，上海奇幻童话城堡汇聚了所有童话故事篇章。城堡正面与水面倒影构成对称奇观，内部十字拱顶迎宾大厅镶嵌数万片手工切割彩色玻璃马赛克。',
        highlights: [
          '中西合璧宝顶：主塔尖冠以盛放的金色中国牡丹与莲花托座，八角副塔点缀白玉兰浮雕',
          '水镜舞台设计：许愿星湖护城河如天然平面镜，将日落晚霞与夜间漫天烟花双倍映亮',
          '可步入皇家穹顶：穿过正门即可仰望金色星象肋架穹顶、水晶吊灯与中央金色童话宝典',
        ],
      },
    },
    {
      id: 'shanghai-disney-tron',
      title: '明日世界 · 创极速光轮脉冲穹顶 (TRON Lightcycle Power Run)',
      era: '未来主义参数化建筑 · 全球首发半透明流光天幕',
      category: '建筑奇迹',
      position: [824, 2.2, 38],
      triggerRadius: 24,
      summary:
        '巨型波浪状ETFE半透明双曲面穹顶如银色游龙腾跃，随电子节拍涌动电光青蓝与烈焰橙脉冲光带，光轮列车在穹顶下高速呼啸飞驰。',
      narration:
        '眼前这座极具未来科幻张力的流线型建筑就是上海迪士尼全球首发的王牌地标——明日世界「创极速光轮」！建筑师用数十道弯曲的白色钢结构肋拱撑起一片横跨近百米的半透明波浪天幕（The Upload Conduit）。每当暮色降临，整片天幕会化作《创：战纪》电子网络世界（The Grid）的呼吸灯带，青蓝色与炽橙色的光轮摩托沿着穹顶下方的大倾角悬空弯道电掣飞驰，科技感拉满！',
      bestTimeHint: '推荐时刻 19:45–22:00 欣赏半透明天幕电光蓝脉冲波纹与高速光轮流光同框',
    },
  ],
};
