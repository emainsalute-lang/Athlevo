CREATE TABLE portal_users (
 id TEXT PRIMARY KEY NOT NULL,
 name TEXT NOT NULL,
 email TEXT NOT NULL UNIQUE,
 role TEXT NOT NULL CHECK (role IN ('admin','coach','viewer')),
 platform_id TEXT UNIQUE,
 password_hash TEXT,
 created_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE portal_sessions (
 token_hash TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES portal_users(id) ON DELETE CASCADE,
 expires_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX portal_sessions_expiry ON portal_sessions(expires_at);
--> statement-breakpoint
CREATE TABLE portal_login_attempts (
 email TEXT PRIMARY KEY NOT NULL,
 failures INTEGER NOT NULL DEFAULT 0,
 window_start INTEGER NOT NULL
);
