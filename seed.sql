-- Seed data: 3 meters, readings 2026-10-01 .. 2026-10-30, with exactly three planted anomalies:
--   1. Negative consumption: E-1001 on 2026-10-12 (reading drops 3 kWh below 10-11)
--   2. Spike:                E-1002 on 2026-10-18 (120 kWh in one day, normal is 10-14)
--   3. Gap:                  G-2001 has no readings 2026-10-20 .. 10-22 (next reading is 10-23)
-- Normal usage is deterministic (no random()) so the data is identical on every load.

BEGIN;

INSERT INTO meters (meter_number, location, meter_type) VALUES
    ('E-1001', '12 Oak St',  'electric'),
    ('E-1002', '48 Elm Ave', 'electric'),
    ('G-2001', '12 Oak St',  'gas');

WITH days AS (
    SELECT m.id AS meter_id,
           m.meter_number,
           d::date AS reading_date,
           extract(day FROM d)::int AS n
    FROM meters m
    CROSS JOIN generate_series('2026-10-01'::date, '2026-10-30'::date, interval '1 day') AS d
),
daily_usage AS (
    SELECT meter_id, meter_number, reading_date,
           CASE
               WHEN meter_number = 'E-1001' AND reading_date = '2026-10-12' THEN -3    -- ANOMALY 1: negative
               WHEN meter_number = 'E-1002' AND reading_date = '2026-10-18' THEN 120   -- ANOMALY 2: spike
               WHEN meter_number = 'E-1001' THEN 10 + (n * 7) % 5                      -- 10..14 kWh
               WHEN meter_number = 'E-1002' THEN 10 + (n * 3) % 5                      -- 10..14 kWh
               ELSE 3.0 + ((n * 7) % 5) * 0.2                                          -- 3.0..3.8 m3
           END AS usage
    FROM days
),
cumulative AS (
    SELECT meter_id, meter_number, reading_date,
           CASE meter_number
               WHEN 'E-1001' THEN 15000
               WHEN 'E-1002' THEN 8200
               ELSE 3100
           END
           + SUM(usage) OVER (PARTITION BY meter_id ORDER BY reading_date) AS reading_value
    FROM daily_usage
)
INSERT INTO readings (meter_id, reading_date, reading_value)
SELECT meter_id, reading_date, reading_value
FROM cumulative
-- ANOMALY 3: gap. Usage on the missing days still accrues, so 10-23 covers 4 days.
WHERE NOT (meter_number = 'G-2001' AND reading_date BETWEEN '2026-10-20' AND '2026-10-22');

COMMIT;
