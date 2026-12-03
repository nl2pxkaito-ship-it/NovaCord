CREATE TABLE account_statuses (
  firebase_uid TEXT PRIMARY KEY NOT NULL,
  active_warnings INTEGER NOT NULL DEFAULT 0,
  permanently_suspended INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE account_infractions (
  id TEXT PRIMARY KEY NOT NULL,
  firebase_uid TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('warning', 'suspension')),
  reason TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  actor_uid TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expired_at TEXT,
  expired_by TEXT
);

CREATE INDEX account_infractions_by_user
  ON account_infractions (firebase_uid, created_at DESC);

CREATE TABLE moderation_audit (
  id TEXT PRIMARY KEY NOT NULL,
  actor_uid TEXT NOT NULL,
  target_uid TEXT NOT NULL,
  action TEXT NOT NULL,
  reason TEXT NOT NULL,
  infraction_id TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE staff_private_accounts (
  firebase_uid TEXT PRIMARY KEY NOT NULL,
  last_ip TEXT NOT NULL,
  ip_updated_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX staff_private_accounts_expiry
  ON staff_private_accounts (expires_at);
