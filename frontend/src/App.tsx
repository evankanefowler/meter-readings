import { useEffect, useState } from "react";

type AnomalyType = "negative_usage" | "gap" | "spike";

type Anomaly = {
  meter_number: string;
  reading_date: string;
  anomaly_type: AnomalyType;
  usage: number;
  days_elapsed: number;
};

type AnomaliesResponse = {
  count: number;
  anomalies: Anomaly[];
};

const LABELS: Record<AnomalyType, string> = {
  negative_usage: "Negative usage",
  gap: "Gap in readings",
  spike: "Usage spike",
};

function App() {
  const [data, setData] = useState<AnomaliesResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("http://127.0.0.1:8000/anomalies")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json: AnomaliesResponse) => setData(json))
      .catch((err) => setError(String(err)));
  }, []);

  if (error) return <p>Error: {error}</p>;
  if (!data) return <p>Loading…</p>;

  return (
    <div>
      <h1>Meter Readings</h1>
      <p>{data.count} anomalies found</p>
      <table>
        <thead>
          <tr>
            <th>Meter</th>
            <th>Date</th>
            <th>Anomaly</th>
            <th>Usage</th>
            <th>Days since last reading</th>
          </tr>
        </thead>
        <tbody>
          {data.anomalies.map((a) => (
            <tr key={`${a.meter_number}-${a.reading_date}`}>
              <td>{a.meter_number}</td>
              <td>{a.reading_date}</td>
              <td>{LABELS[a.anomaly_type]}</td>
              <td>{a.usage}</td>
              <td>{a.days_elapsed}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default App;