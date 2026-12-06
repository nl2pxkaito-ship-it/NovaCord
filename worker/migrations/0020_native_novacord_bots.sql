CREATE TABLE IF NOT EXISTS native_bots (
  id TEXT PRIMARY KEY NOT NULL,
  community_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  accent_color TEXT NOT NULL DEFAULT '#806cff',
  enabled INTEGER NOT NULL DEFAULT 1,
  configuration_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE,
  UNIQUE(community_id)
);

CREATE TABLE IF NOT EXISTS native_bot_modules (
  id TEXT PRIMARY KEY NOT NULL,
  bot_id TEXT NOT NULL,
  community_id TEXT NOT NULL,
  module_id TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 0,
  configuration_json TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL,
  FOREIGN KEY (bot_id) REFERENCES native_bots(id) ON DELETE CASCADE,
  FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE,
  UNIQUE(bot_id, module_id)
);

CREATE TABLE IF NOT EXISTS native_bot_commands (
  id TEXT PRIMARY KEY NOT NULL,
  bot_id TEXT NOT NULL,
  community_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  trigger_text TEXT NOT NULL,
  response_text TEXT NOT NULL,
  permissions_json TEXT NOT NULL DEFAULT '[]',
  conditions_json TEXT NOT NULL DEFAULT '{}',
  actions_json TEXT NOT NULL DEFAULT '[]',
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (bot_id) REFERENCES native_bots(id) ON DELETE CASCADE,
  FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS native_bot_automations (
  id TEXT PRIMARY KEY NOT NULL,
  bot_id TEXT NOT NULL,
  community_id TEXT NOT NULL,
  name TEXT NOT NULL,
  trigger_type TEXT NOT NULL,
  trigger_value TEXT NOT NULL DEFAULT '',
  conditions_json TEXT NOT NULL DEFAULT '{}',
  actions_json TEXT NOT NULL DEFAULT '[]',
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (bot_id) REFERENCES native_bots(id) ON DELETE CASCADE,
  FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS native_bot_logs (
  id TEXT PRIMARY KEY NOT NULL,
  bot_id TEXT NOT NULL,
  community_id TEXT NOT NULL,
  actor_uid TEXT,
  category TEXT NOT NULL,
  action TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  FOREIGN KEY (bot_id) REFERENCES native_bots(id) ON DELETE CASCADE,
  FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS native_bot_history (
  id TEXT PRIMARY KEY NOT NULL,
  bot_id TEXT NOT NULL,
  community_id TEXT NOT NULL,
  actor_uid TEXT NOT NULL,
  action TEXT NOT NULL,
  changes_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  FOREIGN KEY (bot_id) REFERENCES native_bots(id) ON DELETE CASCADE,
  FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS native_bot_modules_lookup
  ON native_bot_modules (community_id, bot_id, module_id);
CREATE INDEX IF NOT EXISTS native_bot_commands_lookup
  ON native_bot_commands (community_id, bot_id, enabled);
CREATE INDEX IF NOT EXISTS native_bot_automations_lookup
  ON native_bot_automations (community_id, bot_id, enabled);
CREATE INDEX IF NOT EXISTS native_bot_logs_lookup
  ON native_bot_logs (community_id, bot_id, created_at DESC);
