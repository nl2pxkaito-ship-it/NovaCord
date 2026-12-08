CREATE TABLE IF NOT EXISTS user_presence (
  firebase_uid TEXT PRIMARY KEY NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('online', 'idle', 'dnd', 'invisible')),
  last_seen_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS user_presence_expiration
  ON user_presence(expires_at);
