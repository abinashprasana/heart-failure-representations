# Build step for the static site. Run once locally; the deployed site is pure static files.
#
# Produces everything site/public/data/ needs:
#   - the real 195-feature schema (read from the study's own attention export, so the demo's
#     feature space is identical to the real model's)
#   - two XGBoost models trained on SYNTHETIC patients, serialised to a compact JSON the
#     browser can evaluate directly (no Python at request time)
#   - a library of synthetic patients with exact TreeSHAP values precomputed
#   - the study's real aggregate metric tables, converted from CSV to JSON
#
# No real MIMIC-IV data is read, written, or embedded anywhere in this script's output.

import json
import os

import numpy as np
import pandas as pd
from imblearn.over_sampling import SMOTE
from xgboost import XGBClassifier
import shap
from sklearn.metrics import roc_auc_score

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATIC = os.path.join(ROOT, "static_results")
OUT = os.path.join(ROOT, "site", "public", "data")
os.makedirs(OUT, exist_ok=True)

SEED = 42
N_TRAIN = 6000          # synthetic patients used to fit each demo model
N_LIBRARY = 400         # synthetic patients shipped to the browser with precomputed SHAP
N_SHAP_TOP = 20         # contributions stored per library patient
# How far heart failure patients sit from controls, as a share of the hand-picked gaps below.
# At 1.0 the 195 independent signals add up to perfect separation and every prediction is
# 0% or 100%. This value lets the classes overlap, so editing an input moves the prediction.
EFFECT = 0.45

# Labs the real pipeline kept mean/last for; the other four survive only as a tested flag,
# having failed the >30% missingness filter (fibrinogen, glucose_bg, calcium, bands).
LAB_STATS = {
    #                 (HF mean, HF sd, control mean, control sd)
    "creatinine":    (1.60, 0.70, 1.00, 0.40),
    "bun":           (28.0, 12.0, 16.0, 7.00),
    "potassium":     (4.30, 0.60, 4.10, 0.50),
    "sodium":        (137.0, 4.50, 139.0, 3.00),
    "bicarbonate":   (24.0, 4.00, 25.0, 3.00),
    "hemoglobin":    (10.8, 1.80, 12.5, 1.50),
    "inr":           (1.30, 0.40, 1.10, 0.20),
    "glucose_serum": (135.0, 40.0, 110.0, 25.0),
    "wbc":           (9.50, 3.50, 8.00, 2.50),
    "platelets":     (220.0, 80.0, 250.0, 70.0),
    "chloride":      (101.0, 5.00, 103.0, 4.00),
    "mch":           (29.5, 2.50, 30.5, 2.00),
    "mcv":           (90.0, 7.00, 89.0, 6.00),
    "rbc":           (3.70, 0.60, 4.30, 0.50),
    "anion_gap":     (13.5, 3.00, 12.0, 2.50),
}

# Drug groups guideline-directed for heart failure, elevated for HF cases in the synthetic draw.
HF_ELEVATED_DRUGS = {"Diuretics", "Beta_Blockers", "ACE_Inhibitors_ARBs", "HF_Vasodilators"}

# Diagnosis roots clinically associated with heart failure, elevated for HF cases where the
# real schema actually contains them. icd_428/I50 is deliberately absent from the real schema
# after the leakage fix, so it cannot appear here either.
HF_ELEVATED_ICD = {
    "icd_427", "icd_425", "icd_410", "icd_414", "icd_401", "icd_402", "icd_403",
    "icd_585", "icd_584", "icd_276", "icd_250", "icd_272", "icd_496", "icd_285",
    "icd_518", "icd_440", "icd_412", "icd_429",
}


def load_real_schema():
    """The exact 195 feature names from the real study, in a stable order."""
    path = os.path.join(STATIC, "baseline_gru_transformer", "fttransformer_attention_importance_12m.csv")
    names = pd.read_csv(path)["feature_name"].tolist()
    assert len(names) == 195, f"expected 195 real features, found {len(names)}"
    assert not any(n.startswith("icd_428") for n in names), "icd_428 present: pre-leakage-fix data"
    return names


def split_schema(names):
    icd = [n for n in names if n.startswith("icd_")]
    mean = [n for n in names if n.endswith("_mean")]
    last = [n for n in names if n.endswith("_last")]
    tested = [n for n in names if n.endswith("_tested")]
    known = set(icd) | set(mean) | set(last) | set(tested)
    meds = [n for n in names if n not in known and n not in ("gender_binary", "polypharmacy_count")]
    return {"icd": icd, "mean": mean, "last": last, "tested": tested, "meds": meds}


def icd_prevalence(icd_names, rng):
    """Label-conditional prevalence per diagnosis root. Illustrative, not fitted to real data."""
    hf, ctrl = {}, {}
    for name in icd_names:
        if name in HF_ELEVATED_ICD:
            base = rng.uniform(0.22, 0.55)
            hf[name] = min(0.92, base * rng.uniform(1.8, 2.8))
            ctrl[name] = base * rng.uniform(0.45, 0.8)
        else:
            base = rng.uniform(0.03, 0.30)
            hf[name] = min(0.9, base * rng.uniform(1.0, 1.35))
            ctrl[name] = base
        hf[name] = ctrl[name] + EFFECT * (hf[name] - ctrl[name])
    return hf, ctrl


def generate(n, names, parts, hf_prev, ctrl_prev, seed):
    """Generate n synthetic patients on the real feature schema. Every value is sampled."""
    rng = np.random.default_rng(seed)
    labels = (rng.random(n) < 0.27).astype(int)          # ~27% HF, the real matched-cohort rate
    cols = {"gender_binary": (rng.random(n) < 0.5).astype(int)}

    for name in parts["icd"]:
        p = np.where(labels == 1, hf_prev[name], ctrl_prev[name])
        cols[name] = (rng.random(n) < p).astype(int)

    total = np.zeros(n)
    for group in parts["meds"]:
        gap = 1.35 if group in HF_ELEVATED_DRUGS else 0.15
        lam = np.where(labels == 1, 0.55 + EFFECT * gap, 0.55)
        counts = rng.poisson(lam)
        cols[group] = counts
        total = total + counts
    cols["polypharmacy_count"] = (total + rng.poisson(1.5, n)).astype(int)

    for name in parts["tested"]:
        lab = name[: -len("_tested")]
        p = 0.85 if lab in LAB_STATS else 0.55   # the four dropped labs were measured less often
        cols[name] = (rng.random(n) < p).astype(int)

    for name in parts["mean"]:
        lab = name[: -len("_mean")]
        hf_m, hf_s, c_m, c_s = LAB_STATS[lab]
        mu = np.where(labels == 1, c_m + EFFECT * (hf_m - c_m), c_m)
        sd = np.where(labels == 1, c_s + EFFECT * (hf_s - c_s), c_s)
        drawn = np.clip(rng.normal(mu, sd), 0, None)
        latest = np.clip(rng.normal(mu, sd), 0, None)
        tested = cols[f"{lab}_tested"].astype(bool)
        # Untested labs get the column median, as in the real pipeline. The fill must not depend
        # on the label: a class-specific value would hand the model the answer.
        cols[name] = np.where(tested, drawn, np.median(drawn[tested])).round(2)
        cols[f"{lab}_last"] = np.where(tested, latest, np.median(latest[tested])).round(2)

    frame = pd.DataFrame(cols)[names]
    return frame, labels


def fit(X, y):
    Xr, yr = SMOTE(random_state=SEED).fit_resample(X, y)
    model = XGBClassifier(
        n_estimators=220, max_depth=4, learning_rate=0.06,
        subsample=0.8, colsample_bytree=0.8,
        eval_metric="logloss", random_state=SEED,
    )
    model.fit(Xr, yr)
    return model


def serialise_trees(model, names):
    """Flatten the booster into a compact JSON the browser can walk directly."""
    df = model.get_booster().trees_to_dataframe()
    index = {n: i for i, n in enumerate(names)}
    trees = []
    for _, group in df.groupby("Tree", sort=True):
        nodes, order = {}, {}
        for i, (_, row) in enumerate(group.iterrows()):
            order[row["ID"]] = i
        for _, row in group.iterrows():
            if row["Feature"] == "Leaf":
                nodes[order[row["ID"]]] = {"v": round(float(row["Gain"]), 6)}
            else:
                nodes[order[row["ID"]]] = {
                    "f": index[row["Feature"]],
                    "t": round(float(row["Split"]), 6),
                    "y": order[row["Yes"]],
                    "n": order[row["No"]],
                    "m": order[row["Missing"]],
                }
        trees.append([nodes[i] for i in range(len(nodes))])

    config = json.loads(model.get_booster().save_config())
    # XGBoost 3.x reports this as a bracketed vector string, e.g. '[5E-1]'
    base = float(config["learner"]["learner_model_param"]["base_score"].strip("[]"))
    return {"base_score": base, "trees": trees}


def js_predict(bundle, row):
    """Mirror of the browser implementation, used here only to verify it matches XGBoost."""
    margin = np.log(bundle["base_score"] / (1 - bundle["base_score"]))
    for tree in bundle["trees"]:
        node = tree[0]
        while "v" not in node:
            value = row[node["f"]]
            node = tree[node["y"]] if value < node["t"] else tree[node["n"]]
        margin += node["v"]
    return 1 / (1 + np.exp(-margin))


def build_window(window, names, parts, hf_prev, ctrl_prev, offset):
    X, y = generate(N_TRAIN, names, parts, hf_prev, ctrl_prev, SEED + offset)
    model = fit(X, y)
    bundle = serialise_trees(model, names)

    # verify the browser-side algorithm reproduces XGBoost exactly before shipping it
    probe, _ = generate(200, names, parts, hf_prev, ctrl_prev, SEED + offset + 7)
    expected = model.predict_proba(probe)[:, 1]
    actual = np.array([js_predict(bundle, probe.iloc[i].to_numpy()) for i in range(len(probe))])
    gap = float(np.abs(expected - actual).max())
    assert gap < 1e-5, f"{window}: browser prediction diverges from XGBoost by {gap}"
    print(f"  {window}: browser/XGBoost agreement verified, max gap {gap:.2e}")

    lib_X, lib_y = generate(N_LIBRARY, names, parts, hf_prev, ctrl_prev, SEED + offset + 99)
    proba = model.predict_proba(lib_X)[:, 1]
    print(f"  {window}: library AUROC {roc_auc_score(lib_y, proba):.4f}, "
          f"{np.mean((proba > 0.1) & (proba < 0.9)):.0%} of predictions between 10% and 90%")
    values = shap.TreeExplainer(model).shap_values(lib_X)
    base_value = float(np.ravel(shap.TreeExplainer(model).expected_value)[0])

    patients = []
    for i in range(N_LIBRARY):
        contrib = values[i]
        top = np.argsort(-np.abs(contrib))[:N_SHAP_TOP]
        patients.append({
            "label": int(lib_y[i]),
            "p": round(float(proba[i]), 5),
            "x": [round(float(v), 3) for v in lib_X.iloc[i].to_numpy()],
            "shap": [[int(j), round(float(contrib[j]), 4)] for j in top],
        })

    with open(os.path.join(OUT, f"model_{window}.json"), "w") as f:
        json.dump(bundle, f, separators=(",", ":"))
    with open(os.path.join(OUT, f"patients_{window}.json"), "w") as f:
        json.dump({"base_value": round(base_value, 5), "patients": patients}, f, separators=(",", ":"))
    print(f"  {window}: {len(bundle['trees'])} trees, {N_LIBRARY} patients exported")


def export_metrics():
    """The study's real aggregate result tables, CSV to JSON. No patient-level data."""
    sources = {
        "all_models": ("baseline_gru_transformer", "all_models_summary.csv"),
        "graph_models": ("graph_based_models", "all_graph_models_summary.csv"),
        "hashgnn": ("native_gds_methods", "native_gds_hashgnn_results.csv"),
        "ablation_12m": ("baseline_gru_transformer", "medication_ablation_12m.csv"),
        "ablation_18m": ("baseline_gru_transformer", "medication_ablation_18m.csv"),
        "attention_12m": ("baseline_gru_transformer", "fttransformer_attention_importance_12m.csv"),
        "attention_18m": ("baseline_gru_transformer", "fttransformer_attention_importance_18m.csv"),
    }
    out = {}
    for key, (folder, fname) in sources.items():
        frame = pd.read_csv(os.path.join(STATIC, folder, fname))
        if key.startswith("attention"):
            frame = frame.nlargest(20, "mean_importance")
        out[key] = frame.to_dict(orient="records")
    with open(os.path.join(OUT, "results.json"), "w") as f:
        json.dump(out, f, separators=(",", ":"))
    print(f"  results.json: {', '.join(f'{k} ({len(v)})' for k, v in out.items())}")


if __name__ == "__main__":
    names = load_real_schema()
    parts = split_schema(names)
    print(f"real schema: {len(parts['icd'])} diagnosis, {len(parts['mean'])} mean, "
          f"{len(parts['last'])} last, {len(parts['tested'])} tested, {len(parts['meds'])} medication")

    hf_prev, ctrl_prev = icd_prevalence(parts["icd"], np.random.default_rng(SEED))

    with open(os.path.join(OUT, "schema.json"), "w") as f:
        json.dump({"features": names, "groups": parts}, f, separators=(",", ":"))

    build_window("12m", names, parts, hf_prev, ctrl_prev, 0)
    build_window("18m", names, parts, hf_prev, ctrl_prev, 1000)
    export_metrics()
    print(f"\ndone -> {OUT}")
