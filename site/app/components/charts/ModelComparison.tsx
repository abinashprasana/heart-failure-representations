"use client";
import { useState } from "react";
import {
  METRIC_LABELS,
  METRICS,
  PRIMARY_METRICS,
  DETAIL_METRICS,
  modelResults,
  representation,
  type Metric,
  type ObservationWindow,
} from "../../lib/research";
import MetricControls from "./MetricControls";
import MetricTable from "./MetricTable";
import PrecisionRecall from "./PrecisionRecall";
import WindowToggle from "../WindowToggle";
import styles from "./ModelComparison.module.css";
export default function ModelComparison() {
  const [window, setWindow] = useState<ObservationWindow>("12m");
  const [metric, setMetric] = useState<Metric>("auroc");
  const rows = modelResults(window);
  const best = Math.max(...rows.map((r) => r[metric]));
  const [close, setClose] = useState(false);
  // The close-up is trimmed to the nearest 0.05, and drawn as points: a bar has to start at zero.
  const low = close ? Math.floor(Math.min(...rows.map((r) => r[metric])) * 20) / 20 : 0;
  const high = close ? Math.min(1, Math.ceil(best * 20) / 20) : 1;
  const at = (value: number) => (value - low) / (high - low);
  return (
    <div className={styles.wrap}>
      <div className="controls">
        <MetricControls value={metric} onChange={setMetric} />
        <WindowToggle value={window} onChange={setWindow} />
        <div className="segmented" role="group" aria-label="Scale">
          <button type="button" aria-pressed={!close} onClick={() => setClose(false)}>
            Full scale
          </button>
          <button type="button" aria-pressed={close} onClick={() => setClose(true)}>
            Close up
          </button>
        </div>
      </div>
      <div className="metric-definition" aria-live="polite">
        <strong>{METRIC_LABELS[metric]}</strong>
        <p>{METRICS[metric].description}</p>
        <span>
          {METRICS[metric].threshold
            ? "Heart failure class / fixed threshold 0.5"
            : "Across classification thresholds"}{" "}
          / Section 3.6.1
        </span>
      </div>
      <div
        className={styles.chart}
        data-close={close}
        role="img"
        aria-label={`${METRIC_LABELS[metric]} for all eight models, ${window}. Exact values are also available in the data table.`}
      >
        <div className={styles.axis}>
          <span>{low.toFixed(2)}</span>
          <span>{((low + high) / 2).toFixed(3).replace(/0$/, "")}</span>
          <span>{high.toFixed(2)}</span>
        </div>
        {rows.map((row) => (
          <div
            key={row.model}
            className={styles.row}
            data-lead={row[metric] === best}
            data-subset={row.model === "GRU"}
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
                style={close ? { transform: "none", left: `${at(row[metric]) * 100}%` } : { transform: `scaleX(${row[metric]})` }}
              />
            </div>
            <span className={styles.value}>{row[metric].toFixed(4)}</span>
          </div>
        ))}
      </div>
      <p className="caption">
        Higher is better. The highlight marks the best {METRIC_LABELS[metric]}.{" "}
        {close
          ? `This view runs from ${low.toFixed(2)} to ${high.toFixed(2)}, so gaps look bigger than they are.`
          : "The axis runs from 0 to 1."}
      </p>
      <p className="note note--caveat" style={{ marginTop: "1.5rem" }}>
        The GRU was tested on a smaller group: 57.7% of its cohort has heart
        failure at twelve months and 54.8% at eighteen, against about 27% for
        the other seven. AUPRC goes up with that share, so it flatters the GRU.{" "}
        <a href="#population">See both models on the same patients</a>.
      </p>
      <details className="data-table">
        <summary>View the five main metrics</summary>
        <MetricTable
          metrics={PRIMARY_METRICS}
          rows={rows.map((r) => ({
            label: r.model + (r.model === "GRU" ? " (sequence subset)" : ""),
            values: r,
          }))}
          caption={`Core model results, ${window === "12m" ? "12" : "18"} months. Dissertation Table ${window === "12m" ? "4.6" : "4.7"}.`}
        />
      </details>
      <details className="data-table">
        <summary>Specificity, accuracy and classification error</summary>
        <p className="caption">
          Threshold 0.5. Classification error is the only measure here where
          lower is better. Tables 4.10 and 4.11 report these measures for the
          full XGBoost and GRU models. Other models are marked as not reported
          in these tables.
        </p>
        <MetricTable
          metrics={DETAIL_METRICS.slice(5)}
          rows={rows.map((r) => ({
            label: r.model + (r.model === "GRU" ? " (sequence subset)" : ""),
            values: r.model === "XGBoost" || r.model === "GRU" ? r : {},
          }))}
          caption={`Additional reported measures / ${window}`}
        />
      </details>
      <PrecisionRecall rows={rows} window={window} />
    </div>
  );
}
