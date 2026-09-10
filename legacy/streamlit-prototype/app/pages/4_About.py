import streamlit as st

st.set_page_config(page_title="About — HF Risk Case Study", page_icon="ℹ️", layout="wide")

st.title("ℹ️ About & Data Disclosure")

st.header("What this is")
st.markdown(
    """
An educational portfolio case study built from an MSc dissertation on heart failure risk
prediction using MIMIC-IV v3.1. **This is not a clinical or production tool** — it does not
provide medical advice, has not been clinically validated, and should not be used to make any
real healthcare decision about any real person.
"""
)

st.header("Data disclosure — please read")
st.warning(
    """
**MIMIC-IV v3.1 is a credentialed dataset governed by a PhysioNet Data Use Agreement (DUA).**
Real and derived patient-level data from that study **cannot be redistributed publicly**, and
this repository/app contains none:

- The **Live Demo** page trains and runs an XGBoost model entirely on **synthetic, randomly
  generated data** built to match the shape of the real study's feature schema (drug groups,
  ICD-root categories, lab panels) — no value shown or used there came from a real patient.
- The **Results** page shows real, already-produced, **aggregate-only** outputs from the real
  study (metric tables, ROC/PR curves, confusion matrices, SHAP importance charts) — none of
  these are per-patient data, and none of it can be reproduced from this repo since the
  underlying restricted dataset is not included.
- No raw or derived MIMIC-IV file, and no real patient identifier of any kind, is present
  anywhere in this codebase.

Full methodology, including a genuine data-leakage bug that was found and fixed during the
original research, is described on the Methodology page.
"""
)

st.header("Tech stack")
st.markdown(
    """
- **Modelling**: scikit-learn, XGBoost, PyTorch (GRU / FT-Transformer, offline only, not part of
  this deployed app), SHAP
- **Graph methods** (offline only, real study): PyTorch Geometric (GraphSAGE), gensim
  (Node2Vec), Neo4j + Graph Data Science plugin (HashGNN)
- **This app**: Python, Streamlit, pandas, deployed on Streamlit Community Cloud
"""
)

st.header("Links")
st.markdown(
    """
- Source code: see this repository's README for the full project layout
- Full dissertation: link on request
"""
)
