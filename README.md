# Meter Readings

A small app that stores cumulative utility meter readings in Postgres and flags anomalies in them. It is a learning project, and it runs on made-up seed data for three meters.

## Anomalies it detects

Each reading is compared with the same meter's previous reading. Usage is the difference between the two, and per-day usage is that difference divided by the days between them.

| Type | Definition |
|---|---|
| `negative_usage` | The reading is lower than the previous one. |
| `gap` | More than one day has passed since the previous reading. Reported on the first reading after the gap. |
| `spike` | Per-day usage is more than 3 times that meter's average per-day usage, taken over all its readings. |

Each reading gets at most one type, checked in the order above.

## Tech stack

- Python 3, FastAPI and uvicorn
- PostgreSQL, accessed with psycopg 3
- pytest, with FastAPI's TestClient

## Setup and run

You need Python 3 and a running local PostgreSQL server that your user can connect to without a password prompt. Run everything from the repo root.

1. Create the database, then load the schema, views and seed data:

   ```sh
   createdb meter_readings
   psql -d meter_readings -v ON_ERROR_STOP=1 -f schema.sql
   psql -d meter_readings -v ON_ERROR_STOP=1 -f views.sql
   psql -d meter_readings -v ON_ERROR_STOP=1 -f seed.sql
   ```

2. Create a virtual environment and install dependencies:

   ```sh
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements-dev.txt
   ```

3. Run the API, then open http://127.0.0.1:8000/anomalies:

   ```sh
   uvicorn main:app --reload
   ```

4. Run the tests. They need the seeded database, but not a running API:

   ```sh
   pytest
   ```

To run the anomaly query without the API:

```sh
psql -d meter_readings -f anomalies.sql
```

To start over with a fresh database (development only, **wipes all data**):

```sh
psql -d meter_readings -v ON_ERROR_STOP=1 -f reset.sql -f schema.sql -f views.sql -f seed.sql
```

## Example output

`GET /anomalies` with the seed data loaded (formatted for readability):

```json
{
  "count": 3,
  "anomalies": [
    {
      "meter_number": "E-1001",
      "reading_date": "2026-10-12",
      "anomaly_type": "negative_usage",
      "usage": -3.0,
      "days_elapsed": 1
    },
    {
      "meter_number": "E-1002",
      "reading_date": "2026-10-18",
      "anomaly_type": "spike",
      "usage": 120.0,
      "days_elapsed": 1
    },
    {
      "meter_number": "G-2001",
      "reading_date": "2026-10-23",
      "anomaly_type": "gap",
      "usage": 13.4,
      "days_elapsed": 4
    }
  ]
}
```

`usage` is the total since the previous reading, not a per-day figure.

## Design decisions

- **The SQL lives in one file.** Both psql and the API run [anomalies.sql](anomalies.sql), so the detection logic exists in one place.
- **Constraints block impossible data; queries detect suspicious data.** The schema rejects things like a negative register value, two readings for one meter on the same date, or a reading for an unknown meter. A reading that goes down, a spike or a gap can really happen, so it is stored and then flagged.
- **Spikes use per-day usage.** The first reading after a gap covers several days, so its total looks high. In the seed data, 13.4 over 4 days is 3.35 per day, which is normal for that meter. Dividing by days elapsed keeps a gap from being mistaken for a spike.

## Next steps

- Compare spikes with a median instead of an average. A spike raises the average it is compared with, which makes it harder to detect.
- Consider returning all matching types per reading. A real spike right after a gap is currently labelled only as a `gap`, because the SQL `CASE` stops at the first match.
- Run the tests in CI with a Postgres service.
