"use client";
import { useState } from "react";
import styles from "./diagrams.module.css";
export default function LeakageFix() {
  const [fixed, setFixed] = useState(true);
  return (
    <figure className={styles.leakage}>
      <div className="controls">
        <div className="segmented" role="group" aria-label="Leakage filter">
          <button aria-pressed={!fixed} onClick={() => setFixed(false)}>
            Before / timestamp
          </button>
          <button aria-pressed={fixed} onClick={() => setFixed(true)}>
            After / admission identity
          </button>
        </div>
        <span className={styles.filterState}>
          {fixed
            ? "Index-admission event excluded"
            : "Index-admission event passes"}
        </span>
      </div>
      <div className={styles.timeline}>
        <div className={styles.history}>
          <span>Observation window</span>
          <div className={styles.timelineRule} />
          <p>Earlier patient history</p>
        </div>
        <div className={styles.boundary}>
          <span>Index admission</span>
          <div className={styles.indexLine} />
          <p>Label established</p>
        </div>
        <div className={styles.event} data-fixed={fixed}>
          <span className={styles.eventIcon} aria-hidden="true">
            {fixed ? "×" : "!"}
          </span>
          <div>
            <strong>Prescription recorded</strong>
            <p>
              Earlier timestamp
              <br />
              Same index-admission ID
            </p>
          </div>
          <span className={styles.eventResult}>
            {fixed ? "Excluded" : "Included"}
          </span>
        </div>
      </div>
      <figcaption className={styles.leakageCaption} aria-live="polite">
        <h3>
          {fixed
            ? "The admission ID resolves the ambiguity"
            : "The timestamp alone misses the connection"}
        </h3>
        <p>
          {fixed
            ? "Every event belonging to the index admission is removed, even when its timestamp falls before that admission's recorded start. The same rule is applied to prescriptions, laboratory results, and admission sequences."
            : "A prescription can be recorded before its admission is formally logged. A date-only filter treats the event as earlier history even though it belongs to the admission that establishes the label."}
        </p>
      </figcaption>
      <p className="caption">
        Schematic timing, not a patient record. Source: feature engineering
        code (stage 04) and project records; the exclusion rule is in Section
        3.3.1.
      </p>
    </figure>
  );
}
