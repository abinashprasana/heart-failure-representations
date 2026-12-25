import { PRIOR_STUDIES } from "../lib/research";
const RECOMMENDATIONS = [
  [
    "Start with the simple baseline",
    "A well-engineered feature vector with a tree-based model is strong, cheap to run and directly interpretable. Report it before adopting a sequence or graph model.",
  ],
  [
    "Include medication history",
    "It added value to both architectures tested and should not be treated as secondary to diagnosis codes.",
  ],
  [
    "Do not read attention as importance",
    "The FT-Transformer's attention was almost uniform across features. Check it against an independent method first.",
  ],
];
export default function Conclusions() {
  return (
    <>
      <div className="insights" style={{ marginTop: 0 }}>
        <article>
          <p className="eyebrow">RQ1 / Representation</p>
          <h3>No outright gain from added structure</h3>
          <p>
            The aggregated vector with a tree-based model stayed strongest at
            both windows. GraphSAGE and the FT-Transformer came within about a
            percentage point of AUROC. Deep learning did not change that order.
          </p>
        </article>
        <article>
          <p className="eyebrow">RQ2 / Richer information</p>
          <h3>Medication history matters, unevenly</h3>
          <p>
            Removing it cost XGBoost about 0.01 AUROC at each window and the GRU
            0.21 at eighteen months. Training directly on the Neo4j graph scored
            lower, but with a different population and generated features, so
            that part stays open.
          </p>
        </article>
      </div>
      <h3 style={{ margin: "4rem 0 1.5rem" }}>
        For anyone building a similar tool
      </h3>
      <div className="limitations">
        {RECOMMENDATIONS.map(([title, body]) => (
          <article key={title}>
            <h3>{title}</h3>
            <p>{body}</p>
          </article>
        ))}
      </div>
      <details className="data-table">
        <summary>How this compares with six earlier studies</summary>
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Earlier heart failure studies"
        >
          <table>
            <thead>
              <tr>
                <th scope="col">Study</th>
                <th scope="col">Data</th>
                <th scope="col">Best or main model</th>
                <th scope="col">Outcome</th>
                <th scope="col">AUROC</th>
              </tr>
            </thead>
            <tbody className="prose-cells">
              {PRIOR_STUDIES.map(([study, ...cells]) => (
                <tr key={study}>
                  <th scope="row">{study}</th>
                  {cells.map((cell) => (
                    <td key={cell}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="caption">
          Patients, outcomes and features differ between studies, so these
          figures give context rather than a ranking. None compared all three
          representations on one cohort. Source: Section 2.3.
        </p>
      </details>
      <p className="caption">Sources: Sections 5.1 and 5.4.</p>
    </>
  );
}
