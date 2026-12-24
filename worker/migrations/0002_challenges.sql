CREATE TABLE IF NOT EXISTS challenges (
  id TEXT PRIMARY KEY,
  version INTEGER NOT NULL,
  mode TEXT NOT NULL,
  log TEXT NOT NULL,
  source TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS challenges_source ON challenges(source, created_at);
CREATE INDEX IF NOT EXISTS challenges_expiry ON challenges(expires_at);
