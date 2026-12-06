ALTER TABLE native_bots ADD COLUMN code_language TEXT NOT NULL DEFAULT 'javascript';
ALTER TABLE native_bots ADD COLUMN code_source TEXT NOT NULL DEFAULT '';
ALTER TABLE native_bots ADD COLUMN code_status TEXT NOT NULL DEFAULT 'draft';
ALTER TABLE native_bots ADD COLUMN last_execution_at TEXT;
ALTER TABLE native_bots ADD COLUMN last_execution_result TEXT NOT NULL DEFAULT '';
