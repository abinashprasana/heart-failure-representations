# Post-submission check, not part of the dissertation: how much of the full-cohort AUROC comes
# from separating patients who have a record in the window from patients who do not?
#
# Every heart failure case has at least two admissions in the window; controls need only one
# admission at any time. This script retrains XGBoost exactly as notebook 07 does, then scores
# the same predictions on (a) the full test split and (b) only the patients the GRU is tested on.
#
# Needs the credentialed feature files written by 04_feature_engineering.py, which are not in
# this repository. Prints aggregates only and writes nothing.
#
#   python scripts/check_population.py <path to outputs/feature_engineering> 12m

import sys

import numpy as np
import pandas as pd
from imblearn.over_sampling import SMOTE
from sklearn.metrics import average_precision_score, roc_auc_score
from xgboost import XGBClassifier

SEED = 42
GRID = [(0.05, 4, 300), (0.1, 4, 200), (0.05, 6, 300), (0.1, 6, 200)]   # notebook 07

folder, window = sys.argv[1:3]
split = {s: pd.read_csv(f"{folder}/baseline_features_{s}_{window}.csv") for s in ("train", "val", "test")}
features = [c for c in split["test"].columns if c not in ("subject_id", "hf_label")]
codes = [c for c in features if c.startswith("icd_")]


def has_history(frame):
    return (frame[codes].sum(axis=1) + frame["polypharmacy_count"]) > 0


cohort = pd.concat(split.values())
for label, name in ((0, "controls"), (1, "cases")):
    empty = ~has_history(cohort[cohort["hf_label"] == label])
    print(f"{window} {name} with no diagnosis or drug in the window: {empty.mean():.1%}")

test = split["test"]
y = test["hf_label"].to_numpy()
print(f"{window} AUROC of the rule 'has any diagnosis or drug': {roc_auc_score(y, has_history(test)):.4f}")

X, t = SMOTE(random_state=SEED, k_neighbors=5).fit_resample(split["train"][features], split["train"]["hf_label"])
best, model = -1, None
for rate, depth, trees in GRID:
    candidate = XGBClassifier(learning_rate=rate, max_depth=depth, n_estimators=trees, subsample=0.8,
                              colsample_bytree=0.8, eval_metric="logloss", random_state=SEED).fit(X, t)
    score = roc_auc_score(split["val"]["hf_label"], candidate.predict_proba(split["val"][features])[:, 1])
    if score > best:
        best, model = score, candidate
p = model.predict_proba(test[features])[:, 1]

sequence_ids = pd.read_csv(f"{folder}/gru_sequence_data_test_{window}.csv", usecols=["subject_id"])["subject_id"]
subset = test["subject_id"].isin(set(sequence_ids)).to_numpy()
rng = np.random.default_rng(SEED)
for name, mask in (("full test split", np.ones(len(y), bool)), ("GRU test patients", subset)):
    a, b = y[mask], p[mask]
    draws = [rng.integers(0, len(a), len(a)) for _ in range(1000)]
    low, high = np.percentile([roc_auc_score(a[d], b[d]) for d in draws], [2.5, 97.5])
    print(f"{window} XGBoost on {name}: n={len(a)}, HF {a.mean():.1%}, AUROC {roc_auc_score(a, b):.4f} "
          f"(95% CI {low:.3f} to {high:.3f}), AUPRC {average_precision_score(a, b):.4f}")
