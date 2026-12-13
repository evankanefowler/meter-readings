import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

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

// Hard-coded for now; could come from an API endpoint later.
const METERS = ["E-1001", "E-1002", "G-2001"];

const NORMAL_COLOUR = "#8b5cf6";
const ANOMALY_COLOUR = "#f97316";

type Usage = {
  meter_number: string;
  reading_date: string;
  usage: number;
  days_elapsed: number;
  usage_per_day: number;
  avg_per_day: number;
};

type UsageResponse = {
  meter_number: string;
  count: number;
  usage: Usage[];
};

// The fetch result is stored with the meter it belongs to, so a result for a
// previously selected meter is never shown as the current one.
type UsageResult =
  | { meter: string; data: UsageResponse; error?: undefined }
  | { meter: string; data?: undefined; error: string };

// One row per calendar day. A reading's usage_per_day goes in exactly one of the two
// series; days without a reading have null in both, so no bar is drawn.
type ChartRow = {
  date: string;
  normal: number | null;
  anomaly: number | null;
};

// Works on "YYYY-MM-DD" strings in UTC, so time zones and DST can't shift dates.
function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function buildChartRows(rows: Usage[], anomalyKeys: Set<string>): ChartRow[] {
  if (rows.length === 0) return [];
  const byDate = new Map(rows.map((r) => [r.reading_date, r]));
  const first = rows[0].reading_date;
  const last = rows[rows.length - 1].reading_date;
  const chartRows: ChartRow[] = [];
  // ISO dates compare correctly as strings.
  for (let date = first; date <= last; date = addDays(date, 1)) {
    const r = byDate.get(date);
    const isAnomaly = r !== undefined && anomalyKeys.has(`${r.meter_number}|${date}`);
    chartRows.push({
      date,
      normal: r !== undefined && !isAnomaly ? r.usage_per_day : null,
      anomaly: r !== undefined && isAnomaly ? r.usage_per_day : null,
    });
  }
  return chartRows;
}

function UsageChart({ anomalies }: { anomalies: Anomaly[] }) {
  const [meter, setMeter] = useState(METERS[0]);
  const [result, setResult] = useState<UsageResult | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`http://127.0.0.1:8000/usage?meter=${encodeURIComponent(meter)}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json: UsageResponse) => {
        if (!cancelled) setResult({ meter, data: json });
      })
      .catch((err) => {
        if (!cancelled) setResult({ meter, error: String(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [meter]);

  const anomalyKeys = useMemo(
    () => new Set(anomalies.map((a) => `${a.meter_number}|${a.reading_date}`)),
    [anomalies],
  );

  const current = result?.meter === meter ? result : null;
  const chartRows = useMemo(
    () => (current?.data ? buildChartRows(current.data.usage, anomalyKeys) : []),
    [current, anomalyKeys],
  );

  return (
    <section>
      <h2>Usage per day</h2>
      <label>
        Meter{" "}
        <select value={meter} onChange={(e) => setMeter(e.target.value)}>
          {METERS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </label>

      {current === null ? (
        <p>Loading…</p>
      ) : current.error !== undefined ? (
        <p>Error: {current.error}</p>
      ) : chartRows.length === 0 ? (
        <p>No usage data for {meter}.</p>
      ) : (
        <ResponsiveContainer width="100%" height={320}>
          <BarChart data={chartRows} margin={{ top: 16, right: 16, bottom: 8, left: 16 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="date" tickFormatter={(d: string) => d.slice(5)} />
            <YAxis
              label={{
                value: "Usage per day",
                angle: -90,
                position: "insideLeft",
                style: { textAnchor: "middle" },
              }}
            />
            {/* filterNull (the default) hides the empty series, so a missing day shows only its date. */}
            <Tooltip />
            <Legend />
            <ReferenceLine y={0} stroke="#888" />
            <Bar dataKey="normal" name="Usage per day" stackId="usage" fill={NORMAL_COLOUR} />
            <Bar dataKey="anomaly" name="Anomaly" stackId="usage" fill={ANOMALY_COLOUR} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </section>
  );
}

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
      <UsageChart anomalies={data.anomalies} />
    </div>
  );
}

export default App;