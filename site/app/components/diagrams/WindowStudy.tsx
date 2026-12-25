import { WINDOW_CAPTURE } from "../../lib/research";
import styles from "../charts/ModelComparison.module.css";
export default function WindowStudy() {
  return (
    <div className="split" style={{ marginTop: "4rem" }}>
      <div>
        <h3>Why twelve months</h3>
        <p style={{ marginTop: "1rem" }}>
          Five windows were tested on how much of a patient&apos;s activity in
          the two years before diagnosis they capture. Twelve months holds
          71.27%, with a median gap of 93.5 days between admissions.
        </p>
        <p>
          The study&apos;s automated rule did not pick it. The rule looked for a
          window adding under five points, found none, and defaulted to
          eighteen. Twelve was chosen for its diminishing returns, admission
          spacing and cohort size, with eighteen kept as a second check.
        </p>
      </div>
      <figure>
        <div
          className={styles.chart}
          role="img"
          aria-label={`Share of pre-diagnosis activity captured. ${WINDOW_CAPTURE.map((w) => `${w.months} months: ${w.captured}%`).join(". ")}.`}
        >
          {WINDOW_CAPTURE.map((w) => (
            <div
              key={w.months}
              className={styles.row}
              data-lead={w.months === 12}
            >
              <div className={styles.name}>{w.months} months</div>
              <div className={styles.track}>
                <span
                  className={styles.bar}
                  style={{ transform: `scaleX(${w.captured / 100})` }}
                />
              </div>
              <span className={styles.value}>{w.captured.toFixed(1)}%</span>
            </div>
          ))}
        </div>
        <figcaption className="caption">
          Source: Section 3.3.2 and Figure 3.3.
        </figcaption>
      </figure>
    </div>
  );
}
