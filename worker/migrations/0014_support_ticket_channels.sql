ALTER TABLE support_tickets ADD COLUMN channel_id TEXT;

CREATE INDEX IF NOT EXISTS support_tickets_channel_lookup
  ON support_tickets (community_id, channel_id);
