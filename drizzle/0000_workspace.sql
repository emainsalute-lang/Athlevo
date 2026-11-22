CREATE TABLE academy_workspace (
 id INTEGER PRIMARY KEY CHECK (id=1),
 payload TEXT NOT NULL,
 revision INTEGER NOT NULL DEFAULT 0,
 updated_at TEXT NOT NULL,
 operation TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE academy_audit (
 id TEXT PRIMARY KEY NOT NULL,
 summary TEXT NOT NULL,
 created_at TEXT NOT NULL,
 revision INTEGER NOT NULL UNIQUE
);
