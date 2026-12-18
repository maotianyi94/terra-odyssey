# 寰宇旅人 · Terra Odyssey（公网联机版）

Web 3D 开放世界沉浸式人文旅游与博物馆数字孪生应用（Three.js + React 18 + Koa + WebSocket 实时联机）。无需登录账号，外网手机或电脑打开链接即可自由探索世界奇观、听真人级策展语音导览、并与好友实时联机同游。

## 在线体验与公网部署

- **GitHub Pages 永久公网站点**：`https://maotianyi94.github.io/terra-odyssey/`
- **Render 一键全栈联机部署**：[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/maotianyi94/terra-odyssey)
- **Railway / Zeabur 一键部署**：直接导入本 GitHub 仓库，自动识别根目录 `package.json`（构建命令 `npm run build`，启动命令 `npm start`）。可选配置 `DATABASE_URL` 连接云端 PostgreSQL（未配置时自动持久化至本地 JSON 存储）。
- **Docker 部署**：
  ```bash
  docker build -t terra-odyssey .
  docker run -d --name terra-odyssey -p 3095:3095 -v $(pwd)/terra-data:/app/backend/data terra-odyssey
  ```
- **本机 + Cloudflare Tunnel 一键生成公网 HTTPS 联机链接**：
  ```bash
  bash start-public.sh
  ```

## 核心特性

1. **5 层米制卢浮宫与 3.3 公里巴黎历史轴线**：完整复刻玻璃金字塔、地下二层拿破仑大厅、中世纪护城河地宫、德农馆/叙利馆/黎塞留馆、达鲁阶梯与 160+ 幅真实馆藏油画及 8 尊 3D 激光扫描雕塑；馆外可**骑乘巴黎复古单车**沿杜乐丽花园、协和广场、香榭丽舍大道直抵大凯旋门，或**登上塞纳河观光游船**顶层甲板漫游。
2. **「所见即所点」3D 射线艺术鉴赏与真人级语音导览**：直接点击 3D 墙面油画或立体雕塑即可打开 1×–4× 高倍无损放大画框或 360° 雕塑旋转检视台；内置真人级神经网络语音讲解与「边走边听」自动连播。
3. **全球 6 大奇观与步入式室内探索**：除巴黎卢浮宫外，支持探索**凡尔赛宫室内镜厅长廊**、**吉萨胡夫金字塔步入式大甬道与阿斯旺红花岗岩法老墓室**、**特罗姆瑟北极大教堂与极光峡湾**、**圣托里尼伊亚蓝顶教堂悬崖**、**富士山河口湖五重塔与望岳茶亭**，配备奇观导览雷达与地域特色动态天气。
4. **2K 卫星级 3D 地球环球飞行与任意坐标自由降落**：支持穿云升空驾驶 3D 双发飞机环游地球（NASA Blue Marble 地表 + Black Marble 城市夜景灯光），可在地球任意经纬度随时穿云降落。
5. **真实好友跨端联机与漂流瓶足迹**：支持全球公共联机大厅与 6 位好友房间号（`?room=XXXXXX` 一键汇合）、3D 头顶实时聊天气泡、全队时间/四季天象同步、旅人衣橱捏脸换装与旅行明信片相机。
