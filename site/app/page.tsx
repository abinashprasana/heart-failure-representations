import Logo from "./components/Logo";
import Conclusions from "./components/Conclusions";
import Evaluation from "./components/Evaluation";
import Hero from "./components/Hero";
import FeatureRankings from "./components/charts/FeatureRankings";
import GraphVariants from "./components/charts/GraphVariants";
import ModelComparison from "./components/charts/ModelComparison";
import CohortFunnel from "./components/diagrams/CohortFunnel";
import FeatureSchema from "./components/diagrams/FeatureSchema";
import WindowStudy from "./components/diagrams/WindowStudy";
import BeadScene from "./components/glass/BeadScene";
import DropScene from "./components/glass/DropScene";
import HeartScene from "./components/glass/HeartScene";
import LeakScene from "./components/glass/LeakScene";
import MedicationScene from "./components/glass/MedicationScene";
import VesselScene from "./components/glass/VesselScene";
import GraphResearch from "./components/graph/GraphResearch";

const LIMITS = [
  [
    "One hospital",
    "Everything here comes from held-out patients at one academic medical centre in the United States. I haven't tested it anywhere else.",
  ],
  [
    "Cases have more recorded history than controls",
    "Only cases needed two admissions in the window, so part of every full-cohort score reflects having a record at all. The GRU and HashGNN use smaller groups, and their scores aren't like-for-like with the rest.",
  ],
  [
    "One threshold, never calibrated",
    "All eight models decide at 0.5. I didn't check whether that is the right cut-off or whether the probabilities can be trusted as probabilities. I also didn't test the differences between models for significance.",
  ],
  [
    "Uneven preparation in three places",
    "The lab missingness cut-off uses the whole window cohort, not just training data. The similarity graph uses Euclidean distance at twelve months and cosine at eighteen. And GraphSAGE sees validation and test patients' features, though not their labels, while it trains.",
  ],
  [
    "Looking back, not ahead",
    "These models sort past records by label. Nothing here shows that they would help a patient, and they shouldn't inform anyone's care.",
  ],
];

export default function Home() {
  return (
    <main id="main">
      <Hero />

      <section id="question">
        <div className="shell split">
          <div>
            <h2>Does a richer history make a better model?</h2>
            <DropScene />
          </div>
          <div className="reading">
            <p className="lede">
              Most heart failure models squash a patient&apos;s past into one row of numbers. That&apos;s easy to work
              with, but it loses the order of the visits and the links between them. I wanted to know what that costs.
            </p>
            <p>
              So I kept the past in three different shapes and compared them on MIMIC-IV v3.1. None of the studies I
              reviewed had set all three against each other on one cohort.
            </p>
            <dl className="questions">
              <div>
                <dt>First question</dt>
                <dd>
                  Does a sequence of admissions, or a graph of similar patients, beat a single row of features? And does
                  deep learning change which one wins?
                </dd>
              </div>
              <div>
                <dt>Second question</dt>
                <dd>
                  What does extra detail add? I tested it by taking medication away, then by training on the clinical
                  graph itself.
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      <section id="representations" className="scene-section">
        <div className="shell">
          <div className="section-head">
            <h2>One history, three vessels</h2>
            <p>The liquid is the same in each. Only the glass changes, and the glass decides what a model can see.</p>
          </div>
        </div>
        <VesselScene />
      </section>

      <section id="cohort" className="sheet">
        <div className="shell">
          <div className="section-head">
            <h2>Who is in the study</h2>
            <p>
              31,369 patients carry a heart failure code. Most had no more than one admission on file before their
              diagnosis, so only a small share could be used.
            </p>
          </div>
          <CohortFunnel />
          <p className="caption">
            Controls match cases on gender and ten-year age band, three to one, or two to one from age eighty. Nothing
            from the index admission onwards is used. Every case has a sequence the GRU can read, but only about three
            in ten controls do.
          </p>
          <WindowStudy />
          <div id="features" className="sheet-part">
            <div className="section-head">
              <h2>What each patient becomes</h2>
              <p>
                195 features, the same at both windows. Two thirds of them are diagnosis flags, so every model starts
                out leaning on diagnoses.
              </p>
            </div>
            <FeatureSchema />
          </div>
        </div>
      </section>

      <section id="leakage" className="scene-section">
        <div className="shell">
          <div className="section-head">
            <h2>One drop from the wrong side</h2>
            <p>
              A heart valve lets blood go one way. My data needed the same thing. Some records from the admission that
              names the diagnosis were slipping back into the history before it.
            </p>
          </div>
        </div>
        <LeakScene />
        <div className="shell">
          <div className="insights">
            <article>
              <h3>What it cost</h3>
              <p>
                I fixed it and reran everything. AUROC moved by less than 0.01 for every model, so on that score alone I
                might have missed it. AUPRC fell by roughly 0.02 to 0.05 for most.
              </p>
            </article>
            <article>
              <h3>A second shortcut</h3>
              <p>
                The GRU was also being told how long before the index date each admission happened. That one feature
                explained most of its early lead, and no other model had it. I took it out (Section 3.5.2).
              </p>
            </article>
          </div>
          <p className="caption">
            The tube is an illustration, not a patient record. The exclusion rule is in Section 3.3.1; the before and
            after figures come from my project records.
          </p>
        </div>
      </section>

      <section id="graph-research" className="band">
        <div className="shell">
          <div className="section-head">
            <h2>The record as a graph</h2>
            <p>
              I also loaded the patients into Neo4j, with every admission joined to its conditions, drugs, lab results
              and outcome. You can turn it round and pick it apart here.
            </p>
          </div>
          <GraphResearch />
        </div>
      </section>

      <section id="results" className="sheet">
        <div className="shell">
          <div className="section-head">
            <h2>The plain row held up</h2>
            <p>
              XGBoost scored highest at twelve months. At eighteen, Random Forest passed it by 0.0001, which is a tie in
              all but name. Most of the others finished close behind.
            </p>
          </div>
          <ModelComparison />
          <GraphVariants />
          <Evaluation />
          <div className="insights">
            <article>
              <h3>GraphSAGE misses the fewest</h3>
              <p>
                It finds 94.5% of the heart failure patients at twelve months and 94.6% at eighteen, more than any other
                model. It also raises more false alarms: about a third of the people it flags don&apos;t have the label.
              </p>
            </article>
            <article>
              <h3>Close is not the same as proven</h3>
              <p>
                These are single results on held-out patients from one hospital. I describe the gaps. I didn&apos;t test
                whether they&apos;d survive another sample.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section id="population">
        <div className="shell">
          <div className="section-head">
            <h2>Most of the GRU&apos;s gap is about who was tested</h2>
            <p>
              The GRU came last on AUROC, but it was never given the easy patients. Each bead is one person in the test
              set. Take away the ones the GRU never saw.
            </p>
          </div>
          <BeadScene />
        </div>
      </section>

      <section id="ablation" className="scene-section">
        <div className="shell">
          <div className="section-head">
            <h2>Turn off the medication</h2>
            <p>
              I retrained XGBoost and the GRU without any drug history. XGBoost loses a little without it. At eighteen months the
              GRU falls from 0.8450 to 0.6390.
            </p>
          </div>
        </div>
        <MedicationScene />
      </section>

      <section id="interpretability" className="sheet">
        <div className="shell">
          <div className="section-head">
            <h2>What the models noticed</h2>
            <p>
              XGBoost leans on drugs. The GRU pays more attention to lab results and gender. Both put the number of
              different drugs near the top.
            </p>
          </div>
          <FeatureRankings />
          <div className="insights">
            <article>
              <h3>They agree, on very little</h3>
              <p>
                Only four features appear in both top fifteens at each window. Those four rank much alike (Spearman
                0.80), but four is too few to mean anything statistically. And a high rank never shows cause.
              </p>
            </article>
            <article>
              <h3>Attention told me almost nothing</h3>
              <p>
                The FT-Transformer spread its attention nearly evenly, 1.28 to 1 at twelve months. It shared fewer than
                three top features with XGBoost, too few to compare, so I haven&apos;t shown it as a ranking.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section id="conclusions" className="sheet sheet--joined">
        <div className="shell">
          <div className="section-head">
            <h2>What I&apos;d tell you</h2>
            <p>The shape of the history mattered less than I expected.</p>
          </div>
          <Conclusions />
          <div id="limitations" className="sheet-part">
            <div className="section-head">
              <h2>Where the evidence stops</h2>
              <p>These limits apply to every number on this page.</p>
            </div>
            <div className="limitations">
              {LIMITS.map(([title, body]) => (
                <article key={title}>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </article>
              ))}
            </div>
            <h3 className="next-title">What I&apos;d do next</h3>
            <ol className="next-steps">
              <li>Try the models on another hospital&apos;s records.</li>
              <li>Check whether the probabilities, and the 0.5 threshold, hold up.</li>
              <li>
                Train GraphSAGE on the clinical graph, with a separate learned step for each kind of link.
              </li>
              <li>Build one model that reads the order of the visits and the clinical links together.</li>
            </ol>
            <p className="caption">Proposed in Section 5.5. None of these are built yet.</p>
          </div>
        </div>
      </section>

      <section id="try" className="closing">
        <HeartScene>
          <h2>Now you try</h2>
          <p style={{ marginTop: "1.25rem" }}>
            Make up a patient, change a few details and watch the prediction move. The model runs in your browser, and
            every patient in it is invented.
          </p>
          <p style={{ marginTop: "2rem" }}>
            <a href="/lab" className="btn btn--primary">
              Open the model lab
            </a>
          </p>
        </HeartScene>
      </section>

      <footer className="site-footer">
        <div className="shell">
          <div className="signature">
            <Logo size={84} />
            <span>The Glass Heart</span>
          </div>
          <div className="split">
            <div>
              <p>
                <strong>Comparing Aggregated, Sequential, and Graph-Based Patient Representations for Heart Failure Risk
                Stratification Using MIMIC-IV.</strong> MSc dissertation, Dublin Business School, 2026.
              </p>
              <p>
                The results are totals from the MIMIC-IV study. There is no real patient&apos;s data on this site. The
                lab&apos;s patients are generated. None of this has been validated for clinical use.
              </p>
            </div>
            <div>
              <p>
                The glass pieces are illustrations, made with AI-generated pictures and drawn liquid. They were inspired
                by the Blaschka glass models, many of which are in Dublin&apos;s Natural History Museum. The heart beats
                at 72 a minute because I chose that. It isn&apos;t a measurement.
              </p>
              <p>
                Built with Next.js and TypeScript. The code, the research pipeline and the checks are on{" "}
                <a href="https://github.com/abinashprasana/heart-failure-representations">GitHub</a>.
              </p>
            </div>
          </div>
          <div className="credit">
            <span>Abinash Prasana Selvanathan</span>
            <a href="#main">Back to the top</a>
          </div>
        </div>
      </footer>
    </main>
  );
}
