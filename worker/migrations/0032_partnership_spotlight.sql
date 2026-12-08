CREATE TABLE partnerships (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  website_url TEXT NOT NULL,
  discord_invite_url TEXT,
  logo_key TEXT,
  banner_key TEXT,
  presentation_key TEXT,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX partnerships_rotation_order
  ON partnerships(enabled, created_at, id);

CREATE TABLE partnership_rotation (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  current_partner_id TEXT,
  previous_partner_id TEXT,
  started_at TEXT,
  expires_at TEXT,
  updated_at TEXT NOT NULL
);

INSERT INTO partnership_rotation (id, updated_at)
VALUES (1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
