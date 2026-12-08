CREATE TABLE community_directory (
  community_id TEXT PRIMARY KEY NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  published_at TEXT NOT NULL
);

CREATE TABLE community_ai_usage (
  usage_key TEXT NOT NULL,
  usage_day TEXT NOT NULL,
  requests INTEGER NOT NULL,
  PRIMARY KEY (usage_key, usage_day)
);
