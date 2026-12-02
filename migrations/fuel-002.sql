-- Idempotent local/approved future fuel DB upgrade only.

-- Quota/guard state belongs only to the separate fuel DB.
CREATE INDEX IF NOT EXISTS fuel_attempts_time ON fuel_attempts(started_at);
CREATE TABLE IF NOT EXISTS fuel_external_usage(id TEXT PRIMARY KEY,period TEXT NOT NULL,started_at INTEGER NOT NULL,calls INTEGER NOT NULL CHECK(calls>=0));
CREATE INDEX IF NOT EXISTS fuel_external_time ON fuel_external_usage(started_at);
CREATE TABLE IF NOT EXISTS fuel_controls(id INTEGER PRIMARY KEY CHECK(id=1),paused INTEGER NOT NULL DEFAULT 0,reason TEXT,capacity_until INTEGER NOT NULL DEFAULT 0,capacity_remaining INTEGER NOT NULL DEFAULT 0);
INSERT OR IGNORE INTO fuel_controls(id) VALUES(1);
