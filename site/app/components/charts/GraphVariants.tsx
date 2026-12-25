import { GRAPH_VARIANTS } from "../../lib/research";
export default function GraphVariants() {
  return (
    <details className="data-table">
      <summary>Seven ways to use the similarity graph</summary>
      <p style={{ marginBottom: "1.5rem" }}>
        I also took what GraphSAGE learned about each patient and handed it to
        XGBoost and Random Forest, next to two simpler methods. Node2Vec learns
        from walks through the graph. Random projection ignores the graph and
        just squeezes the features down. GraphSAGE used end to end had the best
        AUROC of the seven at both windows.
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
