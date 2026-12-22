-- Candidate/local only. No production execution, drops, pruning or synthetic prices.
CREATE TABLE IF NOT EXISTS fuel_station_changes (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 key TEXT NOT NULL, uni_id TEXT NOT NULL, fuel TEXT NOT NULL,
 price REAL NOT NULL CHECK(price>0), previous_price REAL,
 collected_at INTEGER NOT NULL, previous_at INTEGER, registered_at TEXT,
 observation_day TEXT NOT NULL, source_basis TEXT NOT NULL,
 UNIQUE(key,collected_at)
);
CREATE INDEX IF NOT EXISTS fuel_station_changes_lookup ON fuel_station_changes(uni_id,fuel,collected_at DESC);
CREATE TABLE IF NOT EXISTS fuel_station_sample_state (
 key TEXT PRIMARY KEY, price REAL NOT NULL, collected_at INTEGER NOT NULL,
 observation_day TEXT NOT NULL, daily_day TEXT, previous_price REAL, previous_at INTEGER
);

CREATE INDEX IF NOT EXISTS fuel_station_changes_fuel_time ON fuel_station_changes(fuel,collected_at DESC);
