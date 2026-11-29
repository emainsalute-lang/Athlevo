CREATE TABLE portal_session_comments (
 id TEXT PRIMARY KEY NOT NULL,
 session_id TEXT NOT NULL,
 athlete_id TEXT NOT NULL,
 user_id TEXT NOT NULL REFERENCES portal_users(id),
 author_name TEXT NOT NULL,
 author_role TEXT NOT NULL CHECK (author_role IN ('admin','coach','parent','player')),
 body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 UNIQUE(session_id,athlete_id,user_id)
);
CREATE INDEX portal_session_comments_session ON portal_session_comments(session_id,created_at);
CREATE INDEX portal_session_comments_athlete ON portal_session_comments(athlete_id,created_at);
