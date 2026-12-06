ALTER TABLE external_profile_connections ADD COLUMN access_token TEXT;
ALTER TABLE external_profile_connections ADD COLUMN refresh_token TEXT;
ALTER TABLE external_profile_connections ADD COLUMN token_expires_at TEXT;
