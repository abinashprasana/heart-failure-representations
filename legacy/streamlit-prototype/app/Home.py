import streamlit as st

st.set_page_config(page_title="HF Risk Prediction — Case Study", page_icon="❤️", layout="wide")

st.info(
    "**Educational portfolio project.** The Live Demo below runs on synthetic data — no real "
    "patient records. Results shown on the Results tab are from the real MIMIC-IV study, "
    "conducted under a PhysioNet Data Use Agreement, and are not reproducible from this repo. "
    "See the About page for the full data disclosure."
)

st.title("Heart Failure Risk Prediction — An Interpretable ML Case Study")
st.caption("MSc dissertation case study · MIMIC-IV v3.1 · not a clinical or production tool")

st.markdown(
    """
This project asks two research questions about predicting heart failure (HF) risk from a
patient's hospital admission history:

- **RQ1 — Does temporal modelling help?** Does a GRU (a recurrent model trained on the
  sequence of a patient's admissions) outperform non-temporal baseline models (Logistic
  Regression, MLP, SVM, XGBoost, Random Forest) at predicting HF risk?
- **RQ2 — Do medications add signal?** Do medication features (grouped by drug class) improve
  prediction beyond diagnosis (ICD) codes alone, measured via an ablation on the
  best-performing baseline model?

Both questions were tested across two observation windows (12 months and 18 months of
pre-diagnosis history) and against a third architecture family — graph-based models
(GraphSAGE, Node2Vec, Random Projection, and Neo4j's native HashGNN) — that represent patients
as nodes in a similarity or clinical-entity graph rather than as flat feature vectors.
"""
)

col1, col2, col3, col4 = st.columns(4)
with col1:
    st.page_link("pages/1_Live_Demo.py", label="Live Demo →", icon="🩺")
with col2:
    st.page_link("pages/2_Results.py", label="Results →", icon="📊")
with col3:
    st.page_link("pages/3_Methodology.py", label="Methodology →", icon="🔬")
with col4:
    st.page_link("pages/4_About.py", label="About & Data Disclosure →", icon="ℹ️")

st.divider()
st.subheader("Headline results (real study, both windows)")

col_a, col_b = st.columns(2)
with col_a:
    st.metric("XGBoost AUROC — 12m", "0.9545")
    st.metric("GRU AUROC — 12m", "0.8087", delta="-0.1458 vs XGBoost", delta_color="inverse")
with col_b:
    st.metric("XGBoost AUROC — 18m", "0.9524")
    st.metric("GRU AUROC — 18m", "0.8450", delta="-0.1074 vs XGBoost", delta_color="inverse")

st.markdown(
    """
**RQ1 answer: no — the GRU did not outperform the non-temporal baselines.** XGBoost was the
strongest single model on AUROC at both windows, and every non-temporal baseline (LR, MLP, SVM,
RF, XGBoost) beat the GRU by a wide margin. This is itself a genuine, useful finding: it
suggests the flat, aggregated feature representation captures more of the predictive signal
than the sequence-of-admissions structure the GRU is built to exploit, at least at this cohort
size. It's also the practical reason **XGBoost is the only model served live in the demo
below** — it's the best performer *and* the cheapest to run (millisecond CPU inference, no GPU).

**RQ2 answer: yes — medication features help.** Removing medication features from XGBoost's
input dropped AUROC from 0.9545 to 0.9420 (−0.0125) and AUPRC from 0.8536 to 0.8333 (−0.0203) at
12 months, confirming ICD codes alone are not sufficient.

Every other model's real, already-produced results (including the three graph-based
architectures) are shown as static figures on the Results page. See the Methodology page for
how a real data-leakage bug was found and fixed in this pipeline before these results were
produced.
"""
)
