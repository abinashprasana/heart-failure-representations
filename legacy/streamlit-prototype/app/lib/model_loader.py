# Loads the pickled demo XGBoost models (trained offline on synthetic data only - see
# scripts/generate_synthetic_dataset.py) plus their feature schema.

import json
import os
import pickle

MODELS_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "models")


def load_model(window: str):
    """window: '12m' or '18m'.

    Safe to unpickle: these files are produced only by scripts/generate_synthetic_dataset.py
    in this same repo and committed alongside the code, never accepted from a user or any
    external/untrusted source at runtime.
    """
    path = os.path.join(MODELS_DIR, f"xgboost_{window}.pkl")
    with open(path, "rb") as f:
        return pickle.load(f)


def load_feature_schema():
    path = os.path.join(MODELS_DIR, "feature_schema.json")
    with open(path) as f:
        return json.load(f)
