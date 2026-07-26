'use strict';

const http = require('http');
const crypto = require('crypto');
const {Pool} = require('pg');

const PORT = Number(process.env.PORT || 3100);
const HOST = process.env.HOST || '0.0.0.0';
const DATABASE_URL = process.env.DATABASE_URL || '';

const REGION_CONFIG = [
  {
    id: 'eu',
    label: 'Avrupa',
    location: 'Frankfurt',
    url: process.env.GAME_EU_URL || 'https://pwc26-armansivri-eu-0726.onrender.com',
    note: 'Türkiye ve Avrupa için önerilir.'
  },
  {
    id: 'asia',
    label: 'Asya',
    location: 'Singapur',
    url: process.env.GAME_ASIA_URL || 'https://pwc26-armansivri-asia-0726.onrender.com',
    note: 'Asya ve Okyanusya için önerilir.'
  },
  {
    id: 'america',
    label: 'Amerika',
    location: 'Virginia',
    url: process.env.GAME_AMERICA_URL || 'https://pwc26-armansivri-us-0726.onrender.com',
    note: 'Kuzey ve Güney Amerika için önerilir.'
  }
];

if (!DATABASE_URL) {
  console.error('DATABASE_URL tanımlı değil.');
  process.exit(1);
}

const pool = new Pool({
  connectionString: DATABASE_URL,
  max: 10,
  connectionTimeoutMillis: 15000,
  idleTimeoutMillis: 30000
});

function randomId() {
  return crypto.randomUUID();
}

function randomToken() {
  return crypto.randomBytes(32).toString('base64url');
}

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function normalizeUsername(value) {
  const display = String(value || '').normalize('NFKC').trim().replace(/\s+/g, '');
  if (!/^[\p{L}\p{N}_]{3,18}$/u.test(display)) return null;
  return {display, key: display.toLocaleLowerCase('tr-TR')};
}

function headers(extra = {}) {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': 'no-store',
    ...extra
  };
}

function sendJson(res, status, data) {
  res.writeHead(status, headers({'Content-Type': 'application/json; charset=utf-8'}));
  res.end(JSON.stringify(data));
}

function readJson(req, limit = 48 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('İstek çok büyük.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Geçersiz JSON.'));
      }
    });
    req.on('error', reject);
  });
}

async function initDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY,
      username VARCHAR(40) NOT NULL,
      username_key VARCHAR(40) UNIQUE NOT NULL,
      token_hash CHAR(64) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS relationships (
      id UUID PRIMARY KEY,
      user_a UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      user_b UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      requested_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status VARCHAR(16) NOT NULL CHECK (status IN ('pending','accepted')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(user_a, user_b),
      CHECK (user_a <> user_b)
    );

    CREATE TABLE IF NOT EXISTS match_invites (
      id UUID PRIMARY KEY,
      sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      receiver_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      region VARCHAR(16) NOT NULL,
      room_code VARCHAR(8) NOT NULL,
      status VARCHAR(16) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending','accepted','declined','expired')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      expires_at TIMESTAMPTZ NOT NULL
    );

    CREATE INDEX IF NOT EXISTS relationships_user_a_idx ON relationships(user_a);
    CREATE INDEX IF NOT EXISTS relationships_user_b_idx ON relationships(user_b);
    CREATE INDEX IF NOT EXISTS match_invites_receiver_idx ON match_invites(receiver_id, status);
  `);
}

async function authenticate(req, res) {
  const authorization = String(req.headers.authorization || '');
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    sendJson(res, 401, {ok: false, error: 'Hesap oturumu bulunamadı.'});
    return null;
  }

  const tokenHash = hashToken(match[1]);
  const result = await pool.query(
    `UPDATE users
     SET last_seen = NOW()
     WHERE token_hash = $1
     RETURNING id, username, created_at, last_seen`,
    [tokenHash]
  );

  if (!result.rowCount) {
    sendJson(res, 401, {ok: false, error: 'Hesap oturumu geçersiz.'});
    return null;
  }
  return result.rows[0];
}

function orderedPair(first, second) {
  return String(first) < String(second) ? [first, second] : [second, first];
}

async function isFriend(userId, targetId) {
  const [a, b] = orderedPair(userId, targetId);
  const result = await pool.query(
    `SELECT 1 FROM relationships
     WHERE user_a = $1 AND user_b = $2 AND status = 'accepted'`,
    [a, b]
  );
  return result.rowCount > 0;
}

async function socialSnapshot(user) {
  await pool.query(
    `UPDATE match_invites
     SET status = 'expired'
     WHERE status = 'pending' AND expires_at <= NOW()`
  );

  const friendsResult = await pool.query(
    `SELECT u.username, u.last_seen
     FROM relationships r
     JOIN users u
       ON u.id = CASE WHEN r.user_a = $1 THEN r.user_b ELSE r.user_a END
     WHERE (r.user_a = $1 OR r.user_b = $1)
       AND r.status = 'accepted'
     ORDER BY LOWER(u.username)`,
    [user.id]
  );

  const requestsResult = await pool.query(
    `SELECT r.id, r.requested_by, u.username
     FROM relationships r
     JOIN users u
       ON u.id = CASE WHEN r.user_a = $1 THEN r.user_b ELSE r.user_a END
     WHERE (r.user_a = $1 OR r.user_b = $1)
       AND r.status = 'pending'
     ORDER BY r.created_at DESC`,
    [user.id]
  );

  const incomingInvites = await pool.query(
    `SELECT m.id, m.region, m.room_code, m.created_at, m.expires_at,
            u.username AS from_username
     FROM match_invites m
     JOIN users u ON u.id = m.sender_id
     WHERE m.receiver_id = $1
       AND m.status = 'pending'
       AND m.expires_at > NOW()
     ORDER BY m.created_at DESC`,
    [user.id]
  );

  const sentInvites = await pool.query(
    `SELECT m.id, m.region, m.room_code, m.status, m.created_at, m.expires_at,
            u.username AS to_username
     FROM match_invites m
     JOIN users u ON u.id = m.receiver_id
     WHERE m.sender_id = $1
       AND m.created_at > NOW() - INTERVAL '20 minutes'
     ORDER BY m.created_at DESC
     LIMIT 20`,
    [user.id]
  );

  const now = Date.now();
  return {
    profile: {id: user.id, username: user.username},
    friends: friendsResult.rows.map(row => ({
      username: row.username,
      online: now - new Date(row.last_seen).getTime() < 55000
    })),
    incomingRequests: requestsResult.rows
      .filter(row => row.requested_by !== user.id)
      .map(row => ({id: row.id, username: row.username})),
    outgoingRequests: requestsResult.rows
      .filter(row => row.requested_by === user.id)
      .map(row => ({id: row.id, username: row.username})),
    incomingInvites: incomingInvites.rows.map(row => ({
      id: row.id,
      fromUsername: row.from_username,
      region: row.region,
      roomCode: row.room_code,
      expiresAt: row.expires_at
    })),
    sentInvites: sentInvites.rows.map(row => ({
      id: row.id,
      toUsername: row.to_username,
      region: row.region,
      status: row.status,
      expiresAt: row.expires_at
    }))
  };
}

async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, headers());
    res.end();
    return;
  }

  let url;
  try {
    url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  } catch {
    sendJson(res, 400, {ok: false, error: 'Geçersiz istek.'});
    return;
  }

  try {
    if (req.method === 'GET' && url.pathname === '/health') {
      const db = await pool.query('SELECT NOW() AS now');
      const count = await pool.query('SELECT COUNT(*)::int AS count FROM users');
      sendJson(res, 200, {
        ok: true,
        service: 'pwc26-account',
        database: Boolean(db.rows[0]?.now),
        userCount: count.rows[0]?.count || 0,
        regions: REGION_CONFIG.length
      });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/config') {
      sendJson(res, 200, {ok: true, regions: REGION_CONFIG});
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/register') {
      const body = await readJson(req);
      const normalized = normalizeUsername(body.username);
      if (!normalized) {
        sendJson(res, 400, {
          ok: false,
          error: 'Kullanıcı adı 3–18 karakter olmalı; harf, rakam ve alt çizgi kullanılabilir.'
        });
        return;
      }

      const token = randomToken();
      const userId = randomId();
      try {
        const result = await pool.query(
          `INSERT INTO users (id, username, username_key, token_hash)
           VALUES ($1, $2, $3, $4)
           RETURNING id, username`,
          [userId, normalized.display, normalized.key, hashToken(token)]
        );
        sendJson(res, 201, {
          ok: true,
          account: {
            id: result.rows[0].id,
            username: result.rows[0].username,
            token
          }
        });
      } catch (error) {
        if (error.code === '23505') {
          sendJson(res, 409, {ok: false, error: 'Bu kullanıcı adı daha önce alınmış.'});
          return;
        }
        throw error;
      }
      return;
    }

    const user = await authenticate(req, res);
    if (!user) return;

    if (req.method === 'GET' && url.pathname === '/api/me') {
      sendJson(res, 200, {
        ok: true,
        profile: {id: user.id, username: user.username}
      });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/heartbeat') {
      sendJson(res, 200, {ok: true});
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/social') {
      sendJson(res, 200, {ok: true, ...(await socialSnapshot(user))});
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/friends/request') {
      const body = await readJson(req);
      const normalized = normalizeUsername(body.username);
      if (!normalized) {
        sendJson(res, 400, {ok: false, error: 'Geçerli bir kullanıcı adı yaz.'});
        return;
      }

      const targetResult = await pool.query(
        `SELECT id, username FROM users WHERE username_key = $1`,
        [normalized.key]
      );
      if (!targetResult.rowCount) {
        sendJson(res, 404, {ok: false, error: 'Kullanıcı bulunamadı.'});
        return;
      }
      const target = targetResult.rows[0];
      if (target.id === user.id) {
        sendJson(res, 400, {ok: false, error: 'Kendini arkadaş olarak ekleyemezsin.'});
        return;
      }

      const [a, b] = orderedPair(user.id, target.id);
      const existing = await pool.query(
        `SELECT id, requested_by, status
         FROM relationships
         WHERE user_a = $1 AND user_b = $2`,
        [a, b]
      );

      if (!existing.rowCount) {
        await pool.query(
          `INSERT INTO relationships
           (id, user_a, user_b, requested_by, status)
           VALUES ($1, $2, $3, $4, 'pending')`,
          [randomId(), a, b, user.id]
        );
        sendJson(res, 201, {ok: true, message: 'Arkadaşlık isteği gönderildi.'});
        return;
      }

      const relation = existing.rows[0];
      if (relation.status === 'accepted') {
        sendJson(res, 200, {ok: true, message: 'Zaten arkadaşsınız.'});
        return;
      }
      if (relation.requested_by === user.id) {
        sendJson(res, 200, {ok: true, message: 'İstek zaten gönderilmiş.'});
        return;
      }

      await pool.query(
        `UPDATE relationships
         SET status = 'accepted', updated_at = NOW()
         WHERE id = $1`,
        [relation.id]
      );
      sendJson(res, 200, {ok: true, message: 'Karşılıklı istek eşleşti; artık arkadaşsınız.'});
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/friends/respond') {
      const body = await readJson(req);
      const requestId = String(body.requestId || '');
      const relation = await pool.query(
        `SELECT id, requested_by
         FROM relationships
         WHERE id = $1
           AND status = 'pending'
           AND (user_a = $2 OR user_b = $2)`,
        [requestId, user.id]
      );
      if (!relation.rowCount || relation.rows[0].requested_by === user.id) {
        sendJson(res, 404, {ok: false, error: 'Arkadaşlık isteği bulunamadı.'});
        return;
      }

      if (body.accept) {
        await pool.query(
          `UPDATE relationships
           SET status = 'accepted', updated_at = NOW()
           WHERE id = $1`,
          [requestId]
        );
      } else {
        await pool.query(`DELETE FROM relationships WHERE id = $1`, [requestId]);
      }
      sendJson(res, 200, {ok: true});
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/matches/invite') {
      const body = await readJson(req);
      const normalized = normalizeUsername(body.toUsername);
      const region = String(body.region || '');
      const roomCode = String(body.roomCode || '').toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6);

      if (!normalized || !REGION_CONFIG.some(item => item.id === region) || roomCode.length !== 6) {
        sendJson(res, 400, {ok: false, error: 'Maç daveti bilgileri geçersiz.'});
        return;
      }

      const targetResult = await pool.query(
        `SELECT id, username FROM users WHERE username_key = $1`,
        [normalized.key]
      );
      if (!targetResult.rowCount) {
        sendJson(res, 404, {ok: false, error: 'Arkadaş bulunamadı.'});
        return;
      }
      const target = targetResult.rows[0];

      if (!(await isFriend(user.id, target.id))) {
        sendJson(res, 403, {ok: false, error: 'Maç daveti için önce arkadaş olmalısınız.'});
        return;
      }

      await pool.query(
        `UPDATE match_invites
         SET status = 'expired'
         WHERE sender_id = $1 AND receiver_id = $2 AND status = 'pending'`,
        [user.id, target.id]
      );

      const inviteId = randomId();
      await pool.query(
        `INSERT INTO match_invites
         (id, sender_id, receiver_id, region, room_code, expires_at)
         VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '8 minutes')`,
        [inviteId, user.id, target.id, region, roomCode]
      );

      sendJson(res, 201, {
        ok: true,
        invite: {id: inviteId, toUsername: target.username, region, roomCode}
      });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/matches/respond') {
      const body = await readJson(req);
      const inviteId = String(body.inviteId || '');
      const inviteResult = await pool.query(
        `SELECT m.id, m.region, m.room_code, m.expires_at, m.status,
                u.username AS from_username
         FROM match_invites m
         JOIN users u ON u.id = m.sender_id
         WHERE m.id = $1 AND m.receiver_id = $2`,
        [inviteId, user.id]
      );

      if (!inviteResult.rowCount) {
        sendJson(res, 404, {ok: false, error: 'Maç daveti bulunamadı.'});
        return;
      }

      const invite = inviteResult.rows[0];
      if (invite.status !== 'pending' || new Date(invite.expires_at).getTime() <= Date.now()) {
        await pool.query(
          `UPDATE match_invites SET status = 'expired' WHERE id = $1`,
          [inviteId]
        );
        sendJson(res, 410, {ok: false, error: 'Maç davetinin süresi dolmuş.'});
        return;
      }

      const status = body.accept ? 'accepted' : 'declined';
      await pool.query(
        `UPDATE match_invites SET status = $1 WHERE id = $2`,
        [status, inviteId]
      );

      sendJson(res, 200, {
        ok: true,
        accepted: Boolean(body.accept),
        match: body.accept ? {
          region: invite.region,
          roomCode: invite.room_code,
          fromUsername: invite.from_username
        } : null
      });
      return;
    }

    sendJson(res, 404, {ok: false, error: 'API yolu bulunamadı.'});
  } catch (error) {
    console.error(error);
    if (!res.headersSent) {
      sendJson(res, 500, {ok: false, error: 'Sunucuda beklenmeyen bir hata oluştu.'});
    } else {
      res.end();
    }
  }
}

const server = http.createServer(handler);

initDatabase()
  .then(() => {
    server.listen(PORT, HOST, () => {
      console.log(`PWC26 account service: http://${HOST}:${PORT}`);
    });
  })
  .catch(error => {
    console.error('Veritabanı başlatılamadı:', error);
    process.exit(1);
  });

const cleanup = setInterval(async () => {
  try {
    await pool.query(
      `UPDATE match_invites
       SET status = 'expired'
       WHERE status = 'pending' AND expires_at <= NOW()`
    );
  } catch (error) {
    console.error('Davet temizleme hatası:', error.message);
  }
}, 60000);
cleanup.unref();

async function shutdown() {
  clearInterval(cleanup);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
