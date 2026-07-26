'use strict';

const {spawn} = require('child_process');
const path = require('path');

const PORT = 39120;
const BASE = `http://127.0.0.1:${PORT}`;
const root = path.join(__dirname, '..');

function delay(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

async function waitHealth(timeout = 10000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    try {
      const response = await fetch(`${BASE}/health`);
      if (response.ok) return response.json();
    } catch {}
    await delay(100);
  }
  throw new Error('Account server did not become healthy.');
}

async function api(pathname, {method = 'GET', token, body} = {}) {
  const response = await fetch(`${BASE}${pathname}`, {
    method,
    headers: {
      ...(body ? {'Content-Type': 'application/json'} : {}),
      ...(token ? {Authorization: `Bearer ${token}`} : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`${pathname}: ${response.status} ${data.error}`);
  return data;
}

async function main() {
  const server = spawn(process.execPath, ['account-server.js'], {
    cwd: root,
    env: {
      ...process.env,
      PORT: String(PORT),
      HOST: '127.0.0.1',
      DATABASE_URL: 'memory://',
      ALLOWED_ORIGINS: 'http://127.0.0.1:3210'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let stderr = '';
  server.stderr.on('data', chunk => { stderr += chunk; });

  try {
    const health = await waitHealth();
    if (!health.ok || !health.database || health.userCount !== 0) throw new Error('Unexpected initial health response.');

    const arman = (await api('/api/register', {
      method: 'POST',
      body: {username: 'ArmanTest', password: 'Password123!'}
    })).account;
    const friend = (await api('/api/register', {
      method: 'POST',
      body: {username: 'FriendTest', password: 'Password456!'}
    })).account;

    const loggedIn = (await api('/api/login', {
      method: 'POST',
      body: {username: 'ArmanTest', password: 'Password123!'}
    })).account;
    if (loggedIn.username !== 'ArmanTest') throw new Error('Login failed.');

    await api('/api/friends/request', {
      method: 'POST', token: arman.token, body: {username: 'FriendTest'}
    });
    const friendSocial = await api('/api/social', {token: friend.token});
    const request = friendSocial.incomingRequests.find(item => item.username === 'ArmanTest');
    if (!request) throw new Error('Friend request not delivered.');

    await api('/api/friends/respond', {
      method: 'POST', token: friend.token, body: {requestId: request.id, accept: true}
    });
    const armanSocial = await api('/api/social', {token: arman.token});
    if (!armanSocial.friends.some(item => item.username === 'FriendTest')) throw new Error('Friendship not accepted.');

    await api('/api/matches/invite', {
      method: 'POST', token: arman.token,
      body: {toUsername: 'FriendTest', region: 'eu', roomCode: 'ABC234'}
    });
    const friendInvites = await api('/api/social', {token: friend.token});
    const invite = friendInvites.incomingInvites.find(item => item.roomCode === 'ABC234');
    if (!invite) throw new Error('Match invite not delivered.');

    const accepted = await api('/api/matches/respond', {
      method: 'POST', token: friend.token, body: {inviteId: invite.id, accept: true}
    });
    if (!accepted.accepted || accepted.match.region !== 'eu' || accepted.match.roomCode !== 'ABC234') {
      throw new Error('Match invite acceptance failed.');
    }

    const finalHealth = await waitHealth();
    if (finalHealth.userCount !== 2) throw new Error('User count mismatch.');

    console.log('Account integration test passed:', {
      users: finalHealth.userCount,
      friendship: true,
      invite: accepted.match
    });
  } finally {
    server.kill('SIGTERM');
    await delay(200);
    if (server.exitCode && server.exitCode !== 0) console.error(stderr);
  }
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
