"use client";
import { useState } from "react";
import {
  METRIC_LABELS,
  modelResults,
  representation,
  type Metric,
  type ObservationWindow,
} from "../../lib/research";
import WindowToggle from "../WindowToggle";
import styles from "./ModelComparison.module.css";
export default function ModelComparison() {
  const [window, setWindow] = useState<ObservationWindow>("12m");
  const [metric, setMetric] = useState<Metric>("auroc");
  const rows = modelResults(window);
  const best = Math.max(...rows.map((r) => r[metric]));
  return (
    <div className={styles.wrap}>
      <div className="controls">
        <div className="segmented" role="group" aria-label="Comparison metric">
          {(Object.keys(METRIC_LABELS) as Metric[]).map((m) => (
            <button
              key={m}
              aria-pressed={metric === m}
              onClick={() => setMetric(m)}
            >
              {METRIC_LABELS[m]}
            </button>
          ))}
        </div>
        <WindowToggle value={window} onChange={setWindow} />
      </div>
      <div
        className={styles.chart}
        role="img"
        aria-label={`${METRIC_LABELS[metric]} for all eight models, ${window}. Exact values are also available in the data table.`}
      >
        <div className={styles.axis}>
          <span>0</span>
          <span>0.5</span>
          <span>1.0</span>
        </div>
        {rows.map((row) => (
          <div
            key={row.model}
            className={styles.row}
            data-lead={row[metric] === best}
          >
            <div className={styles.name}>
              {row.model}
              <small>
                {representation(row.model)}
                {row.model === "GRU" ? " / different population" : ""}
              </small>
            </div>
            <div className={styles.track}>
              <span
                className={styles.bar}
                style={{ transform: `scaleX(${row[metric]})` }}
              />
            </div>
            <span className={styles.value}>{row[metric].toFixed(4)}</span>
          </div>
        ))}
      </div>
      <p className="caption">
        Higher is better. The highlighted row has the highest reported{" "}
        {METRIC_LABELS[metric]}. The axis runs from 0 to 1.
      </p>
      <p className="note note--caveat" style={{ marginTop: "1.5rem" }}>
        The GRU uses a smaller, sequence-eligible population with a different
        heart failure prevalence. Its scores are not a controlled comparison
        with the other seven models; both AUROC and AUPRC need that context.
      </p>
      <details className="data-table">
        <summary>View all reported values</summary>
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Reported model metrics"
        >
          <table>
            <caption>
              Core model results, {window === "12m" ? "12" : "18"} months.
              Dissertation Table {window === "12m" ? "4.6" : "4.7"}.
            </caption>
            <thead>
              <tr>
                <th scope="col">Model</th>
                <th scope="col">AUROC</th>
                <th scope="col">AUPRC</th>
                <th scope="col">Recall</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.model}>
                  <th scope="row">
                    {r.model}
                    {r.model === "GRU" ? " (sequence subset)" : ""}
                  </th>
                  <td>{r.auroc.toFixed(4)}</td>
                  <td>{r.auprc.toFixed(4)}</td>
                  <td>{r.recall.toFixed(4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
