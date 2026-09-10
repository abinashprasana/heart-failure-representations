# Methodology (long form)

This is the full-length version of the Methodology page in the app. See `app/pages/3_Methodology.py`
for the same content rendered in the Streamlit UI.

## 1. Cohort construction

Heart failure (HF) cases are identified by ICD-9 `428.*` / ICD-10 `I50.*` codes, minus a
hypertensive-heart-disease exclusion set (`I110`, `I130`, `I132`), following Jung et al. (2024).
Each HF patient's index date is their earliest HF-coded admission. Controls are non-HF,
non-excluded patients with at least one admission, using their own last admission as an
analogous reference date. Cases are matched to controls 3:1 by age-decade and gender (relaxed to
2:1 for age 80+, following Stuart 2010). HF patients additionally require at least 2 admissions
in the observation window (Choi et al. 2017) so the GRU has real temporal structure to learn
from.

## 2. Window selection

The 12-month window was chosen empirically: pre-diagnosis event density was measured across
candidate windows of 3, 6, 9, 12, and 18 months. 12 months captures 71.3% of the total 2-year
pre-diagnosis signal and matches the minimum window used in comparable literature (Choi et al.
2017). Honesty note: the study's own stated selection rule (stop at the first window where
marginal signal gain drops below 5 percentage points) does not literally select 12 months in
this data — the rule's mechanical output falls through to the largest candidate tested. 12
months was the deliberate choice, justified by the 71.3% figure and literature precedent. An
18-month window was run throughout as an independent second check.

## 3. The leakage investigation

**The bug:** feature engineering originally filtered events into a patient's observation window
by date comparison alone. MIMIC-IV prescription/lab timestamps can precede the admission's own
recorded `admittime` by a few hours, so events belonging to the index admission itself — the
admission that produces the HF label — could leak into the "pre-diagnosis" window through a
naive date filter.

**The fix:** each patient's index admission is resolved by `hadm_id` identity match (finding the
admission whose `admittime` equals the patient's index date), and any event row carrying that
`hadm_id` is excluded outright. Applied to prescriptions, labs, and GRU admission sequences.

**Measured effect:** post-fix, AUROC moved under 0.01 for every model; AUPRC dropped 0.02–0.05
— the expected signature of removing a real, minority-prevalence leaked signal, not a collapse.

**Train-only feature-selection discipline:** drug retention (≥50 patients) and ICD retention
(≥5% prevalence in HF) are fit only on the training split, before validation/test data is ever
touched for those thresholds. Disclosed asymmetry: the lab-missingness cutoff (drop labs missing
in >30% of patients) is computed over the full window cohort, not train-only — a minor
inconsistency, not a leakage risk, since it only affects which columns exist.

## 4. Three architecture families

- **Non-temporal baselines** (LR, MLP, SVM, XGBoost, RF): flat feature vector per patient.
- **Sequence models** (GRU, FT-Transformer): ordered admission sequences.
- **Graph-based models** (GraphSAGE, Node2Vec, Random Projection, Neo4j HashGNN): patients as
  graph nodes, either a KNN similarity graph or a real heterogeneous clinical graph.

## 5. Interpretability

- XGBoost: exact TreeSHAP (`shap.TreeExplainer`), the primary evidence throughout, and the
  technique reused live in this repo's demo.
- GRU: `shap.GradientExplainer` via a custom wrapper, averaged over the admission axis.
- FT-Transformer: CLS attention examined but found near-uniform (1.32:1 ratio across 199
  features) — treated as secondary/unreliable; SHAP remains primary evidence.

## 6. Population-split decision (Option A)

A statistical check (χ² on HF-label/gender distribution, Mann-Whitney U on polypharmacy count)
found the sequence-eligible subset (≥2 admissions) differed sharply from the baseline-only
subset (χ² = 2984.69, p < 0.0001). Given that imbalance, non-temporal baselines train on the
full cohort; the GRU trains only on the sequence-eligible subset.

## Headline results (real study)

| Model | 12m AUROC | 18m AUROC |
|---|---|---|
| LR | 0.9459 | 0.9436 |
| MLP | 0.9462 | 0.9396 |
| SVM | 0.9412 | 0.9480 |
| RF | 0.9499 | 0.9525 |
| XGBoost | **0.9545** | **0.9524** |
| GRU | 0.8087 | 0.8450 |
| FT-Transformer | 0.9435 | 0.9412 |
| GraphSAGE (end-to-end) | 0.9452 | 0.9471 |
| Native GDS HashGNN + XGBoost | 0.6322 | 0.6780 |

**RQ1:** No — the GRU did not outperform non-temporal baselines; every baseline beat it by a
wide AUROC margin. **RQ2:** Yes — removing medication features from XGBoost dropped AUROC from
0.9545 to 0.9420 at 12 months.
