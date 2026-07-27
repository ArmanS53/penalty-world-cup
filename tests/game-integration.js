'use strict';

const {spawn} = require('child_process');
const path = require('path');

const PORT = 39121;
const BASE = `http://127.0.0.1:${PORT}`;
const WS = `ws://127.0.0.1:${PORT}/ws`;
const root = path.join(__dirname, '..');

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function waitHealth(timeout = 10000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    try {
      const response = await fetch(`${BASE}/health`);
      if (response.ok) return response.json();
    } catch {}
    await delay(100);
  }
  throw new Error('Game server did not become healthy.');
}

function createClient() {
  const socket = new WebSocket(WS);
  const messages = [];
  const waiters = [];

  socket.addEventListener('message', event => {
    const message = JSON.parse(String(event.data));
    messages.push(message);
    for (let i = waiters.length - 1; i >= 0; i--) {
      const waiter = waiters[i];
      if (waiter.predicate(message)) {
        waiters.splice(i, 1);
        waiter.resolve(message);
      }
    }
  });

  function waitFor(predicate, timeout = 10000) {
    const existing = messages.find(predicate);
    if (existing) return Promise.resolve(existing);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const index = waiters.findIndex(item => item.resolve === resolve);
        if (index >= 0) waiters.splice(index, 1);
        reject(new Error(`Timed out waiting for message. Seen: ${messages.map(m => m.type).join(', ')}`));
      }, timeout);
      waiters.push({
        predicate,
        resolve: value => {
          clearTimeout(timer);
          resolve(value);
        }
      });
    });
  }

  return {socket, messages, waitFor};
}

async function main() {
  const server = spawn(process.execPath, ['server.js'], {
    cwd: root,
    env: {
      ...process.env,
      PORT: String(PORT),
      HOST: '127.0.0.1',
      REGION_ID: 'test',
      REGION_LABEL: 'Test Region',
      ALLOWED_ORIGINS: BASE
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  let stderr = '';
  server.stderr.on('data', chunk => { stderr += chunk; });

  try {
    const health = await waitHealth();
    if (!health.ok || health.region !== 'test') throw new Error('Unexpected health response.');

    const first = createClient();
    const second = createClient();
    await Promise.all([
      first.waitFor(message => message.type === 'connected'),
      second.waitFor(message => message.type === 'connected')
    ]);

    first.socket.send(JSON.stringify({type: 'create_room', name: 'ArmanTest', team: 'TUR'}));
    const created = await first.waitFor(message => message.type === 'room_created');
    const code = created.code;
    if (!/^[A-Z2-9]{6}$/.test(code)) throw new Error(`Invalid room code: ${code}`);

    second.socket.send(JSON.stringify({type: 'join_room', code, name: 'FriendTest', team: 'GER'}));
    await second.waitFor(message => message.type === 'room_joined');
    await Promise.all([
      first.waitFor(message => message.type === 'room_state' && message.players?.length === 2),
      second.waitFor(message => message.type === 'room_state' && message.players?.length === 2)
    ]);

    first.socket.send(JSON.stringify({type: 'ready', ready: true}));
    second.socket.send(JSON.stringify({type: 'ready', ready: true}));

    const [firstTurn, secondTurn] = await Promise.all([
      first.waitFor(message => message.type === 'turn', 10000),
      second.waitFor(message => message.type === 'turn', 10000)
    ]);
    if (firstTurn.shooterIndex !== secondTurn.shooterIndex) throw new Error('Turn mismatch.');

    const shooter = firstTurn.shooterIndex === 0 ? first : second;
    const defender = firstTurn.shooterIndex === 0 ? second : first;
    defender.socket.send(JSON.stringify({type: 'glove', x: 0.5, y: 0.75}));
    shooter.socket.send(JSON.stringify({type: 'shot', aimX: 0.3, curve: 0.72, power: 0.65, height: 0.78}));

    const launched = await shooter.waitFor(message => message.type === 'shot_launched', 10000);
    if (typeof launched.curve !== 'number' || Math.abs(launched.curve) < 0.2) {
      throw new Error(`Curve physics missing: ${JSON.stringify(launched)}`);
    }
    if (typeof launched.heightInput !== 'number' || Math.abs(launched.heightInput - 0.78) > 0.001) {
      throw new Error(`Independent height control missing: ${JSON.stringify(launched)}`);
    }
    if (!launched.skill || typeof launched.skill.accuracy !== 'number') {
      throw new Error('Server-authoritative team skill payload missing.');
    }

    const [resultA, resultB] = await Promise.all([
      first.waitFor(message => message.type === 'shot_result', 10000),
      second.waitFor(message => message.type === 'shot_result', 10000)
    ]);
    if (resultA.result !== resultB.result) throw new Error('Shot result mismatch.');

    first.socket.close();
    second.socket.close();
    console.log('Game integration test passed:', {code, result: resultA.result, curve: launched.curve, skill: launched.skill});
  } finally {
    server.kill('SIGTERM');
    await delay(200);
    if (server.exitCode && server.exitCode !== 0) {
      console.error(stderr);
    }
  }
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
