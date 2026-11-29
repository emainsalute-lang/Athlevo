CREATE TABLE portal_delivery_settings (id INTEGER PRIMARY KEY CHECK(id=1),payload TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 0);
CREATE TABLE portal_messages (id TEXT PRIMARY KEY,request_id TEXT NOT NULL UNIQUE,sport_id TEXT NOT NULL,athlete_ids TEXT NOT NULL,subject TEXT NOT NULL,body TEXT NOT NULL,send_at TEXT NOT NULL,created_at TEXT NOT NULL,created_by TEXT NOT NULL,kind TEXT NOT NULL DEFAULT 'manual',cancelled_at TEXT);
CREATE TABLE portal_message_recipients (message_id TEXT NOT NULL REFERENCES portal_messages(id),user_id TEXT NOT NULL REFERENCES portal_users(id),athlete_ids TEXT NOT NULL,read_at TEXT,PRIMARY KEY(message_id,user_id));
CREATE TABLE portal_deliveries (id TEXT PRIMARY KEY,message_id TEXT NOT NULL REFERENCES portal_messages(id),user_id TEXT NOT NULL REFERENCES portal_users(id),channel TEXT NOT NULL CHECK(channel IN ('email','sms')),destination TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'pending',provider_id TEXT,error TEXT,attempts INTEGER NOT NULL DEFAULT 0,next_attempt TEXT NOT NULL,claimed_at TEXT,updated_at TEXT NOT NULL,UNIQUE(message_id,user_id,channel));
CREATE INDEX portal_deliveries_due ON portal_deliveries(status,next_attempt);
CREATE TABLE portal_automation_runs (key TEXT PRIMARY KEY,created_at TEXT NOT NULL);

CREATE TABLE portal_delivery_events (event_id TEXT PRIMARY KEY,provider_id TEXT NOT NULL,status TEXT NOT NULL,event_at TEXT NOT NULL,created_at TEXT NOT NULL);

CREATE INDEX portal_messages_sport_date ON portal_messages(sport_id,created_at);
CREATE INDEX portal_delivery_provider ON portal_deliveries(channel,provider_id);
CREATE INDEX portal_recipients_user ON portal_message_recipients(user_id,message_id);
CREATE INDEX portal_events_provider ON portal_delivery_events(provider_id,event_at);
