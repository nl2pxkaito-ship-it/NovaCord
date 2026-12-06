CREATE TABLE IF NOT EXISTS user_friends_dashboard_preferences (
  firebase_uid TEXT PRIMARY KEY,
  layout_json TEXT NOT NULL,
  updated_at TEXT NOT NOT NULL
);
