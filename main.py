from pathlib import Path

from fastapi.middleware.cors import CORSMiddleware
import psycopg
from fastapi import FastAPI
from psycopg.rows import dict_row

ANOMALIES_SQL = (Path(__file__).parent / "anomalies.sql").read_text(encoding="utf-8")

app = FastAPI(title="Meter Readings")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["GET"],
)

# No return annotation on purpose: with "-> dict", FastAPI sends usage as a string ("-3.000").
@app.get("/anomalies")
def get_anomalies():
    with psycopg.connect("dbname=meter_readings", row_factory=dict_row) as conn:
        anomalies = conn.execute(ANOMALIES_SQL).fetchall()
    return {"count": len(anomalies), "anomalies": anomalies}
