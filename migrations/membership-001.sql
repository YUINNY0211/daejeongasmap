-- LOCAL REVIEW ONLY until a separate production migration approval.
-- Existing station IDs are references; addresses, coordinates and citizen reports stay untouched.
CREATE TABLE IF NOT EXISTS membership_meta(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL DEFAULT 0,last_request TEXT);
INSERT OR IGNORE INTO membership_meta(id,revision) VALUES(1,0);
CREATE TABLE IF NOT EXISTS membership_states(station_id INTEGER PRIMARY KEY,cashback INTEGER NOT NULL CHECK(cashback IN(0,1)),verified_at INTEGER,verified_day TEXT,source_ref TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS membership_verifications(id TEXT PRIMARY KEY,kind TEXT NOT NULL CHECK(kind IN('full','individual','legacy')),verified_at INTEGER,verified_day TEXT NOT NULL,source_ref TEXT NOT NULL,operator_ref TEXT NOT NULL,request_hash TEXT NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS membership_verification_hash ON membership_verifications(request_hash);
CREATE TABLE IF NOT EXISTS membership_snapshots(verification_id TEXT NOT NULL REFERENCES membership_verifications(id),station_id INTEGER NOT NULL,cashback INTEGER NOT NULL CHECK(cashback IN(0,1)),PRIMARY KEY(verification_id,station_id));
CREATE TABLE IF NOT EXISTS membership_changes(id INTEGER PRIMARY KEY AUTOINCREMENT,verification_id TEXT NOT NULL REFERENCES membership_verifications(id),station_id INTEGER NOT NULL,previous_state INTEGER NOT NULL CHECK(previous_state IN(0,1)),next_state INTEGER NOT NULL CHECK(next_state IN(0,1)),confirmed_at INTEGER,confirmed_day TEXT NOT NULL,evidence_ref TEXT NOT NULL,CHECK(previous_state<>next_state),UNIQUE(verification_id,station_id));
CREATE INDEX IF NOT EXISTS membership_change_dates ON membership_changes(confirmed_day,station_id);
-- No TTL, retention delete, station rename or destructive migration.
