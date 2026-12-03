CREATE TABLE communities (
  id TEXT PRIMARY KEY NOT NULL,
  owner_uid TEXT NOT NULL,
  community_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE community_members (
  community_id TEXT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  firebase_uid TEXT NOT NULL,
  display_name TEXT NOT NULL,
  username TEXT NOT NULL,
  role_ids_json TEXT NOT NULL,
  joined_at TEXT NOT NULL,
  PRIMARY KEY (community_id, firebase_uid)
);

CREATE INDEX community_members_by_user
  ON community_members (firebase_uid, joined_at DESC);

CREATE TABLE community_invites (
  code TEXT PRIMARY KEY NOT NULL,
  community_id TEXT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  created_by_uid TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  max_uses INTEGER NOT NULL,
  uses INTEGER NOT NULL DEFAULT 0,
  revoked INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX community_invites_by_server
  ON community_invites (community_id, created_at DESC);

CREATE TABLE community_bans (
  community_id TEXT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  firebase_uid TEXT NOT NULL,
  reason TEXT NOT NULL,
  actor_uid TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (community_id, firebase_uid)
);

CREATE TABLE community_audit_logs (
  id TEXT PRIMARY KEY NOT NULL,
  community_id TEXT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  actor_uid TEXT NOT NULL,
  action TEXT NOT NULL,
  target_uid TEXT,
  details TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX community_audit_by_server
  ON community_audit_logs (community_id, created_at DESC);

CREATE TABLE community_boosts (
  community_id TEXT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  firebase_uid TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (community_id, firebase_uid)
);
