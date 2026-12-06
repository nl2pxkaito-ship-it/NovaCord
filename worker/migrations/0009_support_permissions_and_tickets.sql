CREATE TABLE IF NOT EXISTS channel_permission_overrides (
  community_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('role', 'member')),
  target_id TEXT NOT NULL,
  permission TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('allow', 'deny', 'inherit')),
  updated_by_uid TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (community_id, channel_id, target_type, target_id, permission),
  FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS channel_permission_overrides_lookup
  ON channel_permission_overrides (community_id, channel_id, target_type, target_id);

CREATE TABLE IF NOT EXISTS support_tickets (
  id TEXT PRIMARY KEY NOT NULL,
  human_id TEXT NOT NULL UNIQUE,
  community_id TEXT NOT NULL,
  creator_uid TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open', 'claimed', 'waiting_user', 'waiting_staff', 'resolved', 'closed')),
  assigned_uid TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  closed_at TEXT,
  closed_by_uid TEXT,
  FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS support_tickets_community_status
  ON support_tickets (community_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS support_tickets_creator
  ON support_tickets (creator_uid, created_at DESC);
CREATE INDEX IF NOT EXISTS support_tickets_assigned
  ON support_tickets (assigned_uid, status);

CREATE TABLE IF NOT EXISTS support_ticket_participants (
  ticket_id TEXT NOT NULL,
  uid TEXT NOT NULL,
  participant_role TEXT NOT NULL CHECK (participant_role IN ('creator', 'support', 'responsible', 'admin', 'member')),
  added_by_uid TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (ticket_id, uid),
  FOREIGN KEY (ticket_id) REFERENCES support_tickets(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS support_ticket_messages (
  id TEXT PRIMARY KEY NOT NULL,
  ticket_id TEXT NOT NULL,
  sender_uid TEXT NOT NULL,
  body TEXT NOT NULL,
  is_internal INTEGER NOT NULL DEFAULT 0 CHECK (is_internal IN (0, 1)),
  attachments_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  FOREIGN KEY (ticket_id) REFERENCES support_tickets(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS support_ticket_messages_lookup
  ON support_ticket_messages (ticket_id, created_at);

CREATE TABLE IF NOT EXISTS support_ticket_history (
  id TEXT PRIMARY KEY NOT NULL,
  ticket_id TEXT NOT NULL,
  actor_uid TEXT NOT NULL,
  action TEXT NOT NULL,
  details TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (ticket_id) REFERENCES support_tickets(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS support_ticket_history_lookup
  ON support_ticket_history (ticket_id, created_at DESC);

CREATE TABLE IF NOT EXISTS support_notifications (
  id TEXT PRIMARY KEY NOT NULL,
  community_id TEXT NOT NULL,
  recipient_uid TEXT NOT NULL,
  ticket_id TEXT,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  read_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE,
  FOREIGN KEY (ticket_id) REFERENCES support_tickets(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS support_notifications_dedup
  ON support_notifications (community_id, recipient_uid, ticket_id, type);
CREATE INDEX IF NOT EXISTS support_notifications_recipient
  ON support_notifications (recipient_uid, read_at, created_at DESC);
