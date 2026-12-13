import { useEffect, useMemo, useState, type CSSProperties } from "react";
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

const ANOMALY_TYPES: AnomalyType[] = ["negative_usage", "gap", "spike"];

const LABELS: Record<AnomalyType, string> = {
  negative_usage: "Negative usage",
  gap: "Gap in readings",
  spike: "Usage spike",
};

// One colour per anomaly type, shared by the table badges and the chart bars.
// Each has at least 3:1 contrast against the card background in light and dark mode.
const NORMAL_COLOUR = "#8b95a5";
const COLOURS: Record<AnomalyType, string> = {
  negative_usage: "#e5484d",
  gap: "#3b82f6",
  spike: "#ea580c",
};

// Hard-coded for now; could come from an API endpoint later.
const METERS = ["E-1001", "E-1002", "G-2001"];

const NO_ANOMALIES: Anomaly[] = [];

// Formatting uses the browser's locale. Dates are "YYYY-MM-DD" strings formatted in
// UTC, so the viewer's time zone can't shift them by a day.
const numberFormat = new Intl.NumberFormat(undefined, {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const dateFormat = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const shortDateFormat = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function formatNumber(n: number): string {
  return numberFormat.format(n);
}

function formatDate(isoDate: string): string {
  return dateFormat.format(new Date(`${isoDate}T00:00:00Z`));
}

function formatShortDate(isoDate: string): string {
  return shortDateFormat.format(new Date(`${isoDate}T00:00:00Z`));
}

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

// One row per calendar day. A reading's usage_per_day goes in exactly one series:
// its anomaly type, or "normal". Days without a reading are null in every series,
// so no bar is drawn.
type ChartRow = { date: string; normal: number | null } & Record<AnomalyType, number | null>;

// Works on "YYYY-MM-DD" strings in UTC, so time zones and DST can't shift dates.
function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function buildChartRows(rows: Usage[], anomalyTypes: Map<string, AnomalyType>): ChartRow[] {
  if (rows.length === 0) return [];
  const byDate = new Map(rows.map((r) => [r.reading_date, r]));
  const first = rows[0].reading_date;
  const last = rows[rows.length - 1].reading_date;
  const chartRows: ChartRow[] = [];
  // ISO dates compare correctly as strings.
  for (let date = first; date <= last; date = addDays(date, 1)) {
    const row: ChartRow = { date, normal: null, negative_usage: null, gap: null, spike: null };
    const r = byDate.get(date);
    if (r !== undefined) {
      const type = anomalyTypes.get(`${r.meter_number}|${date}`);
      row[type ?? "normal"] = r.usage_per_day;
    }
    chartRows.push(row);
  }
  return chartRows;
}

function Badge({ type }: { type: AnomalyType }) {
  return (
    <span className="badge" style={{ "--badge-colour": COLOURS[type] } as CSSProperties}>
      {LABELS[type]}
    </span>
  );
}

function AnomaliesTable({ anomalies }: { anomalies: Anomaly[] }) {
  if (anomalies.length === 0) return <p className="status">No anomalies found.</p>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Meter</th>
            <th>Date</th>
            <th>Anomaly</th>
            <th className="num">Usage</th>
            <th className="num">Days since last reading</th>
          </tr>
        </thead>
        <tbody>
          {anomalies.map((a) => (
            <tr key={`${a.meter_number}-${a.reading_date}`}>
              <td>{a.meter_number}</td>
              <td>{formatDate(a.reading_date)}</td>
              <td>
                <Badge type={a.anomaly_type} />
              </td>
              <td className="num">{formatNumber(a.usage)}</td>
              <td className="num">{a.days_elapsed}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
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

  const anomalyTypes = useMemo(
    () => new Map(anomalies.map((a) => [`${a.meter_number}|${a.reading_date}`, a.anomaly_type])),
    [anomalies],
  );

  const current = result?.meter === meter ? result : null;
  const chartRows = useMemo(
    () => (current?.data ? buildChartRows(current.data.usage, anomalyTypes) : []),
    [current, anomalyTypes],
  );

  return (
    <section className="card">
      <div className="card-header">
        <h2>Usage per day</h2>
        <label className="field">
          Meter
          <select value={meter} onChange={(e) => setMeter(e.target.value)}>
            {METERS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
      </div>

      {current === null ? (
        <p className="status">Loading…</p>
      ) : current.error !== undefined ? (
        <p className="status status--error">Error: {current.error}</p>
      ) : chartRows.length === 0 ? (
        <p className="status">No usage data for {meter}.</p>
      ) : (
        <div className="chart">
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={chartRows} margin={{ top: 8, right: 8, bottom: 0, left: 16 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="date" tickFormatter={formatShortDate} />
              <YAxis
                label={{
                  value: "Usage per day",
                  angle: -90,
                  position: "insideLeft",
                  style: { textAnchor: "middle" },
                }}
              />
              {/* filterNull (the default) hides empty series, so a missing day shows only its date. */}
              <Tooltip
                formatter={(value) => (typeof value === "number" ? formatNumber(value) : value)}
                labelFormatter={(label) => formatDate(String(label))}
                contentStyle={{
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                }}
                labelStyle={{ color: "var(--text)", fontWeight: 600 }}
                itemStyle={{ color: "var(--text)" }}
              />
              <Legend formatter={(value) => <span className="chart-legend-label">{value}</span>} />
              <ReferenceLine y={0} className="zero-line" />
              <Bar dataKey="normal" name="Usage per day" stackId="usage" fill={NORMAL_COLOUR} />
              {ANOMALY_TYPES.map((type) => (
                <Bar
                  key={type}
                  dataKey={type}
                  name={LABELS[type]}
                  stackId="usage"
                  fill={COLOURS[type]}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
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

  return (
    <main className="page">
      <header className="page-header">
        <h1>Meter Readings</h1>
        <p className="subtitle">
          Flags negative usage, gaps in readings and usage spikes in cumulative electricity and gas
          meter readings.
        </p>
      </header>

      <section className="card">
        <div className="card-header">
          <h2>Anomalies</h2>
          {data && <span className="count">{data.count} found</span>}
        </div>
        {error ? (
          <p className="status status--error">Error: {error}</p>
        ) : !data ? (
          <p className="status">Loading…</p>
        ) : (
          <AnomaliesTable anomalies={data.anomalies} />
        )}
      </section>

      <UsageChart anomalies={data?.anomalies ?? NO_ANOMALIES} />
    </main>
  );
}

export default App;
