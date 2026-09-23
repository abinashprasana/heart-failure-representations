<div align="center">

# 🫀 Heart Failure Risk: Three Ways to Describe a Patient

**A controlled comparison of aggregated, sequential, and graph-based patient representations on MIMIC-IV v3.1.**

Eight models, two observation windows, one medication ablation, and a data leakage
bug that had to be found before any of the numbers meant anything.

[![Python](https://img.shields.io/badge/Python-3.12+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://python.org)
[![Next.js](https://img.shields.io/badge/Next.js-Static%20Export-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-Browser%20Inference-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://typescriptlang.org)
[![Deployment](https://img.shields.io/badge/Deployment-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://heart-failure-representations.vercel.app/)
[![AUROC](https://img.shields.io/badge/Best%20AUROC-0.9545-2ea44f?style=for-the-badge)](README.md#-results)
[![Status](https://img.shields.io/badge/Status-Completed-2ea44f?style=for-the-badge)](README.md#-verification)

<br/>

*MIMIC-IV v3.1 · PhysioNet DUA · 9,371 and 11,496 patients · No patient data in this repo*

</div>

---

## 📖 What This Project Is

Almost every heart failure risk model I read while planning this dissertation did the same
thing to a patient's record: flattened it into one row. Every diagnosis, every prescription,
every lab result inside some window, summed and averaged into a single feature vector. The
timing goes away. So does any sense of how the events connect to each other.

That seemed like it should cost something. So I built the alternatives and measured it.

The same patients, the same features, the same evaluation, described three different ways.
As an aggregated vector, which is what the five non-temporal baselines and the FT-Transformer
read. As an ordered run of admissions, which is what the GRU reads. And as a node in a patient
similarity graph, which is what GraphSAGE reads. Nobody in the literature I reviewed had put
all three against each other on one cohort, which is the part I think is worth something.

The answer surprised me. Representation barely mattered. A well-engineered flat vector with a
tree-based model on top of it stayed the strongest and most consistent result at both windows, and
the structurally cleverer models never quite caught it.

If you're deciding whether sequence or graph models are worth their extra complexity on
hospital records, this is the comparison I went looking for and couldn't find. The whole
pipeline is included, so you can check how the numbers were made, not just what they are.

There's a website too, a static Next.js build with hand-drawn diagrams, an illustrative beating
heart in the hero, and an XGBoost model that runs in your browser, so you can poke at a
prediction instead of reading a table about one.

---

## ⚡ Quick Stats

<div align="center">

|  | 🥇 Best AUROC | 🎯 Best Recall | 🧬 Features | 🤖 Core Models | 🪟 Windows | 👥 Cohort |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| **Value** | **0.9545** | **0.9461** | **195** | **8** | **12m / 18m** | **9,371 / 11,496** |

</div>

Best AUROC is XGBoost at the 12-month window. Best recall is GraphSAGE at 18 months, which is
arguably the more useful number for a screening tool, since missing a patient at risk costs
more than flagging one who is not. Every figure on this page traces back to a table in the
dissertation, and the site's own copies are checked by `npm run verify:data`.

---

## 🗃️ Dataset and Cohort

<div align="center">

| Detail | Value |
|:---|:---|
| 📚 Source | MIMIC-IV v3.1, a de-identified critical care database |
| 🔐 Access | Credentialed, PhysioNet Data Use Agreement |
| 🏥 Origin | A single academic medical centre in the United States |
| 🩺 Case definition | ICD-9 428.x or ICD-10 I50.x |
| 🚫 Exclusion | Hypertensive heart disease (I110, I130, I132), dropped from both arms |
| 🧾 Patients carrying an HF code | 31,369 |
| ✅ With two or more pre-index admissions | 2,520 (12m) and 3,099 (18m) |
| 👥 Final matched cohort | 9,371 and 11,496 |
| ⚖️ Matching | 3:1 on age decade and gender, relaxed to 2:1 past age eighty |
| 📊 HF prevalence | 26.9% and 27.0% |
| 🔁 Sequence-eligible subset | 4,368 (46.6%) and 5,658 (49.2%) |
| ✂️ Train / Val / Test | 70% / 15% / 15%, seed 42 |

</div>

The steepest drop in that funnel is not the heart failure identification step. It's the
two-admission eligibility rule. 31,369 patients carry a heart failure code and only 2,520 of
them have enough recorded history before diagnosis to enter the 12-month cohort, because most
have zero or one admission on file beforehand. Matching then expands those cases back out 3:1.

The 12-month window was chosen empirically rather than assumed. Candidate windows of 3, 6, 9,
12 and 18 months were compared on how much pre-diagnosis activity each captured. 12 months
holds 71.27% of it, with a median gap of 93.5 days between consecutive admissions. Worth
saying plainly: the study also wrote an automated rule to pick the window, that rule does not
select 12 months, and the chosen window rests on the capture figure and literature precedent
instead. The 18-month window was carried through everything as a second check.

> **Citation:** Johnson, A.E.W. et al. (2023). *MIMIC-IV, a freely accessible electronic health record dataset*. Scientific Data. https://doi.org/10.1038/s41597-022-01899-x

---

## 🧠 The Three Representations

Same cohort, same 195 engineered features, three shapes.

```mermaid
flowchart TD
    classDef src   fill:#1f2937,color:#fff,stroke:#374151,rx:8
    classDef prep  fill:#4338ca,color:#fff,stroke:#3730a3,rx:8
    classDef rep   fill:#9f1239,color:#fff,stroke:#881337,rx:8
    classDef model fill:#065f46,color:#fff,stroke:#064e3b,rx:8

    A["🏥  MIMIC-IV v3.1\nhosp tables"]:::src
    B["Matched cohort\n9,371 · 11,496 patients"]:::prep
    C["Feature engineering\n195 features, both windows"]:::prep

    A --> B --> C

    C --> R1
    C --> R2
    C --> R3

    subgraph R1["📊  Aggregated vector"]
        direction TB
        M1["Logistic Regression"]:::model
        M2["MLP"]:::model
        M3["SVM"]:::model
        M4["Random Forest"]:::model
        M5["XGBoost"]:::model
        M6["FT-Transformer"]:::model
    end

    subgraph R2["⏱️  Admission sequence"]
        direction TB
        M7["GRU\n193 features per admission"]:::model
    end

    subgraph R3["🕸️  Similarity graph"]
        direction TB
        M8["GraphSAGE\nk = 3 nearest neighbours"]:::model
    end

    R1 --> EVAL["📏  Shared evaluation\nAUROC · AUPRC · F1 · precision · recall"]:::prep
    R2 --> EVAL
    R3 --> EVAL
```

<div align="center">

| Representation | What the model sees | Read by |
|:---|:---|:---|
| 📊 Aggregated | One row of 195 numbers. Timing discarded, only counts, means and last known values survive. | LR, MLP, SVM, RF, XGBoost, FT-Transformer |
| ⏱️ Sequence | One row per admission, oldest to newest, 193 features each. Gender and polypharmacy count supplied once alongside. | GRU |
| 🕸️ Graph | A node joined to its three nearest neighbours in the 195 dimensional feature space. | GraphSAGE |

</div>

### The 195 features

<div align="center">

| Group | Count | Construction |
|:---|:---:|:---|
| 🩺 Diagnosis flags | 130 | ICD roots truncated to three characters, kept if present in at least 5% of HF cases |
| 🧪 Laboratory values | 30 | Mean and last value for the 15 tests that survived a 30% missingness filter |
| 🔬 Laboratory tested flags | 19 | Whether each test was ever recorded |
| 💊 Medication groups | 13 | Keyword matched drug classes, informed by WHO ATC categories |
| 💊 Unmatched medications | 1 | The residual "Other" bucket |
| 📦 Polypharmacy count | 1 | Distinct drugs prescribed in-window |
| 🧑 Gender | 1 | Kept as a feature in its own right, not only a matching variable |

</div>

Diagnosis flags are 130 of the 195, more than medication and laboratory information put
together, so every model starts from a feature space already tilted heavily toward diagnosis
history. Four labs (fibrinogen, blood-gas glucose, calcium and band count) failed the
missingness filter and survive only as a tested flag.

A second, structurally different graph lives in Neo4j: a heterogeneous patient journey graph
with six node types (Patient, Admission, Condition, Drug, Observation, Outcome) where Admission
is the hub and everything else hangs off it. It was built for storage, querying and visual
inspection rather than as training input for the primary graph result. HashGNN was run against
it as an exploratory comparison.

---

## 🕸️ Interactive Graph Explorer

The live site renders that Neo4j graph rather than just describing it. A Three.js scene shows
the six node types either as a schema (every node type once, with the relationships between
them) or as an illustrative journey (one patient's chain of admissions, each linked to its
recorded conditions, drugs and observations). Clicking a node type highlights it and shows the
description that node carries in the graph; the camera rotates, zooms and resets on request.

<div align="center">

| Node type | Role in the graph |
|:---|:---|
| 🧑 Patient | Links out to its own admissions through `HAS_ADMISSION`. No direct patient to patient edge in this graph, that similarity link belongs to GraphSAGE instead. |
| 🏥 Admission | The centre of each stay. Every other node type connects here, and `NEXT` chains successive admissions for the same patient. |
| 🩺 Condition | Diagnosis categories recorded during an admission, connected through `HAS_CONDITION`. |
| 💊 Drug | Medication categories connected through `HAS_DRUG`. |
| 🧪 Observation | Recorded measurements attached to an admission. |
| 🎯 Outcome | The endpoint the admission is linked to. |

</div>

WebGL is not assumed to be available. With it disabled, with reduced motion requested, or with
the Three.js chunk itself failing to load, the site falls back to an equivalent SVG rendering of
the same six node types and the same relationships, so the graph's structure stays legible
either way. All three fallback paths are checked and screenshotted in
[docs/UI_VERIFICATION.md](docs/UI_VERIFICATION.md).

---

## 📊 Results

Measured on the held-out test split at both windows.

<div align="center">

| Model | Representation | 12m AUROC | 18m AUROC | 12m AUPRC | 18m AUPRC |
|:---|:---|:---:|:---:|:---:|:---:|
| **XGBoost** | Aggregated | **0.9545** | 0.9524 | 0.8536 | 0.8361 |
| **Random Forest** | Aggregated | 0.9499 | **0.9525** | 0.8175 | 0.8459 |
| Logistic Regression | Aggregated | 0.9459 | 0.9436 | 0.8537 | 0.8099 |
| MLP | Aggregated | 0.9462 | 0.9396 | 0.8257 | 0.8074 |
| SVM | Aggregated | 0.9412 | 0.9480 | 0.7979 | 0.8096 |
| FT-Transformer | Aggregated | 0.9435 | 0.9412 | 0.8285 | 0.8142 |
| GraphSAGE | Similarity graph | 0.9452 | 0.9471 | 0.8356 | 0.8178 |
| GRU | Sequence | 0.8087 | 0.8450 | 0.7893 | 0.8199 |

</div>

**RQ1, does a richer representation win?** No, not outright. XGBoost and Random Forest finish
in what is effectively a dead heat, XGBoost ahead at twelve months and Random Forest ahead by
0.0001 at eighteen. GraphSAGE and the FT-Transformer sit about a percentage point behind that
pair. The added structure did not pay for itself on this cohort.

> ⚠️ **Read the GRU row with its population in mind.** It trains and is evaluated on the
> sequence-eligible subset, roughly half the cohort, where heart failure prevalence is close to
> 50% rather than the 27% the other seven models see. AUPRC is the fairer comparison there, and
> on AUPRC the gap narrows a lot: 0.7893 against XGBoost's 0.8536 at twelve months, and 0.8199
> against 0.8361 at eighteen. Its lower AUROC is not a straight ranking against the others.

GraphSAGE finds more actual cases than anything else, recall 0.9446 and 0.9461. The
FT-Transformer overfits this feature set quickly and stops early at both windows, which is
roughly what the tabular deep learning literature predicts for an attention model on a dataset
this size.

---

## 🔍 The Leakage Bug

This is the part of the project I'd point at first, because the result tables above only mean
something because it was caught.

Feature engineering originally windowed events by date. Keep anything recorded before the
patient's index date, drop the rest. That reads as obviously correct and it is wrong.

MIMIC-IV prescription and laboratory rows can carry a timestamp a few hours earlier than the
admission they belong to, because an order gets placed before the admission is formally logged.
So rows from the index admission itself, the admission the heart failure label is derived from,
were sliding under a date filter and into the "pre-diagnosis" observation window.

```
Before   ──── window ────┤ index admission
                       ↑
              this row's clock says "before",
              but its hadm_id says "index admission"     →  kept  ❌

After    ──── window ────┤ index admission
                       ✗
              excluded by hadm_id identity, whatever the clock says  →  dropped  ✅
```

The fix resolves each patient's index admission by matching `hadm_id` directly and drops every
event carrying that identifier, regardless of its timestamp. It's applied to prescriptions,
laboratory results and the GRU's admission sequences alike.

Re running the whole pipeline afterwards moved AUROC by less than 0.01 for every model and
dropped AUPRC by 0.02 to 0.05, which is the signature you'd expect from removing a real leak
that only affected a minority of rows. Not a collapse, but not nothing either.

One related discipline, and one disclosed inconsistency. Every feature selection threshold
(drugs used by at least 50 patients, ICD roots in at least 5% of cases) is fitted on the
training split alone, before validation or test data is touched. The 30% laboratory missingness
cutoff is not: it's computed across the full window cohort. That only decides which columns
exist rather than what's in them, so it isn't a leak, but it is inconsistent and it's reported
that way rather than quietly smoothed over.

---

## 💊 Medication Ablation

RQ2 asked whether medication history carries signal beyond diagnosis and laboratory data. Rather
than infer it from a feature ranking, each model was retrained with every medication-derived
feature removed.

<div align="center">

| Model | Window | With medication | Without | Change |
|:---|:---:|:---:|:---:|:---:|
| XGBoost | 12m | 0.9545 | 0.9420 | 0.0125 lower |
| XGBoost | 18m | 0.9524 | 0.9435 | 0.0089 lower |
| GRU | 12m | 0.8087 | 0.7986 | 0.0101 lower |
| **GRU** | **18m** | **0.8450** | **0.6390** | **0.2060 lower** |

</div>

XGBoost loses a modest, consistent amount at both windows. The GRU barely moves at twelve
months and then falls apart at eighteen. AUROC 0.8450 down to 0.6390, accuracy 0.8040 down to
0.4988, with precision, recall and F1 all landing near 0.50. That's a model whose predictions
go close to indiscriminate once medication history is withheld, and it's the largest single
medication-dependence effect anywhere in the study.

---

## 🔬 Interpretability

SHAP attributes each classification back to the features behind it: exact TreeSHAP for XGBoost,
and an approximate expected gradients method for the GRU, since exact Shapley values are not
tractable for a recurrent architecture.

The two rankings correlate positively at both windows, and both put polypharmacy count near the
top, despite one reading an aggregated summary and the other reading admissions in sequence.
Twelve month top three:

<div align="center">

| Rank | XGBoost | GRU |
|:---:|:---|:---|
| 1 | Other (medication) | Polypharmacy count |
| 2 | Polypharmacy count | Gender |
| 3 | Anticoagulants | Sodium (last) |

</div>

The FT-Transformer's attention weights do not share that agreement. They came out close to
uniform, roughly 1.32 to 1 across the feature set, which says more about attention as an
interpretability proxy than about whether its classifications are any good.

A rank is not a cause. A feature landing near the top of a SHAP ranking says the model leaned on
it, not that changing it would change a real patient's risk, and none of this is presented as a
treatment target.

---

## 📁 Project Structure

```
hf-prediction-showcase/
├── 📄 README.md                       this file
├── 🔐 DATA_DISCLOSURE.md              DUA statement and synthetic data statement
├── 📋 requirements.txt                serving dependencies
├── 📋 requirements-dev.txt            plus the offline export and training tooling
│
├── 📂 site/                           Next.js 16 static export, the research website
│   ├── app/
│   │   ├── page.tsx                   the research page, twelve sections
│   │   ├── layout.tsx                 fonts, metadata, skip link
│   │   ├── 📂 components/
│   │   │   ├── Hero.tsx               headline result readout
│   │   │   ├── HeartVisual.tsx        heart poster, playback controls, lazy 3D loading
│   │   │   ├── HeartScene.tsx         Three.js heartbeat, morph targets, one render loop
│   │   │   ├── Navigation.tsx         section navigation and mobile disclosure
│   │   │   ├── RepresentationMorph.tsx   the three representations, tabbed
│   │   │   ├── WindowToggle.tsx       shared 12m / 18m control
│   │   │   ├── 📂 diagrams/           cohort funnel, feature schema, leakage timeline
│   │   │   ├── 📂 charts/             model comparison, ablation, feature rankings
│   │   │   └── 📂 graph/              Three.js clinical graph, SVG fallback, error boundary
│   │   ├── 📂 lib/
│   │   │   ├── research.ts            typed result tables with dissertation references
│   │   │   ├── clinicalGraph.ts       six node Neo4j schema and illustrative journey
│   │   │   ├── xgboost.ts             browser-side tree traversal
│   │   │   ├── naming.ts              ICD, drug and lab labels lifted from the pipeline
│   │   │   └── heartbeat.ts           72 bpm illustrative atrial and ventricular timing
│   │   └── 📂 lab/                    the synthetic model lab
│   ├── 📂 public/data/                exported models, synthetic patients, result tables
│   ├── 📂 public/models/              heart GLB, static poster and ATTRIBUTION.txt
│   ├── 📂 scripts/
│   │   ├── preview.cjs                gzip-enabled local static preview
│   │   ├── generate-heart.mjs         builds the heart model from authored geometry
│   │   ├── render-heart.py            renders the poster from that model
│   │   └── verify-data.cjs            checks browser inference and every displayed number
│   └── package.json
│
├── 📂 scripts/
│   └── export_for_web.py              builds the demo model and verifies it against XGBoost
│
├── 📂 pipeline_source/                the real research pipeline, 01 to 10 plus both notebooks
├── 📂 static_results/                 aggregate figures and CSVs from the real study
├── 📂 docs/
│   ├── methodology.md                 long-form methodology writeup
│   ├── UI_VERIFICATION.md             the check log for the website
│   ├── REFINEMENT_VERIFICATION.md     metric, layout and beating-heart checks
│   └── verification/                  fallback screenshots and Lighthouse summary
│
└── 📂 legacy/streamlit-prototype/     earlier Streamlit prototype, kept for reference
    ├── app/                           the Streamlit app itself, not runnable from the live site
    └── generate_synthetic_dataset.py  its own data generator, superseded by export_for_web.py
```

`pipeline_source/` holds the genuine code that built the cohort, engineered the features and
trained every model. It cannot run here, because it reads MIMIC-IV's credentialed files. Two
redactions were made before publishing, both noted inline in the affected file: a hardcoded
local Neo4j password, now read from the environment, and one real patient's `subject_id` that
had been used to generate a demonstration figure, now a placeholder. That figure is excluded
from this repository.

---

## ⚙️ How to Run

**1. Clone**
```bash
git clone https://github.com/abinashprasana/heart-failure-representations.git
cd heart-failure-representations
```

**2. Run the website**

Node 20 or newer.

```bash
cd site
npm install
npm run dev
```

That serves the research page and the model lab at `http://localhost:3000`. Everything is
static, so there is no API key, no database and no inference server to start.

**3. Build and preview the static export**

```bash
npm run typecheck
npm run verify:data
npm run build
npm start
```

The preview runs at `http://localhost:4311`, and `PORT` overrides it. Deployable files land in
`site/out/`. Any static host works, provided it resolves `/lab` to `lab.html` and serves the
`_next` and `data` directories untouched. The live site runs on Vercel, deployed straight from
`site/` with the build command `npm run build` and the output directory `out`.

<details>
<summary>🧪 Rebuild the demo model and synthetic data</summary>

```bash
pip install -r requirements-dev.txt
python scripts/export_for_web.py
```

This regenerates the synthetic patient library, retrains the two demo XGBoost models, exports
them to JSON, and asserts that the browser traversal reproduces xgboost's own `predict_proba`
before writing anything. The assertion is not decoration. If the TypeScript evaluator and the
Python model ever disagree by more than 1e-5, the export fails.

</details>

<details>
<summary>🫀 Regenerate the hero heart</summary>

```bash
cd site
npm run heart:model     # writes public/models/heart-anatomical.glb
npm run heart:poster    # writes public/models/heart-poster.webp, needs numpy and Pillow
```

The heart is original geometry drawn with Blausen's anterior illustration as a visual
reference and NHLBI's description of the heartbeat for the motion. The 72 bpm timing is a
design choice, not a measurement. It's an illustration and has nothing to do with the study data.

</details>

<details>
<summary>🔬 The original research pipeline</summary>

`pipeline_source/` runs in numbered order, 01 through 10, with the two notebooks doing the
model training. It needs the raw MIMIC-IV v3.1 `hosp` tables placed where the scripts expect
them, and scripts 08 and 10 additionally need a running Neo4j instance with the Graph Data
Science plugin. Credentials come from `NEO4J_URI`, `NEO4J_USER` and `NEO4J_PASSWORD`.

None of this can be reproduced without your own PhysioNet credentialing.

</details>

---

## ✅ Verification

The website's numbers are checked rather than trusted. `npm run verify:data` reruns the
browser evaluator against every shipped synthetic prediction and cross-checks the displayed
research values against the typed tables.

<div align="center">

| Check | Result |
|:---|:---|
| 🔢 Displayed research values | 80 core metrics (Tables 4.6, 4.7), 64 ablation values (4.10, 4.11) and 12 secondary values all match |
| 🧮 Browser inference against saved predictions | 800 of 800, largest difference 0.00000502 |
| 🏆 Lighthouse, `/` | 90 performance (median of three), 100 accessibility, 100 best practices, 100 SEO |
| 🏆 Lighthouse, `/lab` | 97 performance, 100 accessibility, 100 best practices, 100 SEO |
| 📐 Layout | No horizontal overflow at 360, 390, 768, 1280 and 1440 CSS pixels |
| ♿ Fallbacks | WebGL disabled, reduced motion, and blocked Three.js chunk all fall back to the SVG graph; the heart keeps its static poster |

</div>

Full logs, including what was not tested, are in [docs/UI_VERIFICATION.md](docs/UI_VERIFICATION.md)
and [docs/REFINEMENT_VERIFICATION.md](docs/REFINEMENT_VERIFICATION.md). The home page score
dropped from the mid-90s once the hero heart started animating on its own; with the 3D blocked
the same page scores 99, so the gap is the cost of loading three.js. Lighthouse numbers come
from simulated-mobile runs on a local gzip preview, and hosting and network conditions will
move them.

---

## ⚠️ Limitations

Every result comes from held-out splits of one American academic medical centre's data, with no
external validation cohort available. The margins above are evidence for this cohort and not a
generalising claim.

The GRU is not evaluated on the same population as the other seven models. It needs in-window
admission history to form a sequence and roughly half the cohort has none, which leaves it with
a smaller and much more heart failure heavy evaluation set. That is why AUPRC is weighted over
AUROC whenever it's compared against the rest.

The sequence and graph representations were never combined. Their input structures are
genuinely incompatible and joining them would need a temporal graph network, which was out of
scope.

The Neo4j HashGNN result is exploratory. It trains on generated node features and a different
eligible population, so its lower AUROC (0.6322 to 0.6848 across models and windows) is
confounded rather than a settled answer about whether graph construction method matters.

All eight models classify at an uncalibrated 0.5 threshold, and differences between them are
described rather than significance tested.

---

## 🔭 What I'd Do Next

External validation first, on another hospital's records, since everything here comes from one
centre. Then calibration: checking whether the predicted probabilities match observed outcomes,
and whether 0.5 is even the right threshold. The bigger open question is a temporal graph model
that reads the admission sequence and the clinical connections together. The dissertation
proposes it (Section 5.5) but doesn't build it.

---

## 🔐 Data Disclosure

MIMIC-IV v3.1 is credentialed and governed by a PhysioNet Data Use Agreement. **No raw or
derived patient-level data appears anywhere in this repository.** The result tables and figures
are aggregate outputs from the real study, and they cannot be reproduced from this repo because
the underlying restricted dataset is not here. The research pipeline that produced them, in
[`pipeline_source/`](pipeline_source), needs that same credentialed access and cannot run from
this repository either. The live site and its model lab are separate from that pipeline.

The model lab is trained on synthetic patients generated to match the real 195-feature schema.
The inference and explanation methods are the real ones. The people are not. Offline TreeSHAP
explanations belong to the originally drawn patient and stay labelled as such after you edit the
inputs, because editing changes the prediction but not the precomputed attribution.

Nothing here is a clinical tool. It has not been validated for clinical use and should not
inform care for any real person. Full statement in [DATA_DISCLOSURE.md](DATA_DISCLOSURE.md).

---

## 👤 Author

**Abinash Prasana Selvanathan**

MSc Artificial Intelligence, Dublin Business School. Full dissertation available on request.

*If you found this useful, feel free to ⭐ star the repo.*
