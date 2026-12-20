import {louvre} from './louvreGuide';
import {shanghaiDestination} from './shanghai';
import { DestinationConfig, SeasonId } from '../types';

export const WORLD_DESTINATIONS: DestinationConfig[] = [
  louvre,
  shanghaiDestination,
  {
    id: 'versailles',
    name: '凡尔赛宫 · 镜厅与皇家园林',
    englishName: 'Château de Versailles',
    country: '法国 · 凡尔赛',
    regionTag: '巴洛克王权巅峰',
    lat: 48.8049,
    lng: 2.1204,
    timezoneOffset: 1,
    recommendedTime: 17.6,
    recommendedSeason: 'spring',
    auroraCapable: false,
    waterLevel: -1.3,
    spawnPoint: [0, 0, 13],
    spawnHeading: Math.PI,
    tagline: '步入凡尔赛宫殿内部穿越357面威尼斯古镜长廊，再沿水镜花坛直抵阿波罗喷泉与大运河落日',
    intro:
      '真实复刻凡尔赛主宫殿大理石庭院、室内镜厅长廊（Galerie des Glaces）与园林水景中轴线：你可以走上露台台阶穿过巴洛克法式拱门真正步入镜厅室内，在人字拼橡木地板与24盏水晶吊灯下欣赏17扇拱窗与17面威尼斯古镜拱门对仗的辉煌，再走出宫殿漫步至拉托娜喷泉、阿波罗太阳战车与大运河。',
    biomeType: 'royal_garden',
    accentHex: '#f4a261',
    hotspots: [
      {
        id: 'versailles-mirrors',
        title: '凡尔赛宫室内 · 镜厅长廊 (Galerie des Glaces)',
        era: '1678–1684年 · 孟萨尔与勒布伦杰作',
        category: '建筑奇迹',
        position: [0, 1.2, -16],
        triggerRadius: 7.5,
        summary: '长73米的皇家庆典长廊，17扇面向园林日落的拱窗与17扇由357块镜面组成的假拱门精确对仗，悬挂24盏波希米亚水晶吊灯。',
        narration:
          '欢迎步入凡尔赛宫最璀璨的心脏——镜厅。17世纪玻璃镜比黄金更昂贵，法国财政大臣柯尔贝尔秘密从威尼斯穆拉诺岛重金聘请制镜工匠，才造出这357面大镜。每当傍晚夕阳西沉，落日余晖穿过西侧17扇拱窗射入镜面，整座长廊如同燃烧的黄金宫殿。1871年德意志帝国在此宣告成立，1919年终结一战的《凡尔赛条约》亦在此签署。',
        bestTimeHint: '推荐时刻 17:45 镜厅落日燃金 / 点击「鉴赏穹顶」',
        artwork: {
          id: 'art-hall-mirrors',
          title: '镜厅穹顶天顶画与鎏金拱廊',
          subtitle: '《路易十四亲政，1661年》巴洛克天顶巨制',
          artist: '夏尔·勒布伦 (Charles Le Brun) · 宫廷首席画师',
          year: '1679–1684 年',
          medium: '灰泥鎏金浮雕 · 布面油画镶嵌穹顶 · 威尼斯水银镜',
          photoUrl: './artworks/hall_of_mirrors.jpg',
          canvasStyle: 'hall_of_mirrors',
          description:
            '勒布伦在73米长的桶形穹顶上绘制了30幅歌颂“太阳王”路易十四文治武功的巨幅油画，配以镀金青铜柱头——法国国徽百合花与高卢雄鸡图案组成的“法兰西柱式”。',
          highlights: [
            '光线剧场：西向拱窗精确对准大运河日落方位，让自然天光成为王权舞台灯光',
            '法兰西柱式：突破古罗马科林斯柱式传统，融入太阳神阿波罗面具与王室百合',
            '历史见证地：从路易十六与玛丽·安托瓦内特的婚礼舞会到1919年巴黎和会签约',
          ],
        },
      },
      {
        id: 'versailles-parterre',
        title: '拉托娜几何花坛与法兰西古典园林',
        era: '1662年 · 勒诺特尔园林美学',
        category: '皇家园林',
        position: [0, 0.5, 10],
        triggerRadius: 12,
        summary: '由景观大师安德烈·勒诺特尔设计，以精密对称的黄杨刺绣花坛、圆锥紫杉与白色大理石雕像展现理性秩序之美。',
        narration:
          '脚下展开的是欧洲古典主义园林的巅峰典范。园林设计师勒诺特尔用圆规与透视学取代了野生自然：修剪齐整的刺绣黄杨灌木（Parterre de Broderie）、洁白砾石甬道与青铜喷泉沿着东西中轴线层层递进，寓意人类理性与秩序对自然的驯服。春季鲜花盛放、秋季金叶满园、冬季白雪覆顶各有韵味。',
        bestTimeHint: '切换春/秋/冬季节，感受法式皇家园林的四季色彩',
      },
      {
        id: 'versailles-apollo',
        title: '阿波罗喷泉与皇家大运河观日台 (Bassin d’Apollon)',
        era: '1671年 · 镀金铅雕太阳战车',
        category: '皇家园林',
        position: [0, 0.4, 34],
        triggerRadius: 13,
        summary: '太阳神阿波罗驾驭四匹骏马破水而出，身后十字形皇家大运河一直延伸向天际线，可在此坐看水面日出与星空。',
        narration:
          '阿波罗是路易十四自诩的化身。雕塑家图比塑造了太阳神驾着四马战车从海面腾空升起、准备照耀大地的磅礴瞬间。喷泉前方就是全长1.67公里的皇家大运河——当年路易十四甚至在运河里组建了一支包括威尼斯贡多拉在内的微缩舰队。坐在这里的水岸石阶上看朝霞或晚霞铺满运河，仿佛穿越回17世纪的凡尔赛黄昏。',
        bestTimeHint: '推荐时刻 06:15 运河晨曦 / 18:10 太阳战车晚霞',
      },
    ],
  },
  {
    id: 'tromso',
    name: '特罗姆瑟 · 北极圈极光峡湾',
    englishName: 'Tromsø Aurora Fjord, Arctic Norway',
    country: '挪威 · 北极圈 (69.6°N)',
    regionTag: '极地天象奇观',
    lat: 69.6492,
    lng: 18.9553,
    timezoneOffset: 1,
    recommendedTime: 23.0,
    recommendedSeason: 'winter',
    auroraCapable: true,
    waterLevel: -0.9,
    spawnPoint: [2, 0.2, 12],
    spawnHeading: 0,
    tagline: '在北纬69°的雪山冰海与篝火木屋旁，仰望漫天舞动的翠绿紫红极光帷幕与璀璨银河',
    intro:
      '位于北极圈以北350公里的“北极之门”特罗姆瑟，温暖的北大西洋暖流使这里的峡湾终年不冻，锯齿状雪山直插深邃冰海。入夜后天幕垂下多层流动的欧若拉极光光帘，你可以坐在温暖的篝火栈桥边听海浪与柴火噼啪，看极光与繁星倒映在海面上。',
    biomeType: 'arctic_fjord',
    accentHex: '#2ec4b6',
    hotspots: [
      {
        id: 'tromso-campfire',
        title: '峡湾观海栈桥与极地篝火营地',
        era: '北纬 69°38′ · 极光椭圆带核心区',
        category: '自然天象',
        position: [0, 0.4, 24],
        triggerRadius: 12,
        summary: '紧邻挪威海冰峡湾的木质栈桥与篝火席，按 F 键坐下即可同时将雪山、浮冰海面、北斗七星与漫天极光尽收眼底。',
        narration:
          '特罗姆瑟恰好坐落在地磁极光椭圆带（Auroral Oval）正下方，是地球上极光出现频率最高却又因墨西哥湾暖流而体感温和的奇迹之地。试着走到栈桥尽头或篝火木凳旁坐下：当夜幕降临，翠绿与紫红色的极光帷幕会在雪峰之间翻卷起舞，连脚下的海浪都会被染成流动的翡翠色。',
        bestTimeHint: '推荐时刻 22:00–02:00 极夜星海 / 05:30 极地粉紫破晓',
      },
      {
        id: 'tromso-observatory',
        title: '北极光天体物理观测台',
        era: '1928年创立 · 空间物理先驱',
        category: '自然天象',
        position: [-16, 1.5, 4],
        triggerRadius: 11,
        summary: '揭秘太阳风等离子体与地球磁层碰撞的光谱密码：100km高空557.7nm氧原子翠绿光与250km高空630.0nm绯红光。',
        narration:
          '为什么极光会有不同的颜色与舞动形态？当太阳日冕抛射的高能电子沿着地球两极漏斗状磁力线高速坠入电离层：在海拔100至150公里撞击氧原子会辐射出人眼最敏感的557.7纳米翠绿光幕；在200公里以上稀薄高空激发氧原子则呈现神秘的绯红色顶冠；而在90公里底部撞击氮分子会镶嵌一圈紫罗兰与洋红蕾丝花边！',
        bestTimeHint: '点击「鉴赏图谱」查看极光光谱高空分层图解',
        artwork: {
          id: 'art-aurora-physics',
          title: '欧若拉极光光谱与磁层粒子图谱',
          subtitle: '海拔 90 km – 300 km 电离层原子跃迁发光剖面',
          artist: '特罗姆瑟地球物理观测研究所',
          year: '现代空间天体物理学',
          medium: '全天域光谱仪与磁层观测记录',
          canvasStyle: 'aurora_physics',
          description:
            '极光不是静止的云彩，而是地球磁场抵御太阳风暴时在高层大气写下的电磁交响诗。磁层亚暴发生时，磁尾重联释放的能量让光帘在数秒内横跨数百公里天际。',
          highlights: [
            '200–300 km 顶层：低密度原子氧跃迁释放 630.0 nm 深红极光冠冕',
            '100–180 km 主幕：高密度氧原子跃迁释放 557.7 nm 经典明亮翠绿光帘',
            '85–100 km 底缘：高能粒子穿透至电离氮分子层，激发出梦幻紫粉底边',
          ],
        },
      },
      {
        id: 'tromso-rorbu',
        title: '北欧红顶木屋 (Rorbu) 与萨米“狐狸之火”传说',
        era: '维京航海传统与原住民萨米神话',
        category: '远古文明',
        position: [15, 0.8, 6],
        triggerRadius: 11,
        summary: '涂抹铁红矿物漆抵御极地海风的传统挪威渔屋，流传着萨米人关于北极狐尾巴扫雪飞出极光星火的古老歌谣。',
        narration:
          '海湾旁温暖亮灯的红白木屋被称为 Rorbu，最早是12世纪挪威国王奥斯坦一世下令为冬季捕鳕鱼的渔民建造的避风港，赭红色颜料由铁矿石粉与鳕鱼肝油调配而成，在皑皑白雪中格外醒目。在北极原住民萨米人与芬兰语（Revontulet）中，极光意为“狐狸之火”——传说一只神奇的北极火狐在雪山奔跑，蓬松的尾巴扫过雪原，激起的千万点火花飞上夜空化作了极光。',
        bestTimeHint: '可打开相机切换「极夜滤镜」拍摄木屋、篝火与极光同框明信片',
      },
      {
        id: 'tromso-cathedral',
        title: '特罗姆瑟北极大教堂 (Ishavskatedralen)',
        era: '1965年 · 扬·英格·霍维格现代主义杰作',
        category: '建筑奇迹',
        position: [-2, 1.4, -7],
        triggerRadius: 11,
        summary: '由11座纯白三角形混凝土棱柱层叠而成的极地地标，形如峡湾浮冰与萨米帐篷，正面镶嵌巨幅彩绘玻璃幕墙。',
        narration:
          '矗立在峡湾雪坡上的北极大教堂落成于1965年，建筑师霍维格以11道逐级递进的纯白三角形铝板混凝土薄壳，同时呼应了北极冰川裂缝、维京船帆与原住民萨米人的传统尖顶帐篷（Lavvu）。每逢漫长的极夜降临，每道三角肋板之间的灯带与正面23米高的圣三一彩绘玻璃幕墙由内向外散发出冰蓝与琥珀交织的柔光，与头顶翻涌的欧若拉极光遥相呼应。',
        bestTimeHint: '推荐时刻 22:30 极夜教堂冰蓝玻璃幕墙与极光同框',
      },
    ],
  },
  {
    id: 'santorini',
    name: '圣托里尼 · 伊亚爱琴海悬崖',
    englishName: 'Oia Caldera, Santorini',
    country: '希腊 · 基克拉泽斯群岛',
    regionTag: '绝美看海日落圣地',
    lat: 36.4618,
    lng: 25.3753,
    timezoneOffset: 2,
    recommendedTime: 18.7,
    recommendedSeason: 'summer',
    auroraCapable: false,
    waterLevel: -1.2,
    spawnPoint: [0, 3.6, -6],
    spawnHeading: 0,
    tagline: '纯白洞穴阶梯与钴蓝穹顶悬挂在火山口碧海之上，看太阳坠入爱琴海拉出万顷碎金',
    intro:
      '三千六百年前米诺斯火山爆发坍塌形成的半月形破火山口海湾，造就了高耸入云的红黑火山岩悬崖与纯白层叠的伊亚小镇。拾级而下走到临海露台或风车观景台，迎着爱琴海清风看日出破晓或世界最美海面日落。',
    biomeType: 'aegean_cliff',
    accentHex: '#3a86ff',
    hotspots: [
      {
        id: 'santorini-domes',
        title: '阿纳斯塔西与阿吉奥斯三蓝顶教堂',
        era: '18–19世纪 · 基克拉泽斯建筑瑰宝',
        category: '建筑奇迹',
        position: [-8, 4.0, 2],
        triggerRadius: 12,
        summary: '用火山灰浮石砂浆（Aspa）砌筑的纯白拱顶与深海钴蓝十字圆顶，与脚下蔚蓝的爱琴海天水一色。',
        narration:
          '圣托里尼岛缺乏木材，聪明的航海家与工匠便利用岛上丰富的火山灰（Santorin Earth）混合石灰制成天然防水混凝土，无需木梁支撑就能拱起浑圆柔美的纯白屋顶。纯白灰泥能反射爱琴海盛夏强烈的阳光，而钴蓝穹顶最初源于渔民修补船只剩下的蓝色混白防虫海船漆，最终化作了希腊国旗与爱琴海的灵魂色彩。',
        bestTimeHint: '推荐时刻 18:40 蓝顶染上粉橘落日余晖',
      },
      {
        id: 'santorini-windmill',
        title: '伊亚悬崖白帆风车与火山口观海露台',
        era: '14世纪威尼斯统治时期传统风车',
        category: '建筑奇迹',
        position: [14, 3.6, 6],
        triggerRadius: 12,
        summary: '伫立在悬崖最西端的圆筒茅草顶风车，借爱琴海永恒的季风研磨大麦，是全岛视野最辽阔的看海看日出席位。',
        narration:
          '这座雪白圆筒、三角形帆翼迎风旋转的基克拉泽斯风车已有数百年历史，曾借助爱琴海夏季强劲的梅尔特米北风（Meltemi）为全岛海员磨制面粉。前方的悬崖露台直面整片破火山口海湾——传说柏拉图笔下失落的亚特兰蒂斯文明灵感便源于公元前1600年摧毁阿克罗蒂里米诺斯城的圣托里尼大喷发。',
        bestTimeHint: '走到露台边缘按 F 坐下，把时间流速调至 60x 静享海平面日出与星空',
      },
    ],
  },
  {
    id: 'fuji',
    name: '富士山 · 河口湖五重塔与四季樱雪',
    englishName: 'Mount Fuji & Lake Kawaguchi',
    country: '日本 · 山梨',
    regionTag: '东方四季自然诗画',
    lat: 35.5012,
    lng: 138.8013,
    timezoneOffset: 9,
    recommendedTime: 6.4,
    recommendedSeason: 'spring',
    auroraCapable: false,
    waterLevel: -1.1,
    spawnPoint: [0, 0, 22],
    spawnHeading: Math.PI,
    tagline: '春樱漫舞、夏夜流萤、秋枫似火、冬雪覆冠，在朱红五重塔与静谧湖岸凝望赤富士晨曦',
    intro:
      '海拔3776米的富士山以近乎完美的悬链线圆锥矗立在河口湖远方。近处是飞檐层叠的朱红五重塔、水上鸟居与环湖林木。在这里切换四季按钮体验最为惊艳：春风吹落漫天粉樱，深秋枫红层林尽染，清晨更可见朝阳将雪顶染成瑰丽的“赤富士”。',
    biomeType: 'fuji_lake',
    accentHex: '#ff758f',
    hotspots: [
      {
        id: 'fuji-pagoda',
        title: '新仓山忠灵塔 · 朱红五重塔观景台',
        era: '唐风木构重檐塔楼与名山对景',
        category: '建筑奇迹',
        position: [-14, 1.8, 6],
        triggerRadius: 12,
        summary: '五层朱漆飞檐分别象征地、水、火、风、空五大元素，与湖对岸白雪皑皑的富士山构成东方美学的经典画卷。',
        narration:
          '五重塔源自古代佛塔传入东亚后的重檐楼阁演化，中心一根贯通天地的“心柱”悬吊抗震，五层出挑深远的朱红屋檐从下至上逐层收分，象征宇宙“地、水、火、风、空”五轮哲学。每逢四月中旬春樱盛放或十一月秋枫如霞，古塔飞檐与远处静默庄严的富士山雪峰隔湖相望，动静相宜。',
        bestTimeHint: '试试在顶部依次切换「春 / 夏 / 秋 / 冬」四个季节！',
      },
      {
        id: 'fuji-torii',
        title: '河口湖水上朱鸟居与“赤富士”观日栈道',
        era: '江户浮世绘名景 · 葛饰北斋巡礼地',
        category: '馆藏真迹',
        position: [8, 0.3, 18],
        triggerRadius: 12,
        summary: '立于清澈湖水之畔的朱红鸟居框住整座富士倒影（逆富士），破晓第一缕红光将雪顶染红即为罕见的“赤富士”。',
        narration:
          '日本神道认为富士山是浅间大神栖居的灵峰，湖畔鸟居便是划分尘世与神圣自然山水的结界之门。风平浪静的清晨，湖面会映出上下对称的“逆富士”，而当夏秋之交清晨低角度朝阳穿过澄澈大气照在火山岩与残雪上，整座山体瞬间化为赤红——这正是浮世绘巨匠葛饰北斋71岁创作《富岳三十六景·凯风快晴》的不朽瞬间。',
        bestTimeHint: '推荐时刻 06:15 赤富士破晓 / 点击「鉴赏北斋名作」',
        artwork: {
          id: 'art-red-fuji',
          title: '富岳三十六景 · 凯风快晴（赤富士）',
          subtitle: '世界艺术史上最具影响力的东方风景版画之一',
          artist: '葛饰北斋 (Katsushika Hokusai)',
          year: '约 1830–1832 年',
          medium: '锦绘多色木版水印 · 普鲁士蓝（伯林蓝）与赭红矿物颜料',
          photoUrl: './artworks/red_fuji.jpg',
          canvasStyle: 'red_fuji',
          description:
            '北斋大胆舍弃一切人物与繁琐楼阁，仅用普鲁士蓝天空、鱼鳞状卷云、翠绿山麓与被朝阳染红的赤褐山峰三组纯粹色块，深刻影响了莫奈、梵高与德彪西的现代艺术革命。',
          highlights: [
            '伯林蓝（Prussian Blue）革新：首次将欧洲传入的合成蓝颜料引入传统木版水印渐变（拭晕）',
            '黄金几何张力：右倾舒缓与左倾陡峭的悬链线山脊，稳如泰山又充满呼吸感',
            '跨文化回响：梵高与莫奈珍藏此画，莫奈晚年睡莲与干草堆光影系列深受其启发',
          ],
        },
      },
      {
        id: 'fuji-teahouse',
        title: '湖畔望岳茶亭与石灯笼樱花步道',
        era: '数寄屋造木构茶室 · 四季观山雅席',
        category: '皇家园林',
        position: [17, 0.4, 12],
        triggerRadius: 10,
        summary: '桧木缘侧与和纸障子灯笼掩映在樱花与红叶林间，设朱红野点茶席正对河口湖游船与富士山雪顶。',
        narration:
          '这座临湖而筑的数寄屋造茶亭遵循日本茶道“和敬清寂”的自然观：挑出的深远瓦檐像画框一样裁取了湖面扁舟、水上鸟居与远方富士山的三重景深。黄昏时分，步道两侧的花岗岩石灯笼（灯篭）与茶亭内的和纸障子屏风次第亮起暖黄微光；切换到春季或“漫天樱吹雪”天气，粉白花瓣便会拂过朱红太鼓桥与茶席木栏。',
        bestTimeHint: '顶部天气切换「漫天樱吹雪」或调至 18:15 暮色石灯笼亮灯',
      },
    ],
  },
  {
    id: 'giza',
    name: '吉萨 · 金字塔群与撒哈拉星海',
    englishName: 'Pyramids of Giza & Nile Oasis',
    country: '埃及 · 吉萨高原',
    regionTag: '四千五百年古文明与星空',
    lat: 29.9792,
    lng: 31.1342,
    timezoneOffset: 2,
    recommendedTime: 21.8,
    recommendedSeason: 'autumn',
    auroraCapable: false,
    waterLevel: -1.5,
    spawnPoint: [0, 0, 28],
    spawnHeading: Math.PI,
    tagline: '古代世界七大奇迹唯一的幸存者，在金色沙丘、尼罗绿洲与猎户座银河穹顶下聆听永恒',
    intro:
      '阿拉伯谚语云：“人类畏惧时间，而时间畏惧金字塔。”胡夫、哈夫拉与孟卡拉三座巨型金字塔与狮身人面像矗立在撒哈拉金色沙海与尼罗河棕榈绿洲交界处。白昼看烈日金沙与碧绿绿洲水湾，深夜则拥有地球上最震撼的沙漠银河星海。',
    biomeType: 'desert_oasis',
    accentHex: '#dda15e',
    hotspots: [
      {
        id: 'giza-khufu',
        title: '胡夫大金字塔 (Great Pyramid of Khufu)',
        era: '约公元前2560年 · 古埃及第四王朝',
        category: '远古文明',
        position: [-14, 1.5, -12],
        triggerRadius: 16,
        summary: '原高146.6米，由约230万块重达2.5吨至80吨的石灰岩与阿斯旺花岗岩精密垒砌，稳居世界最高建筑长达3800年。',
        narration:
          '在你面前拔地而起的胡夫大金字塔建成至今已超过4580年——要知道，哪怕对古罗马时代的埃及艳后克利奥帕特拉而言，胡夫金字塔存在的历史都比她距离我们今天还要遥远！古埃及天文学家利用环极星观测，使230米长的四条底边对齐正北、正南、正东、正西的方位误差不超过0.05度，内部国王墓室南北通风井更是直接瞄准当年的天龙座极星与猎户座腰带。',
        bestTimeHint: '将时间调至 22:00 并开启顶部「星座连线」，仰望猎户座与银河！',
        artwork: {
          id: 'art-khufu-stars',
          title: '吉萨金字塔群与猎户座星象对齐图谱',
          subtitle: '古埃及“杜阿特”星辰永生宇宙观',
          artist: '第四王朝王室建筑总师海米乌努 (Hemiunu)',
          year: '约公元前 2580–2510 年',
          medium: '图拉白石灰岩包层 · 吉萨货币虫石灰岩 · 阿斯旺红花岗岩',
          canvasStyle: 'khufu_stars',
          description:
            '胡夫、哈夫拉两座大金字塔严格沿对角线排列，而稍小的孟卡拉金字塔向东微偏——与夜空中猎户座腰带三颗亮星（参宿一、参宿二、参宿三）的亮度比例与偏移角度惊人吻合，尼罗河则对应天上的银河。',
          highlights: [
            '极致天文精度：无指南针时代仅凭星象校准正北，四边长度差不足 4.4 厘米',
            '星辰甬道：国王墓室南侧星井精确指向古王国时期中天的猎户座（冥王奥西里斯化身）',
            '原貌白金光芒：当年外层覆满打磨如镜的图拉白石灰岩，在沙漠阳光下如巨钻闪耀',
          ],
        },
      },
      {
        id: 'giza-sphinx',
        title: '大狮身人面像与尼罗绿洲水岸 (Great Sphinx)',
        era: '约公元前2500年 · 哈夫拉法老守护神像',
        category: '远古文明',
        position: [14, 0.8, 12],
        triggerRadius: 13,
        summary: '由整块天然石灰岩山脊原位雕凿而成，长73.5米、高20米，面朝正东方迎接每一个清晨尼罗河谷升起的太阳神拉。',
        narration:
          '大狮身人面像在古埃及被称为“地平线上的荷鲁斯”（Hor-em-akhet），并非用石块拼接，而是工匠直接从吉萨高原一整块巨大的天然石灰岩露头上向下凿刻出来的独石巨像。它双目平视正东方地平线——每当春分与秋分清晨06:00朝阳升起，第一道阳光正好垂直落在狮身人面像的眉心与前方静谧的绿洲水面上。',
        bestTimeHint: '推荐时刻 06:00 东方正对狮身人面像日出 / 22:00 大漠银河',
      },
      {
        id: 'giza-kings-chamber',
        title: '胡夫金字塔内部 · 大甬道与法老国王墓室',
        era: '约公元前2560年 · 阿斯旺红花岗岩密室',
        category: '远古文明',
        position: [-18, 1.65, -16.2],
        triggerRadius: 8.5,
        summary: '穿过人字形巨石减压门步入叠涩大甬道，抵达全部由整块阿斯旺红花岗岩砌筑的国王墓室与法老石棺真迹。',
        narration:
          '你已深入胡夫大金字塔腹地的核心——国王墓室。头顶上方压着数百万吨石灰岩山体，古埃及建筑总师海米乌努为此设计了五层总重达四百吨的阿斯旺红花岗岩巨梁与人字形减压室，历经四千五百年强震依然毫发无损。墓室中央安放着整块红花岗岩掏空打磨的法老石棺——它的外径比墓室入口甬道还要宽出一截，证明石棺是在金字塔封顶前便已原位安放其中的千古奇观。',
        bestTimeHint: '可直接点击墓室内的红花岗岩石棺或星象铭碑检视考古细节',
        artwork: {
          id: 'art-khufu-sarcophagus',
          title: '胡夫国王墓室红花岗岩石棺与减压巨梁剖面',
          subtitle: '距南入口约 18 米深处的古王国工程奇迹',
          artist: '第四王朝王室石匠与天文学祭司',
          year: '约公元前 2560 年',
          medium: '整块阿斯旺红花岗岩铜锯与石英砂钻孔打磨 · 长 228 cm × 宽 98 cm',
          canvasStyle: 'khufu_stars',
          description:
            '国王墓室长 10.47 米、宽 5.23 米、高 5.81 米，严格符合 2:1 的古埃及皇家腕尺（Royal Cubit）神圣几何比例，墙面石缝严密到连一张刀片都无法插入。',
          highlights: [
            '不可思议的建造顺序：石棺宽度大于甬道截面，证明系建塔至半空时自上而下吊装封存',
            '远途巨石运输：所有红花岗岩均采自尼罗河上游 930 公里外的阿斯旺采石场顺流驳运',
            '声学共鸣腔：整间花岗岩密室在低频吟诵下会产生独特的花岗岩驻波混响',
          ],
        },
      },
    ],
  },
];

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLng = (lng2 - lng1) * toRad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
}

export function findNearestDestination(lat: number, lng: number): {
  destination: DestinationConfig;
  distanceKm: number;
} {
  let best = WORLD_DESTINATIONS[0];
  let bestDist = Infinity;
  for (const d of WORLD_DESTINATIONS) {
    const dist = haversineKm(lat, lng, d.lat, d.lng);
    if (dist < bestDist) {
      bestDist = dist;
      best = d;
    }
  }
  return { destination: best, distanceKm: bestDist };
}

export function describeEarthRegion(lat: number, lng: number): string {
  const absLat = Math.abs(lat);
  if (lat > 64) return '北极圈 · 极光冰海与苔原带';
  if (lat < -60) return '南极洲 · 万年冰盖与南大洋';
  if (lat >= 30 && lat <= 62 && lng >= -12 && lng <= 40) return '欧罗巴大陆与地中海岸';
  if (lat >= 12 && lat <= 35 && lng >= -18 && lng <= 55) return '北非撒哈拉与尼罗河流域';
  if (lat >= -36 && lat < 12 && lng >= -18 && lng <= 52) return '非洲热带草原与东非海岸';
  if (lat >= 18 && lat <= 55 && lng >= 65 && lng <= 148) return '东亚山川与西太平洋群岛';
  if (lat >= -12 && lat < 18 && lng >= 90 && lng <= 155) return '东南亚热带珊瑚群岛';
  if (lat >= -45 && lat < -12 && lng >= 110 && lng <= 180) return '大洋洲黄金海岸与南太平洋';
  if (lat >= 15 && lat <= 64 && lng >= -168 && lng <= -52) return '北美山脉与大洋海岸';
  if (lat >= -56 && lat < 15 && lng >= -85 && lng <= -32) return '南美安第斯与亚马孙秘境';
  if (absLat < 23.5) return '赤道蔚蓝大洋与珊瑚礁海岛';
  return '远洋碧海与无人秘境海岸';
}

export function createWildernessDestination(lat: number, lng: number): DestinationConfig {
  const region = describeEarthRegion(lat, lng);
  const absLat = Math.abs(lat);
  const isPolar = absLat >= 58;
  const isDesert = absLat >= 15 && absLat <= 33 && lng >= -15 && lng <= 60;
  const tz = Math.round(lng / 15);
  const latStr = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}`;
  const lngStr = `${Math.abs(lng).toFixed(2)}°${lng >= 0 ? 'E' : 'W'}`;
  const recSeason: SeasonId = isPolar ? 'winter' : absLat < 24 ? 'summer' : 'spring';

  return {
    id: `wild_${lat.toFixed(6)}_${lng.toFixed(6)}`,
    name: `自由降落秘境 · ${latStr}, ${lngStr}`,
    englishName: `Uncharted Horizon (${latStr}, ${lngStr})`,
    country: region,
    regionTag: '全球任意坐标自由探索',
    lat,
    lng,
    timezoneOffset: tz,
    recommendedTime: isPolar ? 22.8 : 6.2,
    recommendedSeason: recSeason,
    auroraCapable: isPolar,
    waterLevel: -1.1,
    spawnPoint: [0, 0.2, 16],
    spawnHeading: Math.PI,
    tagline: `你在地球真实坐标 (${latStr}, ${lngStr}) 自由降落，独享这片天地的大海、日出与漫天星河`,
    intro: `这片位于「${region}」的原生态海岸山川根据地球真实纬度带、太阳赤纬与气候特征实时生成。走到海岬礁石或沙滩边坐下，无论看朝阳破浪而出还是深夜银河横跨天际，这一刻整个世界只属于你。`,
    biomeType: isPolar ? 'arctic_fjord' : isDesert ? 'desert_oasis' : 'wilderness_coast',
    accentHex: isPolar ? '#2ec4b6' : '#38bdf8',
    hotspots: [
      {
        id: 'wild-cape',
        title: `天涯海角观日岬 · ${latStr} ${lngStr}`,
        era: region,
        category: '自然天象',
        position: [0, 0.6, 24],
        triggerRadius: 14,
        summary: `当前真实太阳时区 UTC${tz >= 0 ? '+' : ''}${tz}。高纬度入夜可观测极光，低纬度海域适合静坐听潮看日出与银河。`,
        narration: `你刚刚驾驶私人飞机降落在地球坐标 ${latStr}、${lngStr} 的${region}。这里远离城市喧嚣，没有任何光污染。你可以按 F 键坐在海岬边听海浪拍岸，拖动顶部时间轴体验从破晓紫金晨曦、正午碧海蓝天到深夜六千颗星辰升起的完整时光流转。`,
        bestTimeHint: isPolar ? '高纬度秘境：将时间调至 22:30 欣赏极光与冰海' : '推荐时刻 06:10 海平面日出 / 22:00 无光害银河',
      },
    ],
  };
}
