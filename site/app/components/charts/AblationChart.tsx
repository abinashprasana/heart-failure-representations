"use client";
import { useState } from "react";
import results from "../../../public/data/results.json";
import WindowToggle from "../WindowToggle";
import type { ObservationWindow } from "../../lib/research";
import styles from "./AblationChart.module.css";
export default function AblationChart() {
  const [window, setWindow] = useState<ObservationWindow>("18m");
  const rows = window === "12m" ? results.ablation_12m : results.ablation_18m;
  return (
    <figure className={styles.figure}>
      <div className="controls">
        <p className={styles.measure}>AUROC / medication features removed</p>
        <WindowToggle value={window} onChange={setWindow} />
      </div>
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
                  <strong>{a.auroc.toFixed(4)}</strong>
                </div>
                <span className={styles.arrow} aria-hidden="true">
                  →
                </span>
                <div>
                  <span>Without medications</span>
                  <strong>{b.auroc.toFixed(4)}</strong>
                </div>
                <div className={styles.delta}>
                  <span>Change in AUROC</span>
                  <strong>−{(a.auroc - b.auroc).toFixed(4)}</strong>
                </div>
              </div>
              <div
                className={styles.track}
                role="img"
                aria-label={`${name}: AUROC ${a.auroc.toFixed(4)} with medications and ${b.auroc.toFixed(4)} without. Axis 0 to 1.`}
              >
                <span
                  className={styles.range}
                  style={{
                    left: `${b.auroc * 100}%`,
                    width: `${(a.auroc - b.auroc) * 100}%`,
                  }}
                />
                <span
                  className={styles.without}
                  style={{ left: `${b.auroc * 100}%` }}
                />
                <span
                  className={styles.with}
                  style={{ left: `${a.auroc * 100}%` }}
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
      <figcaption className="caption">
        Both models were retrained without medication-derived features. Filled
        markers show the full feature set; hollow markers show the ablation.
        Source: Table {window === "12m" ? "4.10" : "4.11"}.
      </figcaption>
    </figure>
  );
}
