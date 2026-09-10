# Purpose: check whether the sequence-eligible patients (the ones with >=2 admissions, who
#          the GRU can actually train on) look statistically like the full cohort. If they
#          do, every model could train on that same subset; if they do not, restricting the
#          baselines to it would quietly bias them

import os
import sys
import warnings
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
warnings.filterwarnings("ignore")

import pandas as pd
from scipy.stats import chi2_contingency, mannwhitneyu

FEATURES_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "outputs", "feature_engineering")
OUT_DIR      = os.path.join(os.path.dirname(os.path.abspath(__file__)), "outputs", "population_check")
os.makedirs(OUT_DIR, exist_ok=True)

ALPHA = 0.05  # standard significance threshold; chi2/Mann-Whitney choice follows Stuart (2010)
              # Statistical Science 25(1) pp.1-21, DOI: 10.1214/09-STS313, same as the matching step


def run_check(window_label):
    print(f"\n--- {window_label} window ---")
    bl = pd.concat([
        pd.read_csv(os.path.join(FEATURES_DIR, f"baseline_features_{split}_{window_label}.csv"))
        for split in ("train", "val", "test")
    ], ignore_index=True)
    print(f"  baseline cohort total: {len(bl):,} patients")

    gru_ids = pd.concat([
        pd.read_csv(os.path.join(FEATURES_DIR, f"gru_sequence_data_{split}_{window_label}.csv"), usecols=["subject_id"])
        for split in ("train", "val", "test")
    ])["subject_id"].unique()
    print(f"  sequence-eligible patients: {len(gru_ids):,}")

    seq_mask = bl["subject_id"].isin(gru_ids)
    seq_eligible, baseline_only = bl[seq_mask], bl[~seq_mask]
    print(f"  seq-eligible: {len(seq_eligible):,} | baseline-only: {len(baseline_only):,}")

    ct_hf = pd.crosstab(
        ["seq_eligible"] * len(seq_eligible) + ["baseline_only"] * len(baseline_only),
        pd.concat([seq_eligible["hf_label"], baseline_only["hf_label"]], ignore_index=True))
    chi2_hf, p_hf, _, _ = chi2_contingency(ct_hf)

    ct_gender = pd.crosstab(
        ["seq_eligible"] * len(seq_eligible) + ["baseline_only"] * len(baseline_only),
        pd.concat([seq_eligible["gender_binary"], baseline_only["gender_binary"]], ignore_index=True))
    chi2_gender, p_gender, _, _ = chi2_contingency(ct_gender)

    stat_poly, p_poly = mannwhitneyu(seq_eligible["polypharmacy_count"], baseline_only["polypharmacy_count"],
                                      alternative="two-sided")

    print(f"  chi2 HF label:  chi2={chi2_hf:.3f}, p={p_hf:.4f}  "
          f"(seq-eligible {seq_eligible['hf_label'].mean()*100:.1f}% HF vs "
          f"baseline-only {baseline_only['hf_label'].mean()*100:.1f}%)")
    print(f"  chi2 gender:    chi2={chi2_gender:.3f}, p={p_gender:.4f}")
    print(f"  Mann-Whitney polypharmacy: U={stat_poly:.1f}, p={p_poly:.4f}")

    both_balanced = (p_hf >= ALPHA) and (p_gender >= ALPHA)
    if both_balanced:
        decision = "B"
        print("  -> both checks balanced: Option B, every model could train on the sequence-eligible subset")
    else:
        decision = "A"
        failed = [n for n, p in [("HF label", p_hf), ("gender", p_gender)] if p < ALPHA]
        print(f"  -> {', '.join(failed)} significantly imbalanced: Option A, baselines train on the full "
              "cohort, GRU trains on the sequence-eligible subset only")

    results = pd.DataFrame([
        {"test": "chi2_hf_label", "statistic": round(chi2_hf, 4), "p_value": round(p_hf, 4),
         "significant": p_hf < ALPHA, "seq_eligible_rate": round(seq_eligible["hf_label"].mean(), 4),
         "baseline_only_rate": round(baseline_only["hf_label"].mean(), 4)},
        {"test": "chi2_gender", "statistic": round(chi2_gender, 4), "p_value": round(p_gender, 4),
         "significant": p_gender < ALPHA, "seq_eligible_rate": round(seq_eligible["gender_binary"].mean(), 4),
         "baseline_only_rate": round(baseline_only["gender_binary"].mean(), 4)},
        {"test": "mannwhitney_polypharmacy", "statistic": round(stat_poly, 1), "p_value": round(p_poly, 4),
         "significant": p_poly < ALPHA, "seq_eligible_rate": round(seq_eligible["polypharmacy_count"].median(), 2),
         "baseline_only_rate": round(baseline_only["polypharmacy_count"].median(), 2)},
    ])
    results["decision"] = decision
    results.to_csv(os.path.join(OUT_DIR, f"population_comparison_{window_label}.csv"), index=False)
    return decision


print("=" * 70)
print("STAGE 5: SEQUENCE-ELIGIBLE VS BASELINE-ONLY POPULATION CHECK")
print("=" * 70)

decision_12m = run_check("12m")
decision_18m = run_check("18m")

print("\n" + "=" * 70)
print(f"Stage 5 done. Decision: {decision_12m} (12m), {decision_18m} (18m). Outputs in {OUT_DIR}")
print("=" * 70)
