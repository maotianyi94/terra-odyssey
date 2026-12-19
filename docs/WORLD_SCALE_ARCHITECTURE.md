# 《寰宇旅人 · Terra Odyssey》全球尺度 3D 开放世界与超海量资产流式架构方案

> [!IMPORTANT]
> **核心架构原则**：要承载「整个真实世界」量级的地形、城市建筑群、室内展馆、雕塑模型与高清画作贴图，**前端应用包本体必须与世界内容资产彻底解耦**。客户端工程包永远只保留 `< 1.5 MB` 的渲染与物理内核，全量世界内容通过**「球面空间分块流式调度 + 99.9% 地理数据程序化合成 + 0.1% 核心奇观数字孪生覆盖 + GPU 硬件级压缩 + 严格显存 LRU 回收」**动态按需供给。

---

## 1. 背景与全球尺度下的四大工程瓶颈

当《寰宇旅人 · Terra Odyssey》从数十个精选人文地标扩展至**全球任意城市与自然奇观无缝漫游**时，传统 Web 3D 将资源放在 `public/` 目录或随构建打包的模式会遇到四个硬性天花板：

| 核心瓶颈 | 问题本质与定量测算 | 传统方案后果 | 目标架构指标 |
| :--- | :--- | :--- | :--- |
| **1. 包体与首屏带宽爆炸** | 单个精细博物馆（含建筑、百件雕塑与千幅画作）原始资产即达 `500 MB – 2 GB`；全球百座城市可达 **TB–PB 级** | 首屏加载超数十秒、Git 仓库与容器镜像膨胀无法部署 | 引擎首屏包 **`< 1.5 MB` (Gzip)**；任意出生点首帧可交互 **`< 1.8 s`** |
| **2. 手机显存 (VRAM) 溢出闪退** | 普通 JPG/PNG 下载虽小，但解码送入 GPU 后会展开为未压缩 RGBA 位图（1 张 `4096×4096` 贴图含 Mipmap 占 **`85.3 MB` 显存**） | iOS/Android WebView 显存触及 `256–384 MB` 红线后直接白屏闪退 | 全程 GPU 硬件压缩态采样，移动端常驻显存严格稳定在 **`<= 220 MB`** |
| **3. 主线程解码卡顿与 Draw Call 瓶颈** | 主线程同步解析巨型 JSON/GLB 与图片解码会阻塞渲染帧；同屏上千栋建筑独立材质导致数千次 Draw Call | 移动镜头或跨区行走时严重掉帧（`< 15 FPS`）甚至卡死 | 解码 100% 移入 **Web Worker 池**；同屏 Draw Calls 稳定 **`<= 250`** |
| **4. 全球人工建模产能极限** | 地球陆地约有数亿栋建筑与数百万公里路网，纯手工 DCC（Blender/Maya）建模在人力与周期上不可行 | 世界绝大部分区域空旷失真，无法形成连续开放世界体验 | **99.9% 区域由全球 GIS 数据自动化合成**，**0.1% 核心地标精雕覆盖** |

---

## 2. 总体架构全景图

以下架构图展示了从**离线资产编译与全球 GIS 切片管线**、**云端空间检索与边缘 CDN 分发**，到**客户端多线程流式加载与显存闭环管理**的完整体系：

```mermaid
flowchart TD
    subgraph Offline["1. 离线资产生产与全球 GIS 编译管线"]
        GIS["全球开放地理数据源 (DEM 高程 + OSM / Overture 矢量建筑路网)"]
        DCC["核心人文奇观精雕模型 (卢浮宫 / 凡尔赛 / 金字塔 Blender & 摄影测量)"]
        TileGen["空间切片编译器 (PMTiles 矢量切片 + OGC 3D Tiles 1.1 四叉树 HLOD)"]
        Compressor["GPU 资产压缩流水线 (toktx 转 KTX2 纹理 + gltfpack Meshopt 量化 + 缩略图集 Atlas)"]
        GIS --> TileGen
        DCC --> Compressor
        Compressor --> TileGen
    end

    subgraph Cloud["2. 云端存储、全球边缘分发与空间元数据层"]
        OSS["对象存储 (S3 / Cloudflare R2 按内容 Hash 寻址)"]
        CDN["全球边缘 CDN (HTTP/3 多路复用 + Range 分片请求 + Immutable 永久强缓存)"]
        PostGIS["PostgreSQL + PostGIS 空间数据库 (全球瓦片清单 / 展品 POI / 裁剪多边形)"]
        API["Koa 空间流式网关 (/api/world/chunks 视野半径增量查询)"]
        TileGen --> OSS
        TileGen --> PostGIS
        OSS --> CDN
        PostGIS --> API
    end

    subgraph Client["3. 浏览器客户端流式调度与渲染引擎 (Three.js / WebGPU 演进)"]
        Camera["玩家位置与相机视锥 (计算屏幕空间误差 SSE + 移动速度方向预取)"]
        Scheduler["空间瓦片调度器 (WorldTileScheduler 优先级队列 + 请求取消 AbortController)"]
        OPFS["L3 磁盘持久化缓存 (OPFS / Cache Storage 二次重访零流量秒开)"]
        Workers["L2 Web Worker 并行解码池 (Meshopt / Draco Wasm + KTX2 Transcoder + GIS 程序化网格合成)"]
        VRAM["L1 GPU 显存预算管理器 (VramBudgetManager 硬上限阈值 + 引用计数 LRU 卸载)"]
        Renderer["场景分层渲染 (远景 DEM + 合并 HLOD / 中景 Instanced 街区 / 近景精细室内与高清展品)"]

        Camera --> Scheduler
        Scheduler -->|"查询视野周边增量元数据"| API
        Scheduler -->|"优先命中本地磁盘"| OPFS
        OPFS -->|"未命中则拉取边缘节点"| CDN
        CDN --> Workers
        OPFS --> Workers
        Workers -->|"Transferable ArrayBuffer & GPU Compressed Texture"| VRAM
        VRAM --> Renderer
    end
```

---

## 3. 核心架构支柱一：地球空间分块与多级 HLOD 流式调度

要在单一 Web 页面中装下整颗地球，核心思想是**「任何时刻只加载当前相机看得见、且精度恰好匹配屏幕像素密度的那极小一部分空间」**。

### 3.1 全球球面空间网格分级（Quadtree / Google S2 体系）

采用 **S2 Geometry（或 Web Mercator 四叉树 Tile XYZ）+ OGC 3D Tiles 1.1** 标准，将全球从太空到室内展柜切分为 6 个连续层级（Level of Detail）：

| 层级 | 空间粒度 | 相机触发距离 | 加载内容形态 | 单块预算 | 对应现有工程模块 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **L0 – L5** | 行星与洲际层 | `> 50 km`（地球飞行态） | 球面大气散射、2K/4K 分块地表昼夜贴图与云层法线 | `120 – 400 KB` | [EarthFlightScene.ts](../frontend/src/engine/EarthFlightScene.ts) |
| **L6 – L11** | 山脉流域地形层 | `3 km – 50 km` | 真实卫星 DEM 高程地形网格（富士山、峡湾山脉、河谷起伏） | `40 – 120 KB` | [RealWorldGisLoader.ts](../frontend/src/engine/RealWorldGisLoader.ts) |
| **L12 – L15** | 城市天际线 HLOD | `400 m – 3 km` | 整个街区数十栋建筑**合并为单个低模 Mesh（HLOD）** + 单张烘焙纹理图集 | `80 – 220 KB` | [ParisCity.ts](../frontend/src/engine/ParisCity.ts) |
| **L16 – L17** | 街道与外立面层 | `60 m – 400 m` | 独立建筑高精度立面、拱廊碰撞体、行道树/路灯 `InstancedMesh` | `150 – 450 KB` | [LouvreAuthenticReplica.ts](../frontend/src/engine/LouvreAuthenticReplica.ts) |
| **L18 – L19** | 建筑室内展厅层 | `< 60 m` 且进入门户触发区 | 按楼层（B1/0F/1F）与展翼（Denon/Richelieu/Sully）切分的室内展厅、扶梯及缩略画作图集 | `200 – 600 KB` | [MuseumRooms.ts](../frontend/src/engine/MuseumRooms.ts) |
| **L20 – L22** | 馆藏真迹微距层 | 距展品 `< 4 m` 且在视锥内 | 高精度 3D 雕塑模型（`5 万面` 量化网格）或名画 `2K/4K` KTX2 单张高清原图 | `120 – 500 KB` | [PaintingRooms.ts](../frontend/src/engine/PaintingRooms.ts) |

### 3.2 屏幕空间误差（SSE）驱动的升降级与运动预测

调度器每 `120 ms`（而非每帧，避免调度抖动）计算视野内每个空间包围盒的**屏幕空间几何误差（Screen-Space Error）**：

$$\text{SSE} = \frac{\text{geometricError} \times \text{viewportHeight}}{2 \times \text{distance} \times \tan(\text{fov} / 2)}$$

- 当 $\text{SSE} > 16\text{ px}$ 时：说明当前低模在屏幕上已经显得粗糙，异步请求下一级高精度子瓦片；**子瓦片解码就绪前保留父级低模显示（Cross-fade 无缝切换，绝不出现空气墙或闪烁空洞）**。
- 当玩家快速行走、骑行或乘船时：根据速度矢量 $\vec{v}$ 向前预测 `2.5 秒` 的位置，对正前方 `60°` 视锥扇区内的瓦片赋予 `1.8x` 下载优先级；对刚转头掠过但已离开视锥的未完成 HTTP 请求，立即调用 `AbortController.abort()` 释放带宽。

---

## 4. 核心架构支柱二：「99.9% 全球地理合成 + 0.1% 奇观精雕覆盖」双轨管线

这是解决「全球内容生产成本」的关键设计——把手工建模精力 100% 集中在真正值得走进室内细看的人类文明奇观上，其余全球城市与自然地貌全部由真实地理数据自动长出来。

```mermaid
flowchart LR
    subgraph BaseTrack["轨道 A：99.9% 全球地理底座实时合成"]
        DEM["全球 DEM 高程切片 (Terrarium RGB PNG)"]
        PMT["全球矢量瓦片 (Overture / OSM PMTiles)"]
        WorkerGen["Web Worker 程序化几何生成器"]
        BiomeRule["区域风貌材质库 (巴黎奥斯曼 / 爱琴海白墙 / 京都木构 / 北欧极地)"]
        DEM --> WorkerGen
        PMT --> WorkerGen
        BiomeRule --> WorkerGen
    end

    subgraph HeroTrack["轨道 B：0.1% 核心地标数字孪生覆盖"]
        PolyMask["地标裁剪多边形 (Exclusion Footprint Polygon)"]
        HeroTile["精雕 3D Tiles 资产树 (卢浮宫室内外 / 凯旋门浮雕 / 金字塔墓室)"]
        HotspotDB["策展级展品元数据与语音导览清单"]
        PolyMask --> HeroTile
        HotspotDB --> HeroTile
    end

    WorkerGen -->|"挖除 Exclusion 多边形内自动白模"| Merge["空间无缝缝合层 (高程对齐 + 光照环境统一)"]
    HeroTile --> Merge
```

1. **轨道 A —— 全球自动化真实底座（零人工建模扩展至全球任意经纬度）**
   - **单文件免运维矢量源（PMTiles）**：将 OpenStreetMap 或 Overture Maps 全球矢量切片托管为对象存储上的 `.pmtiles` 静态归档文件，客户端直接通过 **HTTP Range 请求**按经纬度拉取当前街区的矢量多边形（无需部署庞大的地图瓦片服务器集群）。
   - **Web Worker 实时挤压与风格化装修**：Worker 读取建筑基底多边形、`height` / `building:levels` 层数字段、道路中心线与水系多边形，结合当地文化风貌材质集（立面窗户平铺纹理数组 + 屋顶坡面生成算法），在后台线程直接拼装好合并后的顶点缓冲区（`Float32Array`），零拷贝（`Transferable`）传回主线程直接挂入 Three.js。
2. **轨道 B —— 核心地标精雕资产包热插拔覆盖**
   - 每个精雕地标（如卢浮宫）在空间清单中声明一个地理边界多边形 `exclusionPolygon` 与基准海拔 `anchorElevation`。
   - Worker 合成巴黎街区时，自动剔除落入卢浮宫 `exclusionPolygon` 内的程序化白模建筑，并将卢浮宫精雕 3D 瓦片严丝合缝嵌入同一局部切平面坐标系（ENU: East-North-Up）中，实现**从卢浮宫室内走到拿破仑广场、再一路骑车穿过真实巴黎街区直达凯旋门**的无缝世界。

---

## 5. 核心架构支柱三：GPU 原生压缩与超低 Draw Call 渲染管线

> [!WARNING]
> **移动端 Web 3D 头号崩溃陷阱**：千万不能用「磁盘文件大小」评估手机内存压力！一张高压缩率的 `4096×4096` JPEG 磁盘大小可能只有 `650 KB`，但浏览器调用 `texImage2D` 上传至 GPU 后，会完全解压成 `4096 × 4096 × 4 × 1.33 (Mipmaps) ≈ 85.3 MB` 显存。只需加载 4 张这样的图片，iPhone Safari / 微信或内嵌 WebView 就会直接因 OOM 被系统强杀。

### 5.1 纹理管线：全面转向 KTX2（Basis Universal）GPU 硬件压缩

离线构建阶段使用 Khronos 官方工具 `toktx`（或 `gltf-transform etc1s / uastc`）将所有 JPG/PNG 编译为 `.ktx2` 容器；运行时由 Three.js 的 `KTX2Loader`（内置轻量 WebAssembly 转码 Worker）根据当前设备显卡能力，**毫秒级直转为该 GPU 原生支持的硬件压缩纹理格式**：

| 贴图类型 | 压缩编码方案 | 运行时 GPU 硬件目标格式 | `2048×2048` (含 Mipmap) 显存占用 | 相比 PNG/JPG 显存节省 |
| :--- | :--- | :--- | :--- | :--- |
| **传统 PNG / JPEG** | CPU 软解码为 `RGBA8` | 未压缩 `RGBA8888` | **`21.33 MB`** | 基准（极易爆显存） |
| **建筑外立面 / 地面 / 远景漫反射** | **KTX2 · Basis ETC1S** | iOS `ASTC_4x4` / Android `ETC2` / PC `BC1/BC7` | **`2.67 MB`** | **节省 `87.5%`** |
| **人物皮肤 / 法线贴图 / 馆藏名画高清原图** | **KTX2 · Basis UASTC + Zstd** | iOS `ASTC_4x4` / Android `ASTC/ETC2` / PC `BC7` | **`5.33 MB`** | **节省 `75.0%`**（近无损画质） |

### 5.2 3D 网格管线：Meshopt 量化为主、Draco 为辅

- **高频动态流式资产（建筑瓦片、展厅、人物服装、常规雕塑）首选 `Meshopt`（`gltfpack -cc`）**：
  - 将 `32-bit float` 顶点坐标、法线、UV 量化为 `14-bit / 16-bit int`（`KHR_mesh_quantization`），结合字节重排与网格优化，结合 CDN Brotli/Gzip 后**体积缩小 `75%–85%`**。
  - **解码速度比 Draco 快 5–10 倍**（Wasm SIMD 流式吞吐可达 `> 500 MB/s`），且量化后的顶点属性无需还原回 `32-bit float`，**连 GPU 顶点缓冲区（VBO）显存也同步降低 50%**。
- **超大型高精度文物扫描件（10 万面以上冷门镇馆雕塑）可选 `Draco`**：用于极限压缩冷存储带宽，在独立 Worker 中后台静默解压。

### 5.3 万幅馆藏画作与海量图片的「二级图集流式替换（Atlas Tiering）」

针对卢浮宫、奥赛、大都会等动辄数千幅高清画作的场景，严格执行两级流式策略（在现有 [PaintingRooms.ts](../frontend/src/engine/PaintingRooms.ts) 基础上标准化）：

1. **Tier 0（展厅级 KTX2 缩略图集 Atlas）**：每个展翼将 64 幅画作的 `256×256` 缩略图拼合进单张 `2048×2048` KTX2 ETC1S 图集（显存仅 **`2.67 MB`**），配合 `BatchedMesh` 一次性画出整座长廊全部画框与画面（仅 **`1–2 Draw Calls`**），玩家进厅瞬间所有画墙完整呈现，绝无白框等待。
2. **Tier 1（驻足微距级单张高清 KTX2 原图）**：仅当玩家走近某幅名画 **`< 3.5 m`** 且相机朝向该画作停留 **`> 250 ms`** 时，才发起该画作独立 `2048px` UASTC 高清 KTX2 请求，平滑替换该画框材质；一旦玩家走开 **`> 8 m`**，立即 `dispose()` 高清贴图并回退至共享图集引用。

---

## 6. 核心架构支柱四：存储分发、空间检索与客户端三级缓存

### 6.1 资产外置与内容寻址 CDN 规范

将所有重型 3D 模型、KTX2 贴图、PMTiles 地图切片与导览音频移出代码仓库，构建独立的 **Asset Registry & CDN Bucket**：

```text
https://assets-cdn.terra-odyssey.example.com/
├── manifests/
│   └── world-root.v3.json                  # 全球顶级空间索引入口（短缓存 60s 或带版本号）
├── tiles/
│   ├── gis/planet-buildings.pmtiles        # 全球矢量建筑与路网（支持 HTTP Range 按字节段读取）
│   ├── dem/z12/{x}/{y}.webp                # 全球高程瓦片
│   └── landmarks/
│       └── louvre/
│           ├── tileset.c91e4a.json         # 卢浮宫多级 HLOD 空间树
│           ├── exterior_lod0.7a2b10.mo.glb # 远景合并外立面
│           ├── denon_1f_711.4f8d21.mo.glb  # 蒙娜丽莎厅室内结构
│           └── atlas_denon.3e91c4.ktx2     # 德农馆画作缩略图集
├── artworks/
│   ├── sculptures/winged_victory.8b41f2.mo.glb
│   └── paintings_hd/mona_lisa_2k.5d02a9.ktx2
└── avatars/
    ├── traveler_female.a14f9c.mo.glb
    └── traveler_male.e72b08.mo.glb
```

> [!TIP]
> 所有静态资产文件名均内嵌构建期计算的 **8 位内容 SHA-256 指纹**，CDN 响应头统一配置 `Cache-Control: public, max-age=31536000, immutable` 并开启 HTTP/3 (QUIC)，既实现全球边缘节点永久命中，又能在更新任意单件雕塑时精准刷新而不污染其余缓存。

### 6.2 PostgreSQL + PostGIS 全球空间元数据模型

当全球人文热点（POI）、展品词条、用户足迹达到百万/千万级时，不能再通过静态 `destinations.ts` 全量下发，而应在 PostgreSQL 中启用 **PostGIS 空间扩展**，按玩家经纬度与高度动态查询：

```sql
-- 1. 全球高精地标瓦片与裁剪区注册表
CREATE TABLE world_landmark_tilesets (
    id               VARCHAR(64) PRIMARY KEY,
    name             VARCHAR(128) NOT NULL,
    tileset_url      TEXT NOT NULL,
    anchor_point     GEOGRAPHY(POINTZ, 4326) NOT NULL,
    exclusion_poly   GEOGRAPHY(POLYGON, 4326),          -- 自动挖除底座白模的多边形
    load_radius_m    INTEGER NOT NULL DEFAULT 2500,
    version_hash     VARCHAR(32) NOT NULL,
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_landmark_anchor_gist ON world_landmark_tilesets USING GIST (anchor_point);

-- 2. 全球海量人文展品 / 导览热点表（支持亿级空间索引检索）
CREATE TABLE world_cultural_pois (
    id               BIGSERIAL PRIMARY KEY,
    landmark_id      VARCHAR(64),
    floor_level      SMALLINT DEFAULT 0,
    location         GEOGRAPHY(POINTZ, 4326) NOT NULL,  -- 真实经纬度 + 海拔/楼层高程
    local_pos        REAL[3],                           -- 地标局部精确坐标 [x, y, z]
    trigger_radius   REAL NOT NULL DEFAULT 5.0,
    category         VARCHAR(32) NOT NULL,
    title            VARCHAR(256) NOT NULL,
    metadata_json    JSONB NOT NULL                     -- 艺术家、年代、高清 KTX2 地址、3D 雕塑资产 URL
);
CREATE INDEX idx_cultural_pois_gist ON world_cultural_pois USING GIST (location);

-- 运行时按玩家当前坐标查询周围 1.5km 内的地标清单（毫秒级索引命中）：
-- SELECT id, tileset_url, exclusion_poly FROM world_landmark_tilesets
-- WHERE ST_DWithin(anchor_point, ST_MakePoint($lng, $lat)::geography, load_radius_m);
```

### 6.3 客户端三级缓存与零泄漏显存闭环流程

```mermaid
sequenceDiagram
    participant P as "玩家相机 (Main Thread)"
    participant S as "WorldTileScheduler"
    participant C as "OPFS / Cache Storage (磁盘)"
    participant W as "Web Worker 解码池"
    participant N as "边缘 CDN / PostGIS API"
    participant V as "VramBudgetManager (GPU 显存)"

    P->>S: 位置/视锥更新，计算瓦片 SSE 优先级
    S->>C: 查询瓦片 Hash 是否已缓存于本地磁盘
    alt 命中本地 OPFS 磁盘缓存
        C-->>W: 直接读取本地二进制流 (0 网络流量)
    else 未命中磁盘缓存
        S->>N: HTTP/3 并行拉取 (最多 6 路并发，支持 Abort)
        N-->>W: 返回 .mo.glb / .ktx2 / .pmtiles 二进制流
        W->>C: 异步写入 OPFS 持久化缓存
    end
    W->>W: Worker 内完成 Meshopt 解压 / KTX2 转码 / GIS 网格拼装
    W-->>V: Transferable 零拷贝提交几何与压缩纹理缓冲区
    V->>V: 检查当前显存占用 (如 > 220MB 触发 LRU 淘汰远端旧瓦片)
    V-->>P: 挂载至 Three.js 场景树并平滑淡入渲染
```

#### 显存预算管理器（`VramBudgetManager`）铁律：
Three.js **不会**随 `scene.remove(group)` 自动释放 GPU 显存！每一个被淘汰的空间瓦片在卸载时必须严格执行完整引用计数归零与销毁：
1. 遍历子树调用 `geometry.dispose()`；
2. 遍历所有材质（含数组材质）对独享的 `map` / `normalMap` / `roughnessMap` / `aoMap` / `emissiveMap` 逐一调用 `texture.dispose()`，再调用 `material.dispose()`；
3. 若含骨骼动画或 `InstancedMesh`，调用 `mixer.uncacheRoot(root)`、`skeleton.dispose()` 与 `instancedMesh.dispose()`；
4. 实时维护字节账本（基于 `renderer.info.memory` 与每个 KTX2/BufferAttribute 精确字节数累加），确保移动端在连续游玩 2 小时后显存曲线依旧平稳如直线。

---

## 7. 基于《寰宇旅人》现有工程的三阶段落地演进路线图

结合当前代码库（已具备 [RealWorldGisLoader.ts](../frontend/src/engine/RealWorldGisLoader.ts) 地形加载、[PaintingRooms.ts](../frontend/src/engine/PaintingRooms.ts) 画作按需加载、[RenderBudget.ts](../frontend/src/engine/RenderBudget.ts) 动态分辨率调节与全栈联机能力），无需推倒重写，可分三步平滑演进至全球开放世界：

### Phase 1：静态重资产外置 CDN + 全量 KTX2 / Meshopt 自动化管线（1–2 周）
- **目标**：应用构建包从 `~48 MB` 降至 **`< 2 MB`**，移动端显存占用下降 **70%**，彻底消除手机长时漫游闪退风险。
- **动作**：
  1. 编写离线资产构建脚本（`scripts/compile-assets.mjs`），调用 `gltfpack -cc` 压缩全部人物与雕塑 `.glb`，调用 `toktx` 将天空穹顶、地面石材与馆藏画作批量转码为 `.ktx2` 并输出带 SHA-256 指纹的 `asset-manifest.json`。
  2. 将 `frontend/public/models` 与 `frontend/public/textures` 迁移至独立对象存储 + CDN，前端加载器统一读取 CDN Base URL。
  3. 新增 `frontend/src/engine/VramBudgetManager.ts`，统一接管跨景点切换与远距离展厅的 `dispose()` 生命周期与显存计量。

### Phase 2：全球 PMTiles 矢量城市自动合成 + PostGIS 空间热点服务（2–4 周）
- **目标**：玩家在地球飞行模式（[EarthFlightScene.ts](../frontend/src/engine/EarthFlightScene.ts)）下**可在地球任意城市降落漫游**，而不仅限于预设的固定景点列表。
- **动作**：
  1. 升级 [RealWorldGisLoader.ts](../frontend/src/engine/RealWorldGisLoader.ts)，引入 `pmtiles` 客户端读取器与独立 `GisTileWorker.ts`，根据降落点经纬度实时拉取周边 `4 km × 4 km` 真实高程、海岸线、道路与建筑轮廓，自动生成可漫游、带碰撞体积的真实城市街区。
  2. 后端 PostgreSQL 启用 PostGIS，将 [destinations.ts](../frontend/src/data/destinations.ts) 中的静态地标与导览热点迁入空间表，提供 `GET /api/world/viewport?lat=...&lng=...&radius=...` 动态流式下发接口。
  3. 实现 `exclusionPolygon` 挖洞缝合机制，将现有的卢浮宫、凯旋门、塞纳河、吉萨金字塔等精雕场景作为首批「高精覆盖瓦片包」挂载到全球底座上。

### Phase 3：OGC 3D Tiles 1.1 多级 HLOD 引擎 + OPFS 离线缓存 + 创作者开放生态（4–8 周）
- **目标**：支持千万级模型全球无缝连续飞行与室内外零加载界面穿行，支持多创作者持续向地球上传新奇观。
- **动作**：
  1. 接入标准 **OGC 3D Tiles 1.1** 四叉树 HLOD 调度器（支持高空鸟瞰整座巴黎城到走进卢浮宫展柜的连续 LOD 过渡）与浏览器 **OPFS 磁盘二级缓存**。
  2. 搭建创作者资产上传流水线：上传任意地标 `.glb` 与地理坐标 → 服务端自动生成多级简化 LOD、KTX2 压缩纹理、碰撞体网格并注册进 PostGIS → 全球联机玩家无需刷新客户端即可在地球对应坐标看到新上线的文化奇观。
