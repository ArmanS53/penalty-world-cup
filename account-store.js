'use strict';

const SCHEMA = 'pwc26';

function pairKey(a, b) {
  return String(a) < String(b) ? `${a}|${b}` : `${b}|${a}`;
}

class MemoryStore {
  constructor() {
    this.usersById = new Map();
    this.userIdByKey = new Map();
    this.sessionsByHash = new Map();
    this.relationshipsById = new Map();
    this.relationshipIdByPair = new Map();
    this.invitesById = new Map();
  }

  async init() {}

  async health() {
    return {database: true, userCount: this.usersById.size};
  }

  async createUser(user) {
    if (this.userIdByKey.has(user.usernameKey)) {
      const error = new Error('duplicate username');
      error.code = '23505';
      throw error;
    }
    const record = {
      id: user.id,
      username: user.username,
      username_key: user.usernameKey,
      password_salt: user.passwordSalt,
      password_hash: user.passwordHash,
      created_at: user.now,
      last_seen: user.now
    };
    this.usersById.set(record.id, record);
    this.userIdByKey.set(record.username_key, record.id);
    return record;
  }

  async findUserByKey(key) {
    const id = this.userIdByKey.get(key);
    return id ? {...this.usersById.get(id)} : null;
  }

  async createSession(session) {
    this.sessionsByHash.set(session.tokenHash, {
      id: session.id,
      user_id: session.userId,
      token_hash: session.tokenHash,
      created_at: session.now,
      expires_at: session.expiresAt,
      last_used_at: session.now
    });
  }

  async getUserBySession(tokenHash, now) {
    const session = this.sessionsByHash.get(tokenHash);
    if (!session || new Date(session.expires_at).getTime() <= new Date(now).getTime()) return null;
    const user = this.usersById.get(session.user_id);
    return user ? {...user, session_id: session.id} : null;
  }

  async touchSession(sessionId, userId, now) {
    for (const session of this.sessionsByHash.values()) {
      if (session.id === sessionId) session.last_used_at = now;
    }
    const user = this.usersById.get(userId);
    if (user) user.last_seen = now;
  }

  async deleteSession(tokenHash) {
    this.sessionsByHash.delete(tokenHash);
  }

  async expire(now) {
    const nowMs = new Date(now).getTime();
    for (const [hash, session] of this.sessionsByHash) {
      if (new Date(session.expires_at).getTime() <= nowMs) this.sessionsByHash.delete(hash);
    }
    for (const invite of this.invitesById.values()) {
      if (invite.status === 'pending' && new Date(invite.expires_at).getTime() <= nowMs) invite.status = 'expired';
    }
  }

  async socialSnapshot(userId, now, onlineCutoffMs) {
    const friends = [];
    const incomingRequests = [];
    const outgoingRequests = [];
    for (const relation of this.relationshipsById.values()) {
      if (relation.user_a !== userId && relation.user_b !== userId) continue;
      const otherId = relation.user_a === userId ? relation.user_b : relation.user_a;
      const other = this.usersById.get(otherId);
      if (!other) continue;
      if (relation.status === 'accepted') {
        friends.push({
          username: other.username,
          online: new Date(other.last_seen).getTime() >= onlineCutoffMs
        });
      } else if (relation.requested_by === userId) {
        outgoingRequests.push({id: relation.id, username: other.username});
      } else {
        incomingRequests.push({id: relation.id, username: other.username});
      }
    }
    friends.sort((a, b) => a.username.localeCompare(b.username, 'tr'));

    const incomingInvites = [];
    const nowMs = new Date(now).getTime();
    for (const invite of this.invitesById.values()) {
      if (invite.receiver_id !== userId || invite.status !== 'pending') continue;
      if (new Date(invite.expires_at).getTime() <= nowMs) continue;
      const sender = this.usersById.get(invite.sender_id);
      if (!sender) continue;
      incomingInvites.push({
        id: invite.id,
        fromUsername: sender.username,
        region: invite.region,
        roomCode: invite.room_code,
        expiresAt: invite.expires_at
      });
    }
    incomingInvites.sort((a, b) => new Date(b.expiresAt) - new Date(a.expiresAt));
    return {friends, incomingRequests, outgoingRequests, incomingInvites};
  }

  async getRelationship(a, b) {
    const id = this.relationshipIdByPair.get(pairKey(a, b));
    return id ? {...this.relationshipsById.get(id)} : null;
  }

  async createRelationship(relation) {
    const key = pairKey(relation.userA, relation.userB);
    if (this.relationshipIdByPair.has(key)) {
      const error = new Error('duplicate relationship');
      error.code = '23505';
      throw error;
    }
    const record = {
      id: relation.id,
      user_a: String(relation.userA) < String(relation.userB) ? relation.userA : relation.userB,
      user_b: String(relation.userA) < String(relation.userB) ? relation.userB : relation.userA,
      requested_by: relation.requestedBy,
      status: 'pending',
      created_at: relation.now,
      updated_at: relation.now
    };
    this.relationshipsById.set(record.id, record);
    this.relationshipIdByPair.set(key, record.id);
    return record;
  }

  async acceptRelationship(id, now) {
    const relation = this.relationshipsById.get(id);
    if (relation) {
      relation.status = 'accepted';
      relation.updated_at = now;
    }
  }

  async getPendingRelationshipForUser(id, userId) {
    const relation = this.relationshipsById.get(id);
    if (!relation || relation.status !== 'pending') return null;
    if (relation.user_a !== userId && relation.user_b !== userId) return null;
    return {...relation};
  }

  async deleteRelationshipById(id) {
    const relation = this.relationshipsById.get(id);
    if (!relation) return;
    this.relationshipIdByPair.delete(pairKey(relation.user_a, relation.user_b));
    this.relationshipsById.delete(id);
  }

  async deleteRelationshipPair(a, b) {
    const id = this.relationshipIdByPair.get(pairKey(a, b));
    if (id) await this.deleteRelationshipById(id);
  }

  async areFriends(a, b) {
    const relation = await this.getRelationship(a, b);
    return relation?.status === 'accepted';
  }

  async expirePendingInvites(senderId, receiverId) {
    for (const invite of this.invitesById.values()) {
      if (invite.sender_id === senderId && invite.receiver_id === receiverId && invite.status === 'pending') {
        invite.status = 'expired';
      }
    }
  }

  async createInvite(invite) {
    this.invitesById.set(invite.id, {
      id: invite.id,
      sender_id: invite.senderId,
      receiver_id: invite.receiverId,
      region: invite.region,
      room_code: invite.roomCode,
      status: 'pending',
      created_at: invite.now,
      expires_at: invite.expiresAt
    });
  }

  async findInviteForReceiver(id, receiverId) {
    const invite = this.invitesById.get(id);
    if (!invite || invite.receiver_id !== receiverId) return null;
    const sender = this.usersById.get(invite.sender_id);
    return {...invite, from_username: sender?.username || ''};
  }

  async updateInviteStatus(id, status) {
    const invite = this.invitesById.get(id);
    if (invite) invite.status = status;
  }

  async close() {}
}

class PostgresStore {
  constructor(connectionString) {
    const {Pool} = require('pg');
    this.pool = new Pool({
      connectionString,
      max: 10,
      connectionTimeoutMillis: 15000,
      idleTimeoutMillis: 30000
    });
  }

  async init() {
    await this.pool.query(`CREATE SCHEMA IF NOT EXISTS ${SCHEMA}`);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS ${SCHEMA}.users (
        id UUID PRIMARY KEY,
        username VARCHAR(40) NOT NULL,
        username_key VARCHAR(40) UNIQUE NOT NULL,
        password_salt CHAR(32) NOT NULL,
        password_hash CHAR(128) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS ${SCHEMA}.sessions (
        id UUID PRIMARY KEY,
        user_id UUID NOT NULL REFERENCES ${SCHEMA}.users(id) ON DELETE CASCADE,
        token_hash CHAR(64) UNIQUE NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        expires_at TIMESTAMPTZ NOT NULL,
        last_used_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS ${SCHEMA}.relationships (
        id UUID PRIMARY KEY,
        user_a UUID NOT NULL REFERENCES ${SCHEMA}.users(id) ON DELETE CASCADE,
        user_b UUID NOT NULL REFERENCES ${SCHEMA}.users(id) ON DELETE CASCADE,
        requested_by UUID NOT NULL REFERENCES ${SCHEMA}.users(id) ON DELETE CASCADE,
        status VARCHAR(16) NOT NULL CHECK (status IN ('pending','accepted')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE(user_a, user_b),
        CHECK (user_a <> user_b)
      )
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS ${SCHEMA}.match_invites (
        id UUID PRIMARY KEY,
        sender_id UUID NOT NULL REFERENCES ${SCHEMA}.users(id) ON DELETE CASCADE,
        receiver_id UUID NOT NULL REFERENCES ${SCHEMA}.users(id) ON DELETE CASCADE,
        region VARCHAR(16) NOT NULL,
        room_code VARCHAR(8) NOT NULL,
        status VARCHAR(16) NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending','accepted','declined','expired')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        expires_at TIMESTAMPTZ NOT NULL
      )
    `);
    await this.pool.query(`CREATE INDEX IF NOT EXISTS pwc26_sessions_token_idx ON ${SCHEMA}.sessions(token_hash)`);
    await this.pool.query(`CREATE INDEX IF NOT EXISTS pwc26_relationships_a_idx ON ${SCHEMA}.relationships(user_a)`);
    await this.pool.query(`CREATE INDEX IF NOT EXISTS pwc26_relationships_b_idx ON ${SCHEMA}.relationships(user_b)`);
    await this.pool.query(`CREATE INDEX IF NOT EXISTS pwc26_invites_receiver_idx ON ${SCHEMA}.match_invites(receiver_id, status)`);
  }

  async health() {
    const db = await this.pool.query('SELECT 1 AS ok');
    const count = await this.pool.query(`SELECT COUNT(*)::int AS count FROM ${SCHEMA}.users`);
    return {database: db.rows[0]?.ok === 1, userCount: Number(count.rows[0]?.count || 0)};
  }

  async createUser(user) {
    const result = await this.pool.query(
      `INSERT INTO ${SCHEMA}.users
       (id, username, username_key, password_salt, password_hash, created_at, last_seen)
       VALUES ($1, $2, $3, $4, $5, $6, $6)
       RETURNING *`,
      [user.id, user.username, user.usernameKey, user.passwordSalt, user.passwordHash, user.now]
    );
    return result.rows[0];
  }

  async findUserByKey(key) {
    const result = await this.pool.query(
      `SELECT * FROM ${SCHEMA}.users WHERE username_key = $1`,
      [key]
    );
    return result.rows[0] || null;
  }

  async createSession(session) {
    await this.pool.query(
      `INSERT INTO ${SCHEMA}.sessions
       (id, user_id, token_hash, created_at, expires_at, last_used_at)
       VALUES ($1, $2, $3, $4, $5, $4)`,
      [session.id, session.userId, session.tokenHash, session.now, session.expiresAt]
    );
  }

  async getUserBySession(tokenHash, now) {
    const result = await this.pool.query(
      `SELECT u.*, s.id AS session_id
       FROM ${SCHEMA}.sessions s
       JOIN ${SCHEMA}.users u ON u.id = s.user_id
       WHERE s.token_hash = $1 AND s.expires_at > $2`,
      [tokenHash, now]
    );
    return result.rows[0] || null;
  }

  async touchSession(sessionId, userId, now) {
    await this.pool.query(`UPDATE ${SCHEMA}.sessions SET last_used_at = $1 WHERE id = $2`, [now, sessionId]);
    await this.pool.query(`UPDATE ${SCHEMA}.users SET last_seen = $1 WHERE id = $2`, [now, userId]);
  }

  async deleteSession(tokenHash) {
    await this.pool.query(`DELETE FROM ${SCHEMA}.sessions WHERE token_hash = $1`, [tokenHash]);
  }

  async expire(now) {
    await this.pool.query(
      `UPDATE ${SCHEMA}.match_invites SET status = 'expired'
       WHERE status = 'pending' AND expires_at <= $1`,
      [now]
    );
    await this.pool.query(`DELETE FROM ${SCHEMA}.sessions WHERE expires_at <= $1`, [now]);
  }

  async socialSnapshot(userId, now, onlineCutoffMs) {
    const friendsResult = await this.pool.query(
      `SELECT u.username, u.last_seen
       FROM ${SCHEMA}.relationships r
       JOIN ${SCHEMA}.users u
         ON u.id = CASE WHEN r.user_a = $1 THEN r.user_b ELSE r.user_a END
       WHERE (r.user_a = $1 OR r.user_b = $1) AND r.status = 'accepted'
       ORDER BY LOWER(u.username)`,
      [userId]
    );
    const requestsResult = await this.pool.query(
      `SELECT r.id, r.requested_by, u.username
       FROM ${SCHEMA}.relationships r
       JOIN ${SCHEMA}.users u
         ON u.id = CASE WHEN r.user_a = $1 THEN r.user_b ELSE r.user_a END
       WHERE (r.user_a = $1 OR r.user_b = $1) AND r.status = 'pending'
       ORDER BY r.created_at DESC`,
      [userId]
    );
    const invitesResult = await this.pool.query(
      `SELECT m.id, m.region, m.room_code, m.expires_at, u.username AS from_username
       FROM ${SCHEMA}.match_invites m
       JOIN ${SCHEMA}.users u ON u.id = m.sender_id
       WHERE m.receiver_id = $1 AND m.status = 'pending' AND m.expires_at > $2
       ORDER BY m.created_at DESC`,
      [userId, now]
    );
    return {
      friends: friendsResult.rows.map(row => ({
        username: row.username,
        online: new Date(row.last_seen).getTime() >= onlineCutoffMs
      })),
      incomingRequests: requestsResult.rows
        .filter(row => row.requested_by !== userId)
        .map(row => ({id: row.id, username: row.username})),
      outgoingRequests: requestsResult.rows
        .filter(row => row.requested_by === userId)
        .map(row => ({id: row.id, username: row.username})),
      incomingInvites: invitesResult.rows.map(row => ({
        id: row.id,
        fromUsername: row.from_username,
        region: row.region,
        roomCode: row.room_code,
        expiresAt: row.expires_at
      }))
    };
  }

  async getRelationship(a, b) {
    const [userA, userB] = String(a) < String(b) ? [a, b] : [b, a];
    const result = await this.pool.query(
      `SELECT * FROM ${SCHEMA}.relationships WHERE user_a = $1 AND user_b = $2`,
      [userA, userB]
    );
    return result.rows[0] || null;
  }

  async createRelationship(relation) {
    const [a, b] = String(relation.userA) < String(relation.userB)
      ? [relation.userA, relation.userB]
      : [relation.userB, relation.userA];
    const result = await this.pool.query(
      `INSERT INTO ${SCHEMA}.relationships
       (id, user_a, user_b, requested_by, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, 'pending', $5, $5)
       RETURNING *`,
      [relation.id, a, b, relation.requestedBy, relation.now]
    );
    return result.rows[0];
  }

  async acceptRelationship(id, now) {
    await this.pool.query(
      `UPDATE ${SCHEMA}.relationships SET status = 'accepted', updated_at = $1 WHERE id = $2`,
      [now, id]
    );
  }

  async getPendingRelationshipForUser(id, userId) {
    const result = await this.pool.query(
      `SELECT * FROM ${SCHEMA}.relationships
       WHERE id = $1 AND status = 'pending' AND (user_a = $2 OR user_b = $2)`,
      [id, userId]
    );
    return result.rows[0] || null;
  }

  async deleteRelationshipById(id) {
    await this.pool.query(`DELETE FROM ${SCHEMA}.relationships WHERE id = $1`, [id]);
  }

  async deleteRelationshipPair(a, b) {
    const [userA, userB] = String(a) < String(b) ? [a, b] : [b, a];
    await this.pool.query(
      `DELETE FROM ${SCHEMA}.relationships WHERE user_a = $1 AND user_b = $2`,
      [userA, userB]
    );
  }

  async areFriends(a, b) {
    const relation = await this.getRelationship(a, b);
    return relation?.status === 'accepted';
  }

  async expirePendingInvites(senderId, receiverId) {
    await this.pool.query(
      `UPDATE ${SCHEMA}.match_invites SET status = 'expired'
       WHERE sender_id = $1 AND receiver_id = $2 AND status = 'pending'`,
      [senderId, receiverId]
    );
  }

  async createInvite(invite) {
    await this.pool.query(
      `INSERT INTO ${SCHEMA}.match_invites
       (id, sender_id, receiver_id, region, room_code, status, created_at, expires_at)
       VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7)`,
      [invite.id, invite.senderId, invite.receiverId, invite.region, invite.roomCode, invite.now, invite.expiresAt]
    );
  }

  async findInviteForReceiver(id, receiverId) {
    const result = await this.pool.query(
      `SELECT m.*, u.username AS from_username
       FROM ${SCHEMA}.match_invites m
       JOIN ${SCHEMA}.users u ON u.id = m.sender_id
       WHERE m.id = $1 AND m.receiver_id = $2`,
      [id, receiverId]
    );
    return result.rows[0] || null;
  }

  async updateInviteStatus(id, status) {
    await this.pool.query(`UPDATE ${SCHEMA}.match_invites SET status = $1 WHERE id = $2`, [status, id]);
  }

  async close() {
    await this.pool.end();
  }
}

function createStore(databaseUrl) {
  return databaseUrl === 'memory://' ? new MemoryStore() : new PostgresStore(databaseUrl);
}

module.exports = {createStore};
