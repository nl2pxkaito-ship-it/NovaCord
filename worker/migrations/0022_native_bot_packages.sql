CREATE TABLE IF NOT EXISTS native_bot_packages (
  bot_id TEXT PRIMARY KEY NOT NULL,
  community_id TEXT NOT NULL,
  file_name TEXT NOT NULL,
  object_key TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  file_count INTEGER NOT NULL,
  manifest_json TEXT NOT NULL DEFAULT '{}',
  imported_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (bot_id) REFERENCES native_bots(id) ON DELETE CASCADE,
  FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS native_bot_package_files (
  bot_id TEXT NOT NULL,
  community_id TEXT NOT NULL,
  path TEXT NOT NULL,
  content_type TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  source_code INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (bot_id, path),
  FOREIGN KEY (bot_id) REFERENCES native_bots(id) ON DELETE CASCADE,
  FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE
);
