from pathlib import Path

from fastapi.middleware.cors import CORSMiddleware
import psycopg
from fastapi import FastAPI, HTTPException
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


# No return annotation, for the same reason as /anomalies.
@app.get("/usage")
def get_usage(meter: str):
    with psycopg.connect("dbname=meter_readings", row_factory=dict_row) as conn:
        if conn.execute("SELECT 1 FROM meters WHERE meter_number = %s", (meter,)).fetchone() is None:
            raise HTTPException(status_code=404, detail=f"Meter {meter} not found")
        rows = conn.execute(
            "SELECT * FROM daily_usage WHERE meter_number = %s ORDER BY reading_date",
            (meter,),
        ).fetchall()
    return {"meter_number": meter, "count": len(rows), "usage": rows}
