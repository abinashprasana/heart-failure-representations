<div align="center">

<a href="https://heart-failure-representations.vercel.app/">
  <img src="site/public/brand/readme-banner.svg" width="100%" alt="The Glass Heart. Predicting heart failure from hospital histories." />
</a>

# 🫀 Predicting Heart Failure from Hospital Histories

**Comparing Aggregated, Sequential, and Graph-Based Patient Representations for Heart Failure Risk Stratification Using MIMIC-IV**

🎓 MSc dissertation · Dublin Business School · 2026

Eight models, two observation windows, one medication ablation, and a data leakage
bug that had to be found before any of the numbers meant anything.

[![Live site](https://img.shields.io/badge/🫀_Live_Site-Open_The_Glass_Heart-B3182F?style=for-the-badge)](https://heart-failure-representations.vercel.app/)
[![Model lab](https://img.shields.io/badge/🧪_Model_Lab-Try_a_prediction-D4213D?style=for-the-badge)](https://heart-failure-representations.vercel.app/lab)

[![Python](https://img.shields.io/badge/Python-3.12+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://python.org)
[![PyTorch](https://img.shields.io/badge/PyTorch-GRU_·_GraphSAGE-EE4C2C?style=for-the-badge&logo=pytorch&logoColor=white)](https://pytorch.org)
[![scikit-learn](https://img.shields.io/badge/scikit--learn-Baselines-F7931E?style=for-the-badge&logo=scikitlearn&logoColor=white)](https://scikit-learn.org)
[![Neo4j](https://img.shields.io/badge/Neo4j-Clinical_Graph-4581C3?style=for-the-badge&logo=neo4j&logoColor=white)](https://neo4j.com)
[![Next.js](https://img.shields.io/badge/Next.js-Static_Export-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-Browser_Inference-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://typescriptlang.org)
[![WebGL](https://img.shields.io/badge/WebGL2-Live_Liquid-990000?style=for-the-badge&logo=webgl&logoColor=white)](#-inside-the-website)
[![Vercel](https://img.shields.io/badge/Deployment-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://heart-failure-representations.vercel.app/)

[![AUROC](https://img.shields.io/badge/🏆_Best_AUROC-0.9545-2ea44f?style=for-the-badge)](#-results)
[![Recall](https://img.shields.io/badge/🎯_Best_Recall-0.9461-2ea44f?style=for-the-badge)](#-results)
[![Status](https://img.shields.io/badge/✅_Status-Completed-2ea44f?style=for-the-badge)](#-verification)

<br/>

🔐 *MIMIC-IV v3.1 · PhysioNet DUA · 9,371 and 11,496 patients · No patient data in this repo*

[📖 About](#-what-this-project-is) ·
[🧠 Representations](#-the-three-representations) ·
[📊 Results](#-results) ·
[👥 Same patients](#-same-patients-a-later-check) ·
[🔍 The leak](#-the-leakage-bug) ·
[🫀 The website](#-inside-the-website) ·
[⚙️ Run it](#️-how-to-run) ·
[⚠️ Limits](#️-limitations)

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
similarity graph, which is what GraphSAGE reads. None of the studies I reviewed had put
all three against each other on one cohort, which is the part I think is worth something.

The shape of the history mattered less than I expected. A well-engineered flat vector with a
tree-based model on top of it stayed the strongest and most consistent result at both windows, and
the structurally cleverer models never quite caught it.

If you're deciding whether sequence or graph models are worth their extra complexity on
hospital records, this is the comparison I went looking for and couldn't find. The whole
pipeline is included, so you can check how the numbers were made, not just what they are.

There's a website too, called **The Glass Heart**. A patient's history is ruby liquid in clear
glass, and you follow it through the study: three vessels, a leaking valve, a clinical graph you
can turn, and one bead for every test patient. An XGBoost model also runs in your browser, so you
can poke at a prediction instead of reading a table about one.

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
dissertation unless it says otherwise, and the site's own copies are checked by `npm run verify:data`.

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
two-admission eligibility rule, which applies to cases only. 31,369 patients carry a heart failure code and only 2,520 of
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

A second, structurally different graph lives in Neo4j: a patient journey graph with six node
types, where Admission is the hub and everything else hangs off it. It was built for storage,
querying and visual inspection rather than as training input for the primary graph result.
HashGNN was run against it as an exploratory comparison.

---

## 🕸️ Interactive Graph Explorer

The live site draws that Neo4j graph in 3D glass. Each kind of node is a bead half full of liquid,
and light runs along every link in the direction it points. You can see the schema (each node type
once) or an illustrative journey (one invented chain of admissions with its conditions, drugs and
observations). Pick a node type to read what it does. The view turns, zooms and resets.

<div align="center">

| Node type | Loaded at 12m | Role in the graph |
|:---|:---:|:---|
| 🧑 Patient | 3,716 | Links to its own admissions through `HAS_ADMISSION`. There is no patient to patient edge here. That similarity link belongs to GraphSAGE. |
| 🏥 Admission | 9,391 | The centre of each stay. Every other node type connects here, and `NEXT` leads to the same patient's following admission. |
| 🩺 Condition | 130 | Diagnosis categories recorded during an admission, through `HAS_CONDITION`. |
| 💊 Drug | 14 | Medication categories, through `HAS_DRUG`. |
| 🧪 Observation | 15 | Lab measurements attached to an admission, through `HAS_OBSERVATION`. |
| 🎯 Outcome | 2 | The label the admission is linked to, through `HAS_OUTCOME`. |

</div>

The totals come from the loading script's own summary for the twelve-month graph, not from a
dissertation table. If 3D isn't available, the same nodes and links appear as a flat drawing.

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
0.0001 at eighteen. GraphSAGE and the FT-Transformer finish within about 1.1 percentage points of
the leader. The added structure did not pay for itself on this cohort.

> ⚠️ **Read the GRU row with its population in mind.** It trains and is evaluated on the
> sequence-eligible subset, roughly half the cohort, where about 58% of patients have heart
> failure at twelve months and 55% at eighteen, rather than the 27% the other seven models see.
> Neither its AUROC nor its AUPRC is a like-for-like ranking against them. The next section
> scores XGBoost on the GRU's own patients.

GraphSAGE finds more actual cases than anything else, recall 0.9446 and 0.9461. It also raises
more false alarms: about a third of the people it flags don't carry the label. The
FT-Transformer overfits this feature set quickly and stops early at both windows, which is
roughly what the tabular deep learning literature predicts for an attention model on a dataset
this size.

---

## 👥 Same Patients: a Later Check

> 📌 I added this after submitting the dissertation. It isn't one of its results.

Cases needed two admissions in the window and controls didn't. So 73% of the twelve-month test
controls have no admission in the window at all (69.5% at eighteen), and a model can partly score
well by noticing who has a record. The GRU never sees those easier patients. I retrained XGBoost
with the study's settings and scored it on the GRU's test patients only.

<div align="center">

| Window | XGBoost, everyone | XGBoost, GRU's patients (95% interval) | GRU, same patients |
|:---:|:---:|:---:|:---:|
| 12m | 0.956 | **0.838** (0.806 to 0.868) | **0.809** |
| 18m | 0.955 | **0.850** (0.821 to 0.875) | **0.845** |

</div>

Most of the GRU's gap comes from who was tested. On the same people the two are close, and the
GRU's score falls inside XGBoost's interval both times. The script is
[`scripts/check_population.py`](scripts/check_population.py). It needs the restricted data to run.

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

Rerunning the whole pipeline afterwards moved AUROC by less than 0.01 for every model and
dropped AUPRC by roughly 0.02 to 0.05 for most. On AUROC alone I might have missed it. These
before and after figures come from my project records rather than a dissertation table.

There was a second shortcut. The GRU was also being told how long before the index date each
admission happened, which explained most of its early lead, and no other model had that. I took
it out (Section 3.5.2).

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

XGBoost leans on drugs. The GRU pays more attention to lab results and gender. Both put
polypharmacy count near the top. Only four features appear in both top fifteens at each window.
Those four rank much alike (Spearman 0.80), but four is too few to mean anything statistically.
Twelve-month top three:

<div align="center">

| Rank | XGBoost | GRU |
|:---:|:---|:---|
| 1 | Other (medication) | Polypharmacy count |
| 2 | Polypharmacy count | Gender |
| 3 | Anticoagulants | Sodium (last) |

</div>

The FT-Transformer's attention weights told me almost nothing. They came out close to uniform,
1.28 to 1 at twelve months, which says more about attention as an explanation than about whether
its classifications are any good.

A rank is not a cause. A feature landing near the top of a SHAP ranking says the model leaned on
it, not that changing it would change a real patient's risk, and none of this is presented as a
treatment target.

---

## 🫀 Inside the Website

<div align="center">

| | Section | What you can do |
|:---:|:---|:---|
| 🫀 | **Opening** | Watch a glass heart fill and beat |
| 💧 | **The question** | See one drop become a pool, a line of visits, then one patient among others |
| ⚗️ | **Three vessels** | Pour the same history into three kinds of glass |
| 👥 | **Who is in the study** | Follow the cohort in glass tubes drawn to scale |
| 🚰 | **The leak** | Switch the filter and see the valve stop a drop from the wrong side |
| 🕸️ | **Clinical graph** | Turn the Neo4j graph and follow an admission |
| 📊 | **Results** | Compare all eight models on five metrics, full scale or close up |
| 🔴 | **Same patients** | Take away the patients the GRU never saw |
| 💊 | **Medication** | Take the drug history away and watch the level drop |
| 🧪 | **Model lab** | Draw an invented patient, edit it, and get a prediction in your browser |

</div>

The liquid is simulated live in WebGL2, with no video. "Stop motion" in the menu stills the whole
site, and it respects your device's reduced-motion setting. Without WebGL every section still
works, using still pictures and flat drawings. The glass photographs are AI-generated
illustrations. Sources are in [ATTRIBUTION.txt](site/public/art/ATTRIBUTION.txt).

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
│   │   ├── page.tsx                   the research page
│   │   ├── layout.tsx                 fonts, metadata, skip link
│   │   ├── globals.css                colours, type, dark gallery and ivory sheets
│   │   ├── not-found.tsx              the page for wrong addresses
│   │   ├── 📂 components/
│   │   │   ├── Hero.tsx               headline and opening scene
│   │   │   ├── Logo.tsx               the animated logo
│   │   │   ├── Navigation.tsx         section navigation and mobile menu
│   │   │   ├── MotionSwitch.tsx       stills every scene at once
│   │   │   ├── 📂 glass/              WebGL2 scenes, fluid simulation, shaders
│   │   │   ├── 📂 diagrams/           cohort tubes, window study, feature schema
│   │   │   ├── 📂 charts/             model comparison, precision and recall, rankings
│   │   │   └── 📂 graph/              3D glass clinical graph and its flat version
│   │   ├── 📂 lib/
│   │   │   ├── research.ts            typed result tables with dissertation references
│   │   │   ├── clinicalGraph.ts       six node Neo4j schema and illustrative journey
│   │   │   ├── xgboost.ts             browser-side tree traversal
│   │   │   ├── naming.ts              ICD, drug and lab labels
│   │   │   └── heartbeat.ts           72 bpm illustrative timing
│   │   └── 📂 lab/                    the synthetic model lab
│   ├── 📂 public/
│   │   ├── art/                       glass stills and ATTRIBUTION.txt
│   │   ├── brand/                     logo files, icons and the banner above
│   │   ├── data/                      exported models, synthetic patients, result tables
│   │   └── models/                    the earlier hero heart, no longer shown
│   ├── 📂 scripts/
│   │   ├── preview.cjs                gzip-enabled local static preview
│   │   └── verify-data.cjs            checks browser inference and the displayed numbers
│   └── package.json
│
├── 📂 scripts/
│   ├── check_population.py            the same-patients check, needs MIMIC-IV
│   └── export_for_web.py              builds the demo model and verifies it against XGBoost
│
├── 📂 pipeline_source/                the real research pipeline, 01 to 10 plus both notebooks
├── 📂 static_results/                 aggregate figures and CSVs from the real study
├── 📂 docs/
│   ├── methodology.md                 long-form methodology writeup
│   ├── GLASS_HEART_VERIFICATION.md    the check log for the current website
│   ├── *_VERIFICATION.md              logs from the earlier versions
│   └── verification/                  reports from the earlier versions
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
| 🔴 Bead scene | The beads add up to the published test splits, 1,406 and 1,725 |
| 🧮 Browser inference against saved predictions | 800 of 800, largest difference 0.00000678 |
| 🏆 Lighthouse, `/` | 87 to 93 performance across runs, 100 accessibility, 100 best practices, 100 SEO |
| 🏆 Lighthouse, `/lab` | 100 in all four |
| 📐 Layout | No sideways scrolling at 320, 390, 768, 1024, 1440 and 1920 CSS pixels |
| ⌨️ Keyboard | Every stop shows its focus ring, and none hides under the menu |
| ♿ Fallbacks | WebGL off and reduced motion both checked. The page stays readable and usable |

</div>

The full log, including what was not tested, is in
[docs/GLASS_HEART_VERIFICATION.md](docs/GLASS_HEART_VERIFICATION.md). Lighthouse numbers come from
simulated-mobile runs on a local preview, and hosting and network conditions will move them.

---

## ⚠️ Limitations

Every result comes from held-out splits of one American academic medical centre's data, with no
external validation cohort available. The margins above are evidence for this cohort and not a
generalising claim.

Cases have more recorded history than controls, because only cases needed two admissions in the
window. Part of every full-cohort score reflects having a record at all. The GRU needs in-window
history to form a sequence and roughly half the cohort has none, so its scores and the others'
aren't like for like.

Preparation was uneven in places. The similarity graph uses Euclidean distance at twelve months and
cosine at eighteen. GraphSAGE also sees validation and test patients' features, though not their
labels, while it trains.

The sequence and graph representations were never combined. Their input structures are
genuinely incompatible and joining them would need a temporal graph network, which was out of
scope.

The Neo4j HashGNN result is exploratory. It trains on generated node features and a different
eligible population, so its lower AUROC (0.6265 to 0.6848 across models and windows) is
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

[![Live site](https://img.shields.io/badge/🫀_Live_Site-Visit-B3182F?style=for-the-badge)](https://heart-failure-representations.vercel.app/)
[![GitHub](https://img.shields.io/badge/GitHub-abinashprasana-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/abinashprasana)

*If you found this useful, feel free to ⭐ star the repo.*
