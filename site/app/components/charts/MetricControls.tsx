"use client";
import { METRICS, PRIMARY_METRICS, type Metric } from "../../lib/research";
export default function MetricControls({
  value,
  onChange,
}: {
  value: Metric;
  onChange: (value: Metric) => void;
}) {
  return (
    <div
      className="segmented metric-controls"
      role="group"
      aria-label="Comparison metric"
    >
      {PRIMARY_METRICS.map((metric) => (
        <button
          key={metric}
          aria-pressed={value === metric}
          onClick={() => onChange(metric)}
        >
          {METRICS[metric].label}
        </button>
      ))}
    </div>
  );
}
