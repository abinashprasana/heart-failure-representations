"use client";
import { useState } from "react";
import type { ModelResult, ObservationWindow } from "../../lib/research";
import styles from "./PrecisionRecall.module.css";
/** Every model scores above 0.6 on both, so the axes start there and use the space. */
const x = (v: number) => 55 + (v - 0.6) * 1000;
const y = (v: number) => 320 - (v - 0.6) * 687.5;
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
        <h3>Finding people, and false alarms</h3>
        <p>
          Recall is how many of the heart failure patients a model finds.
          Precision is how often it&apos;s right when it flags someone. Each
          point is one model at a threshold of 0.5.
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
          {[0.6, 0.7, 0.8, 0.9, 1].map((v) => (
            <g key={v}>
              <path
                d={`M55 ${y(v)}H455 M${x(v)} 45V320`}
                fill="none"
                stroke="var(--hairline)"
              />
              <text x="44" y={y(v) + 4} textAnchor="end">
                {v}
              </text>
              <text x={x(v)} y="342" textAnchor="middle">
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
                cx={x(r.recall)}
                cy={y(r.precision)}
                r="6"
                fill={r.model === "GRU" ? "none" : "var(--steel-400)"}
                stroke={r.model === "GRU" ? "var(--amber-500)" : "var(--steel-400)"}
                strokeWidth="2"
                opacity=".65"
              />
            ))}
          <circle
            cx={x(row.recall)}
            cy={y(row.precision)}
            r="12"
            fill="var(--rose-tint)"
            stroke="var(--rose-400)"
          />
          <circle
            cx={x(row.recall)}
            cy={y(row.precision)}
            r="4"
            fill="var(--rose-400)"
          />
          <text
            x={x(row.recall)}
            y={y(row.precision) - 20}
            textAnchor="middle"
            style={{ fill: "var(--bone-100)", fontFamily: "var(--font-sans)", fontSize: 14 }}
          >
            {row.model}
          </text>
        </svg>
        <figcaption className="caption">
          Both axes start at 0.6, not zero. Hollow amber point: GRU subset. Exact values appear in the
          main table. Source: Table {window === "12m" ? "4.6" : "4.7"}.
        </figcaption>
      </figure>
    </div>
  );
}
