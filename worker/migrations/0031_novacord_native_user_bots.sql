ALTER TABLE user_owned_bots ADD COLUMN platform TEXT NOT NULL DEFAULT 'discord';
ALTER TABLE user_owned_bots ADD COLUMN community_id TEXT;
ALTER TABLE user_owned_bots ADD COLUMN runtime_token_hash TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS user_owned_bots_runtime_token
  ON user_owned_bots(runtime_token_hash)
  WHERE runtime_token_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS user_owned_bots_community
  ON user_owned_bots(community_id, enabled);

CREATE TABLE IF NOT EXISTS user_owned_bot_events (
  id TEXT PRIMARY KEY NOT NULL,
  bot_id TEXT NOT NULL,
  owner_uid TEXT NOT NULL,
  community_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  event_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  claimed_until TEXT,
  processed_at TEXT,
  FOREIGN KEY (bot_id) REFERENCES user_owned_bots(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS user_owned_bot_events_pending
  ON user_owned_bot_events(bot_id, processed_at, created_at);
