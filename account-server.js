'use strict';

const http = require('http');
const crypto = require('crypto');
const {promisify} = require('util');
const {createStore} = require('./account-store');

const scryptAsync = promisify(crypto.scrypt);
const PORT = Number(process.env.PORT || 3100);
const HOST = process.env.HOST || '0.0.0.0';
const DATABASE_URL = String(process.env.DATABASE_URL || '').trim();
const SESSION_DAYS = Math.max(1, Number(process.env.SESSION_DAYS || 30));
const INVITE_MINUTES = Math.max(1, Number(process.env.INVITE_MINUTES || 8));
const ONLINE_WINDOW_SECONDS = Math.max(10, Number(process.env.ONLINE_WINDOW_SECONDS || 45));
const ALLOWED_ORIGINS = String(process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map(value => value.trim())
  .filter(Boolean);

const REGION_CONFIG = [
  {id: 'eu', label: 'Avrupa', location: 'Frankfurt', url: process.env.GAME_EU_URL || 'https://pwc26-armansivri-eu-0726.onrender.com', note: 'Türkiye ve Avrupa için önerilir.'},
  {id: 'asia', label: 'Asya', location: 'Singapur', url: process.env.GAME_ASIA_URL || 'https://pwc26-armansivri-asia-0726.onrender.com', note: 'Asya ve Okyanusya için önerilir.'},
  {id: 'america', label: 'Amerika', location: 'Virginia', url: process.env.GAME_AMERICA_URL || 'https://pwc26-armansivri-us-0726.onrender.com', note: 'Kuzey ve Güney Amerika için önerilir.'}
];

if (!DATABASE_URL) {
  console.error('DATABASE_URL tanımlı değil. Render hesabındaki mevcut PostgreSQL Internal Database URL değerini ekleyin.');
  process.exit(1);
}

const store = createStore(DATABASE_URL);
const rateBuckets = new Map();

function clientIp(req) {
  return String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown').split(',')[0].trim();
}

function consumeRateLimit(req, scope, limit, windowMs) {
  const key = `${scope}:${clientIp(req)}`;
  const now = Date.now();
  const current = rateBuckets.get(key);
  if (!current || current.resetAt <= now) {
    rateBuckets.set(key, {count: 1, resetAt: now + windowMs});
    return true;
  }
  current.count += 1;
  return current.count <= limit;
}

function nowIso() { return new Date().toISOString(); }
function addMinutes(minutes) { return new Date(Date.now() + minutes * 60 * 1000).toISOString(); }
function addDays(days) { return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString(); }
function randomId() { return crypto.randomUUID(); }
function randomToken() { return crypto.randomBytes(32).toString('base64url'); }
function hashToken(token) { return crypto.createHash('sha256').update(String(token)).digest('hex'); }

function normalizeUsername(value) {
  const display = String(value || '').normalize('NFKC').trim().replace(/\s+/g, '');
  if (!/^[\p{L}\p{N}_]{3,18}$/u.test(display)) return null;
  return {display, key: display.toLocaleLowerCase('tr-TR')};
}

function validatePassword(value) {
  const password = String(value || '');
  return password.length >= 8 && password.length <= 72 ? password : null;
}

async function derivePassword(password, saltHex) {
  const derived = await scryptAsync(password, Buffer.from(saltHex, 'hex'), 64);
  return Buffer.from(derived).toString('hex');
}

async function createPasswordRecord(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  return {salt, hash: await derivePassword(password, salt)};
}

async function verifyPassword(password, salt, expectedHash) {
  const actualHash = await derivePassword(password, salt);
  const actual = Buffer.from(actualHash, 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function isOriginAllowed(origin) {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.includes('*') || ALLOWED_ORIGINS.includes(origin)) return true;
  try {
    const parsed = new URL(origin);
    return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

function corsHeaders(req) {
  const origin = String(req.headers.origin || '');
  return {
    ...(origin && isOriginAllowed(origin) ? {'Access-Control-Allow-Origin': origin, Vary: 'Origin'} : {}),
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': 'no-store'
  };
}

function sendJson(req, res, status, data) {
  res.writeHead(status, {...corsHeaders(req), 'Content-Type': 'application/json; charset=utf-8'});
  res.end(JSON.stringify(data));
}

function readJson(req, limit = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', chunk => {
      total += chunk.length;
      if (total > limit) {
        reject(Object.assign(new Error('İstek çok büyük.'), {status: 413}));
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
        reject(Object.assign(new Error('Geçersiz JSON.'), {status: 400}));
      }
    });
    req.on('error', reject);
  });
}

async function issueSession(userId) {
  const token = randomToken();
  const now = nowIso();
  await store.createSession({
    id: randomId(), userId, tokenHash: hashToken(token), now, expiresAt: addDays(SESSION_DAYS)
  });
  return token;
}

async function authenticate(req, res) {
  const authorization = String(req.headers.authorization || '');
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    sendJson(req, res, 401, {ok: false, error: 'Hesap oturumu bulunamadı.'});
    return null;
  }
  const now = nowIso();
  const user = await store.getUserBySession(hashToken(match[1]), now);
  if (!user) {
    sendJson(req, res, 401, {ok: false, error: 'Oturum süresi dolmuş. Tekrar giriş yap.'});
    return null;
  }
  await store.touchSession(user.session_id, user.id, now);
  return user;
}

async function socialSnapshot(user) {
  const now = nowIso();
  await store.expire(now);
  return store.socialSnapshot(user.id, now, Date.now() - ONLINE_WINDOW_SECONDS * 1000);
}

async function handleRequest(req, res) {
  const origin = String(req.headers.origin || '');
  if (origin && !isOriginAllowed(origin)) {
    sendJson(req, res, 403, {ok: false, error: 'Bu site adresine API erişim izni verilmemiş.'});
    return;
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204, corsHeaders(req));
    res.end();
    return;
  }

  let url;
  try {
    url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  } catch {
    sendJson(req, res, 400, {ok: false, error: 'Geçersiz istek.'});
    return;
  }

  try {
    const sensitiveAuth = req.method === 'POST' && (url.pathname === '/api/register' || url.pathname === '/api/login');
    const allowed = sensitiveAuth
      ? consumeRateLimit(req, 'auth', 20, 10 * 60 * 1000)
      : consumeRateLimit(req, 'api', 300, 60 * 1000);
    if (!allowed) {
      sendJson(req, res, 429, {ok: false, error: 'Çok fazla istek gönderildi. Biraz bekleyip tekrar dene.'});
      return;
    }

    if (req.method === 'GET' && url.pathname === '/health') {
      const health = await store.health();
      sendJson(req, res, 200, {ok: true, service: 'pwc26-account', ...health, regions: REGION_CONFIG.length});
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/config') {
      sendJson(req, res, 200, {ok: true, regions: REGION_CONFIG});
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/register') {
      const body = await readJson(req);
      const username = normalizeUsername(body.username);
      const password = validatePassword(body.password);
      if (!username) {
        sendJson(req, res, 400, {ok: false, error: 'Kullanıcı adı 3–18 karakter olmalı; harf, rakam ve alt çizgi kullanılabilir.'});
        return;
      }
      if (!password) {
        sendJson(req, res, 400, {ok: false, error: 'Şifre 8–72 karakter olmalı.'});
        return;
      }
      const passwordRecord = await createPasswordRecord(password);
      const userId = randomId();
      try {
        await store.createUser({
          id: userId,
          username: username.display,
          usernameKey: username.key,
          passwordSalt: passwordRecord.salt,
          passwordHash: passwordRecord.hash,
          now: nowIso()
        });
      } catch (error) {
        if (error.code === '23505') {
          sendJson(req, res, 409, {ok: false, error: 'Bu kullanıcı adı daha önce alınmış.'});
          return;
        }
        throw error;
      }
      const token = await issueSession(userId);
      sendJson(req, res, 201, {ok: true, account: {id: userId, username: username.display, token}});
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/login') {
      const body = await readJson(req);
      const username = normalizeUsername(body.username);
      const password = validatePassword(body.password);
      if (!username || !password) {
        sendJson(req, res, 400, {ok: false, error: 'Kullanıcı adı veya şifre geçersiz.'});
        return;
      }
      const user = await store.findUserByKey(username.key);
      if (!user || !(await verifyPassword(password, user.password_salt, user.password_hash))) {
        sendJson(req, res, 401, {ok: false, error: 'Kullanıcı adı veya şifre yanlış.'});
        return;
      }
      const token = await issueSession(user.id);
      sendJson(req, res, 200, {ok: true, account: {id: user.id, username: user.username, token}});
      return;
    }

    const user = await authenticate(req, res);
    if (!user) return;

    if (req.method === 'POST' && url.pathname === '/api/logout') {
      const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      await store.deleteSession(hashToken(token));
      sendJson(req, res, 200, {ok: true});
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/me') {
      sendJson(req, res, 200, {ok: true, profile: {id: user.id, username: user.username}});
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/heartbeat') {
      sendJson(req, res, 200, {ok: true});
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/social') {
      sendJson(req, res, 200, {ok: true, profile: {id: user.id, username: user.username}, ...(await socialSnapshot(user))});
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/friends/request') {
      const body = await readJson(req);
      const username = normalizeUsername(body.username);
      if (!username) {
        sendJson(req, res, 400, {ok: false, error: 'Geçerli bir kullanıcı adı yaz.'});
        return;
      }
      const target = await store.findUserByKey(username.key);
      if (!target) {
        sendJson(req, res, 404, {ok: false, error: 'Kullanıcı bulunamadı.'});
        return;
      }
      if (target.id === user.id) {
        sendJson(req, res, 400, {ok: false, error: 'Kendini arkadaş olarak ekleyemezsin.'});
        return;
      }
      const existing = await store.getRelationship(user.id, target.id);
      if (!existing) {
        await store.createRelationship({id: randomId(), userA: user.id, userB: target.id, requestedBy: user.id, now: nowIso()});
        sendJson(req, res, 201, {ok: true, message: 'Arkadaşlık isteği gönderildi.'});
        return;
      }
      if (existing.status === 'accepted') {
        sendJson(req, res, 200, {ok: true, message: 'Zaten arkadaşsınız.'});
        return;
      }
      if (existing.requested_by === user.id) {
        sendJson(req, res, 200, {ok: true, message: 'İstek zaten gönderilmiş.'});
        return;
      }
      await store.acceptRelationship(existing.id, nowIso());
      sendJson(req, res, 200, {ok: true, message: 'Karşılıklı istek eşleşti; artık arkadaşsınız.'});
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/friends/respond') {
      const body = await readJson(req);
      const relation = await store.getPendingRelationshipForUser(String(body.requestId || ''), user.id);
      if (!relation || relation.requested_by === user.id) {
        sendJson(req, res, 404, {ok: false, error: 'Arkadaşlık isteği bulunamadı.'});
        return;
      }
      if (body.accept) await store.acceptRelationship(relation.id, nowIso());
      else await store.deleteRelationshipById(relation.id);
      sendJson(req, res, 200, {ok: true});
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/friends/remove') {
      const body = await readJson(req);
      const username = normalizeUsername(body.username);
      const target = username ? await store.findUserByKey(username.key) : null;
      if (!target) {
        sendJson(req, res, 404, {ok: false, error: 'Kullanıcı bulunamadı.'});
        return;
      }
      await store.deleteRelationshipPair(user.id, target.id);
      sendJson(req, res, 200, {ok: true});
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/matches/invite') {
      const body = await readJson(req);
      const username = normalizeUsername(body.toUsername);
      const region = String(body.region || '');
      const roomCode = String(body.roomCode || '').toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6);
      if (!username || !REGION_CONFIG.some(item => item.id === region) || roomCode.length !== 6) {
        sendJson(req, res, 400, {ok: false, error: 'Maç daveti bilgileri geçersiz.'});
        return;
      }
      const target = await store.findUserByKey(username.key);
      if (!target) {
        sendJson(req, res, 404, {ok: false, error: 'Arkadaş bulunamadı.'});
        return;
      }
      if (!(await store.areFriends(user.id, target.id))) {
        sendJson(req, res, 403, {ok: false, error: 'Maç daveti için önce arkadaş olmalısınız.'});
        return;
      }
      await store.expirePendingInvites(user.id, target.id);
      const inviteId = randomId();
      await store.createInvite({
        id: inviteId,
        senderId: user.id,
        receiverId: target.id,
        region,
        roomCode,
        now: nowIso(),
        expiresAt: addMinutes(INVITE_MINUTES)
      });
      sendJson(req, res, 201, {ok: true, invite: {id: inviteId, toUsername: target.username, region, roomCode}});
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/matches/respond') {
      const body = await readJson(req);
      const invite = await store.findInviteForReceiver(String(body.inviteId || ''), user.id);
      if (!invite) {
        sendJson(req, res, 404, {ok: false, error: 'Maç daveti bulunamadı.'});
        return;
      }
      if (invite.status !== 'pending' || new Date(invite.expires_at).getTime() <= Date.now()) {
        await store.updateInviteStatus(invite.id, 'expired');
        sendJson(req, res, 410, {ok: false, error: 'Maç davetinin süresi dolmuş.'});
        return;
      }
      const accepted = Boolean(body.accept);
      await store.updateInviteStatus(invite.id, accepted ? 'accepted' : 'declined');
      sendJson(req, res, 200, {
        ok: true,
        accepted,
        match: accepted ? {region: invite.region, roomCode: invite.room_code, fromUsername: invite.from_username} : null
      });
      return;
    }

    sendJson(req, res, 404, {ok: false, error: 'API yolu bulunamadı.'});
  } catch (error) {
    console.error(error);
    if (!res.headersSent) {
      sendJson(req, res, Number(error.status || 500), {ok: false, error: error.status ? error.message : 'Sunucuda beklenmeyen bir hata oluştu.'});
    } else {
      res.end();
    }
  }
}

const server = http.createServer(handleRequest);
const cleanupTimer = setInterval(() => {
  store.expire(nowIso()).catch(error => console.error('Temizlik hatası:', error.message));
  const now = Date.now();
  for (const [key, bucket] of rateBuckets) if (bucket.resetAt <= now) rateBuckets.delete(key);
}, 60000);
cleanupTimer.unref();

async function shutdown() {
  clearInterval(cleanupTimer);
  server.close(async () => {
    await store.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

store.init()
  .then(() => server.listen(PORT, HOST, () => console.log(`PWC26 account service listening on http://${HOST}:${PORT}`)))
  .catch(error => {
    console.error('Hesap servisi başlatılamadı:', error);
    process.exit(1);
  });
