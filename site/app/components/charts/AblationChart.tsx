"use client";
import { useState } from "react";
import results from "../../../public/data/results.json";
import WindowToggle from "../WindowToggle";
import MetricControls from "./MetricControls";
import MetricTable from "./MetricTable";
import {
  METRICS,
  DETAIL_METRICS,
  signedChange,
  type Metric,
  type ObservationWindow,
} from "../../lib/research";
import styles from "./AblationChart.module.css";
export default function AblationChart() {
  const [window, setWindow] = useState<ObservationWindow>("18m");
  const [metric, setMetric] = useState<Metric>("auroc");
  const rows = window === "12m" ? results.ablation_12m : results.ablation_18m;
  return (
    <figure className={styles.figure}>
      <div className="controls">
        <MetricControls value={metric} onChange={setMetric} />
        <WindowToggle value={window} onChange={setWindow} />
      </div>
      <p className="metric-definition">
        {METRICS[metric].description}{" "}
        {METRICS[metric].threshold
          ? "Fixed threshold: 0.5."
          : "Across classification thresholds."}
      </p>
      <div className={styles.rows}>
        {["XGBoost", "GRU"].map((name) => {
          const a = rows.find(
            (r) => r.model === name && r.medication === "with",
          )!;
          const b = rows.find(
            (r) => r.model === name && r.medication === "without",
          )!;
          return (
            <div key={name} className={styles.row}>
              <h3>{name}</h3>
              <div className={styles.values}>
                <div>
                  <span>With medications</span>
                  <strong>{a[metric].toFixed(4)}</strong>
                </div>
                <span className={styles.arrow} aria-hidden="true">
                  →
                </span>
                <div>
                  <span>Without medications</span>
                  <strong>{b[metric].toFixed(4)}</strong>
                </div>
                <div className={styles.delta}>
                  <span>Change in {METRICS[metric].label}</span>
                  <strong>{signedChange(a[metric], b[metric])}</strong>
                </div>
              </div>
              <div
                className={styles.track}
                role="img"
                aria-label={`${name}: ${METRICS[metric].label} ${a[metric].toFixed(4)} with medications and ${b[metric].toFixed(4)} without. Axis 0 to 1.`}
              >
                <span
                  className={styles.range}
                  style={{
                    left: `${Math.min(a[metric], b[metric]) * 100}%`,
                    width: `${Math.abs(a[metric] - b[metric]) * 100}%`,
                  }}
                />
                <span
                  className={styles.without}
                  style={{ left: `${b[metric] * 100}%` }}
                />
                <span
                  className={styles.with}
                  style={{ left: `${a[metric] * 100}%` }}
                />
              </div>
              <div className={styles.axis}>
                <span>0</span>
                <span>0.5</span>
                <span>1</span>
              </div>
            </div>
          );
        })}
      </div>
      <details className="data-table">
        <summary>All eight ablation measures</summary>
        <MetricTable
          metrics={DETAIL_METRICS}
          rows={rows.map((r) => ({
            label: `${r.model} / ${r.medication} medications`,
            values: r,
          }))}
          caption={`Medication ablation / Table ${window === "12m" ? "4.10" : "4.11"}`}
        />
      </details>
      <figcaption className="caption">
        Both models were retrained without medication-derived features. Filled
        markers show the full feature set; hollow markers show the ablation.
        Change = without minus with. Source: Table{" "}
        {window === "12m" ? "4.10" : "4.11"}.
      </figcaption>
    </figure>
  );
}
