ALTER TABLE support_tickets ADD COLUMN reporter_uid TEXT;
ALTER TABLE support_tickets ADD COLUMN target_uid TEXT;
ALTER TABLE support_tickets ADD COLUMN report_reason TEXT;
ALTER TABLE support_tickets ADD COLUMN resolution_details TEXT;

CREATE INDEX IF NOT EXISTS support_tickets_report_target
  ON support_tickets (target_uid, status, updated_at DESC);
