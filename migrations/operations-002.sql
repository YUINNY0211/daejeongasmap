-- Separate METRICS_DB only. Local/review until explicit production approval.
CREATE TABLE IF NOT EXISTS ops_snapshots (
 source TEXT NOT NULL, day TEXT NOT NULL, timezone TEXT NOT NULL,
 payload TEXT NOT NULL, fingerprint TEXT NOT NULL, observed_at INTEGER NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('partial','provisional','confirmed')),
 definition_version INTEGER NOT NULL DEFAULT 1, PRIMARY KEY(source,day)
);
CREATE TABLE IF NOT EXISTS ops_snapshot_versions (
 source TEXT NOT NULL,day TEXT NOT NULL,fingerprint TEXT NOT NULL,payload TEXT NOT NULL,
 observed_at INTEGER NOT NULL,state TEXT NOT NULL,definition_version INTEGER NOT NULL,
 PRIMARY KEY(source,day,fingerprint,state)
);
CREATE TABLE IF NOT EXISTS ops_runs (
 id TEXT PRIMARY KEY,started_at INTEGER NOT NULL,finished_at INTEGER,status TEXT NOT NULL,
 result TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ops_reports (
 day TEXT PRIMARY KEY,payload TEXT NOT NULL,generated_at INTEGER NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('partial','provisional','confirmed'))
);
CREATE TABLE IF NOT EXISTS metric_collection_windows (
 started_at INTEGER PRIMARY KEY,ended_at INTEGER,
 state TEXT NOT NULL CHECK(state IN ('enabled','interrupted')),
 definition_version INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS ops_ai_runs (
 day TEXT PRIMARY KEY,started_at INTEGER NOT NULL,status TEXT NOT NULL,result TEXT NOT NULL
);
