-- LOCAL / REVIEW ONLY. Never apply to production without separate approval.
-- This schema is for a separate metrics DB, never the citizen-report DB.
CREATE TABLE IF NOT EXISTS metric_daily (
 day TEXT NOT NULL, source TEXT NOT NULL CHECK(source IN ('client','server')),
 metric TEXT NOT NULL, dimension TEXT NOT NULL DEFAULT '', value INTEGER NOT NULL CHECK(value>=0),
 updated_at INTEGER NOT NULL, PRIMARY KEY(day,source,metric,dimension)
);
-- Short-lived delivery receipts, not visitor/device identifiers or event histories.
CREATE TABLE IF NOT EXISTS metric_batches (
 id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, nonce TEXT NOT NULL, accepted_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS metric_batches_time ON metric_batches(accepted_at);
CREATE TABLE IF NOT EXISTS metric_budget(day TEXT PRIMARY KEY,batches INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS source_snapshots (
 id TEXT PRIMARY KEY, source TEXT NOT NULL, start_kst TEXT NOT NULL, end_kst TEXT,
 provenance TEXT NOT NULL, payload TEXT NOT NULL, imported_at INTEGER NOT NULL
);
