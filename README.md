# Meter Readings

[![Tests](https://github.com/evankanefowler/meter-readings/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/evankanefowler/meter-readings/actions/workflows/tests.yml)

A small app that stores cumulative utility meter readings in Postgres and flags anomalies in them. It is a learning project, and it runs on made-up seed data for three meters.

![The web app in dark mode: an anomalies table with coloured badges for negative usage, a usage spike and a gap in readings, above a usage-per-day bar chart for meter E-1002 with the 18 October spike highlighted in orange.](docs/screenshot.png)

## Anomalies it detects

Each reading is compared with the same meter's previous reading. Usage is the difference between the two, and per-day usage is that difference divided by the days between them.

| Type | Definition |
|---|---|
| `negative_usage` | The reading is lower than the previous one. |
| `gap` | More than one day has passed since the previous reading. Reported on the first reading after the gap. |
| `spike` | Per-day usage is more than 3 times that meter's average per-day usage, taken over all its readings. |

Each reading gets at most one type, checked in the order above.

## Tech stack

- **API:** Python 3, FastAPI and uvicorn
- **Database:** PostgreSQL, accessed with psycopg 3
- **Tests:** pytest, with FastAPI's TestClient
- **Web app:** React and TypeScript, built with Vite, with charts drawn by Recharts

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

## Web app

A single page in `frontend/` that reads from the API:

- **Anomalies table:** meter, date, anomaly type as a coloured badge, usage (one decimal place) and days since the last reading.
- **Usage per day chart:** a bar chart of `usage_per_day` for one meter, picked from a dropdown (E-1001, E-1002 or G-2001, hard-coded for now).
  - Bars for anomalies use the same colours as their badges.
  - A zero line is drawn, so negative usage shows below it.
  - Every date from the meter's first to last usage row is on the x-axis. Days without a reading appear as empty slots, which makes gaps visible.
- **Theme:** the page follows the operating system's light or dark setting.

To run it, you need Node.js 20.19+ or 22.12+ (required by Vite). The API must be running at http://127.0.0.1:8000 (step 3 above).

```sh
cd frontend
npm ci
npm run dev
```

Then open http://localhost:5173. Use `localhost`, not `127.0.0.1`: the API only allows requests from `http://localhost:5173` (CORS).

## API

### GET /anomalies

All anomalies, with the seed data loaded (formatted for readability):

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

### GET /usage?meter=<meter_number>

One meter's rows from the `daily_usage` view ([views.sql](views.sql)), ordered by date. Each meter's first reading has no previous reading, so it is left out. G-2001 has 27 readings and 26 usage rows.

The response has `meter_number`, `count` and a `usage` array. Below is a real response for `GET /usage?meter=G-2001`, trimmed to the three rows around the gap:

```json
{
  "meter_number": "G-2001",
  "count": 26,
  "usage": [
    {
      "meter_number": "G-2001",
      "reading_date": "2026-10-19",
      "usage": 3.6,
      "days_elapsed": 1,
      "usage_per_day": 3.6,
      "avg_per_day": 3.4057692307692307
    },
    {
      "meter_number": "G-2001",
      "reading_date": "2026-10-23",
      "usage": 13.4,
      "days_elapsed": 4,
      "usage_per_day": 3.35,
      "avg_per_day": 3.4057692307692307
    },
    {
      "meter_number": "G-2001",
      "reading_date": "2026-10-24",
      "usage": 3.6,
      "days_elapsed": 1,
      "usage_per_day": 3.6,
      "avg_per_day": 3.4057692307692307
    }
  ]
}
```

`avg_per_day` is the meter's average per-day usage over all its rows, which is what spikes are compared against.

Errors:

- **404** for an unknown meter: `{"detail": "Meter NOPE not found"}`.
- **422** if `meter` is missing. This is FastAPI's standard validation error, with `"type": "missing"` and `"loc": ["query", "meter"]`.

## Design decisions

- **The SQL lives in shared files.** The usage calculation (usage, days elapsed, per-day usage and the meter's average) is defined once, in the `daily_usage` view in [views.sql](views.sql). The anomaly rules are in [anomalies.sql](anomalies.sql), which reads from that view. Both psql and `GET /anomalies` run that same file, and `GET /usage` reads the same view, so neither the calculation nor the rules are copied into Python.
- **Constraints block impossible data; queries detect suspicious data.** The schema rejects things like a negative register value, two readings for one meter on the same date, or a reading for an unknown meter. A reading that goes down, a spike or a gap can really happen, so it is stored and then flagged.
- **Spikes use per-day usage.** The first reading after a gap covers several days, so its total looks high. In the seed data, 13.4 over 4 days is 3.35 per day, which is normal for that meter. Dividing by days elapsed keeps a gap from being mistaken for a spike.

## Next steps

- Compare spikes with a median instead of an average. A spike raises the average it is compared with, which makes it harder to detect.
- Consider returning all matching types per reading. A real spike right after a gap is currently labelled only as a `gap`, because the SQL `CASE` stops at the first match.
- Load the meter list from the API instead of hard-coding it. The web app's dropdown currently lists E-1001, E-1002 and G-2001 in the code, and the API has no endpoint for listing meters yet.
