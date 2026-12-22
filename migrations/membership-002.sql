-- Aggregate-only verified history, permanent retention. No station snapshots inferred.
CREATE TABLE IF NOT EXISTS membership_aggregate_history(verified_day TEXT PRIMARY KEY,confirmed INTEGER NOT NULL CHECK(confirmed>=0),source_ref TEXT NOT NULL,correction_ref TEXT NOT NULL);
