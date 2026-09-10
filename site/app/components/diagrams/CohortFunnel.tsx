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
            sequence: "4,368",
          },
          {
            window: "18 months",
            eligible: "3,099",
            matched: "11,496",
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
                  "Two or more pre-index admissions",
                ],
                [
                  "Matched cohort",
                  w.matched,
                  "Cases and age/gender-matched controls",
                ],
                [
                  "Sequence-eligible subset",
                  w.sequence,
                  "Usable admission history for the GRU",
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
