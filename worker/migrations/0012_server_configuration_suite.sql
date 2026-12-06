CREATE TABLE IF NOT EXISTS community_server_settings (
  server_id TEXT PRIMARY KEY NOT NULL,
  welcome_settings TEXT NOT NULL DEFAULT '{}',
  farewell_settings TEXT NOT NULL DEFAULT '{}',
  ticket_settings TEXT NOT NULL DEFAULT '{}',
  suggestion_settings TEXT NOT NULL DEFAULT '{}',
  log_settings TEXT NOT NULL DEFAULT '{}',
  moderation_settings TEXT NOT NULL DEFAULT '{}',
  automation_settings TEXT NOT NULL DEFAULT '{}',
  security_settings TEXT NOT NULL DEFAULT '{}',
  customization_settings TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL,
  FOREIGN KEY (server_id) REFERENCES communities(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS community_suggestions (
  id TEXT PRIMARY KEY NOT NULL,
  community_id TEXT NOT NULL,
  author_uid TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'rejected', 'progress', 'completed')),
  positive_votes INTEGER NOT NULL DEFAULT 0,
  negative_votes INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS community_suggestion_votes (
  suggestion_id TEXT NOT NULL,
  uid TEXT NOT NULL,
  vote INTEGER NOT NULL CHECK (vote IN (-1, 1)),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (suggestion_id, uid),
  FOREIGN KEY (suggestion_id) REFERENCES community_suggestions(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS community_suggestion_comments (
  id TEXT PRIMARY KEY NOT NULL,
  suggestion_id TEXT NOT NULL,
  author_uid TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (suggestion_id) REFERENCES community_suggestions(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS community_suggestions_lookup
  ON community_suggestions (community_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS community_suggestion_comments_lookup
  ON community_suggestion_comments (suggestion_id, created_at DESC);
