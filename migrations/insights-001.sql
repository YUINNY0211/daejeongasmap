-- New local review service only. Production application requires separate approval.
CREATE TABLE IF NOT EXISTS insight_oil_points(provider TEXT NOT NULL,series TEXT NOT NULL,day TEXT NOT NULL,price REAL NOT NULL CHECK(price>0),retrieved_at INTEGER NOT NULL,source_ref TEXT NOT NULL,PRIMARY KEY(provider,series,day));
CREATE TABLE IF NOT EXISTS insight_records(provider TEXT NOT NULL,kind TEXT NOT NULL,issued_at INTEGER NOT NULL,collected_at INTEGER NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(provider,kind,issued_at));
CREATE INDEX IF NOT EXISTS insight_records_lookup ON insight_records(provider,kind,issued_at DESC);
CREATE TABLE IF NOT EXISTS insight_jobs(provider TEXT NOT NULL,slot TEXT NOT NULL,status TEXT NOT NULL,attempted_at INTEGER NOT NULL,completed_at INTEGER,error_code TEXT,PRIMARY KEY(provider,slot));
CREATE TABLE IF NOT EXISTS insight_decisions(issued_at INTEGER PRIMARY KEY,rules_version INTEGER NOT NULL,payload TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS insight_job_failures(provider TEXT NOT NULL,slot TEXT NOT NULL,attempt INTEGER NOT NULL,failed_at INTEGER NOT NULL,error_code TEXT NOT NULL,PRIMARY KEY(provider,slot,attempt));
-- Only weather/air records and recommendation decisions rotate at 14 days; oil and membership stay separate.
