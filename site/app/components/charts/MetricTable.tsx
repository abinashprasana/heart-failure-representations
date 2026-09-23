import { METRICS, type DetailMetric } from "../../lib/research";
export default function MetricTable({
  rows,
  metrics,
  caption,
}: {
  rows: { label: string; values: Partial<Record<DetailMetric, number>> }[];
  metrics: DetailMetric[];
  caption: string;
}) {
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label={caption}>
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Model</th>
            {metrics.map((m) => (
              <th scope="col" key={m}>
                {METRICS[m].label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              {metrics.map((m) => (
                <td key={m}>{row.values[m]?.toFixed(4) ?? "Not reported"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
