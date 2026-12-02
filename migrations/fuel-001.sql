-- Separate FUEL_DB only. Apply to production only after operator approval.
CREATE TABLE IF NOT EXISTS fuel_budget(period TEXT PRIMARY KEY,used INTEGER NOT NULL CHECK(used>=0),verified INTEGER NOT NULL DEFAULT 0,updated_at INTEGER NOT NULL,blocked INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS fuel_runs(id TEXT PRIMARY KEY,slot TEXT NOT NULL UNIQUE,started_at INTEGER NOT NULL,lease_until INTEGER NOT NULL,state TEXT NOT NULL,expected INTEGER NOT NULL,completed INTEGER NOT NULL DEFAULT 0,failed INTEGER NOT NULL DEFAULT 0,finished_at INTEGER);
CREATE TABLE IF NOT EXISTS fuel_lock(id INTEGER PRIMARY KEY CHECK(id=1),run_id TEXT NOT NULL,lease_until INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS fuel_jobs(id TEXT PRIMARY KEY,run_id TEXT NOT NULL,query_id INTEGER NOT NULL,query_json TEXT NOT NULL,state TEXT NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,lease_until INTEGER NOT NULL DEFAULT 0,active_attempt TEXT,error TEXT,finished_at INTEGER);
CREATE INDEX IF NOT EXISTS fuel_jobs_run ON fuel_jobs(run_id,state);
CREATE TABLE IF NOT EXISTS fuel_attempts(id TEXT PRIMARY KEY,job_id TEXT NOT NULL,period TEXT NOT NULL,started_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS fuel_prices(key TEXT PRIMARY KEY,kind TEXT NOT NULL,region TEXT NOT NULL,uni_id TEXT NOT NULL,fuel TEXT NOT NULL,price REAL NOT NULL CHECK(price>0),registered_at TEXT,collected_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS fuel_price_history(key TEXT NOT NULL,kind TEXT NOT NULL,region TEXT NOT NULL,uni_id TEXT NOT NULL,fuel TEXT NOT NULL,price REAL NOT NULL,registered_at TEXT,collected_at INTEGER NOT NULL,PRIMARY KEY(key,collected_at));
CREATE TABLE IF NOT EXISTS fuel_meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);

-- Quota/guard state belongs only to the separate fuel DB.
CREATE INDEX IF NOT EXISTS fuel_attempts_time ON fuel_attempts(started_at);
CREATE TABLE IF NOT EXISTS fuel_external_usage(id TEXT PRIMARY KEY,period TEXT NOT NULL,started_at INTEGER NOT NULL,calls INTEGER NOT NULL CHECK(calls>=0));
CREATE INDEX IF NOT EXISTS fuel_external_time ON fuel_external_usage(started_at);
CREATE TABLE IF NOT EXISTS fuel_controls(id INTEGER PRIMARY KEY CHECK(id=1),paused INTEGER NOT NULL DEFAULT 0,reason TEXT,capacity_until INTEGER NOT NULL DEFAULT 0,capacity_remaining INTEGER NOT NULL DEFAULT 0);
INSERT OR IGNORE INTO fuel_controls(id) VALUES(1);
