# Synthetic patient generator for the live demo.
#
# Produces data matching the SHAPE of the dissertation's real 195-column baseline feature
# table (assets/04_feature_engineering.py), but every value here is randomly sampled — no
# real MIMIC-IV patient ever contributed to this file or to any model trained on its output.
# Column names, drug groupings, and lab item names are hand-copied from the dissertation's
# own schema definitions (ATC_GROUP_RULES, LAB_ITEMS in 04_feature_engineering.py) so the
# demo's feature space matches the real study; the *values* are illustrative synthetic
# clinical patterns, not fitted to or derived from the real patient population in any way.

import numpy as np
import pandas as pd

RANDOM_STATE = 42

# 13 ATC-style drug groups used in the real study, hand-copied from ATC_GROUP_RULES keys
# in assets/04_feature_engineering.py (not imported - that file reads raw MIMIC tables).
DRUG_GROUPS = [
    "Diuretics", "Beta_Blockers", "ACE_Inhibitors_ARBs", "Anticoagulants", "Statins",
    "Antiplatelets", "Vasopressors_Inotropes", "Antiarrhythmics", "Analgesics_Opioids",
    "Antibiotics", "Insulin", "Steroids", "HF_Vasodilators",
]
# Drug groups that were elevated for HF patients in the real study's clinical picture
# (diuretics/beta-blockers/ACE-ARBs/vasodilators are guideline-directed HF therapy).
HF_ELEVATED_DRUG_GROUPS = {"Diuretics", "Beta_Blockers", "ACE_Inhibitors_ARBs", "HF_Vasodilators"}

# 19 lab items from LAB_ITEMS in assets/04_feature_engineering.py (itemid -> name values only;
# the real pipeline drops one to >30% missingness before final feature selection, but which one
# survives depends on the real cohort's own missingness and can't be recovered without rerunning
# that script on the real, restricted data - shipped here as the full superset for the demo).
LAB_NAMES = [
    "creatinine", "bun", "potassium", "sodium", "bicarbonate", "hemoglobin", "inr",
    "fibrinogen", "glucose_bg", "glucose_serum", "wbc", "platelets", "calcium", "bands",
    "chloride", "mch", "mcv", "rbc", "anion_gap",
]

# Illustrative, clinically-plausible-direction ICD roots (a small subset of the real study's
# larger retained set) with hand-picked prevalence by HF status - NOT fitted to real cohort
# statistics. These specific roots and rates exist only to give the demo's XGBoost model and
# SHAP explanations a sensible, non-random signal to pick up on.
ICD_PREV_HF = {
    "icd_428": 0.95, "icd_401": 0.55, "icd_427": 0.40, "icd_585": 0.30,
    "icd_272": 0.35, "icd_250": 0.30, "icd_414": 0.25, "icd_496": 0.15,
}
ICD_PREV_CONTROL = {
    "icd_428": 0.02, "icd_401": 0.35, "icd_427": 0.10, "icd_585": 0.08,
    "icd_272": 0.25, "icd_250": 0.18, "icd_414": 0.10, "icd_496": 0.08,
}
ICD_ROOTS = list(ICD_PREV_HF.keys())

# Illustrative lab mean/SD by HF status (clinical direction only - e.g. creatinine and BUN
# trend higher in HF due to cardiorenal overlap, sodium trends slightly lower). Not derived
# from or calibrated against real MIMIC-IV statistics.
LAB_PARAMS = {
    #                 (HF mean, HF sd, control mean, control sd)
    "creatinine":     (1.6, 0.7, 1.0, 0.4),
    "bun":            (28.0, 12.0, 16.0, 7.0),
    "potassium":      (4.3, 0.6, 4.1, 0.5),
    "sodium":         (137.0, 4.5, 139.0, 3.0),
    "bicarbonate":    (24.0, 4.0, 25.0, 3.0),
    "hemoglobin":     (10.8, 1.8, 12.5, 1.5),
    "inr":            (1.3, 0.4, 1.1, 0.2),
    "fibrinogen":     (380.0, 100.0, 320.0, 80.0),
    "glucose_bg":     (140.0, 45.0, 115.0, 30.0),
    "glucose_serum":  (135.0, 40.0, 110.0, 25.0),
    "wbc":            (9.5, 3.5, 8.0, 2.5),
    "platelets":      (220.0, 80.0, 250.0, 70.0),
    "calcium":        (8.6, 0.7, 9.0, 0.5),
    "bands":          (2.5, 3.0, 1.0, 1.5),
    "chloride":       (101.0, 5.0, 103.0, 4.0),
    "mch":            (29.5, 2.5, 30.5, 2.0),
    "mcv":            (90.0, 7.0, 89.0, 6.0),
    "rbc":            (3.7, 0.6, 4.3, 0.5),
    "anion_gap":      (13.5, 3.0, 12.0, 2.5),
}

FEATURE_COLUMNS = (
    ["hf_label", "gender_binary"]
    + DRUG_GROUPS
    + ["Other", "polypharmacy_count"]
    + [f"icd_{root.split('_', 1)[1]}" for root in ICD_ROOTS]
    + [f"{lab}_mean" for lab in LAB_NAMES]
    + [f"{lab}_last" for lab in LAB_NAMES]
    + [f"{lab}_tested" for lab in LAB_NAMES]
)


def _sample_labs(rng, hf_label, tested_prob=0.8):
    row = {}
    for lab in LAB_NAMES:
        hf_mean, hf_sd, ctrl_mean, ctrl_sd = LAB_PARAMS[lab]
        mean, sd = (hf_mean, hf_sd) if hf_label else (ctrl_mean, ctrl_sd)
        tested = rng.random() < tested_prob
        row[f"{lab}_tested"] = int(tested)
        if tested:
            mean_val = max(0.0, rng.normal(mean, sd))
            last_val = max(0.0, rng.normal(mean, sd))
        else:
            # Real pipeline median-imputes untested labs rather than zero-filling
            # (see build_lab_features in assets/04_feature_engineering.py) - approximate
            # that here with the label-conditional population mean instead of 0.
            mean_val = mean
            last_val = mean
        row[f"{lab}_mean"] = round(mean_val, 2)
        row[f"{lab}_last"] = round(last_val, 2)
    return row


def _sample_drugs(rng, hf_label):
    row = {}
    total = 0
    for group in DRUG_GROUPS:
        lam = 1.8 if (hf_label and group in HF_ELEVATED_DRUG_GROUPS) else 0.5
        count = rng.poisson(lam)
        row[group] = int(count)
        total += count
    other = rng.poisson(0.8)
    row["Other"] = int(other)
    total += other
    row["polypharmacy_count"] = int(total)
    return row


def _sample_icds(rng, hf_label):
    prevalence = ICD_PREV_HF if hf_label else ICD_PREV_CONTROL
    row = {}
    for root, p in prevalence.items():
        col = f"icd_{root.split('_', 1)[1]}"
        row[col] = int(rng.random() < p)
    return row


def generate_patients(n=1, random_state=None, hf_label=None):
    """Generate n synthetic patients as a DataFrame matching the demo's feature schema.

    hf_label: force a specific label (0 or 1) for every generated row, or None to sample
    ~25% HF prevalence (roughly matching the real study's matched-cohort ratio, approximate).
    """
    rng = np.random.default_rng(random_state if random_state is not None else RANDOM_STATE)
    rows = []
    for i in range(n):
        label = hf_label if hf_label is not None else int(rng.random() < 0.25)
        row = {"hf_label": label, "gender_binary": int(rng.random() < 0.5)}
        row.update(_sample_drugs(rng, label))
        row.update(_sample_icds(rng, label))
        row.update(_sample_labs(rng, label))
        rows.append(row)
    df = pd.DataFrame(rows)
    return df[FEATURE_COLUMNS]


def feature_columns_excluding_label():
    return [c for c in FEATURE_COLUMNS if c != "hf_label"]
