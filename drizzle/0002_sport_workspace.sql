CREATE TABLE portal_sport_preferences (
 user_id TEXT PRIMARY KEY NOT NULL REFERENCES portal_users(id) ON DELETE CASCADE,
 sport_id TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
--> statement-breakpoint
ALTER TABLE academy_audit ADD COLUMN sport_id TEXT;
--> statement-breakpoint
CREATE INDEX academy_audit_sport ON academy_audit(sport_id, revision);
