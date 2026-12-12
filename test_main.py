"""Runs against the real meter_readings database, loaded with seed.sql."""

from fastapi.testclient import TestClient

from main import app

client = TestClient(app)

# The anomalies planted in seed.sql, as documented in CLAUDE.md.
# The gap is reported on the first reading after the missing days (10-20 to 10-22).
EXPECTED = [
    ("E-1001", "2026-10-12", "negative_usage"),
    ("E-1002", "2026-10-18", "spike"),
    ("G-2001", "2026-10-23", "gap"),
]


def test_anomalies_match_seed_data():
    response = client.get("/anomalies")

    assert response.status_code == 200
    body = response.json()
    assert body["count"] == 3
    rows = [
        (a["meter_number"], a["reading_date"], a["anomaly_type"])
        for a in body["anomalies"]
    ]
    assert rows == EXPECTED


def test_usage_e1002_row_count():
    # E-1002 has 30 readings; the first has no previous reading, so 29 usage rows.
    response = client.get("/usage", params={"meter": "E-1002"})

    assert response.status_code == 200
    body = response.json()
    assert body["count"] == 29
    assert len(body["usage"]) == 29


def test_usage_unknown_meter_404():
    response = client.get("/usage", params={"meter": "NOPE"})

    assert response.status_code == 404
