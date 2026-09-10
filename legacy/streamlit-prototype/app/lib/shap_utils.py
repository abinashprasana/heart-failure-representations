# Thin, reusable wrapper around shap.TreeExplainer, factored out of the pattern used inline
# in the dissertation's assets/07_baseline_gru_transformer.ipynb (Part 3, Cross-Architecture
# SHAP Comparison section), which called shap.TreeExplainer(xgb_model).shap_values(X_test)
# directly on notebook-local variables. Here it's a plain (model, X, feature_names) function
# so it can be called per-request in the Streamlit demo.

import numpy as np
import pandas as pd
import shap


def explain_single_patient(model, patient_row: pd.DataFrame):
    """Return (shap_values, base_value) for one patient row (1-row DataFrame).

    Uses exact TreeSHAP, identical technique to the dissertation's XGBoost interpretability
    (the GRU/FT-Transformer GradientSHAP path from the notebook doesn't apply here since only
    XGBoost is served live in this demo).
    """
    explainer = shap.TreeExplainer(model)
    shap_values = explainer.shap_values(patient_row)
    base_value = explainer.expected_value
    if isinstance(base_value, (list, np.ndarray)):
        base_value = base_value[0] if len(np.shape(base_value)) else float(base_value)
    if isinstance(shap_values, list):
        shap_values = shap_values[0]
    return np.asarray(shap_values)[0], float(base_value)


def top_features(shap_values, feature_names, k=8):
    """Return the k features with the largest |SHAP value|, sorted descending by magnitude."""
    order = np.argsort(-np.abs(shap_values))[:k]
    return [(feature_names[i], float(shap_values[i])) for i in order]
