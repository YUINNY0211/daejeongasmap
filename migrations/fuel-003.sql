-- LOCAL CANDIDATE ONLY. Apply once to the existing FUEL_DB after separate approval.
-- No DELETE, replacement table or automatic retention policy.
ALTER TABLE fuel_prices ADD COLUMN official_diff REAL;
ALTER TABLE fuel_prices ADD COLUMN diff_basis TEXT;
ALTER TABLE fuel_prices ADD COLUMN observation_day TEXT;
ALTER TABLE fuel_prices ADD COLUMN observation_slot TEXT;
ALTER TABLE fuel_price_history ADD COLUMN official_diff REAL;
ALTER TABLE fuel_price_history ADD COLUMN diff_basis TEXT;
ALTER TABLE fuel_price_history ADD COLUMN observation_day TEXT;
ALTER TABLE fuel_price_history ADD COLUMN observation_slot TEXT;
ALTER TABLE fuel_price_history ADD COLUMN series_basis TEXT NOT NULL DEFAULT 'observation';
ALTER TABLE fuel_price_history ADD COLUMN source_api TEXT;
ALTER TABLE fuel_price_history ADD COLUMN source_ref TEXT;
ALTER TABLE fuel_price_history ADD COLUMN retrieved_at INTEGER;
CREATE UNIQUE INDEX fuel_history_observation ON fuel_price_history(key,observation_day,observation_slot,series_basis) WHERE observation_day IS NOT NULL;
