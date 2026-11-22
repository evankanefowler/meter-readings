-- Create-only schema for meter_readings. No DROPs: use reset.sql (dev only) to start over.

CREATE TABLE meters (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    meter_number  text NOT NULL UNIQUE,
    location      text NOT NULL,
    meter_type    text NOT NULL CHECK (meter_type IN ('electric', 'gas'))
);

-- Cumulative register readings. Consumption is derived (reading - previous reading), never stored.
-- There is deliberately no "reading >= previous reading" rule: a reading that goes down is an
-- anomaly that queries detect, not invalid data.
CREATE TABLE readings (
    id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    meter_id       bigint NOT NULL REFERENCES meters (id),
    reading_date   date NOT NULL,
    reading_value  numeric(12,3) NOT NULL CHECK (reading_value >= 0),
    UNIQUE (meter_id, reading_date)
);
