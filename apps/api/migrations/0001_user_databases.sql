CREATE TABLE IF NOT EXISTS user_databases (
  sync_id TEXT PRIMARY KEY NOT NULL,
  db_json TEXT NOT NULL,
  revision INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
