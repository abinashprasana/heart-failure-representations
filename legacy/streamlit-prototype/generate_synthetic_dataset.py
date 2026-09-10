# Retired: this generated data for the Streamlit prototype in ./app, superseded by
# scripts/export_for_web.py at the repo root, which builds the data the live Next.js site
# reads. Kept here only alongside the prototype it belongs to. Run once, locally, before
# deploying: generates synthetic patients and fits the two demo XGBoost models (12m/18m
# windows) on them, then pickles the models + feature schema into app/models/. Nothing in
# this script or its output touches real MIMIC-IV data.

import json
import os
import pickle
import sys

import numpy as np
from imblearn.over_sampling import SMOTE
from xgboost import XGBClassifier

APP_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "app")
sys.path.insert(0, APP_DIR)

from lib.synthetic_patient import generate_patients, feature_columns_excluding_label  # noqa: E402

MODELS_DIR = os.path.join(APP_DIR, "models")
os.makedirs(MODELS_DIR, exist_ok=True)

N_PATIENTS = 5000
RANDOM_STATE = 42


def fit_one_window(window: str, seed_offset: int):
    df = generate_patients(n=N_PATIENTS, random_state=RANDOM_STATE + seed_offset)
    feature_cols = feature_columns_excluding_label()
    X, y = df[feature_cols], df["hf_label"]

    X_res, y_res = SMOTE(random_state=RANDOM_STATE).fit_resample(X, y)

    # Same hyperparameter shape as the real study's XGBoost config (assets/07 notebook):
    # subsample/colsample_bytree 0.8, no scale_pos_weight since SMOTE already rebalances.
    model = XGBClassifier(
        n_estimators=300,
        max_depth=4,
        learning_rate=0.05,
        subsample=0.8,
        colsample_bytree=0.8,
        eval_metric="logloss",
        random_state=RANDOM_STATE,
    )
    model.fit(X_res, y_res)

    with open(os.path.join(MODELS_DIR, f"xgboost_{window}.pkl"), "wb") as f:
        pickle.dump(model, f)

    return feature_cols


if __name__ == "__main__":
    cols_12m = fit_one_window("12m", seed_offset=0)
    cols_18m = fit_one_window("18m", seed_offset=1000)
    assert cols_12m == cols_18m, "12m/18m synthetic schemas diverged unexpectedly"

    with open(os.path.join(MODELS_DIR, "feature_schema.json"), "w") as f:
        json.dump({"feature_columns": cols_12m}, f, indent=2)

    print(f"Wrote xgboost_12m.pkl, xgboost_18m.pkl, feature_schema.json to {MODELS_DIR}")
