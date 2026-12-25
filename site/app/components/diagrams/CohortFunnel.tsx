import styles from "./diagrams.module.css";
// Dissertation Section 3.3 and Table 3.2. Geometry is schematic; only counts encode size.
export default function CohortFunnel() {
  return (
    <figure className={styles.cohort}>
      <div className={styles.origin}>
        <span>Patients with a heart failure code</span>
        <strong>31,369</strong>
        <small>ICD-9 428.x or ICD-10 I50.x</small>
      </div>
      <div className={styles.branches}>
        {[
          {
            window: "12 months",
            eligible: "2,520",
            matched: "9,371",
            split: "2,520 cases, 6,851 controls",
            sequence: "4,368",
          },
          {
            window: "18 months",
            eligible: "3,099",
            matched: "11,496",
            split: "3,099 cases, 8,397 controls",
            sequence: "5,658",
          },
        ].map((w) => (
          <div key={w.window} className={styles.branch}>
            <p className="eyebrow">{w.window}</p>
            <ol>
              {[
                [
                  "Eligible heart failure cases",
                  w.eligible,
                  "Two or more admissions in the window",
                ],
                [
                  "Matched cohort",
                  w.matched,
                  w.split,
                ],
                [
                  "Sequence-eligible subset",
                  w.sequence,
                  "At least one admission in the window",
                ],
              ].map(([label, note, detail]) => (
                <li key={label}>
                  <span>{label}</span>
                  <strong>{note}</strong>
                  <small>{detail}</small>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
      <figcaption className="caption">
        The two windows are constructed independently. Matching adds controls,
        so the cohort grows at that step. Boxes show stages, not relative
        population sizes. Source: Section 3.3 and Table 3.2.
      </figcaption>
    </figure>
  );
}
