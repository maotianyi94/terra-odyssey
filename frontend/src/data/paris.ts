// Local tangent plane at the pyramid. +X follows the palace axis (20.5° south of east).
// Angular orientation only, never scale or interpolate distance between landmarks.
export const origin = { lat: 48.86101, lng: 2.33585 };
export const axis = (20.5 * Math.PI) / 180;
const c = Math.cos(axis),
  s = Math.sin(axis);
export function metres(lat: number, lng: number): [number, number] {
  const east = (lng - origin.lng) * 73375,
    south = (origin.lat - lat) * 111207;
  return [east * c + south * s, south * c - east * s];
}
export function locationAt(x: number, z: number) {
  return { lat: origin.lat - (x * s + z * c) / 111207, lng: origin.lng + (x * c - z * s) / 73375 };
}
export const westBoundary = -3650;
export function westTrafficShare(x: number) {
  return Math.max(0, Math.min(1, .5 + (westBoundary - x) / 500));
}
export const parisWest = -4695;
export function inParis(x:number,z:number) {
  return x>=parisWest && x<=395 && z>=-520 && z<=(x < -3610 ? 754 : 1500);
}
export const paris = {
  carrousel: metres(48.86173, 2.33291),
  concorde: metres(48.86548, 2.32113),
  etoile: metres(48.87378, 2.29504),
  eiffel: metres(48.85826, 2.2945),
  bridge: metres(48.8594, 2.332945),
};
export const levels = { B2: -10, B1: -5, '0F': 0, '1F': 8, '2F': 19 };
export type Floor = keyof typeof levels;
export function floorAt(y: number): Floor {
  return y < -7.5 ? 'B2' : y < -2.5 ? 'B1' : y < 4 ? '0F' : y < 13.5 ? '1F' : '2F';
}
export type Stop = {
  label: string;
  floor: Floor;
  x: number;
  z: number;
  heading: number;
  detail: string;
};
const east = Math.PI / 2,
  west = -east,
  north = Math.PI,
  south = 0;
function stop(label: string, floor: Floor, x: number, z: number, heading: number, detail: string): Stop {
  return { label, floor, x, z, heading, detail };
}
export const stops = {
  entrance: stop('拿破仑广场', '0F', -47, 0, east, '玻璃金字塔 · 主入口'),
  carrousel: stop(
    '卡鲁塞尔凯旋门',
    '0F',
    paris.carrousel[0] + 27,
    paris.carrousel[1],
    west,
    '卡鲁塞尔花园'
  ),
  tuileries: stop('杜乐丽花园', '0F', -768, -49, west, '中央步道'),
  concorde: stop('协和广场', '0F', paris.concorde[0] + 36, paris.concorde[1], west, '卢克索方尖碑'),
  champs: stop('香榭丽舍大道', '0F', -1966, -142, -2.04, '林荫大道 · 城市车流'),
  etoile: stop('巴黎凯旋门', '0F', paris.etoile[0] + 60, paris.etoile[1] + 5, west, '香榭丽舍大道西端'),
  maillot: stop('马约门 · T3b', '0F', -4219.4, -403.5, -2.73, '有轨电车 · Porte Maillot'),
  bridge: stop('卡鲁塞尔桥', '0F', paris.bridge[0], paris.bridge[1], west, '塞纳河 · 眺望左岸'),
  eiffel: stop('埃菲尔铁塔', '0F', paris.eiffel[0] + 155, paris.eiffel[1], west, '战神广场一带'),
  welcome: stop('拿破仑大厅', 'B2', 11, 0, west, '金字塔下 · 三馆分流'),
  marly: stop('102 马利中庭', 'B1', -32, -103, west, '黎塞留馆 · 马利骏马'),
  moat: stop('133 中世纪遗址', 'B1', 171, 0, east, '叙利馆 · 城堡石基'),
  sphinx: stop('338 斯芬克斯地室', 'B1', 208.45, -0.83, east - 0.29, '塔尼斯大斯芬克斯'),
  denon: stop('德农馆入口', 'B1', 0, 56, south, '沿阶梯上 0F'),
  sculptures: stop('403 雕塑廊', '0F', -40, 74, north, '米开朗基罗 · 卡诺瓦'),
  slave: stop('403 垂死的奴隶', '0F', -49, 73, north, '米开朗基罗 · 大理石'),
  tribune: stop('348 女像柱厅', '0F', 139, 34, north, '叙利馆 · 乐师看台'),
  augustus: stop('410 奥古斯都厅', '0F', 110, 96, south, '德农馆 · 罗马雕塑陈列示意'),
  venus: stop('345 维纳斯', '0F', 139, 67, south, '叙利馆 · 希腊雕塑'),
  code: stop('227 东方古物', '0F', 40, -105, north, '黎塞留馆 · 汉谟拉比法典'),
  victory: stop('703 达鲁阶梯', '1F', 69, 75, east, '萨莫色雷斯的胜利女神'),
  grande: stop('710 大画廊', '1F', 41, 132, south, '达·芬奇 · 岩间圣母'),
  mona: stop('711 国家厅', '1F', 0, 103.5, north, '蒙娜丽莎'),
  cana: stop('711 对面展墙', '1F', 0, 113, south, '迦拿的婚礼'),
  liberty: stop('700 红厅', '1F', -43, 75, north, '自由引导人民'),
  medusa: stop('700 法国绘画', '1F', -65, 75, south, '梅杜萨之筏'),
  ingres: stop('702 法国绘画', '1F', 39, 75, north, '大宫女 · 拿破仑加冕'),
  apollo: stop('705 阿波罗长廊', '1F', 106, 98, south, '彩绘拱顶 · 历史陈列复原'),
  scribe: stop('635 埃及文物', '1F', 282, -32, east, '书吏坐像'),
  dutch: stop('837 北欧绘画', '2F', -35, -74, north, '花边女工'),
};
export type StopId = keyof typeof stops;
// Outdoor destinations support direct travel. The walking graph covers museum rooms and the entrance.
export const outdoorStops = new Set<StopId>(['carrousel','tuileries','concorde','champs','etoile','maillot','bridge','eiffel']);
export const spawn: [number, number, number] = [stops.entrance.x, 0, stops.entrance.z];
