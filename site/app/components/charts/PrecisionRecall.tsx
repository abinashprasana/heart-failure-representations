"use client";
import { useState } from "react";
import type { ModelResult, ObservationWindow } from "../../lib/research";
import styles from "./PrecisionRecall.module.css";
export default function PrecisionRecall({
  rows,
  window,
}: {
  rows: ModelResult[];
  window: ObservationWindow;
}) {
  const [selected, setSelected] = useState("XGBoost");
  const row = rows.find((r) => r.model === selected)!;
  return (
    <div className={styles.wrap}>
      <div>
        <p className="eyebrow">One threshold, different tradeoffs</p>
        <h3>Finding cases, limiting false positives</h3>
        <p>
          These are the reported precision and recall at a threshold of 0.5.
          Each point is one model, not a precision–recall curve.
        </p>
        <div className={styles.select}>
          <label htmlFor="precision-recall-model">Inspect a model</label>
          <select
            id="precision-recall-model"
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            {rows.map((r) => (
              <option key={r.model}>{r.model}</option>
            ))}
          </select>
        </div>
        <div className={styles.readout} aria-live="polite">
          <strong>{row.model}</strong>
          <dl>
            <div>
              <dt>Precision</dt>
              <dd>{row.precision.toFixed(4)}</dd>
            </div>
            <div>
              <dt>Recall</dt>
              <dd>{row.recall.toFixed(4)}</dd>
            </div>
            <div>
              <dt>F1</dt>
              <dd>{row.f1.toFixed(4)}</dd>
            </div>
          </dl>
          <p>
            {row.model === "GRU"
              ? "Sequence-eligible subset: a different population and heart failure prevalence."
              : "Full matched cohort. Higher recall can come with lower precision."}
          </p>
        </div>
      </div>
      <figure>
        <svg
          viewBox="0 0 490 380"
          role="img"
          aria-label={`Precision and recall at threshold 0.5, ${window}; selected ${row.model}: precision ${row.precision.toFixed(4)}, recall ${row.recall.toFixed(4)}. Use the model selector for exact values.`}
        >
          {[0, 0.25, 0.5, 0.75, 1].map((v) => (
            <g key={v}>
              <path
                d={`M55 ${320 - v * 275}H455 M${55 + v * 400} 45V320`}
                fill="none"
                stroke="#c9d7e01c"
              />
              <text x="44" y={324 - v * 275} textAnchor="end">
                {v}
              </text>
              <text x={55 + v * 400} y="342" textAnchor="middle">
                {v}
              </text>
            </g>
          ))}
          <text x="255" y="374" textAnchor="middle">
            Recall →
          </text>
          <text
            x="15"
            y="180"
            transform="rotate(-90 15 180)"
            textAnchor="middle"
          >
            Precision →
          </text>
          {rows
            .filter((r) => r.model !== selected)
            .map((r) => (
              <circle
                key={r.model}
                cx={55 + r.recall * 400}
                cy={320 - r.precision * 275}
                r="6"
                fill={r.model === "GRU" ? "none" : "#89b8df"}
                stroke={r.model === "GRU" ? "#e1b975" : "#89b8df"}
                strokeWidth="2"
                opacity=".65"
              />
            ))}
          <circle
            cx={55 + row.recall * 400}
            cy={320 - row.precision * 275}
            r="12"
            fill="#ed929c20"
            stroke="#ed929c"
          />
          <circle
            cx={55 + row.recall * 400}
            cy={320 - row.precision * 275}
            r="4"
            fill="#ed929c"
          />
        </svg>
        <figcaption className="caption">
          Axes 0–1. Hollow amber point: GRU subset. Exact values appear in the
          main table. Source: Table {window === "12m" ? "4.6" : "4.7"}.
        </figcaption>
      </figure>
    </div>
  );
}
