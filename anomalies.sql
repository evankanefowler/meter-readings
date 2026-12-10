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
    reading_date,
    CASE
        WHEN usage < 0                         THEN 'negative_usage'
        WHEN days_elapsed > 1                  THEN 'gap'
        WHEN usage_per_day > 3 * avg_per_day   THEN 'spike'
    END AS anomaly_type,
    usage,
    days_elapsed
FROM per_day
JOIN meters AS m ON m.id = per_day.meter_id
WHERE usage < 0
   OR days_elapsed > 1
   OR usage_per_day > 3 * avg_per_day
ORDER BY m.meter_number, reading_date;