-- Official rules for ranked games, one versioned set per mode. Ranked games record the version they used.
CREATE TABLE rulesets (
  mode TEXT NOT NULL CHECK (mode IN ('turns', 'realtime')),
  version INTEGER NOT NULL,
  params TEXT NOT NULL,
  created_by INTEGER REFERENCES users(id),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (mode, version)
);
