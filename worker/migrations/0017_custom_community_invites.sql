CREATE TABLE community_custom_invite_permissions (
  community_id TEXT PRIMARY KEY NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  allowed INTEGER NOT NULL DEFAULT 0,
  granted_by_uid TEXT,
  granted_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE community_custom_invites (
  slug TEXT PRIMARY KEY NOT NULL,
  community_id TEXT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  created_by_uid TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 0,
  uses INTEGER NOT NULL DEFAULT 0,
  unique_uses INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (community_id)
);

CREATE TABLE community_custom_invite_uses (
  slug TEXT NOT NULL REFERENCES community_custom_invites(slug) ON DELETE CASCADE,
  firebase_uid TEXT NOT NULL,
  used_at TEXT NOT NULL,
  PRIMARY KEY (slug, firebase_uid)
);

CREATE INDEX community_custom_invite_permissions_allowed
  ON community_custom_invite_permissions (allowed);
