CREATE TABLE IF NOT EXISTS parties (
  id TEXT PRIMARY KEY, mode TEXT NOT NULL, version INTEGER NOT NULL,
  source TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS parties_expiry ON parties(expires);
CREATE INDEX IF NOT EXISTS parties_rate ON parties(source, created);
CREATE TABLE IF NOT EXISTS party_members (
  party TEXT REFERENCES parties(id) ON DELETE CASCADE, seat TEXT NOT NULL,
  name TEXT NOT NULL, joined INTEGER NOT NULL, PRIMARY KEY(party,seat)
);
CREATE TABLE IF NOT EXISTS party_turns (
  party TEXT NOT NULL, seat TEXT NOT NULL, turn TEXT NOT NULL, score INTEGER,
  PRIMARY KEY(party,seat,turn),
  FOREIGN KEY(party,seat) REFERENCES party_members(party,seat) ON DELETE CASCADE
);
