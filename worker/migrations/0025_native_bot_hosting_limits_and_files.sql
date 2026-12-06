ALTER TABLE native_bot_host_quotas ADD COLUMN commands_per_hour INTEGER NOT NULL DEFAULT 1000;
ALTER TABLE native_bot_host_quotas ADD COLUMN events_per_hour INTEGER NOT NULL DEFAULT 5000;
ALTER TABLE native_bot_host_quotas ADD COLUMN actions_per_hour INTEGER NOT NULL DEFAULT 1000;
ALTER TABLE native_bot_host_quotas ADD COLUMN max_log_lines INTEGER NOT NULL DEFAULT 500;
ALTER TABLE native_bot_host_quotas ADD COLUMN max_log_size_kb INTEGER NOT NULL DEFAULT 512;

CREATE TABLE IF NOT EXISTS native_bot_host_files (
  bot_id TEXT NOT NULL,
  community_id TEXT NOT NULL,
  path TEXT NOT NULL,
  is_directory INTEGER NOT NULL DEFAULT 0,
  content_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  object_key TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (bot_id, path),
  FOREIGN KEY (bot_id) REFERENCES native_bots(id) ON DELETE CASCADE,
  FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS native_bot_host_variables (
  bot_id TEXT NOT NULL,
  community_id TEXT NOT NULL,
  variable_key TEXT NOT NULL,
  secret INTEGER NOT NULL DEFAULT 1,
  value_ciphertext TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (bot_id, variable_key),
  FOREIGN KEY (bot_id) REFERENCES native_bots(id) ON DELETE CASCADE,
  FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS native_bot_host_schedules (
  id TEXT PRIMARY KEY NOT NULL,
  bot_id TEXT NOT NULL,
  community_id TEXT NOT NULL,
  name TEXT NOT NULL,
  cron_expression TEXT NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}',
  enabled INTEGER NOT NULL DEFAULT 1,
  last_run_at TEXT,
  next_run_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (bot_id) REFERENCES native_bots(id) ON DELETE CASCADE,
  FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS native_bot_host_backups (
  id TEXT PRIMARY KEY NOT NULL,
  bot_id TEXT NOT NULL,
  community_id TEXT NOT NULL,
  file_name TEXT NOT NULL,
  object_key TEXT NOT NULL,
  file_size INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  FOREIGN KEY (bot_id) REFERENCES native_bots(id) ON DELETE CASCADE,
  FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE
);
