CREATE TABLE IF NOT EXISTS native_bot_hosting_instances (
  bot_id TEXT PRIMARY KEY NOT NULL,
  community_id TEXT NOT NULL,
  owner_uid TEXT NOT NULL,
  process_id TEXT,
  deployment_id TEXT,
  status TEXT NOT NULL DEFAULT 'stopped'
    CHECK (status IN ('stopped','starting','running','paused','restarting','redeploying','stopping','error')),
  health TEXT NOT NULL DEFAULT 'unknown'
    CHECK (health IN ('unknown','healthy','degraded','unhealthy')),
  started_at TEXT,
  stopped_at TEXT,
  uptime_seconds INTEGER NOT NULL DEFAULT 0,
  restart_count INTEGER NOT NULL DEFAULT 0,
  max_restarts INTEGER NOT NULL DEFAULT 3,
  last_error TEXT NOT NULL DEFAULT '',
  cpu_limit_pct INTEGER NOT NULL DEFAULT 25,
  memory_limit_mb INTEGER NOT NULL DEFAULT 128,
  disk_limit_mb INTEGER NOT NULL DEFAULT 256,
  network_restricted INTEGER NOT NULL DEFAULT 1,
  cpu_usage_pct REAL NOT NULL DEFAULT 0,
  memory_usage_mb REAL NOT NULL DEFAULT 0,
  disk_usage_mb REAL NOT NULL DEFAULT 0,
  commands_executed INTEGER NOT NULL DEFAULT 0,
  events_processed INTEGER NOT NULL DEFAULT 0,
  messages_sent INTEGER NOT NULL DEFAULT 0,
  measured_at TEXT,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (bot_id) REFERENCES native_bots(id) ON DELETE CASCADE,
  FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS native_bot_host_logs (
  id TEXT PRIMARY KEY NOT NULL,
  bot_id TEXT NOT NULL,
  community_id TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('info','warning','error','success')),
  category TEXT NOT NULL,
  message TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  FOREIGN KEY (bot_id) REFERENCES native_bots(id) ON DELETE CASCADE,
  FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS native_bot_host_tasks (
  id TEXT PRIMARY KEY NOT NULL,
  bot_id TEXT NOT NULL,
  community_id TEXT NOT NULL,
  owner_uid TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('start','stop','restart','redeploy','pause','resume')),
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','running','completed','failed','cancelled')),
  attempts INTEGER NOT NULL DEFAULT 0,
  payload_json TEXT NOT NULL DEFAULT '{}',
  result_json TEXT NOT NULL DEFAULT '{}',
  error TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  started_at TEXT,
  completed_at TEXT,
  FOREIGN KEY (bot_id) REFERENCES native_bots(id) ON DELETE CASCADE,
  FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS native_bot_host_quotas (
  owner_uid TEXT PRIMARY KEY NOT NULL,
  bot_count_limit INTEGER NOT NULL DEFAULT 3,
  cpu_limit_pct INTEGER NOT NULL DEFAULT 25,
  memory_limit_mb INTEGER NOT NULL DEFAULT 128,
  disk_limit_mb INTEGER NOT NULL DEFAULT 256,
  tasks_per_hour INTEGER NOT NULL DEFAULT 20,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS native_bot_host_logs_lookup
  ON native_bot_host_logs(bot_id, created_at DESC);
CREATE INDEX IF NOT EXISTS native_bot_host_tasks_lookup
  ON native_bot_host_tasks(status, created_at);
