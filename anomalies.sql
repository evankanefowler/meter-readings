SELECT
    meter_number,
    reading_date,
    CASE
        WHEN usage < 0                         THEN 'negative_usage'
        WHEN days_elapsed > 1                  THEN 'gap'
        WHEN usage_per_day > 3 * avg_per_day   THEN 'spike'
    END AS anomaly_type,
    usage,
    days_elapsed
FROM daily_usage
WHERE usage < 0
   OR days_elapsed > 1
   OR usage_per_day > 3 * avg_per_day
ORDER BY meter_number, reading_date;
