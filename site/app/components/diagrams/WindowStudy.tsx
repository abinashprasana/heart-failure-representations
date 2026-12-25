import { WINDOW_CAPTURE } from "../../lib/research";
import styles from "../charts/ModelComparison.module.css";
export default function WindowStudy() {
  return (
    <div className="split" style={{ marginTop: "4rem" }}>
      <div>
        <h3>Why twelve months</h3>
        <p style={{ marginTop: "1rem" }}>
          I tried five lengths of history and measured how much of a
          patient&apos;s activity in the two years before diagnosis each one
          caught. Twelve months holds 71.27% of it, with a median of 93.5 days
          between admissions.
        </p>
        <p>
          The rule I wrote to choose for me disagreed. It looked for the first
          window that added under five points, found none, and fell back to
          eighteen. I went with twelve because the gains were shrinking and
          the spacing and cohort size suited it. Eighteen stayed on as a second
          check.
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
