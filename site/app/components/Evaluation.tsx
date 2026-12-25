const TRAINING = [
  ["Logistic Regression", "C from 0.01 to 10", "SMOTE"],
  ["MLP", "Three hidden-layer layouts", "SMOTE"],
  ["SVM", "Radial kernel, C from 0.1 to 10", "SMOTE"],
  ["Random Forest", "100 to 800 trees", "SMOTE and balanced subsamples"],
  ["XGBoost", "Four depth, rate and tree-count settings", "SMOTE"],
  ["FT-Transformer", "Three layers, eight attention heads", "SMOTE"],
  ["GRU", "Two layers of 64 units", "Weighted loss"],
  ["GraphSAGE", "Two layers of 64 units", "Weighted loss"],
];
export default function Evaluation() {
  return (
    <div className="evaluation">
      <div className="section-head">
        <p className="eyebrow">Evaluation / Section 3.6.1</p>
        <h3>A held-out test of each representation</h3>
        <p>
          Each full matched cohort is split by heart failure label and gender.
          Model selection uses validation AUROC; reported results come from the
          test split.
        </p>
      </div>
      <div
        className="split-ruler"
        aria-label="70 percent training, 15 percent validation, 15 percent test"
      >
        <span>
          <b>70%</b>Training
        </span>
        <span>
          <b>15%</b>Validation
        </span>
        <span>
          <b>15%</b>Test
        </span>
      </div>
      <div
        className="table-wrap"
        tabIndex={0}
        role="region"
        aria-label="Full matched cohort split sizes"
      >
        <table>
          <caption>
            Full matched cohorts / Table 3.5. The GRU uses a smaller
            sequence-eligible subset.
          </caption>
          <thead>
            <tr>
              <th scope="col">Window</th>
              <th scope="col">Training</th>
              <th scope="col">Validation</th>
              <th scope="col">Test</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">12 months</th>
              <td>6,559</td>
              <td>1,406</td>
              <td>1,406</td>
            </tr>
            <tr>
              <th scope="row">18 months</th>
              <td>8,047</td>
              <td>1,724</td>
              <td>1,725</td>
            </tr>
          </tbody>
        </table>
      </div>
      <details className="data-table">
        <summary>How each model was trained</summary>
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Training setup for each model"
        >
          <table>
            <thead>
              <tr>
                <th scope="col">Model</th>
                <th scope="col">Setup</th>
                <th scope="col">Class imbalance</th>
              </tr>
            </thead>
            <tbody className="prose-cells">
              {TRAINING.map(([model, setup, imbalance]) => (
                <tr key={model}>
                  <th scope="row">{model}</th>
                  <td>{setup}</td>
                  <td>{imbalance}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="caption">
          Settings were chosen on validation AUROC with random seed 42.
          Precision, recall and F1 use a fixed 0.5 threshold. Sources: Table 3.4
          and Sections 3.5.1 to 3.5.4.
        </p>
      </details>
    </div>
  );
}
