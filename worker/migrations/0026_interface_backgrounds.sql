CREATE TABLE IF NOT EXISTS user_interface_preferences (
  firebase_uid TEXT PRIMARY KEY NOT NULL,
  object_key TEXT,
  fit_mode TEXT NOT NULL DEFAULT 'cover'
    CHECK (fit_mode IN ('cover', 'contain', 'fill')),
  brightness INTEGER NOT NULL DEFAULT 100
    CHECK (brightness BETWEEN 20 AND 160),
  opacity INTEGER NOT NULL DEFAULT 100
    CHECK (opacity BETWEEN 10 AND 100),
  overlay_opacity INTEGER NOT NULL DEFAULT 45
    CHECK (overlay_opacity BETWEEN 0 AND 90),
  updated_at TEXT NOT NULL
);
