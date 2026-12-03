CREATE TABLE community_messages (
  id TEXT PRIMARY KEY NOT NULL,
  community_id TEXT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  channel_id TEXT NOT NULL,
  sender_uid TEXT NOT NULL,
  author TEXT NOT NULL,
  message_text TEXT NOT NULL,
  attachments_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);

CREATE INDEX community_messages_by_channel
  ON community_messages (community_id, channel_id, created_at DESC);

CREATE TABLE message_attachments (
  id TEXT PRIMARY KEY NOT NULL,
  object_key TEXT NOT NULL UNIQUE,
  scope_type TEXT NOT NULL CHECK (scope_type IN ('dm', 'server')),
  community_id TEXT REFERENCES communities(id) ON DELETE CASCADE,
  channel_id TEXT,
  sender_uid TEXT NOT NULL,
  recipient_uid TEXT,
  file_name TEXT NOT NULL,
  content_type TEXT NOT NULL,
  file_size INTEGER NOT NULL CHECK (file_size > 0 AND file_size <= 10485760),
  created_at TEXT NOT NULL,
  CHECK (
    (scope_type = 'dm' AND community_id IS NULL AND channel_id IS NULL AND recipient_uid IS NOT NULL)
    OR
    (scope_type = 'server' AND community_id IS NOT NULL AND channel_id IS NOT NULL AND recipient_uid IS NULL)
  )
);

CREATE INDEX message_attachments_by_sender
  ON message_attachments (sender_uid, created_at DESC);

CREATE INDEX message_attachments_by_conversation
  ON message_attachments (scope_type, community_id, channel_id, recipient_uid);
