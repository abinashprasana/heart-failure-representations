import { PRIOR_STUDIES } from "../lib/research";
const RECOMMENDATIONS = [
  [
    "Start with the plain version",
    "A carefully built row of features and a tree model is strong, cheap to run and easy to explain. Get that number first, then see if a sequence or a graph can beat it.",
  ],
  [
    "Keep the medication history",
    "It helped both kinds of model I tested. Don't treat it as an extra on top of diagnosis codes.",
  ],
  [
    "Don't read attention as importance",
    "Mine was almost flat across the features. Check it against another method before you trust it.",
  ],
];
export default function Conclusions() {
  return (
    <>
      <div className="insights" style={{ marginTop: 0 }}>
        <article>
          <h3>Extra structure didn&apos;t win</h3>
          <p>
            The single row with a tree model stayed on top at both windows.
            GraphSAGE and the FT-Transformer came within about a percentage
            point of AUROC. Deep learning didn&apos;t change the order.
          </p>
        </article>
        <article>
          <h3>Medication did matter, unevenly</h3>
          <p>
            Losing it cost XGBoost about 0.01 AUROC at each window, and the GRU
            0.21 at eighteen months. Training on the clinical graph itself
            scored lower, but on different patients and with generated features,
            so I&apos;d call that part unanswered.
          </p>
        </article>
      </div>
      <h3 style={{ margin: "4rem 0 1.5rem" }}>
        If you&apos;re building something similar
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
        <summary>How six earlier studies did</summary>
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
          The patients, outcomes and features all differ, so this is background
          and not a league table. Source: Section 2.3.
        </p>
      </details>
      <p className="caption">Sources: Sections 5.1 and 5.4.</p>
    </>
  );
}
