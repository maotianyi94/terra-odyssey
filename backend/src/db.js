'use strict';

const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

/**
 * 公网版存储引擎：
 * - 若配置了 DATABASE_URL，自动连接云端 PostgreSQL（Render / Railway / Neon / Supabase）
 * - 未配置 DATABASE_URL 时，自动持久化至 backend/data/public-store.json（重启不丢存档与漂流瓶足迹）
 */
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const STORE_FILE = path.join(DATA_DIR, 'public-store.json');
let flushTimer = null;

function loadLocalJsonStore() {
  try {
    if (!fs.existsSync(STORE_FILE)) return null;
    return JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
  } catch {
    return null;
  }
}

function scheduleFlushLocalStore() {
  if (process.env.DATABASE_URL) return;
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const payload = {
        travelers: Array.from(memTravelers.entries()),
        footprints: memFootprints,
      };
      fs.writeFileSync(STORE_FILE, JSON.stringify(payload, null, 2), 'utf8');
    } catch (err) {
      console.warn('[db] failed writing local store:', err.message);
    }
  }, 400);
  if (typeof flushTimer.unref === 'function') flushTimer.unref();
}

let pool = null;
let schemaPromise = null;

const DEFAULT_AVATAR = {
  nickname: '寰宇旅人',
  title: '追光漫游者',
  bodyModel: 'female',
  skinColor: '#f3cfb6',
  hairStyle: 'natural',
  hairColor: '#2c221e',
  hatColor: '#9e2a2b',
  outfitStyle: 'parisian',
  primaryColor: '#1d3557',
  accentColor: '#e9c46a',
  accessory: 'none',
};

const SEED_FOOTPRINTS = [
  {
    seedKey: 'seed_louvre_1',
    ssoId: 'seed_curator_1',
    authorName: 'Camille · 艺术史旅人',
    authorAvatar: { ...DEFAULT_AVATAR, outfitStyle: 'parisian', hatColor: '#8b2635' },
    landmarkId: 'louvre',
    lat: 48.8606,
    lng: 2.3376,
    posX: 8.5,
    posZ: 14.0,
    season: 'autumn',
    timeOfDay: 18.4,
    message: '日落时分站在拿破仑广场喷泉边，贝聿铭的玻璃金字塔把暮色切成673片琥珀光，古典与现代在此刻和解。',
    mood: '赞叹',
    likes: 28,
  },
  {
    seedKey: 'seed_versailles_1',
    ssoId: 'seed_curator_2',
    authorName: 'Henri · 园林漫步者',
    authorAvatar: { ...DEFAULT_AVATAR, outfitStyle: 'royal', primaryColor: '#2b3a67', accessory: 'scarf' },
    landmarkId: 'versailles',
    lat: 48.8049,
    lng: 2.1204,
    posX: -6.0,
    posZ: 16.5,
    season: 'spring',
    timeOfDay: 17.8,
    message: '从镜厅的拱窗望向阿波罗喷泉与大运河，夕阳正好沿着勒诺特尔设计的几何轴线铺满整座宫殿。',
    mood: '沉醉',
    likes: 34,
  },
  {
    seedKey: 'seed_tromso_1',
    ssoId: 'seed_curator_3',
    authorName: 'Astrid · 追极光的人',
    authorAvatar: { ...DEFAULT_AVATAR, outfitStyle: 'arctic', primaryColor: '#e07a5f', accessory: 'backpack' },
    landmarkId: 'tromso',
    lat: 69.6492,
    lng: 18.9553,
    posX: 5.0,
    posZ: 11.0,
    season: 'winter',
    timeOfDay: 23.2,
    message: '坐在特罗姆瑟峡湾篝火旁等到了557.7nm翠绿极光爆发！海面像一面流动的翡翠镜子，抬头就是北斗七星。',
    mood: '治愈',
    likes: 52,
  },
  {
    seedKey: 'seed_santorini_1',
    ssoId: 'seed_curator_4',
    authorName: 'Elena · 爱琴海来信',
    authorAvatar: { ...DEFAULT_AVATAR, outfitStyle: 'resort', primaryColor: '#3a86ff', hatColor: '#f4e285' },
    landmarkId: 'santorini',
    lat: 36.4618,
    lng: 25.3753,
    posX: -7.5,
    posZ: 12.0,
    season: 'summer',
    timeOfDay: 6.1,
    message: '在伊亚蓝顶教堂的悬崖台阶坐着看日出，爱琴海从深邃靛蓝慢慢染成玫瑰金，海浪声让人忘掉一切疲惫。',
    mood: '宁静',
    likes: 41,
  },
  {
    seedKey: 'seed_fuji_1',
    ssoId: 'seed_curator_5',
    authorName: 'Sora · 四季巡礼',
    authorAvatar: { ...DEFAULT_AVATAR, outfitStyle: 'parisian', primaryColor: '#457b9d', accessory: 'camera' },
    landmarkId: 'fuji',
    lat: 35.5012,
    lng: 138.8013,
    posX: 9.0,
    posZ: 13.0,
    season: 'spring',
    timeOfDay: 6.3,
    message: '切换到春天清晨六点，漫天樱花花瓣飘过朱红五重塔，远处的雪顶刚好被朝阳染成北斋笔下的赤富士！',
    mood: '浪漫',
    likes: 39,
  },
  {
    seedKey: 'seed_giza_1',
    ssoId: 'seed_curator_6',
    authorName: 'Tariq · 观星行者',
    authorAvatar: { ...DEFAULT_AVATAR, outfitStyle: 'resort', primaryColor: '#bc6c25', accessory: 'backpack' },
    landmarkId: 'giza',
    lat: 29.9792,
    lng: 31.1342,
    posX: 12.0,
    posZ: 18.0,
    season: 'autumn',
    timeOfDay: 22.0,
    message: '深夜十点的吉萨高原，猎户座腰带三星正悬在胡夫、哈夫拉与孟卡拉三座金字塔顶端，四千五百年的凝望。',
    mood: '敬畏',
    likes: 46,
  },
];

const savedLocal = loadLocalJsonStore();
const memTravelers = new Map(
  Array.isArray(savedLocal?.travelers) ? savedLocal.travelers : []
);
const memFootprints =
  Array.isArray(savedLocal?.footprints) && savedLocal.footprints.length > 0
    ? savedLocal.footprints
    : SEED_FOOTPRINTS.map((item, idx) => ({
        id: idx + 1,
        ssoId: item.ssoId,
        authorName: item.authorName,
        authorAvatar: item.authorAvatar,
        landmarkId: item.landmarkId,
        lat: item.lat,
        lng: item.lng,
        posX: item.posX,
        posZ: item.posZ,
        season: item.season,
        timeOfDay: item.timeOfDay,
        message: item.message,
        mood: item.mood,
        likes: item.likes,
        createdAt: new Date(Date.now() - (6 - idx) * 3600 * 1000).toISOString(),
      }));

function getPool() {
  if (pool) return pool;
  const connStr = (process.env.DATABASE_URL || '').trim();
  if (!connStr) return null;

  const useSsl = !/localhost|127\.0\.0\.1/.test(connStr);
  pool = new Pool({
    connectionString: connStr,
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });

  pool.on('error', (err) => {
    console.error('[db] unexpected pool error:', err.message);
  });

  return pool;
}

if (!process.env.DATABASE_URL) {
  console.log('[db] DATABASE_URL 未配置，已启用本地 JSON 持久化存储:', STORE_FILE);
}

// 缓存 Promise（而非布尔标志）：首次并发请求共享同一次 DDL，避免并发 CREATE TABLE 触发
// pg_type 唯一约束冲突；失败时清空缓存以便下次请求重试
function ensureSchema() {
  const activePool = getPool();
  if (!activePool) return Promise.resolve();
  if (!schemaPromise) {
    schemaPromise = runSchemaMigration(activePool).catch((err) => {
      schemaPromise = null;
      throw err;
    });
  }
  return schemaPromise;
}

async function runSchemaMigration(activePool) {
  await activePool.query(`
    CREATE TABLE IF NOT EXISTS terra_travelers (
      sso_id TEXT PRIMARY KEY,
      email TEXT NOT NULL DEFAULT '',
      nickname TEXT NOT NULL,
      avatar_json JSONB NOT NULL DEFAULT '{}'::jsonb,
      visited_landmarks JSONB NOT NULL DEFAULT '["louvre"]'::jsonb,
      flight_km DOUBLE PRECISION NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS terra_footprints (
      id SERIAL PRIMARY KEY,
      seed_key TEXT UNIQUE,
      sso_id TEXT NOT NULL,
      author_name TEXT NOT NULL,
      author_avatar JSONB NOT NULL DEFAULT '{}'::jsonb,
      landmark_id TEXT NOT NULL,
      lat DOUBLE PRECISION NOT NULL DEFAULT 0,
      lng DOUBLE PRECISION NOT NULL DEFAULT 0,
      pos_x DOUBLE PRECISION NOT NULL DEFAULT 0,
      pos_z DOUBLE PRECISION NOT NULL DEFAULT 0,
      season TEXT NOT NULL DEFAULT 'spring',
      time_of_day DOUBLE PRECISION NOT NULL DEFAULT 12,
      message TEXT NOT NULL,
      mood TEXT NOT NULL DEFAULT '赞叹',
      likes INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE terra_travelers ADD COLUMN IF NOT EXISTS last_stay_json JSONB;
    ALTER TABLE terra_footprints ADD COLUMN IF NOT EXISTS pos_y DOUBLE PRECISION;

    CREATE INDEX IF NOT EXISTS idx_terra_footprints_landmark ON terra_footprints(landmark_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS terra_footprint_likes (
      footprint_id INTEGER NOT NULL,
      sso_id TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (footprint_id, sso_id)
    );
  `);

  for (const item of SEED_FOOTPRINTS) {
    await activePool.query(
      `
      INSERT INTO terra_footprints (
        seed_key, sso_id, author_name, author_avatar, landmark_id,
        lat, lng, pos_x, pos_z, season, time_of_day, message, mood, likes
      )
      VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      ON CONFLICT (seed_key) DO NOTHING
      `,
      [
        item.seedKey,
        item.ssoId,
        item.authorName,
        JSON.stringify(item.authorAvatar),
        item.landmarkId,
        item.lat,
        item.lng,
        item.posX,
        item.posZ,
        item.season,
        item.timeOfDay,
        item.message,
        item.mood,
        item.likes,
      ]
    );
  }
}

function sanitizeLastStay(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const { id, lat, lng, view } = raw;
  if (typeof id !== 'string' || !id || id.length > 64) return null;
  if (!view || typeof view !== 'object') return null;
  const nums = [lat, lng, view.x, view.y, view.z, view.yaw, view.pitch, view.heading, view.zoom];
  if (!nums.every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180 || Math.abs(view.y) > 55) return null;
  return {
    id: id.slice(0, 64),
    lat: Number(lat),
    lng: Number(lng),
    view: {
      x: Number(view.x),
      y: Number(view.y),
      z: Number(view.z),
      yaw: Number(view.yaw),
      pitch: Number(view.pitch),
      heading: Number(view.heading),
      zoom: Number(view.zoom),
      first: Boolean(view.first),
    },
  };
}

async function upsertTraveler(ssoUser) {
  await ensureSchema();
  const activePool = getPool();
  const defaultAvatar = { ...DEFAULT_AVATAR, nickname: ssoUser.name || '寰宇旅人' };

  if (!activePool) {
    const existing = memTravelers.get(ssoUser.userId);
    if (existing) {
      existing.email = ssoUser.email;
      return existing;
    }
    const created = {
      ssoId: ssoUser.userId,
      email: ssoUser.email,
      nickname: ssoUser.name,
      avatar: defaultAvatar,
      visitedLandmarks: ['louvre'],
      flightKm: 0,
      lastStay: null,
    };
    memTravelers.set(ssoUser.userId, created);
    scheduleFlushLocalStore();
    return created;
  }

  const res = await activePool.query(
    `
    INSERT INTO terra_travelers (sso_id, email, nickname, avatar_json, visited_landmarks, flight_km, updated_at)
    VALUES ($1, $2, $3, $4::jsonb, '["louvre"]'::jsonb, 0, NOW())
    ON CONFLICT (sso_id) DO UPDATE SET
      email = EXCLUDED.email,
      nickname = EXCLUDED.nickname,
      updated_at = NOW()
    RETURNING sso_id, email, nickname, avatar_json, visited_landmarks, flight_km, last_stay_json
    `,
    [ssoUser.userId, ssoUser.email || '', ssoUser.name || '寰宇旅人', JSON.stringify(defaultAvatar)]
  );

  const row = res.rows[0];
  return {
    ssoId: row.sso_id,
    email: row.email,
    nickname: row.nickname,
    avatar: row.avatar_json && Object.keys(row.avatar_json).length ? row.avatar_json : defaultAvatar,
    visitedLandmarks: Array.isArray(row.visited_landmarks) ? row.visited_landmarks : ['louvre'],
    flightKm: Number(row.flight_km || 0),
    lastStay: row.last_stay_json || null,
  };
}

async function updateTravelerProfile(ssoUser, payload) {
  await ensureSchema();
  const traveler = await upsertTraveler(ssoUser);
  const activePool = getPool();
  const current = activePool ? traveler : memTravelers.get(ssoUser.userId);
  const patch = payload.avatar && typeof payload.avatar === 'object' && !Array.isArray(payload.avatar)
    ? payload.avatar : {};
  const visits = Array.isArray(payload.visitedLandmarks)
    ? payload.visitedLandmarks.filter((id) => typeof id === 'string' && id).slice(0, 50)
    : [];
  const added = Number(payload.addFlightKm);
  const addKm = Number.isFinite(added) ? Math.max(0, added) : 0;
  const cleanStay = sanitizeLastStay(payload.lastStay);
  if (!activePool) {
    const visitedLandmarks = [...new Set([...current.visitedLandmarks, ...visits])].slice(0, 50);
    const flightKm = Math.round((current.flightKm + addKm) * 10) / 10;
    const avatar = { ...current.avatar, ...patch };
    const lastStay = cleanStay || current.lastStay || null;
    const next = { ...current, avatar, visitedLandmarks, flightKm, lastStay };
    memTravelers.set(ssoUser.userId, next);
    scheduleFlushLocalStore();
    return next;
  }

  // A landing, stay checkpoint and wardrobe save can overlap. Merge against the row at update time.
  const res = await activePool.query(
    `
    UPDATE terra_travelers
    SET avatar_json = (CASE WHEN avatar_json = '{}'::jsonb THEN $2::jsonb ELSE avatar_json END) || $3::jsonb,
        visited_landmarks = CASE WHEN $4::jsonb IS NULL THEN visited_landmarks
          ELSE to_jsonb(ARRAY(
            SELECT id FROM jsonb_array_elements_text(visited_landmarks || $4::jsonb)
              WITH ORDINALITY AS places(id, seq)
            GROUP BY id ORDER BY min(seq) LIMIT 50
          )) END,
        flight_km = CASE WHEN $5::double precision > 0
                         THEN round((flight_km + $5)::numeric, 1)::double precision
                         ELSE flight_km END,
        last_stay_json = COALESCE($6::jsonb, last_stay_json),
        updated_at = NOW()
    WHERE sso_id = $1
    RETURNING sso_id, email, nickname, avatar_json, visited_landmarks, flight_km, last_stay_json
    `,
    [
      ssoUser.userId,
      JSON.stringify(current.avatar),
      JSON.stringify(patch),
      visits.length ? JSON.stringify(visits) : null,
      addKm,
      cleanStay ? JSON.stringify(cleanStay) : null,
    ]
  );

  const row = res.rows[0];
  return {
    ssoId: row.sso_id,
    email: row.email,
    nickname: row.nickname,
    avatar: row.avatar_json,
    visitedLandmarks: row.visited_landmarks,
    flightKm: Number(row.flight_km || 0),
    lastStay: row.last_stay_json || null,
  };
}

async function listFootprints(landmarkId) {
  await ensureSchema();
  const activePool = getPool();
  if (!activePool) {
    const filtered = landmarkId
      ? memFootprints.filter((f) => f.landmarkId === landmarkId)
      : memFootprints;
    return filtered.slice().reverse().slice(0, 40);
  }

  const res = landmarkId
    ? await activePool.query(
        `
        SELECT id, sso_id, author_name, author_avatar, landmark_id, lat, lng,
               pos_x, pos_y, pos_z, season, time_of_day, message, mood, likes, created_at
        FROM terra_footprints
        WHERE landmark_id = $1
        ORDER BY created_at DESC
        LIMIT 40
        `,
        [landmarkId]
      )
    : await activePool.query(
        `
        SELECT id, sso_id, author_name, author_avatar, landmark_id, lat, lng,
               pos_x, pos_y, pos_z, season, time_of_day, message, mood, likes, created_at
        FROM terra_footprints
        ORDER BY created_at DESC
        LIMIT 60
        `
      );

  return res.rows.map((r) => ({
    id: r.id,
    ssoId: r.sso_id,
    authorName: r.author_name,
    authorAvatar: r.author_avatar || DEFAULT_AVATAR,
    landmarkId: r.landmark_id,
    lat: Number(r.lat),
    lng: Number(r.lng),
    posX: Number(r.pos_x),
    posY: r.pos_y == null ? null : Number(r.pos_y),
    posZ: Number(r.pos_z),
    season: r.season,
    timeOfDay: Number(r.time_of_day),
    message: r.message,
    mood: r.mood,
    likes: Number(r.likes || 0),
    createdAt: r.created_at,
  }));
}

async function createFootprint(ssoUser, payload) {
  await ensureSchema();
  const traveler = await upsertTraveler(ssoUser);
  const cleanMsg = String(payload.message || '').trim().slice(0, 280);
  if (!cleanMsg) {
    const err = new Error('留言内容不能为空');
    err.status = 400;
    throw err;
  }

  const record = {
    ssoId: ssoUser.userId,
    authorName: (traveler.avatar && traveler.avatar.nickname) || ssoUser.name || '寰宇旅人',
    authorAvatar: traveler.avatar || DEFAULT_AVATAR,
    landmarkId: String(payload.landmarkId || 'louvre').slice(0, 48),
    lat: Number(payload.lat || 0),
    lng: Number(payload.lng || 0),
    posX: Number(payload.posX || 0),
    posY: Number.isFinite(payload.posY) ? Math.max(-10, Math.min(19, payload.posY)) : null,
    posZ: Number(payload.posZ || 0),
    season: String(payload.season || 'spring').slice(0, 16),
    timeOfDay: Number(payload.timeOfDay ?? 12),
    message: cleanMsg,
    mood: String(payload.mood || '赞叹').slice(0, 16),
  };

  const activePool = getPool();
  if (!activePool) {
    const item = {
      id: memFootprints.length + 1,
      ...record,
      likes: 1,
      createdAt: new Date().toISOString(),
    };
    memFootprints.push(item);
    scheduleFlushLocalStore();
    return item;
  }

  const res = await activePool.query(
    `
    INSERT INTO terra_footprints (
      sso_id, author_name, author_avatar, landmark_id, lat, lng,
      pos_x, pos_z, season, time_of_day, message, mood, pos_y, likes
    )
    VALUES ($1, $2, $3::jsonb, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 1)
    ON CONFLICT (seed_key) DO NOTHING
    RETURNING id, sso_id, author_name, author_avatar, landmark_id, lat, lng,
              pos_x, pos_y, pos_z, season, time_of_day, message, mood, likes, created_at
    `,
    [
      record.ssoId,
      record.authorName,
      JSON.stringify(record.authorAvatar),
      record.landmarkId,
      record.lat,
      record.lng,
      record.posX,
      record.posZ,
      record.season,
      record.timeOfDay,
      record.message,
      record.mood,
      record.posY,
    ]
  );

  const r = res.rows[0];
  return {
    id: r.id,
    ssoId: r.sso_id,
    authorName: r.author_name,
    authorAvatar: r.author_avatar,
    landmarkId: r.landmark_id,
    lat: Number(r.lat),
    lng: Number(r.lng),
    posX: Number(r.pos_x),
    posY: r.pos_y == null ? null : Number(r.pos_y),
    posZ: Number(r.pos_z),
    season: r.season,
    timeOfDay: Number(r.time_of_day),
    message: r.message,
    mood: r.mood,
    likes: Number(r.likes || 1),
    createdAt: r.created_at,
  };
}

async function likeFootprint(ssoUser, footprintId) {
  await ensureSchema();
  const idNum = Number(footprintId);
  const activePool = getPool();
  if (!activePool) {
    const item = memFootprints.find((f) => f.id === idNum);
    if (item) {
      item.likes += 1;
      scheduleFlushLocalStore();
    }
    return item ? item.likes : 0;
  }

  const insertRes = await activePool.query(
    `
    INSERT INTO terra_footprint_likes (footprint_id, sso_id)
    VALUES ($1, $2)
    ON CONFLICT (footprint_id, sso_id) DO NOTHING
    RETURNING footprint_id
    `,
    [idNum, ssoUser.userId]
  );

  if (insertRes.rowCount > 0) {
    const upd = await activePool.query(
      `UPDATE terra_footprints SET likes = likes + 1 WHERE id = $1 RETURNING likes`,
      [idNum]
    );
    return upd.rows[0] ? Number(upd.rows[0].likes) : 0;
  }

  const cur = await activePool.query(`SELECT likes FROM terra_footprints WHERE id = $1`, [idNum]);
  return cur.rows[0] ? Number(cur.rows[0].likes) : 0;
}

module.exports = {
  DEFAULT_AVATAR,
  getPool,
  ensureSchema,
  upsertTraveler,
  updateTravelerProfile,
  listFootprints,
  createFootprint,
  likeFootprint,
};
