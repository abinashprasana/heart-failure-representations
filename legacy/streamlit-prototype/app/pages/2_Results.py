import os

import pandas as pd
import streamlit as st

STATIC_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "..", "static_results")
STATIC_DIR = os.path.abspath(STATIC_DIR)

st.set_page_config(page_title="Results — HF Risk Case Study", page_icon="📊", layout="wide")

st.title("📊 Results: the real MIMIC-IV study")
st.info(
    "Everything on this page is a real, already-produced result from the dissertation, run "
    "against real MIMIC-IV data under a PhysioNet Data Use Agreement. This page reads only "
    "aggregate files (metric tables, ROC/PR curves, confusion matrices) — no patient-level "
    "data. None of it is reproducible from this repo (the underlying restricted data isn't "
    "included), and nothing here is retrained live."
)

window = st.radio("Observation window", ["12m", "18m"], horizontal=True)

st.header("Non-temporal baselines vs. GRU vs. FT-Transformer")
summary = pd.read_csv(os.path.join(STATIC_DIR, "baseline_gru_transformer", "all_models_summary.csv"))
st.dataframe(summary[summary["window"] == window].set_index("model"), width='stretch')
st.image(os.path.join(STATIC_DIR, "baseline_gru_transformer", f"all_models_roc_pr_{window}.png"))
st.image(os.path.join(STATIC_DIR, "baseline_gru_transformer", f"all_models_confusion_matrices_{window}.png"))

st.subheader("RQ2 — medication ablation (XGBoost, GRU)")
ablation = pd.read_csv(os.path.join(STATIC_DIR, "baseline_gru_transformer", f"medication_ablation_{window}.csv"))
st.dataframe(ablation.set_index(["model", "medication"]), width='stretch')

st.subheader("Feature importance (SHAP)")
c1, c2 = st.columns(2)
with c1:
    st.image(os.path.join(STATIC_DIR, "baseline_gru_transformer", f"xgboost_shap_top15_{window}.png"))
with c2:
    st.image(os.path.join(STATIC_DIR, "baseline_gru_transformer", f"gru_shap_top15_{window}.png"))

st.divider()
st.header("Graph-based methods (KNN-graph GraphSAGE / Node2Vec / Random Projection)")
graph_summary = pd.read_csv(os.path.join(STATIC_DIR, "graph_based_models", "all_graph_models_summary.csv"))
st.dataframe(graph_summary[graph_summary["window"] == window].set_index("model"), width='stretch')
st.image(os.path.join(STATIC_DIR, "graph_based_models", f"all_graph_methods_roc_pr_{window}.png"))
st.caption(
    "These models are built on a K-nearest-neighbour patient-similarity graph derived from "
    "the same 195 baseline features (k=3; euclidean at 12m, cosine at 18m) — not the "
    "heterogeneous Neo4j clinical graph used below."
)

st.divider()
st.header("Neo4j native graph data science — HashGNN")
hashgnn = pd.read_csv(os.path.join(STATIC_DIR, "native_gds_methods", "native_gds_hashgnn_results.csv"))
st.dataframe(hashgnn[hashgnn["window"] == window].set_index("model"), width='stretch')
st.image(os.path.join(STATIC_DIR, "native_gds_methods", "native_gds_hashgnn_roc_pr.png"))
st.caption(
    "HashGNN runs on the real heterogeneous clinical graph (Patient/Admission/Condition/Drug "
    "nodes) via Neo4j's Graph Data Science plugin — the only architecture family here that "
    "needs a live graph database, which is why it's presented as a static result rather than "
    "part of the live demo."
)
