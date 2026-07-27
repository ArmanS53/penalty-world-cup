'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {ratings: TEAM_SKILLS} = require('./team-skills');

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');
const ROOM_TTL_MS = Number(process.env.ROOM_TTL_MINUTES || 45) * 60 * 1000;
const RECONNECT_GRACE_MS = Number(process.env.RECONNECT_GRACE_SECONDS || 75) * 1000;
const MAX_ROOMS = Number(process.env.MAX_ROOMS || 2000);
const REGION_ID = String(process.env.REGION_ID || 'local');
const REGION_LABEL = String(process.env.REGION_LABEL || REGION_ID);
const ALLOWED_ORIGINS = String(process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map(value => value.trim())
  .filter(Boolean);
const rooms = new Map();
let nextPlayerId = 1;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

const VALID_TEAMS = new Set([
  'MEX','RSA','KOR','CZE','CAN','BIH','QAT','SUI','BRA','MAR','HAI','SCO',
  'USA','PAR','AUS','TUR','GER','CUW','CIV','ECU','NED','JPN','SWE','TUN',
  'BEL','EGY','IRN','NZL','ESP','CPV','KSA','URU','FRA','SEN','IRQ','NOR',
  'ARG','ALG','AUT','JOR','POR','COD','UZB','COL','ENG','CRO','GHA','PAN'
]);
const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

const DEFAULT_SKILL = Object.freeze({overall:75, accuracy:75, power:75, curve:75, composure:75, keeper:75});
function teamSkill(teamId) {
  return TEAM_SKILLS[teamId] || DEFAULT_SKILL;
}

function cleanName(value) {
  const name = String(value || '').trim().replace(/[<>]/g, '').slice(0, 18);
  return name || 'Oyuncu';
}

function cleanRoomCode(value) {
  return String(value || '').toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6);
}

function randomToken() {
  return crypto.randomBytes(24).toString('base64url');
}

function randomCode() {
  let code;
  do {
    code = '';
    for (let i = 0; i < 6; i++) {
      code += ROOM_ALPHABET[crypto.randomInt(0, ROOM_ALPHABET.length)];
    }
  } while (rooms.has(code));
  return code;
}

function securityHeaders(extra = {}) {
  return {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
    ...extra
  };
}

function sendJson(res, status, data) {
  res.writeHead(status, securityHeaders({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*'
  }));
  res.end(JSON.stringify(data));
}

function serveStatic(req, res) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, securityHeaders({
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    }));
    res.end();
    return;
  }
  let url;
  try {
    url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  } catch {
    sendJson(res, 400, {ok: false, error: 'Bad Request'});
    return;
  }

  if (url.pathname === '/health' || url.pathname === '/api/status') {
    sendJson(res, 200, {
      ok: true,
      service: 'penalty-world-cup-online',
      region: REGION_ID,
      regionLabel: REGION_LABEL,
      rooms: rooms.size,
      players: [...rooms.values()].reduce((sum, room) => sum + room.players.length, 0),
      uptimeSeconds: Math.floor(process.uptime())
    });
    return;
  }

  let pathname = url.pathname === '/' ? '/index.html' : url.pathname;
  try {
    pathname = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, securityHeaders()).end('Bad Request');
    return;
  }

  const relative = path.normalize(pathname).replace(/^([/\\])+/, '').replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(PUBLIC_DIR, relative);
  if (!filePath.startsWith(PUBLIC_DIR + path.sep) && filePath !== PUBLIC_DIR) {
    res.writeHead(403, securityHeaders()).end('Forbidden');
    return;
  }

  fs.stat(filePath, (error, stat) => {
    if (error || !stat.isFile()) {
      res.writeHead(404, securityHeaders({'Content-Type': 'text/plain; charset=utf-8'})).end('Dosya bulunamadı.');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, securityHeaders({
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    }));
    fs.createReadStream(filePath).pipe(res);
  });
}

function encodeFrame(payload, opcode = 0x1) {
  const data = Buffer.isBuffer(payload) ? payload : Buffer.from(String(payload));
  let header;
  if (data.length < 126) {
    header = Buffer.alloc(2);
    header[1] = data.length;
  } else if (data.length < 65536) {
    header = Buffer.alloc(4);
    header[1] = 126;
    header.writeUInt16BE(data.length, 2);
  } else {
    header = Buffer.alloc(10);
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(data.length), 2);
  }
  header[0] = 0x80 | opcode;
  return Buffer.concat([header, data]);
}

function send(socket, message) {
  if (!socket || socket.destroyed || !socket.writable) return;
  try {
    socket.write(encodeFrame(JSON.stringify(message)));
  } catch (error) {
    console.error('Gönderim hatası:', error.message);
  }
}

function sendClose(socket, code = 1000, reason = '') {
  if (!socket || socket.destroyed) return;
  const reasonBuffer = Buffer.from(reason).subarray(0, 120);
  const payload = Buffer.alloc(2 + reasonBuffer.length);
  payload.writeUInt16BE(code, 0);
  reasonBuffer.copy(payload, 2);
  try { socket.write(encodeFrame(payload, 0x8)); } catch {}
  socket.end();
}

function rateLimit(socket) {
  const now = Date.now();
  if (!socket._rate || now - socket._rate.startedAt >= 1000) {
    socket._rate = {startedAt: now, count: 0};
  }
  socket._rate.count += 1;
  if (socket._rate.count > 100) {
    sendClose(socket, 1008, 'Çok fazla mesaj');
    return false;
  }
  return true;
}

function parseFrames(socket, chunk) {
  socket._wsBuffer = Buffer.concat([socket._wsBuffer || Buffer.alloc(0), chunk]);
  let buffer = socket._wsBuffer;

  while (buffer.length >= 2) {
    const first = buffer[0];
    const second = buffer[1];
    const fin = Boolean(first & 0x80);
    const opcode = first & 0x0f;
    const masked = Boolean(second & 0x80);
    let length = second & 0x7f;
    let offset = 2;

    if (!fin) {
      sendClose(socket, 1003, 'Parçalı mesaj desteklenmiyor');
      return;
    }
    if (length === 126) {
      if (buffer.length < 4) break;
      length = buffer.readUInt16BE(2);
      offset = 4;
    } else if (length === 127) {
      if (buffer.length < 10) break;
      const bigLength = buffer.readBigUInt64BE(2);
      if (bigLength > BigInt(32 * 1024)) {
        sendClose(socket, 1009, 'Mesaj çok büyük');
        return;
      }
      length = Number(bigLength);
      offset = 10;
    }

    if (!masked) {
      sendClose(socket, 1002, 'İstemci mesajı maskelenmeli');
      return;
    }
    if (length > 32 * 1024) {
      sendClose(socket, 1009, 'Mesaj çok büyük');
      return;
    }
    if (buffer.length < offset + 4 + length) break;

    const mask = buffer.subarray(offset, offset + 4);
    offset += 4;
    const payload = Buffer.alloc(length);
    for (let i = 0; i < length; i++) payload[i] = buffer[offset + i] ^ mask[i % 4];
    buffer = buffer.subarray(offset + length);

    if (opcode === 0x8) {
      sendClose(socket);
      return;
    }
    if (opcode === 0x9) {
      socket._alive = true;
      try { socket.write(encodeFrame(payload, 0xA)); } catch {}
      continue;
    }
    if (opcode === 0xA) {
      socket._alive = true;
      continue;
    }
    if (opcode !== 0x1 || !rateLimit(socket)) continue;

    try {
      handleMessage(socket, JSON.parse(payload.toString('utf8')));
    } catch {
      send(socket, {type: 'error', message: 'Geçersiz mesaj.'});
    }
  }

  socket._wsBuffer = buffer;
}

function playerPublic(player) {
  return {
    id: player.id,
    name: player.name,
    team: player.team,
    ready: player.ready,
    connected: player.connected
  };
}

function touchRoom(room) {
  room.updatedAt = Date.now();
}

function roomSnapshot(room, socket) {
  const player = room.players.find(item => item.socket === socket);
  return {
    type: 'room_state',
    code: room.code,
    status: room.status,
    paused: Boolean(room.paused),
    yourId: player?.id || null,
    players: room.players.map(playerPublic),
    score: [...room.score],
    kicks: room.kicks.map(list => [...list]),
    turn: room.turn,
    phase: room.phase
  };
}

function sendRoomState(room) {
  for (const player of room.players) {
    if (player.connected) send(player.socket, roomSnapshot(room, player.socket));
  }
}

function broadcast(room, message) {
  for (const player of room.players) {
    if (player.connected) send(player.socket, message);
  }
}

function getRoomForSocket(socket) {
  return socket._roomCode ? rooms.get(socket._roomCode) : null;
}

function attachPlayerSocket(room, player, socket) {
  if (player.disconnectTimer) clearTimeout(player.disconnectTimer);
  if (player.socket && player.socket !== socket && !player.socket.destroyed) {
    sendClose(player.socket, 4001, 'Başka bir sekmede yeniden bağlanıldı');
  }
  player.socket = socket;
  player.connected = true;
  player.disconnectedAt = null;
  player.disconnectTimer = null;
  socket._roomCode = room.code;
  socket._playerId = player.id;
  socket._resumeToken = player.resumeToken;
  touchRoom(room);
  send(socket, {type: 'session', code: room.code, token: player.resumeToken, playerId: player.id});
}

function makePlayer(socket, data, fallbackTeam) {
  const team = VALID_TEAMS.has(data.team) ? data.team : fallbackTeam;
  const player = {
    id: `P${nextPlayerId++}`,
    socket: null,
    name: cleanName(data.name),
    team,
    ready: false,
    connected: true,
    glove: {x: 0.5, y: 0.75},
    resumeToken: randomToken(),
    disconnectedAt: null,
    disconnectTimer: null
  };
  return player;
}

function createRoom(socket, data) {
  leaveCurrentRoom(socket, false, true);
  if (rooms.size >= MAX_ROOMS) return send(socket, {type: 'error', message: 'Sunucu oda kapasitesine ulaştı.'});
  const code = randomCode();
  const room = {
    code,
    players: [],
    status: 'lobby',
    paused: false,
    score: [0, 0],
    kicks: [[], []],
    turn: 0,
    phase: 'lobby',
    shot: null,
    shotTimer: null,
    rematch: new Set(),
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
  const player = makePlayer(socket, data, 'TUR');
  room.players.push(player);
  rooms.set(code, room);
  attachPlayerSocket(room, player, socket);
  send(socket, {type: 'room_created', code});
  sendRoomState(room);
}

function joinRoom(socket, data) {
  const code = cleanRoomCode(data.code);
  const room = rooms.get(code);
  if (!room) return send(socket, {type: 'error', message: 'Oda bulunamadı veya süresi doldu.'});
  if (room.players.length >= 2) return send(socket, {type: 'error', message: 'Oda dolu.'});
  if (room.status !== 'lobby') return send(socket, {type: 'error', message: 'Maç zaten başladı.'});

  leaveCurrentRoom(socket, false, true);
  let team = VALID_TEAMS.has(data.team) ? data.team : 'GER';
  if (room.players.some(player => player.team === team)) {
    team = [...VALID_TEAMS].find(id => !room.players.some(player => player.team === id)) || team;
  }
  const player = makePlayer(socket, {...data, team}, 'GER');
  room.players.push(player);
  attachPlayerSocket(room, player, socket);
  send(socket, {type: 'room_joined', code});
  sendRoomState(room);
}

function resumeRoom(socket, data) {
  const code = cleanRoomCode(data.code);
  const token = String(data.token || '');
  const room = rooms.get(code);
  if (!room || !token) return send(socket, {type: 'resume_failed'});
  const player = room.players.find(item => item.resumeToken === token);
  if (!player) return send(socket, {type: 'resume_failed'});

  leaveCurrentRoom(socket, false, true);
  attachPlayerSocket(room, player, socket);
  room.paused = false;
  send(socket, {type: 'resumed', code, status: room.status});
  sendRoomState(room);
  broadcast(room, {type: 'opponent_reconnected', playerId: player.id});

  if (room.status === 'game') {
    clearShotTimer(room);
    room.phase = 'await_shot';
    room.shot = null;
    broadcast(room, {
      type: 'game_resumed',
      players: room.players.map(playerPublic),
      score: [...room.score],
      kicks: room.kicks.map(list => [...list]),
      turn: room.turn
    });
    if (room.players.every(item => item.connected)) setTimeout(() => sendTurn(room), 500);
  } else if (room.status === 'finished') {
    const winnerIndex = room.score[0] > room.score[1] ? 0 : 1;
    send(socket, {
      type: 'game_started',
      players: room.players.map(playerPublic),
      score: [...room.score],
      kicks: room.kicks.map(list => [...list])
    });
    setTimeout(() => send(socket, {
      type: 'game_over',
      winnerIndex,
      score: [...room.score],
      kicks: room.kicks.map(list => [...list])
    }), 150);
  }
}

function setTeam(socket, team) {
  const room = getRoomForSocket(socket);
  if (!room || room.status !== 'lobby') return;
  if (!VALID_TEAMS.has(team)) return;
  if (room.players.some(player => player.socket !== socket && player.team === team)) {
    return send(socket, {type: 'error', message: 'Rakibin bu takımı seçti.'});
  }
  const player = room.players.find(item => item.socket === socket);
  if (!player) return;
  player.team = team;
  player.ready = false;
  touchRoom(room);
  sendRoomState(room);
}

function setReady(socket, ready) {
  const room = getRoomForSocket(socket);
  if (!room || room.status !== 'lobby') return;
  const player = room.players.find(item => item.socket === socket);
  if (!player) return;
  player.ready = Boolean(ready);
  touchRoom(room);
  sendRoomState(room);
  if (room.players.length === 2 && room.players.every(item => item.ready && item.connected)) startGame(room);
}

function startGame(room) {
  clearShotTimer(room);
  room.status = 'game';
  room.paused = false;
  room.phase = 'await_shot';
  room.score = [0, 0];
  room.kicks = [[], []];
  room.turn = 0;
  room.shot = null;
  room.rematch.clear();
  touchRoom(room);
  for (const player of room.players) player.glove = {x: 0.5, y: 0.75};
  broadcast(room, {
    type: 'game_started',
    players: room.players.map(playerPublic),
    score: [...room.score],
    kicks: room.kicks.map(list => [...list])
  });
  setTimeout(() => sendTurn(room), 500);
}

function sendTurn(room) {
  if (room.status !== 'game' || room.paused || !room.players.every(item => item.connected)) return;
  room.phase = 'await_shot';
  room.shot = null;
  const shooterIndex = room.turn % 2;
  touchRoom(room);
  broadcast(room, {
    type: 'turn',
    turn: room.turn,
    shooterIndex,
    defenderIndex: 1 - shooterIndex,
    score: [...room.score],
    kicks: room.kicks.map(list => [...list])
  });
}

function receiveShot(socket, data) {
  const room = getRoomForSocket(socket);
  if (!room || room.status !== 'game' || room.paused || room.phase !== 'await_shot' || room.players.length !== 2) return;
  if (!room.players.every(item => item.connected)) return;
  const shooterIndex = room.turn % 2;
  if (room.players[shooterIndex].socket !== socket) return;

  const aimX = clamp(Number(data.aimX) || 0, -1, 1);
  const curveInput = clamp(Number(data.curve) || 0, -1, 1);
  const powerInput = clamp(Number(data.power) || 0.65, 0.05, 1);
  const heightInput = clamp(Number.isFinite(Number(data.height)) ? Number(data.height) : 0.55, 0.05, 0.98);
  const shooter = room.players[shooterIndex];
  const defender = room.players[1 - shooterIndex];
  const skill = teamSkill(shooter.team);
  const keeperSkill = teamSkill(defender.team);

  // Server-authoritative national-team attributes.
  const accuracyFactor = clamp((skill.accuracy - 60) / 40, 0, 1);
  const composureFactor = clamp((skill.composure - 60) / 40, 0, 1);
  const powerFactor = clamp((skill.power - 60) / 40, 0, 1);
  const curveFactor = clamp((skill.curve - 60) / 40, 0, 1);
  const effectivePower = clamp(powerInput * (0.91 + powerFactor * 0.13), 0.05, 1.04);
  const pressure = Math.max(0, powerInput - 0.84);
  const weak = Math.max(0, 0.2 - powerInput);
  const noiseScale = 1 - accuracyFactor * 0.55;
  const pressureScale = 1 - composureFactor * 0.48;
  const noise = (
    0.010 * noiseScale +
    pressure * 0.050 * pressureScale +
    weak * 0.038 * noiseScale
  ) * (Math.random() * 2 - 1);

  const controlledCurve = curveInput * (0.48 + curveFactor * 0.52);
  const curveNoise = (Math.random() - 0.5) * (0.035 * (1 - curveFactor));
  const curve = clamp(controlledCurve + curveNoise, -1, 1);
  // Height is controlled independently with W/S. Power changes shot speed only.
  const elevationNoise = (Math.random() - 0.5) * (0.050 * noiseScale * pressureScale);
  const elevation = clamp(heightInput + elevationNoise, 0.05, 1.02);

  // The endpoint and flight path both react to spin. A stronger curve rating
  // creates more bend without adding the same amount of inaccuracy.
  let endX = 0.5 + aimX * 0.445 + curve * 0.075 + noise;
  let endY = 0.90 - elevation * 0.82 + (Math.random() - 0.5) * 0.018 * noiseScale;
  let miss = false;

  const overRisk = Math.max(0, heightInput - 0.86) * 3.9 * (0.62 + powerInput * 0.38) * (1 - composureFactor * 0.56);
  if (heightInput > 0.86 && Math.random() < overRisk) {
    endY = -0.04 - Math.random() * 0.05;
    miss = true;
  }
  const edgeRisk = Math.max(0, Math.abs(aimX) + Math.abs(curve) * 0.15 - 0.93) * 4.6 * (1 - accuracyFactor * 0.48);
  if (Math.random() < edgeRisk) {
    endX = (aimX + curve * 0.15) < 0 ? -0.04 - Math.random() * 0.05 : 1.04 + Math.random() * 0.05;
    miss = true;
  }
  if (endX < 0.035 || endX > 0.965 || endY < 0.035 || endY > 0.93) miss = true;

  const duration = Math.round(1040 - effectivePower * (330 + powerFactor * 75));
  const startAt = Date.now() + 650;
  room.phase = 'shot';
  room.shot = {
    startAt,
    duration,
    endX,
    endY,
    power: effectivePower,
    inputPower: powerInput,
    heightInput,
    elevation,
    curve,
    curveInput,
    skill: {
      overall: skill.overall,
      accuracy: skill.accuracy,
      power: skill.power,
      curve: skill.curve,
      composure: skill.composure
    },
    keeperRating: keeperSkill.keeper,
    miss,
    saved: false,
    resolved: false,
    shooterIndex,
    defenderIndex: 1 - shooterIndex
  };
  touchRoom(room);

  broadcast(room, {
    type: 'shot_launched',
    startAt,
    duration,
    endX,
    endY,
    power: effectivePower,
    inputPower: powerInput,
    heightInput,
    elevation,
    curve,
    curveInput,
    skill: room.shot.skill,
    miss,
    shooterIndex,
    defenderIndex: 1 - shooterIndex
  });

  clearShotTimer(room);
  room.shotTimer = setInterval(() => updateShot(room), 16);
}

function receiveGlove(socket, data) {
  const room = getRoomForSocket(socket);
  if (!room || room.status !== 'game' || room.paused) return;
  const defenderIndex = 1 - (room.turn % 2);
  const defender = room.players[defenderIndex];
  if (!defender || defender.socket !== socket) return;
  defender.glove = {
    x: clamp(Number(data.x) || 0.5, 0.04, 0.96),
    y: clamp(Number(data.y) || 0.75, 0.06, 0.94)
  };
  const shooter = room.players[1 - defenderIndex];
  if (shooter?.connected) send(shooter.socket, {type: 'peer_glove', x: defender.glove.x, y: defender.glove.y});
}

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

function updateShot(room) {
  const shot = room.shot;
  if (!shot || shot.resolved || room.status !== 'game' || room.paused || room.players.length !== 2) return;
  if (!room.players.every(item => item.connected)) return;
  const now = Date.now();
  if (now < shot.startAt) return;
  const t = clamp((now - shot.startAt) / shot.duration, 0, 1);
  const eased = smoothstep(t);
  const ballX = 0.5 + (shot.endX - 0.5) * eased + Math.sin(Math.PI * t) * (shot.curve || 0) * 0.14;
  const ballY = 0.39 + (shot.endY - 0.39) * eased - Math.sin(Math.PI * t) * 0.025;
  const ballRadius = 0.009 + 0.055 * Math.pow(t, 1.55);

  if (!shot.miss && t > 0.40) {
    const glove = room.players[shot.defenderIndex].glove;
    const keeperFactor = clamp((shot.keeperRating - 60) / 40, 0, 1);
    const spread = 0.055 + keeperFactor * 0.004;
    const gloveRadius = 0.047 + keeperFactor * 0.010;
    const hitLeft = Math.hypot(ballX - (glove.x - spread), ballY - glove.y) < ballRadius + gloveRadius;
    const hitRight = Math.hypot(ballX - (glove.x + spread), ballY - glove.y) < ballRadius + gloveRadius;
    if (hitLeft || hitRight) {
      shot.saved = true;
      resolveShot(room, 'save');
      return;
    }
  }

  if (t >= 1) resolveShot(room, shot.miss ? 'miss' : 'goal');
}

function resolveShot(room, result) {
  const shot = room.shot;
  if (!shot || shot.resolved) return;
  shot.resolved = true;
  clearShotTimer(room);
  room.phase = 'result';

  const scored = result === 'goal';
  room.kicks[shot.shooterIndex].push(scored);
  if (scored) room.score[shot.shooterIndex] += 1;
  touchRoom(room);

  broadcast(room, {
    type: 'shot_result',
    result,
    shooterIndex: shot.shooterIndex,
    score: [...room.score],
    kicks: room.kicks.map(list => [...list])
  });

  if (shootoutFinished(room)) {
    const winnerIndex = room.score[0] > room.score[1] ? 0 : 1;
    room.status = 'finished';
    room.phase = 'finished';
    setTimeout(() => broadcast(room, {
      type: 'game_over',
      winnerIndex,
      score: [...room.score],
      kicks: room.kicks.map(list => [...list])
    }), 900);
  } else {
    room.turn += 1;
    setTimeout(() => sendTurn(room), 1450);
  }
}

function shootoutFinished(room) {
  const a = room.kicks[0].length;
  const b = room.kicks[1].length;
  const ga = room.score[0];
  const gb = room.score[1];

  if (a < 5 || b < 5) {
    const remainingA = Math.max(0, 5 - a);
    const remainingB = Math.max(0, 5 - b);
    return ga > gb + remainingB || gb > ga + remainingA;
  }
  return a === b && ga !== gb;
}

function requestRematch(socket) {
  const room = getRoomForSocket(socket);
  if (!room || room.status !== 'finished') return;
  room.rematch.add(socket._playerId);
  touchRoom(room);
  broadcast(room, {type: 'rematch_status', count: room.rematch.size});
  if (room.rematch.size === 2 && room.players.every(item => item.connected)) {
    for (const player of room.players) player.ready = true;
    startGame(room);
  }
}

function clearShotTimer(room) {
  if (room?.shotTimer) clearInterval(room.shotTimer);
  if (room) room.shotTimer = null;
}

function resetRoomToLobby(room) {
  clearShotTimer(room);
  room.status = 'lobby';
  room.paused = false;
  room.phase = 'lobby';
  room.score = [0, 0];
  room.kicks = [[], []];
  room.turn = 0;
  room.shot = null;
  room.rematch.clear();
  for (const player of room.players) player.ready = false;
  touchRoom(room);
}

function removePlayer(room, player, notify = true) {
  if (player.disconnectTimer) clearTimeout(player.disconnectTimer);
  room.players = room.players.filter(item => item !== player);
  if (player.socket) {
    player.socket._roomCode = null;
    player.socket._playerId = null;
  }
  if (room.players.length === 0) {
    clearShotTimer(room);
    rooms.delete(room.code);
    return;
  }
  resetRoomToLobby(room);
  if (notify) broadcast(room, {type: 'opponent_left', message: 'Rakip odadan ayrıldı.'});
  sendRoomState(room);
}

function leaveCurrentRoom(socket, notify = true, explicit = false) {
  const room = getRoomForSocket(socket);
  if (!room) {
    socket._roomCode = null;
    socket._playerId = null;
    return;
  }
  const player = room.players.find(item => item.id === socket._playerId || item.socket === socket);
  if (!player) {
    socket._roomCode = null;
    socket._playerId = null;
    return;
  }
  if (explicit) {
    removePlayer(room, player, notify);
  } else {
    handleDisconnect(socket);
  }
}

function handleDisconnect(socket) {
  if (socket._disconnectHandled) return;
  socket._disconnectHandled = true;
  const room = getRoomForSocket(socket);
  if (!room) return;
  const player = room.players.find(item => item.id === socket._playerId || item.socket === socket);
  if (!player || player.socket !== socket) return;

  player.connected = false;
  player.socket = null;
  player.disconnectedAt = Date.now();
  socket._roomCode = null;
  clearShotTimer(room);
  if (room.status === 'game') {
    room.paused = true;
    room.phase = 'paused';
    room.shot = null;
  }
  touchRoom(room);
  broadcast(room, {
    type: 'opponent_reconnecting',
    message: `Rakibin bağlantısı kesildi. ${Math.round(RECONNECT_GRACE_MS / 1000)} saniye bekleniyor.`
  });
  sendRoomState(room);

  player.disconnectTimer = setTimeout(() => {
    if (!player.connected && rooms.get(room.code) === room) removePlayer(room, player, true);
  }, RECONNECT_GRACE_MS);
}

function handleMessage(socket, data) {
  if (!data || typeof data.type !== 'string') return;
  switch (data.type) {
    case 'create_room': createRoom(socket, data); break;
    case 'join_room': joinRoom(socket, data); break;
    case 'resume_room': resumeRoom(socket, data); break;
    case 'set_team': setTeam(socket, data.team); break;
    case 'ready': setReady(socket, data.ready); break;
    case 'shot': receiveShot(socket, data); break;
    case 'glove': receiveGlove(socket, data); break;
    case 'rematch': requestRematch(socket); break;
    case 'leave_room': leaveCurrentRoom(socket, true, true); break;
    case 'ping': send(socket, {type: 'pong', at: Date.now()}); break;
    default: send(socket, {type: 'error', message: 'Bilinmeyen işlem.'});
  }
}

function originAllowed(req) {
  const origin = String(req.headers.origin || '');
  if (!origin) return true;
  try {
    const originUrl = new URL(origin);
    const forwardedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();

    // The deployed website may always connect to its own WebSocket endpoint.
    if (originUrl.host === forwardedHost) return true;

    // Desktop/local clients must be explicitly allowed.
    return ALLOWED_ORIGINS.includes(origin);
  } catch {
    return false;
  }
}

const server = http.createServer(serveStatic);

server.on('upgrade', (req, socket) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const key = req.headers['sec-websocket-key'];
  const upgrade = String(req.headers.upgrade || '').toLowerCase();
  if (url.pathname !== '/ws' || !key || upgrade !== 'websocket' || !originAllowed(req)) {
    socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }

  const accept = crypto
    .createHash('sha1')
    .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
    .digest('base64');

  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\n' +
    'Connection: Upgrade\r\n' +
    `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
  );

  socket._roomCode = null;
  socket._playerId = null;
  socket._resumeToken = null;
  socket._wsBuffer = Buffer.alloc(0);
  socket._alive = true;
  socket._disconnectHandled = false;
  socket.setNoDelay(true);

  send(socket, {type: 'connected', serverTime: Date.now()});
  socket.on('data', chunk => parseFrames(socket, chunk));
  socket.on('close', () => handleDisconnect(socket));
  socket.on('end', () => handleDisconnect(socket));
  socket.on('error', () => handleDisconnect(socket));
});

const heartbeat = setInterval(() => {
  for (const room of rooms.values()) {
    for (const player of room.players) {
      const socket = player.socket;
      if (!player.connected || !socket) continue;
      if (!socket._alive) {
        socket.destroy();
        handleDisconnect(socket);
        continue;
      }
      socket._alive = false;
      try { socket.write(encodeFrame('', 0x9)); } catch { socket.destroy(); }
    }
  }
}, 25000);
heartbeat.unref();

const cleanup = setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    if (now - room.updatedAt > ROOM_TTL_MS) {
      clearShotTimer(room);
      for (const player of room.players) {
        if (player.disconnectTimer) clearTimeout(player.disconnectTimer);
        if (player.socket) sendClose(player.socket, 4002, 'Oda süresi doldu');
      }
      rooms.delete(code);
    }
  }
}, 60000);
cleanup.unref();

function shutdown(signal) {
  console.log(`\n${signal} alındı, sunucu kapatılıyor...`);
  clearInterval(heartbeat);
  clearInterval(cleanup);
  for (const room of rooms.values()) {
    clearShotTimer(room);
    for (const player of room.players) {
      if (player.socket) sendClose(player.socket, 1012, 'Sunucu yeniden başlatılıyor');
    }
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

server.listen(PORT, HOST, () => {
  console.log('============================================================');
  console.log('  PENALTY WORLD CUP 2026 - ONLINE MULTIPLAYER');
  console.log('============================================================');
  console.log(`Sunucu: http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  console.log(`Health: http://localhost:${PORT}/health`);
  console.log('WebSocket yolu: /ws');
  console.log('İnternete açmak için Render/Railway gibi bir web service üzerine deploy et.');
});
