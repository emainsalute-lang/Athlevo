CREATE TABLE portal_enrollment (
 id INTEGER PRIMARY KEY CHECK (id=1),
 payload TEXT NOT NULL,
 revision INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE portal_family_accounts (
 user_id TEXT PRIMARY KEY REFERENCES portal_users(id) ON DELETE CASCADE,
 role TEXT NOT NULL CHECK(role IN ('parent','player')),
 athlete_ids TEXT NOT NULL
);
CREATE TABLE portal_documents (
 id TEXT PRIMARY KEY,
 athlete_id TEXT,
 application_id TEXT,
 name TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('photo','identification')),
 mime_type TEXT NOT NULL,
 size INTEGER NOT NULL,
 data TEXT NOT NULL,
 created_at TEXT NOT NULL
);
CREATE INDEX portal_documents_athlete ON portal_documents(athlete_id);
CREATE INDEX portal_documents_application ON portal_documents(application_id);
CREATE TABLE portal_transfers (
 id TEXT PRIMARY KEY,
 events TEXT NOT NULL,
 created_at TEXT NOT NULL
);
CREATE TABLE portal_registration_limits (
 key TEXT PRIMARY KEY,
 count INTEGER NOT NULL,
 window_start INTEGER NOT NULL
);
