-- EXISTING citizen DB, separate approval required. Never apply to production automatically.
-- Anonymous delivery records only: no citizen IDs, hashes, station, body, IP or GPS.
CREATE TABLE IF NOT EXISTS ops_metric_outbox (
 delivery_id TEXT PRIMARY KEY,day TEXT NOT NULL,metric TEXT NOT NULL,created_at INTEGER NOT NULL,
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','delivered','expired')),
 delivered_at INTEGER
);
CREATE INDEX IF NOT EXISTS ops_metric_outbox_pending ON ops_metric_outbox(state,created_at);
