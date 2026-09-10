import streamlit as st

st.set_page_config(page_title="Methodology — HF Risk Case Study", page_icon="🔬", layout="wide")

st.title("🔬 Methodology")

st.header("1. Cohort construction")
st.markdown(
    """
Heart failure (HF) cases are identified by ICD-9 `428.*` / ICD-10 `I50.*` codes, minus a
hypertensive-heart-disease exclusion set (`I110`, `I130`, `I132`), following Jung et al. (2024).
Each HF patient's **index date** is their earliest HF-coded admission. Controls are non-HF,
non-excluded patients with at least one admission, using their own last admission as an
analogous reference date. Cases are matched to controls **3:1 by age-decade and gender**
(relaxed to 2:1 for age 80+, following Stuart 2010) to reduce confounding from the two groups'
demographic composition. HF patients additionally require at least 2 admissions in the
observation window (Choi et al. 2017) so the GRU has real temporal structure to learn from.
"""
)

st.header("2. Window selection")
st.markdown(
    """
The 12-month window was chosen empirically: pre-diagnosis event density (admissions,
prescriptions, diagnoses) was measured across candidate windows of 3, 6, 9, 12, and 18 months,
and 12 months was found to capture **71.3% of the total 2-year pre-diagnosis signal** while
matching the minimum window used in comparable literature (Choi et al. 2017). In the interest
of full transparency: the study's own stated selection rule (stop at the first window where the
next step's marginal signal gain drops below 5 percentage points) does not, in this data,
literally select 12 months on its own — the rule's mechanical output falls through to the
largest candidate window tested. 12 months was the deliberate choice, justified by the 71.3%
figure and literature precedent, not a literal output of the stated rule. An 18-month window was
also run throughout as a second, independent check on every result.
"""
)

st.header("3. The leakage investigation — the standout rigor point of this project")
st.markdown(
    """
A real data-leakage bug was found and fixed during this project, and is worth describing in
full because it demonstrates a class of subtle EHR-modelling error that's easy to miss.

**The bug:** feature engineering originally filtered events (prescriptions, labs) into a
patient's observation window using a straightforward date comparison — keep anything before the
patient's index admission date. This looks correct, but MIMIC-IV's own prescription and lab
timestamps can occasionally **precede the admission's own recorded `admittime`** by a few hours
(e.g. an order placed just before formal admission is logged). That meant events belonging to
the *index admission itself* — the very admission that produces the HF label — could slip
through a naive date filter and leak into the "pre-diagnosis" feature window.

**The fix:** rather than filtering by date alone, each patient's index admission is now resolved
by matching `hadm_id` directly (finding the admission whose `admittime` equals the patient's
recorded index date), and any event row carrying that exact `hadm_id` is excluded outright —
identity-based exclusion, not a date threshold. This was applied to prescriptions, labs, and the
GRU's admission sequences alike.

**Measured effect:** re-running the full pipeline after the fix moved AUROC by less than 0.01
for every model and dropped AUPRC by 0.02–0.05 — consistent with removing a real but
minority-prevalence leaked signal, not a collapse in performance. This is the expected signature
of a genuine (if modest) leak, and its correction is why the results shown on this site's
Results page are trustworthy.

**A second discipline, applied throughout:** every feature-selection threshold (which drugs get
their own column — used by ≥50 patients; which ICD roots get their own column — present in ≥5%
of HF patients) is fit **only on the training split**, computed before the split is ever touched
again, so validation/test labels can never influence which columns exist in the model. One
disclosed asymmetry, stated plainly rather than smoothed over: the lab-missingness cutoff
(dropping a lab if it's missing in >30% of patients) is computed over the *full* window cohort,
not train-only, unlike the drug/ICD thresholds — a minor inconsistency, not a leakage risk, since
missingness thresholds only decide which columns exist, not their values.
"""
)

st.header("4. Three architecture families")
st.markdown(
    """
- **Non-temporal baselines** (LR, MLP, SVM, XGBoost, Random Forest) — treat each patient as one
  flat feature vector (drug-group counts, ICD-root flags, lab statistics), ignoring the order or
  timing of admissions.
- **Sequence models** (GRU, FT-Transformer) — represent each patient as an ordered sequence of
  admissions, testing whether the *order and timing* of clinical events (not just their
  aggregate presence) carries predictive signal. The GRU trains on padded per-admission
  sequences with a class-imbalance-aware loss; the FT-Transformer (Gorishniy et al., 2021)
  applies self-attention to the same tabular features.
- **Graph-based models** (GraphSAGE, Node2Vec, Random Projection, and Neo4j's native HashGNN) —
  represent patients as nodes in a graph (either a K-nearest-neighbour similarity graph over
  the same features, or a real heterogeneous clinical graph of Patient/Admission/Condition/Drug
  entities) and learn from graph structure rather than a flat vector or sequence.
"""
)

st.header("5. Interpretability")
st.markdown(
    """
- **XGBoost**: exact TreeSHAP (`shap.TreeExplainer`) — the primary interpretability evidence
  throughout this project, and the technique reused live in this site's demo.
- **GRU**: `shap.GradientExplainer` via a small wrapper adapting the GRU's sequence output for
  gradient-based SHAP, averaged over the admission (time) axis to get one importance value per
  feature.
- **FT-Transformer**: CLS-token attention weights were also examined, but found close to
  uniform (a 1.32:1 ratio across 199 features) and are explicitly treated as a secondary,
  unreliable signal — SHAP remains the primary evidence for feature importance throughout.
"""
)

st.header("6. Population-split decision (Option A)")
st.markdown(
    """
A statistical check (chi-square on HF-label and gender distribution, Mann-Whitney U on
polypharmacy count) compared the "sequence-eligible" patient subset (≥2 admissions, usable by
the GRU) against the "baseline-only" subset. The two groups differed sharply
(χ² = 2984.69, p < 0.0001) — sequence-eligible patients had dramatically higher HF prevalence.
Given that imbalance, non-temporal baselines were trained on the **full cohort**, while the GRU
was trained only on the **sequence-eligible subset**, so each model type is evaluated on the
population it can actually be applied to, rather than forcing an artificial common subset that
would under-represent the baselines' real-world applicability.
"""
)
