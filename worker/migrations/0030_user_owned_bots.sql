CREATE TABLE IF NOT EXISTS user_owned_bots (
  id TEXT PRIMARY KEY NOT NULL,
  owner_uid TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  prefix TEXT NOT NULL DEFAULT '!',
  application_id TEXT NOT NULL DEFAULT '',
  guild_id TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT 'javascript'
    CHECK (language IN ('javascript', 'python')),
  template_id TEXT NOT NULL DEFAULT 'custom',
  hosting_provider TEXT NOT NULL DEFAULT 'manual',
  provider_config_json TEXT NOT NULL DEFAULT '{}',
  code_source TEXT NOT NULL DEFAULT '',
  project_version INTEGER NOT NULL DEFAULT 1,
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_owned_bot_files (
  bot_id TEXT NOT NULL,
  owner_uid TEXT NOT NULL,
  path TEXT NOT NULL,
  is_directory INTEGER NOT NULL DEFAULT 0,
  content_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  object_key TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (bot_id, path),
  FOREIGN KEY (bot_id) REFERENCES user_owned_bots(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS user_owned_bot_secrets (
  bot_id TEXT NOT NULL,
  owner_uid TEXT NOT NULL,
  variable_key TEXT NOT NULL,
  value_ciphertext TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (bot_id, variable_key),
  FOREIGN KEY (bot_id) REFERENCES user_owned_bots(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS user_owned_bot_deployments (
  id TEXT PRIMARY KEY NOT NULL,
  bot_id TEXT NOT NULL,
  owner_uid TEXT NOT NULL,
  provider TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','running','stopped','error','manual')),
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (bot_id) REFERENCES user_owned_bots(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS user_owned_bots_owner
  ON user_owned_bots(owner_uid, updated_at DESC);
CREATE INDEX IF NOT EXISTS user_owned_bot_deployments_lookup
  ON user_owned_bot_deployments(bot_id, created_at DESC);
