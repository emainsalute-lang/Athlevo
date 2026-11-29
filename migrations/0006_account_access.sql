ALTER TABLE portal_users ADD COLUMN activated INTEGER NOT NULL DEFAULT 1 CHECK (activated IN (0,1));
CREATE TABLE portal_access_tokens (
 id TEXT NOT NULL UNIQUE,
 token_hash TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES portal_users(id) ON DELETE CASCADE,
 purpose TEXT NOT NULL CHECK (purpose IN ('invite','reset')),
 expires_at TEXT NOT NULL,
 consumed_at TEXT,
 created_at TEXT NOT NULL,
 created_by TEXT NOT NULL
);
CREATE INDEX portal_access_user ON portal_access_tokens(user_id,purpose);
CREATE TABLE portal_access_limits (
 key TEXT PRIMARY KEY NOT NULL,
 count INTEGER NOT NULL,
 window_start INTEGER NOT NULL
);
