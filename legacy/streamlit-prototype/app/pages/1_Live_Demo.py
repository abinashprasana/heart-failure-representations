import os
import sys

import pandas as pd
import streamlit as st

APP_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, APP_DIR)

from lib import model_loader, shap_utils
from lib.naming import feature_to_name
from lib.synthetic_patient import DRUG_GROUPS, ICD_ROOTS, LAB_NAMES, generate_patients

st.set_page_config(page_title="Live Demo — HF Risk Case Study", page_icon="🩺", layout="wide")

st.warning(
    "⚠️ **This model is trained on synthetic data for demonstration only** — it is not the "
    "dissertation's real trained model and no real patient data is used anywhere on this page."
)

st.title("🩺 Live Demo: XGBoost + SHAP on a synthetic patient")
st.markdown(
    """
This demo reproduces the *shape* of the dissertation's best-performing pipeline — XGBoost
trained on the same 13 drug-group / ICD-root / lab-panel feature schema, explained with the
same exact TreeSHAP technique used in the real study — but retrained on a synthetic patient
population so no real, DUA-restricted MIMIC-IV data is ever used here.
"""
)

window = st.radio("Observation window", ["12m", "18m"], horizontal=True)

if "patient" not in st.session_state:
    st.session_state.patient = generate_patients(n=1, random_state=0).iloc[0]

col_gen, col_seed = st.columns([1, 3])
with col_gen:
    if st.button("🎲 Generate random synthetic patient"):
        seed = int(pd.Timestamp.now().value % 1_000_000)
        st.session_state.patient = generate_patients(n=1, random_state=seed).iloc[0]

patient = st.session_state.patient.copy()

st.subheader("Adjust this synthetic patient")
c1, c2, c3 = st.columns(3)
with c1:
    patient["gender_binary"] = int(st.selectbox("Gender", ["Female", "Male"], index=int(patient["gender_binary"])) == "Male")
    patient["polypharmacy_count"] = st.slider("Polypharmacy (distinct drug count)", 0, 20, int(patient["polypharmacy_count"]))
with c2:
    for group in DRUG_GROUPS[:6]:
        patient[group] = st.slider(feature_to_name(group), 0, 6, int(patient[group]), key=f"drug_{group}")
with c3:
    for root in ICD_ROOTS[:4]:
        col = f"icd_{root.split('_', 1)[1]}"
        patient[col] = int(st.checkbox(feature_to_name(col), value=bool(patient[col]), key=f"icd_{col}"))
    for lab in LAB_NAMES[:2]:
        patient[f"{lab}_mean"] = st.number_input(
            feature_to_name(f"{lab}_mean"), value=float(patient[f"{lab}_mean"]), key=f"lab_{lab}"
        )

feature_cols = [c for c in patient.index if c != "hf_label"]
X = pd.DataFrame([patient[feature_cols]])

model = model_loader.load_model(window)
proba = float(model.predict_proba(X)[0, 1])

st.divider()
st.subheader("Prediction")
gauge_col, exp_col = st.columns([1, 2])
with gauge_col:
    st.metric("Predicted HF risk probability", f"{proba:.1%}")
    st.progress(min(max(proba, 0.0), 1.0))
    band = "Low" if proba < 0.33 else ("Moderate" if proba < 0.66 else "High")
    st.caption(f"Illustrative band (tercile split of this demo's synthetic score distribution): **{band}**")

with exp_col:
    shap_values, base_value = shap_utils.explain_single_patient(model, X)
    top = shap_utils.top_features(shap_values, feature_cols, k=8)
    st.markdown("**Top contributing features (SHAP, TreeExplainer — same technique as the real study's XGBoost interpretability):**")
    shap_df = pd.DataFrame(
        [{"Feature": feature_to_name(name), "SHAP contribution": val} for name, val in top]
    ).set_index("Feature")
    st.bar_chart(shap_df)

st.caption(
    "Risk bands here are computed from this demo's own synthetic score distribution and are "
    "not a clinical threshold — the real study used a fixed 0.5 decision threshold throughout, "
    "with no risk-banding convention of its own."
)
