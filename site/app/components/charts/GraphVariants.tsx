import { GRAPH_VARIANTS } from "../../lib/research";
export default function GraphVariants() {
  return (
    <details className="data-table">
      <summary>Seven ways to use the similarity graph</summary>
      <p style={{ marginBottom: "1.5rem" }}>
        GraphSAGE was also used to produce patient embeddings for XGBoost and
        Random Forest, alongside two simpler methods. Node2Vec learns from walks
        through the graph; random projection ignores the graph and only
        compresses the features. End-to-end GraphSAGE led on AUROC at both
        windows.
      </p>
      <div
        className="table-wrap"
        tabIndex={0}
        role="region"
        aria-label="Similarity graph variants"
      >
        <table>
          <caption>Full matched cohort, test split</caption>
          <thead>
            <tr>
              <th scope="col">Method</th>
              <th scope="col">12m AUROC</th>
              <th scope="col">18m AUROC</th>
              <th scope="col">12m AUPRC</th>
              <th scope="col">18m AUPRC</th>
            </tr>
          </thead>
          <tbody>
            {GRAPH_VARIANTS.map((v) => (
              <tr key={v.label}>
                <th scope="row">{v.label}</th>
                <td>{v["12m"].auroc.toFixed(4)}</td>
                <td>{v["18m"].auroc.toFixed(4)}</td>
                <td>{v["12m"].auprc.toFixed(4)}</td>
                <td>{v["18m"].auprc.toFixed(4)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="caption">
        Sources: Section 4.4, Table 4.4, Figures 4.3 and 4.4.
      </p>
    </details>
  );
}
