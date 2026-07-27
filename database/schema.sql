CREATE SCHEMA IF NOT EXISTS pwc26;

CREATE TABLE IF NOT EXISTS pwc26.users (
  id UUID PRIMARY KEY,
  username VARCHAR(40) NOT NULL,
  username_key VARCHAR(40) UNIQUE NOT NULL,
  password_salt CHAR(32) NOT NULL,
  password_hash CHAR(128) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pwc26.sessions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES pwc26.users(id) ON DELETE CASCADE,
  token_hash CHAR(64) UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  last_used_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pwc26.relationships (
  id UUID PRIMARY KEY,
  user_a UUID NOT NULL REFERENCES pwc26.users(id) ON DELETE CASCADE,
  user_b UUID NOT NULL REFERENCES pwc26.users(id) ON DELETE CASCADE,
  requested_by UUID NOT NULL REFERENCES pwc26.users(id) ON DELETE CASCADE,
  status VARCHAR(16) NOT NULL CHECK (status IN ('pending','accepted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_a, user_b),
  CHECK (user_a <> user_b)
);

CREATE TABLE IF NOT EXISTS pwc26.match_invites (
  id UUID PRIMARY KEY,
  sender_id UUID NOT NULL REFERENCES pwc26.users(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES pwc26.users(id) ON DELETE CASCADE,
  region VARCHAR(16) NOT NULL,
  room_code VARCHAR(8) NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','accepted','declined','expired')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);
