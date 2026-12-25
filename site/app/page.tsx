import Evaluation from "./components/Evaluation";
import Conclusions from "./components/Conclusions";
import Hero from "./components/Hero";
import RepresentationMorph from "./components/RepresentationMorph";
import CohortFunnel from "./components/diagrams/CohortFunnel";
import FeatureSchema from "./components/diagrams/FeatureSchema";
import LeakageFix from "./components/diagrams/LeakageFix";
import WindowStudy from "./components/diagrams/WindowStudy";
import ModelComparison from "./components/charts/ModelComparison";
import GraphVariants from "./components/charts/GraphVariants";
import PopulationCheck from "./components/charts/PopulationCheck";
import AblationChart from "./components/charts/AblationChart";
import FeatureRankings from "./components/charts/FeatureRankings";
import GraphResearch from "./components/graph/GraphResearch";

export default function Home() {
  return (
    <main id="main">
      <Hero />
      <section id="question">
        <div className="shell split">
          <div>
            <p className="eyebrow">The question</p>
            <h2>Does a richer patient history make a better model?</h2>
            <p className="lede" style={{ marginTop: "1.5rem" }}>
              Most heart failure risk models flatten a patient&apos;s history
              into one row of features. That is easy to model, but it drops the
              order of admissions and the links between clinical events.
            </p>
            <p>
              This research compares three representations using MIMIC-IV v3.1.
              None of the studies reviewed for this project compared all three
              on one cohort. The core question is whether preserving that structure improves
              heart failure classification enough to justify the added
              complexity.
            </p>
            <p className="caption">
              Dissertation: Comparing Aggregated, Sequential, and Graph-Based
              Patient Representations for Heart Failure Risk Stratification
              Using MIMIC-IV. MSc Artificial Intelligence, Dublin Business
              School, 2026.
            </p>
          </div>
          <div className="research-questions">
            <div className="research-question">
              <span>RQ1</span>
              <p>
                Does an admission sequence or patient-similarity graph
                outperform an aggregated feature vector, and does deep learning
                change which one wins?
              </p>
            </div>
            <div className="research-question">
              <span>RQ2</span>
              <p>
                What does richer information add? Tested first by removing
                medication history, then by training on the clinical graph
                itself.
              </p>
            </div>
            <p className="caption">
              Retrospective risk-stratification research, for teams deciding
              whether sequence or graph modelling is worth adopting on hospital
              records. Results describe the study cohorts, not a
              validated clinical prediction service.
            </p>
          </div>
        </div>
      </section>
      <section id="representations" className="band">
        <div className="shell">
          <div className="section-head">
            <p className="eyebrow">Three representations</p>
            <h2>
              The same history,
              <br />
              three ways to read it
            </h2>
            <p>
              Each representation retains a different part of the clinical
              record. Select a view to see what the model receives.
            </p>
          </div>
          <RepresentationMorph />
        </div>
      </section>
      <section id="cohort">
        <div className="shell">
          <div className="section-head">
            <p className="eyebrow">Cohort construction</p>
            <h2>
              Two windows,
              <br />
              built independently
            </h2>
            <p>
              Cases and controls are matched by gender and ten-year age band.
              Features exclude admissions on or after each patient&apos;s index
              date.
            </p>
          </div>
          <CohortFunnel />
          <p className="caption">
            Controls are matched three to one, relaxing to two to one above age
            eighty where the pool is smaller. Every case is sequence-eligible,
            but only about three in ten controls are.
          </p>
          <WindowStudy />
        </div>
      </section>
      <section id="features" className="band">
        <div className="shell">
          <div className="section-head">
            <p className="eyebrow">Feature schema</p>
            <h2>
              A shared foundation
              <br />
              of 195 features
            </h2>
            <p>
              Both windows use the same aggregated schema. Diagnosis flags form
              most of the vector; medications and laboratory measurements add a
              different kind of history.
            </p>
          </div>
          <FeatureSchema />
        </div>
      </section>
      <section id="leakage">
        <div className="shell">
          <div className="section-head">
            <p className="eyebrow">Data leakage</p>
            <h2>A timestamp can hide where an event belongs</h2>
            <p>
              Some prescriptions and laboratory results are logged before their
              admission formally starts. A date-only filter can therefore
              include events from the very admission that establishes the label.
            </p>
          </div>
          <LeakageFix />
          <div className="insights">
            <article>
              <h3>Exclusion by admission identity</h3>
              <p>
                Matching the index admission by <code>hadm_id</code> removes its
                events regardless of their timestamps. Rerunning the full
                pipeline afterwards moved AUROC by less than 0.01 for every
                model and lowered AUPRC by roughly 0.02 to 0.05 for most.
              </p>
            </article>
            <article>
              <h3>A second shortcut, also removed</h3>
              <p>
                The GRU first received the time from each admission to the index
                date. That one feature explained most of its early advantage, and
                no other model had an equivalent. It was dropped to keep the
                comparison fair (Section 3.5.2).
              </p>
            </article>
          </div>
        </div>
      </section>
      <section id="graph-research" className="band">
        <div className="shell">
          <div className="section-head">
            <p className="eyebrow">Neo4j / clinical graph</p>
            <h2>
              A connected record
              <br />
              of each admission
            </h2>
            <p>
              The graph database preserves patients, admissions, and the
              clinical entities attached to each stay. Its role is distinct from
              the similarity graph used for the primary GraphSAGE comparison.
            </p>
          </div>
          <GraphResearch />
        </div>
      </section>
      <section id="results">
        <div className="shell">
          <div className="section-head">
            <p className="eyebrow">Core results</p>
            <h2>
              Tree-based models
              <br />
              led on AUROC
            </h2>
            <p>
              XGBoost has the highest AUROC at twelve months. Random Forest
              leads at eighteen months by 0.0001. Most full-cohort models finish
              close together.
            </p>
          </div>
          <Evaluation />
          <ModelComparison />
          <GraphVariants />
          <div className="insights">
            <article>
              <h3>GraphSAGE finds more labelled cases</h3>
              <p>
                Its reported recall is 0.9446 at twelve months and 0.9461 at
                eighteen months, the highest among the core models. Higher
                recall comes with a precision tradeoff at the study&apos;s fixed
                threshold.
              </p>
            </article>
            <article>
              <h3>More structure did not lead to a clear gain</h3>
              <p>
                The strongest aggregated models retained their lead in AUROC.
                These are descriptive differences from held-out splits; the
                study does not establish statistical significance or
                generalisation to another centre.
              </p>
            </article>
          </div>
        </div>
      </section>
      <section id="population" className="band">
        <div className="shell">
          <div className="section-head">
            <p className="eyebrow">Same patients</p>
            <h2>Most of the GRU&apos;s gap comes from who was tested</h2>
            <p>
              Cases needed two admissions in the window; controls did not. Many
              controls therefore have an almost empty record, which makes them
              easy to rule out. The GRU never sees those patients, so this check
              scores XGBoost without them too.
            </p>
          </div>
          <PopulationCheck />
        </div>
      </section>
      <section id="ablation">
        <div className="shell">
          <div className="section-head">
            <p className="eyebrow">Medication ablation</p>
            <h2>
              The GRU depends more on medication history at eighteen months
            </h2>
            <p>
              Removing every medication-derived feature produces a modest loss
              for XGBoost. The eighteen-month GRU drops from 0.8450 to 0.6390
              AUROC.
            </p>
          </div>
          <AblationChart />
        </div>
      </section>
      <section id="interpretability" className="band">
        <div className="shell">
          <div className="section-head">
            <p className="eyebrow">Interpretability</p>
            <h2>
              Different inputs,
              <br />
              different priorities
            </h2>
            <p>
              XGBoost&apos;s leading features are mostly medication-related. The
              GRU gives more weight to laboratory measurements and gender.
              Polypharmacy count appears near the top in both.
            </p>
          </div>
          <FeatureRankings />
          <div className="insights">
            <article>
              <h3>Some agreement, on a small overlap</h3>
              <p>
                The two models share only four of their top fifteen features at
                each window. Those four rank similarly (Spearman 0.80), with
                polypharmacy count first, but four features are too few to be
                statistically meaningful. A high rank also does not show cause.
              </p>
            </article>
            <article>
              <h3>Attention needs a different reading</h3>
              <p>
                The FT-Transformer&apos;s attention was close to uniform, a
                1.28 to 1 range at twelve months. It shared fewer than three
                top features with XGBoost, too few to compare, so it is not
                shown as a feature ranking.
              </p>
            </article>
          </div>
        </div>
      </section>
      <section id="conclusions">
        <div className="shell">
          <div className="section-head">
            <p className="eyebrow">Conclusions</p>
            <h2>
              Representation mattered
              <br />
              less than expected
            </h2>
            <p>
              Both research questions have an answer on this cohort. How far
              those answers travel depends on the limits that follow.
            </p>
          </div>
          <Conclusions />
        </div>
      </section>
      <section id="limitations" className="band">
        <div className="shell">
          <div className="section-head">
            <p className="eyebrow">Limitations and next steps</p>
            <h2>Where the evidence ends</h2>
            <p>
              The results are useful only with their study conditions in view.
              These boundaries apply to every chart on this page.
            </p>
          </div>
          <div className="limitations">
            {[
              [
                "One centre, no external validation",
                "All results come from held-out splits of one academic medical centre's data. Performance in another hospital or population has not been established.",
              ],
              [
                "Cases have more recorded history than controls",
                "Only cases needed two admissions in the window, so part of every full-cohort score reflects having a record at all. The GRU and HashGNN use smaller populations, and their scores are not like-for-like with the other models.",
              ],
              [
                "A fixed, uncalibrated threshold",
                "Classification uses a 0.5 threshold. Calibration and threshold selection for clinical use were outside the study, and performance differences were not significance-tested.",
              ],
              [
                "Small differences in preparation",
                "The laboratory missingness cutoff uses the full window cohort, not only training data. The similarity graph uses Euclidean distance at twelve months and cosine at eighteen, and GraphSAGE sees validation and test patients' features, not their labels, while training.",
              ],
              [
                "Retrospective classification",
                "These experiments classify heart failure labels within the study design. They do not demonstrate prospective clinical benefit or support care decisions for an individual.",
              ],
            ].map(([title, body]) => (
              <article key={title}>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
          <h3 style={{ margin: "4rem 0 0" }}>What should come next</h3>
          <ol className="next-steps">
            <li>
              <strong>External validation</strong> on another hospital&apos;s
              records.
            </li>
            <li>
              <strong>Calibration</strong>, to test whether predicted
              probabilities and the 0.5 threshold hold up.
            </li>
            <li>
              <strong>A relationship-aware GraphSAGE</strong> trained on the
              clinical graph, with its own learned step for each link type.
            </li>
            <li>
              <strong>A temporal graph model</strong> that reads admission order
              and clinical links together.
            </li>
          </ol>
          <p className="caption">
            Proposed in Section 5.5, not built in the study.
          </p>
        </div>
      </section>
      <section id="try" className="closing">
        <div className="shell">
          <div>
            <p className="eyebrow">Model lab</p>
            <h2>
              Change the inputs
              <br />
              Inspect the prediction
            </h2>
            <p>
              An XGBoost model runs locally in your browser on synthetic
              patients. Explore its predictions and the original patient&apos;s
              SHAP explanation.
            </p>
          </div>
          <a href="/lab" className="btn btn--primary">
            Open the model lab <span aria-hidden="true">↗</span>
          </a>
        </div>
      </section>
      <footer className="site-footer">
        <div className="shell">
          <div className="split">
            <div>
              <p className="eyebrow">Data disclosure</p>
              <p>
                Research results are aggregate outputs from the MIMIC-IV study.
                No real patient-level data is included in this website. The
                model lab is trained on synthetic patients matching the
                study&apos;s feature schema.
              </p>
              <p>
                This research has not been validated for clinical use and should
                not inform care for any real person.
              </p>
            </div>
            <div>
              <p className="eyebrow">Research methods</p>
              <p>
                Python, scikit-learn, XGBoost, SHAP, PyTorch, PyTorch Geometric,
                gensim, Neo4j, and Graph Data Science.
              </p>
              <p>
                Website built with Next.js, TypeScript, and Three.js. Code,
                pipeline and verification logs are on{" "}
                <a href="https://github.com/abinashprasana/heart-failure-representations">
                  GitHub
                </a>
                .
              </p>
              <p className="caption">
                Heart: original illustrative model, drawn with reference to{" "}
                <a href="https://commons.wikimedia.org/wiki/File:Blausen_0451_Heart_Anterior.png">
                  Blausen Medical, anterior heart
                </a>{" "}
                (CC BY 3.0). Beat sequence after{" "}
                <a href="https://www.nhlbi.nih.gov/health/heart/heart-beats">
                  NHLBI, How the Heart Beats
                </a>
                ; the 72 bpm timing is a design setting. Anatomical
                illustration, not study patient data or a medical simulation.
              </p>
            </div>
          </div>
          <div className="credit">
            <span>Abinash Prasana Selvanathan</span>
            <span>Heart failure risk research / 2026</span>
            <a href="#main">Back to top ↑</a>
          </div>
        </div>
      </footer>
    </main>
  );
}
