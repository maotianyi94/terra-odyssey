'use strict';

/**
 * 寰宇旅人 Terra Odyssey — 公网版随行人文艺术与天象导游引擎
 * - 若环境变量配置了 OPENAI_API_KEY（可选 OPENAI_BASE_URL / OPENAI_MODEL），自动调用大模型实时解答
 * - 未配置外部密钥时，内置策展级艺术史、古建筑与天体物理导览知识库无缝回复
 */

const FALLBACK_LORE = {
  louvre:
    '卢浮宫位于巴黎塞纳河右岸。贝聿铭设计的玻璃金字塔高21米、底宽35米，沿西门螺旋梯或扶梯下至地下二层拿破仑大厅，可分流前往南翼德农馆（镇馆三宝：《蒙娜丽莎》《萨莫色雷斯的胜利女神》《米洛的维纳斯》）、北翼黎塞留馆（马利中庭与《汉谟拉比法典》）及东翼叙利馆（1190年中世纪卢浮城堡护城河与《塔尼斯大斯芬克斯》）。馆内任意墙面油画与3D雕塑均可直接点击放大鉴赏；走出金字塔还可骑乘复古单车沿香榭丽舍大道直抵凯旋门，或登上塞纳河游船甲板赏景。',
  shanghai:
    '欢迎来到黄浦江畔的璀璨魔都上海！西岸是浓缩近百年建筑史的外滩万国建筑群（海关大钟与和平饭店绿铜金字塔顶）以及青红砖巴洛克门楣的新天地石库门弄堂（可推门步入“屋里厢”天井客堂间）；江面可登乘双层游轮或步行穿过百年外白渡钢桁架桥；东岸耸立468米东方明珠塔（可乘电梯直达259米全透明悬空玻璃观光廊俯瞰全城）与陆家嘴三件套；向东更可畅游上海迪士尼60米奇幻童话城堡皇家大厅、旋转木马、创极速光轮脉冲天幕与夜间城堡3D烟花秀！',
  versailles:
    '欢迎步入路易十四“太阳王”打造的凡尔赛宫。镜厅长廊全长73米，西侧17扇拱形落地窗正对皇家园林日落轴线，东侧镶嵌357面威尼斯水银镜拱门并悬挂24盏波希米亚水晶吊灯。你可以直接点击镜厅穹顶或两端沙龙名画放大细看，再走出露台沿勒诺特尔设计的几何水镜花坛漫步至阿波罗太阳战车喷泉与皇家大运河。',
  tromso:
    '这里是北纬69.6°的挪威特罗姆瑟极光峡湾。屹立在雪坡上的北极大教堂由11座纯白三角形混凝土棱柱层叠而成；头顶舞动的欧若拉极光源自太阳风高能电子沿极区磁力线坠入海拔100–300公里电离层：激发氧原子辐射557.7纳米翠绿主幕与630纳米绯红顶冠，氮分子则镶嵌紫罗兰底边。不妨在顶部切换“北极风雪”或走到篝火栈桥边静坐仰望。',
  santorini:
    '脚下是爱琴海圣托里尼岛伊亚（Oia）火山口悬崖。约公元前1600年的米诺斯火山爆发坍塌塑造了这弯壮丽的新月形海湾。岛民用火山灰浮石砂浆筑起冬暖夏凉的纯白洞穴拱屋（Yposkafa），配以钴蓝十字穹顶、青铜三钟楼与盛放的三角梅花架。将时间调至18:40日落时分，看夕阳坠入爱琴海拉出万顷玫瑰碎金最为动人。',
  fuji:
    '眼前是海拔3776米的富士山、新仓山五重塔与河口湖望岳茶亭。清晨破晓第一缕低角度朝阳照亮火山雪顶时，整座山体化为葛饰北斋《凯风快晴》笔下的“赤富士”奇观。你可以走进湖畔茶亭直接点击墙上的《赤富士》浮世绘挂轴4倍放大鉴赏，并在顶部天气切换“漫天樱吹雪”或“河口湖朝雾”。',
  giza:
    '你正置身埃及吉萨高原。胡夫大金字塔建于约公元前2560年，四条底边对齐正方位的天文误差不足0.05度。现在你可以从胡夫金字塔南侧的人字形巨石减压门直接步入火把大甬道，深入全部由阿斯旺玫瑰花岗岩巨石砌筑的国王墓室，点击法老石棺与星象祭坛检视古王国工程奥秘；入夜调至22:00开启星座连线，更能见证猎户座腰带三星与三座金字塔的天地呼应。',
};

async function askCulturalGuide({
  question,
  landmarkId,
  landmarkTitle,
  hotspotTitle,
  season,
  timeOfDay,
  lat,
  lng,
}) {
  const apiKey = (process.env.OPENAI_API_KEY || '').trim();
  const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const model = (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim();

  const hour = Math.floor(Number(timeOfDay || 12)) % 24;
  const minute = Math.floor((Number(timeOfDay || 12) % 1) * 60);
  const clock = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

  const prompt = [
    '你是《寰宇旅人 Terra Odyssey》开放世界中的随行人文艺术与天象导游，博学、温暖、有画面感。',
    `当前旅人所在地点：${landmarkTitle || landmarkId || '地球奇观'}（坐标 ${Number(lat || 0).toFixed(2)}°, ${Number(lng || 0).toFixed(2)}°）`,
    hotspotTitle ? `旅人眼前正在驻足观看的建筑/展品：${hotspotTitle}` : '',
    `当前世界时刻：${clock}，季节：${season || 'spring'}。`,
    '请用中文简洁生动地回答旅人的问题（控制在140~240字以内，既有真实严谨的历史/艺术/自然科学细节，又能引导旅人在当前3D世界里直接点击画作雕塑放大鉴赏、调时间看日出星空或走近建筑内部细看）。',
    `旅人的提问：${question}`,
  ]
    .filter(Boolean)
    .join('\n');

  if (!apiKey) {
    const base =
      FALLBACK_LORE[landmarkId] ||
      `此时你位于地球坐标 (${Number(lat || 0).toFixed(2)}°, ${Number(lng || 0).toFixed(2)}°)，当地时刻 ${clock}。可以走到水岸按坐下键静看日出破晓与海浪碎金，或把时间拨至深夜仰望银河与六千颗真实色温星辰。`;
    const prefix = hotspotTitle ? `关于眼前的「${hotspotTitle}」：` : '';
    return {
      source: 'curated',
      answer: `${prefix}${base}`,
    };
  }

  try {
    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        max_tokens: 512,
        temperature: 0.7,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    const data = await resp.json();
    const text = data?.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error('Empty completion');
    return { source: 'llm', answer: text };
  } catch (err) {
    return {
      source: 'curated',
      answer:
        FALLBACK_LORE[landmarkId] ||
        '眼前的天地正随着昼夜与四季缓缓呼吸。你可以试着拖动顶部时间轴到清晨06:00看朝阳跃出海平面，或直接点击身旁的艺术真迹与雕塑细看历史细节。',
    };
  }
}

module.exports = {
  askCulturalGuide,
};
