'use strict';

/**
 * 寰宇旅人 Terra Odyssey — 公网独立全栈联机后端服务
 *
 * - 免企业登录：自动签发持久化 HttpOnly 旅人凭证 Cookie (terra_traveler_id)，支持自定义昵称与衣橱存档
 * - 联机系统：支持全球公共联机大厅 (WORLD) + 6 位好友房间号、WebSocket + HTTP 双通道实时同步、
 *   3D 头顶聊天气泡广播、跨景点一键传送汇合与全队时间四季天象同步
 */

const http = require('http');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const Koa = require('koa');
const Router = require('@koa/router');
const bodyParser = require('koa-bodyparser');
const serve = require('koa-static');
const { WebSocketServer } = require('ws');

const db = require('./db');
const { askCulturalGuide } = require('./ai');

const PORT = parseInt(process.env.PORT || process.env.APP_PORT || '3095', 10);
const HOST = '0.0.0.0';
const COOKIE_NAME = 'terra_traveler_id';

const FRONTEND_DIST = path.resolve(__dirname, '..', '..', 'frontend', 'dist');
const INDEX_HTML = path.join(FRONTEND_DIST, 'index.html');

function sanitizeToken(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const clean = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  return clean.length >= 8 ? clean : '';
}

function parseCookieHeader(cookieHeader) {
  const map = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return map;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) map[k] = decodeURIComponent(v);
  }
  return map;
}

function makeDefaultGuestName(userId) {
  const suffix = String(userId).slice(-4).toUpperCase();
  return `旅人${suffix}`;
}

function requireUser(ctx) {
  let uid =
    sanitizeToken(ctx.cookies.get(COOKIE_NAME)) ||
    sanitizeToken(ctx.headers['x-traveler-id']);
  if (!uid) {
    uid = 'trv_' + crypto.randomBytes(10).toString('hex');
    ctx.cookies.set(COOKIE_NAME, uid, {
      httpOnly: true,
      maxAge: 365 * 24 * 3600 * 1000,
      sameSite: 'lax',
      path: '/',
      overwrite: true,
    });
  }
  return {
    userId: uid,
    email: '',
    name: makeDefaultGuestName(uid),
  };
}

function normalizeRoomCode(raw) {
  const clean = String(raw || 'WORLD')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 12);
  return clean || 'WORLD';
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

// 实时在线旅人、好友房间聊天与房间天象同步内存态（无本地文件写入）
const activePeers = new Map(); // clientKey -> peer object
const roomChats = new Map(); // roomCode -> Array<ChatMsg>
const roomEnvStates = new Map(); // roomCode -> { timeOfDay, season, forceAurora, landmarkId, updatedBy, seq }
let chatIdSeq = 1;
let envSeq = 1;

function pruneMultiplayerState() {
  const now = Date.now();
  const peerCutoff = now - 28000;
  for (const [k, v] of activePeers.entries()) {
    if (v.updatedAt < peerCutoff) {
      activePeers.delete(k);
    } else if (v.chatExpiresAt && v.chatExpiresAt < now) {
      v.chatText = '';
      v.chatExpiresAt = 0;
    }
  }
  // Prune stale empty rooms older than 2 hours
  for (const [rc, env] of roomEnvStates.entries()) {
    if (now - env.updatedAt > 2 * 3600 * 1000) {
      roomEnvStates.delete(rc);
      roomChats.delete(rc);
    }
  }
}
setInterval(pruneMultiplayerState, 5000).unref();

function serializePeer(p) {
  const now = Date.now();
  return {
    key: p.key,
    userId: p.userId,
    name: p.name,
    avatar: p.avatar,
    roomCode: p.roomCode,
    mode: p.mode,
    landmarkId: p.landmarkId,
    landmarkName: p.landmarkName || '',
    x: p.x,
    y: p.y,
    z: p.z,
    rotY: p.rotY,
    speed: p.speed || 0,
    pose: p.pose,
    vehicle: p.vehicle || 'none',
    passengerOf: p.passengerOf || null,
    lat: p.lat,
    lng: p.lng,
    chatText: p.chatExpiresAt && p.chatExpiresAt > now ? p.chatText : '',
  };
}

function upsertPeerRecord(sso, body) {
  const tabId = String(body.tabId || 'main').slice(0, 24);
  const clientKey = `${sso.userId}:${tabId}`;
  const roomCode = normalizeRoomCode(body.roomCode);
  const prev = activePeers.get(clientKey);
  const now = Date.now();

  const record = {
    key: clientKey,
    userId: sso.userId,
    name: String(body.nickname || sso.name || '旅人').slice(0, 24),
    avatar: body.avatar || (prev && prev.avatar) || db.DEFAULT_AVATAR,
    roomCode,
    mode: body.mode === 'earth' ? 'earth' : 'world',
    landmarkId: String(body.landmarkId || 'louvre').slice(0, 48),
    landmarkName: String(body.landmarkName || (prev && prev.landmarkName) || '').slice(0, 48),
    x: Number(body.x || 0),
    y: Number(body.y || 0),
    z: Number(body.z || 0),
    rotY: Number(body.rotY || 0),
    speed: Number(body.speed || 0),
    pose: String(body.pose || 'idle').slice(0, 16),
    vehicle: ['none', 'bike', 'car', 'heli'].includes(body.vehicle) ? body.vehicle : 'none',
    passengerOf: typeof body.passengerOf === 'string' && body.passengerOf ? body.passengerOf.slice(0, 64) : null,
    lat: Number(body.lat || 0),
    lng: Number(body.lng || 0),
    chatText: prev && prev.chatExpiresAt > now ? prev.chatText : '',
    chatExpiresAt: prev && prev.chatExpiresAt > now ? prev.chatExpiresAt : 0,
    updatedAt: now,
  };
  activePeers.set(clientKey, record);
  return record;
}

function appendRoomChat(sso, body) {
  const roomCode = normalizeRoomCode(body.roomCode);
  const tabId = String(body.tabId || 'main').slice(0, 24);
  const clientKey = `${sso.userId}:${tabId}`;
  const message = String(body.message || '').trim().slice(0, 120);
  if (!message) return null;

  const peer = activePeers.get(clientKey);
  const authorName = String(
    body.nickname || (peer && peer.name) || sso.name || '旅人'
  ).slice(0, 24);

  if (peer) {
    peer.chatText = message;
    peer.chatExpiresAt = Date.now() + 6500;
    peer.updatedAt = Date.now();
  }

  const chatItem = {
    id: chatIdSeq++,
    clientKey,
    userId: sso.userId,
    authorName,
    roomCode,
    landmarkId: String(body.landmarkId || (peer && peer.landmarkId) || 'louvre').slice(0, 48),
    message,
    createdAt: new Date().toISOString(),
  };

  let list = roomChats.get(roomCode);
  if (!list) {
    list = [];
    roomChats.set(roomCode, list);
  }
  list.push(chatItem);
  if (list.length > 50) list.splice(0, list.length - 50);
  return chatItem;
}

const app = new Koa();
const router = new Router();

router.get('/health', (ctx) => {
  ctx.body = { ok: true };
});

router.get('/api/health', (ctx) => {
  ctx.body = { ok: true, service: 'terra-odyssey' };
});

router.get('/api/whoami', async (ctx) => {
  const sso = requireUser(ctx);
  const profile = await db.upsertTraveler(sso);
  ctx.body = {
    user: sso,
    profile,
  };
});

router.put('/api/profile', async (ctx) => {
  const sso = requireUser(ctx);
  const body = ctx.request.body || {};
  const profile = await db.updateTravelerProfile(sso, body);
  ctx.body = { ok: true, profile };
});

router.get('/api/footprints', async (ctx) => {
  requireUser(ctx);
  const landmarkId = ctx.query.landmarkId ? String(ctx.query.landmarkId) : '';
  const items = await db.listFootprints(landmarkId || null);
  ctx.body = { items };
});

router.post('/api/footprints', async (ctx) => {
  const sso = requireUser(ctx);
  const body = ctx.request.body || {};
  const item = await db.createFootprint(sso, body);
  ctx.body = { ok: true, item };
});

router.post('/api/footprints/:id/like', async (ctx) => {
  const sso = requireUser(ctx);
  const likes = await db.likeFootprint(sso, ctx.params.id);
  ctx.body = { ok: true, likes };
});

router.post('/api/guide/ask', async (ctx) => {
  requireUser(ctx);
  const body = ctx.request.body || {};
  const question = String(body.question || '').trim().slice(0, 400);
  if (!question) {
    ctx.throw(400, '请输入想咨询的问题');
  }
  const res = await askCulturalGuide({
    question,
    landmarkId: String(body.landmarkId || ''),
    landmarkTitle: String(body.landmarkTitle || ''),
    hotspotTitle: String(body.hotspotTitle || ''),
    season: String(body.season || 'spring'),
    timeOfDay: Number(body.timeOfDay ?? 12),
    lat: Number(body.lat ?? 0),
    lng: Number(body.lng ?? 0),
  });
  ctx.body = res;
});

// 创建 6 位好友专属联机房间
router.post('/api/multiplayer/room/create', async (ctx) => {
  const sso = requireUser(ctx);
  const body = ctx.request.body || {};
  let roomCode = generateRoomCode();
  while (roomEnvStates.has(roomCode)) {
    roomCode = generateRoomCode();
  }
  const env = {
    seq: envSeq++,
    timeOfDay: Number(body.timeOfDay ?? 18.2),
    season: String(body.season || 'autumn').slice(0, 16),
    forceAurora: Boolean(body.forceAurora),
    landmarkId: String(body.landmarkId || 'louvre').slice(0, 48),
    updatedBy: String(body.nickname || sso.name || '旅人').slice(0, 24),
    updatedAt: Date.now(),
  };
  roomEnvStates.set(roomCode, env);
  ctx.body = { ok: true, roomCode, roomEnv: env };
});

// 高频双通道联机状态同步（位置 + 骨骼姿态 + 房间消息 + 天象同步）
const handleMultiplayerSync = async (ctx) => {
  const sso = requireUser(ctx);
  const body = ctx.request.body || {};
  const self = upsertPeerRecord(sso, body);
  pruneMultiplayerState();

  if (body.syncEnv && self.roomCode !== 'WORLD') {
    const env = {
      seq: envSeq++,
      timeOfDay: Number(body.timeOfDay ?? 18.0),
      season: String(body.season || 'autumn').slice(0, 16),
      forceAurora: Boolean(body.forceAurora),
      landmarkId: self.landmarkId,
      updatedBy: self.name,
      updatedAt: Date.now(),
    };
    roomEnvStates.set(self.roomCode, env);
    broadcastToRoom(self.roomCode, null, { type: 'env_sync', roomEnv: env });
  }

  const peers = [];
  for (const [k, p] of activePeers.entries()) {
    if (k !== self.key && p.roomCode === self.roomCode) {
      peers.push(serializePeer(p));
    }
  }

  const sinceChatId = Number(body.sinceChatId || 0);
  const allChats = roomChats.get(self.roomCode) || [];
  const chats = sinceChatId > 0 ? allChats.filter((c) => c.id > sinceChatId) : allChats.slice(-20);

  ctx.body = {
    ok: true,
    selfKey: self.key,
    roomCode: self.roomCode,
    peers: peers.slice(0, 32),
    chats,
    roomEnv: roomEnvStates.get(self.roomCode) || null,
  };
};

router.post('/api/multiplayer/sync', handleMultiplayerSync);
router.post('/api/presence/heartbeat', handleMultiplayerSync);

// 发送好友联机实时聊天 & 3D 头顶气泡
router.post('/api/multiplayer/chat', async (ctx) => {
  const sso = requireUser(ctx);
  const body = ctx.request.body || {};
  const chatItem = appendRoomChat(sso, body);
  if (!chatItem) {
    ctx.throw(400, '消息不能为空');
  }
  broadcastToRoom(chatItem.roomCode, null, { type: 'chat', chat: chatItem });
  ctx.body = { ok: true, chat: chatItem };
});

app.use(async (ctx, next) => {
  try {
    await next();
  } catch (err) {
    ctx.status = err.status || 500;
    ctx.body = { error: err.message || 'internal server error' };
  }
});

// Outer reverse proxy / CDN handles HTTP compression; keep HTML index uncached for instant updates.
app.use(async (ctx, next) => {
  await next();
  if (ctx.path === '/' || ctx.path.endsWith('/index.html')) {
    ctx.set('Cache-Control', 'no-cache');
  }
});

app.use(bodyParser({ jsonLimit: '2mb' }));
app.use(router.routes()).use(router.allowedMethods());

if (fs.existsSync(FRONTEND_DIST)) {
  app.use(
    serve(FRONTEND_DIST, {
      maxage: 86400 * 1000,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
        if (filePath.endsWith('.glb')) {
          res.setHeader('Content-Type', 'model/gltf-binary');
        }
      },
    })
  );
  app.use(async (ctx, next) => {
    await next();
    // 仅对无扩展名的页面路由做 SPA 兜底；缺失的 .glb/.jpg/.js 等静态资源返回真实 404，
    // 避免 Loader 拿到 index.html 后报晦涩的解析错误
    if (
      ctx.status === 404 &&
      (ctx.method === 'GET' || ctx.method === 'HEAD') &&
      !ctx.path.startsWith('/api/') &&
      path.extname(ctx.path) === '' &&
      fs.existsSync(INDEX_HTML)
    ) {
      ctx.set('Cache-Control', 'no-cache');
      ctx.type = 'html';
      ctx.body = fs.createReadStream(INDEX_HTML);
    }
  });
}

const server = http.createServer(app.callback());
// 单帧上限 16KB（ws 默认 100MB）；move/chat 帧正常 < 2KB
const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });

// 心跳：30s 未回 pong 的僵尸连接直接 terminate
const wsHeartbeat = setInterval(() => {
  for (const client of wss.clients) {
    if (client.isAlive === false) {
      client.terminate();
      continue;
    }
    client.isAlive = false;
    try {
      client.ping();
    } catch {
      // ignore
    }
  }
}, 30000);
wsHeartbeat.unref();

function broadcastToRoom(roomCode, senderWs, payloadObj) {
  const raw = JSON.stringify(payloadObj);
  for (const client of wss.clients) {
    if (client !== senderWs && client.readyState === 1 && client.roomCode === roomCode) {
      client.send(raw);
    }
  }
}

server.on('upgrade', (req, socket, head) => {
  const cookies = parseCookieHeader(req.headers.cookie);
  const uid =
    sanitizeToken(cookies[COOKIE_NAME]) || 'trv_' + crypto.randomBytes(8).toString('hex');
  const guest = {
    userId: uid,
    email: '',
    name: makeDefaultGuestName(uid),
  };
  wss.handleUpgrade(req, socket, head, (ws) => {
    ws.ssoUser = guest;
    ws.roomCode = 'WORLD';
    ws.tabId = 'main';
    wss.emit('connection', ws, req);
  });
});

const WS_MSG_LIMIT_PER_SEC = 30;

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.msgWindowStart = Date.now();
  ws.msgCount = 0;
  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('close', () => {
    if (!ws.ssoUser) return;
    const clientKey = `${ws.ssoUser.userId}:${ws.tabId}`;
    const peer = activePeers.get(clientKey);
    // 同一 tab 可能已经用新连接重连，只有当没有其它活跃连接属于该 clientKey 时才移除
    const stillConnected = Array.from(wss.clients).some(
      (c) => c !== ws && c.readyState === 1 && c.ssoUser && `${c.ssoUser.userId}:${c.tabId}` === clientKey
    );
    if (peer && !stillConnected) {
      activePeers.delete(clientKey);
      broadcastToRoom(peer.roomCode, ws, { type: 'peer_leave', key: clientKey });
    }
  });

  ws.on('error', () => {
    // 'close' 会随后触发，这里仅防止未捕获异常
  });

  ws.on('message', (raw) => {
    // 简单限流：每连接每秒最多 WS_MSG_LIMIT_PER_SEC 帧，超出直接丢弃
    const nowTs = Date.now();
    if (nowTs - ws.msgWindowStart >= 1000) {
      ws.msgWindowStart = nowTs;
      ws.msgCount = 0;
    }
    ws.msgCount += 1;
    if (ws.msgCount > WS_MSG_LIMIT_PER_SEC) return;

    try {
      const msg = JSON.parse(String(raw));
      if (!msg || !ws.ssoUser) return;

      if (msg.type === 'join') {
        ws.roomCode = normalizeRoomCode(msg.roomCode);
        ws.tabId = String(msg.tabId || 'main').slice(0, 24);
        return;
      }

      if (msg.type === 'move') {
        const rec = upsertPeerRecord(ws.ssoUser, msg);
        ws.roomCode = rec.roomCode;
        ws.tabId = String(msg.tabId || 'main').slice(0, 24);
        broadcastToRoom(rec.roomCode, ws, {
          type: 'peer_move',
          peer: serializePeer(rec),
        });
      } else if (msg.type === 'chat') {
        const chatItem = appendRoomChat(ws.ssoUser, {
          ...msg,
          roomCode: ws.roomCode,
          tabId: ws.tabId,
        });
        if (chatItem) {
          broadcastToRoom(chatItem.roomCode, null, { type: 'chat', chat: chatItem });
        }
      } else if (msg.type === 'spectacle') {
        const landmarkId = String(msg.landmarkId || 'louvre').slice(0, 48);
        broadcastToRoom(ws.roomCode, ws, {
          type: 'spectacle',
          landmarkId,
          senderKey: `${ws.ssoUser.userId}:${ws.tabId}`,
          senderName: String(msg.nickname || ws.ssoUser.name || '旅人').slice(0, 24),
          ts: Date.now(),
        });
      }
    } catch {
      // ignore malformed frame
    }
  });
});

server.listen(PORT, HOST, () => {
  console.log(`[terra-odyssey] listening on http://${HOST}:${PORT}`);
});
