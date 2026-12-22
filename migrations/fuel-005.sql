-- Candidate/local only. Existing observations and change events are never pruned.
CREATE TABLE IF NOT EXISTS fuel_station_daily (
 key TEXT NOT NULL,uni_id TEXT NOT NULL,fuel TEXT NOT NULL,price REAL NOT NULL CHECK(price>0),
 collected_at INTEGER NOT NULL,observation_day TEXT NOT NULL,source_ref TEXT NOT NULL,
 PRIMARY KEY(key,observation_day)
);
CREATE INDEX IF NOT EXISTS fuel_station_daily_lookup ON fuel_station_daily(fuel,observation_day,uni_id);

CREATE INDEX IF NOT EXISTS fuel_station_daily_retention ON fuel_station_daily(observation_day);
