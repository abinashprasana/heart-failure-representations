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
        <summary>A closer look at the modelling choices</summary>
        <div className="insights">
          <article>
            <h3>Selection before evaluation</h3>
            <p>
              The study uses a random seed of 42 and selects model settings
              using validation AUROC. Precision, recall and F1 describe the
              fixed 0.5 threshold; probability calibration was outside scope.
            </p>
          </article>
          <article>
            <h3>Additional graph experiments</h3>
            <p>
              Node2Vec learns embeddings from graph walks. Random projection
              provides a simpler comparison. GraphSAGE embeddings were also
              passed to XGBoost and Random Forest. These supplementary pipelines
              are separate from the end-to-end GraphSAGE model in the
              eight-model comparison.
            </p>
          </article>
        </div>
        <p className="caption">
          Sources: Sections 3.4.3, 3.5, 3.6.1 and 4.4. Native Neo4j HashGNN
          results are discussed in Graph research.
        </p>
      </details>
    </div>
  );
}
