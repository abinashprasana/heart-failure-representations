import styles from "./CohortFunnel.module.css";

/** Section 3.3 and Table 3.2. Every tube is drawn to scale. */
const CODED = 31369;
const WINDOWS = [
  { months: "12 months", cases: 2520, controls: 6851, sequence: 4368 },
  { months: "18 months", cases: 3099, controls: 8397, sequence: 5658 },
];
const LARGEST = 11496;
const n = (value: number) => value.toLocaleString("en-GB");
const share = (part: number, whole: number) => `${(part / whole) * 100}%`;

export default function CohortFunnel() {
  return (
    <figure className={styles.cohort}>
      <div className={styles.first}>
        <p>
          <strong>{n(CODED)}</strong> patients with a heart failure code (ICD-9 428.x or ICD-10 I50.x)
        </p>
        {WINDOWS.map((w) => (
          <div key={w.months} className={styles.line}>
            <span>{w.months}</span>
            <div className={styles.tube}>
              <i data-kind="case" style={{ width: share(w.cases, CODED) }} />
            </div>
            <span>
              <b>{n(w.cases)}</b> had two or more admissions in the window
            </span>
          </div>
        ))}
      </div>
      <div className={styles.second}>
        <p>Then each case was matched with controls.</p>
        {WINDOWS.map((w) => {
          const total = w.cases + w.controls;
          return (
            <div key={w.months} className={styles.cohortLine}>
              <div className={styles.title}>
                <span>{w.months}</span>
                <b>{n(total)}</b> patients
              </div>
              <div className={styles.tube} style={{ width: share(total, LARGEST) }}>
                <i data-kind="case" style={{ width: share(w.cases, total) }} />
                <i data-kind="seen" style={{ width: share(w.sequence - w.cases, total) }} />
              </div>
              <ul>
                <li data-kind="case">{n(w.cases)} cases</li>
                <li data-kind="seen">{n(w.sequence - w.cases)} controls admitted in the window</li>
                <li data-kind="rest">{n(total - w.sequence)} controls who weren&apos;t</li>
              </ul>
              <p className={styles.bracket}>
                The first two groups, {n(w.sequence)} people, are the ones the GRU can read.
              </p>
            </div>
          );
        })}
      </div>
      <figcaption className="caption">
        Tubes are to scale within each group. The two windows were built separately. Source: Section 3.3 and Table 3.2.
      </figcaption>
    </figure>
  );
}
