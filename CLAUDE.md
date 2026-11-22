# Meter Readings

## What this is
A small app that stores utility meter readings in Postgres and flags anomalies
(negative consumption, usage spikes, gaps in readings). A learning project.

## Stack
- Python 3 in a virtual environment (.venv)
- FastAPI for the API, psycopg 3 for Postgres (database: meter_readings)
- pytest for tests
- Don't add other packages unless I ask.

## Data model
- `meters`: one row per meter (unique meter number, location, type: electric or gas).
- `readings`: cumulative register readings, one per meter per date, linked to meters
  by a foreign key. Consumption is derived (reading minus previous reading), never stored.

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

## Commands
- Activate: `source .venv/bin/activate`
- (Add commands here as they're created.)