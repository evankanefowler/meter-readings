# Meter Readings

## What this is
A small app that stores utility meter readings in Postgres and flags anomalies
(negative consumption, usage spikes, gaps in readings). A learning project.

## Stack
- Python 3 in a virtual environment (.venv)
- FastAPI for the API, psycopg 3 for Postgres (database: meter_readings)
- pytest for tests
- CI: .github/workflows/tests.yml runs on push/PR to main (API tests against a Postgres service; frontend lint and build)
- Don't add other packages unless I ask.

## Data model
- `meters`: one row per meter (unique meter number, location, type: electric or gas).
- `readings`: cumulative register readings, one per meter per date, linked to meters
  by a foreign key. Consumption is derived (reading minus previous reading), never stored.
- `daily_usage` (view, views.sql): per-reading usage, days_elapsed, usage_per_day and the meter's
  avg_per_day. First reading per meter excluded. Used by anomalies.sql and GET /usage.

## Data rules
- Tables enforce correctness with constraints: foreign keys, NOT NULL, UNIQUE, CHECK.
- Anomalies that are valid data (spikes, gaps, a reading that goes down) are detected by
  queries, not blocked by constraints.
- Never change seed or source data to make a check pass. Ask first.

## How to work with me
- Use plan mode for changes touching more than one file. Show me the plan before editing.
- One small change at a time; explain what changed and why.
- Ask before creating files or adding dependencies I didn't ask for.
- My servers run in my own terminals. Don't start or stop them; tell me when to test.
- Keep this file current when the project changes.
- Git: don't commit unless I ask. When I do, commit on a feature branch, never on main.
- Never push or open a PR without asking first.

## Commands
- Create virtual environment: `python3 -m venv .venv`
- Activate: `source .venv/bin/activate`
- Install dependencies: `pip install -r requirements-dev.txt`
- Run API: `uvicorn main:app --reload` (then http://127.0.0.1:8000/anomalies or /usage?meter=E-1002)
- Run tests (needs the seeded database): `pytest`
- Create database: `createdb meter_readings`
- Create schema: `psql -d meter_readings -v ON_ERROR_STOP=1 -f schema.sql`
- Create views: `psql -d meter_readings -v ON_ERROR_STOP=1 -f views.sql`
- Load seed: `psql -d meter_readings -v ON_ERROR_STOP=1 -f seed.sql`
- Rebuild DB (DEV ONLY, wipes all data): `psql -d meter_readings -v ON_ERROR_STOP=1 -f reset.sql -f schema.sql -f views.sql -f seed.sql`
- Inspect tables: `psql -d meter_readings -c '\d meters' -c '\d readings'`
- Find anomalies: `psql -d meter_readings -f anomalies.sql`
- (Add commands here as they're created.)

## Seed anomalies (seed.sql)
- Negative consumption: E-1001 on 2026-10-12
- Spike: E-1002 on 2026-10-18
- Gap: G-2001 has no readings 2026-10-20 to 10-22. The 10-23 reading covers 4 days, so spike checks
  should use per-day consumption.