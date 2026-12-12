-- Derived per-reading usage. The first reading of each meter has no previous reading, so it is excluded.
-- CREATE OR REPLACE: safe to re-run, holds no data. (Changing column names/types needs reset.sql.)
CREATE OR REPLACE VIEW daily_usage AS
WITH deltas AS (
    SELECT
        meter_id,
        reading_date,
        reading_value - LAG(reading_value) OVER w AS usage,
        reading_date  - LAG(reading_date)  OVER w AS days_elapsed
    FROM readings
    WINDOW w AS (PARTITION BY meter_id ORDER BY reading_date)
),
per_day AS (
    SELECT
        *,
        usage / days_elapsed AS usage_per_day,
        AVG(usage / days_elapsed) OVER (PARTITION BY meter_id) AS avg_per_day
    FROM deltas
    WHERE usage IS NOT NULL
)
SELECT
    m.meter_number,
    p.reading_date,
    p.usage,
    p.days_elapsed,
    p.usage_per_day,
    p.avg_per_day
FROM per_day AS p
JOIN meters AS m ON m.id = p.meter_id;
