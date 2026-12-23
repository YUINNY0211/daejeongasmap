-- Additive covering index; preserve every observation and the existing key/day uniqueness.
CREATE INDEX IF NOT EXISTS fuel_station_daily_previous ON fuel_station_daily(key,collected_at DESC,price);
CREATE INDEX IF NOT EXISTS fuel_history_station_window ON fuel_price_history(kind,fuel,collected_at);
