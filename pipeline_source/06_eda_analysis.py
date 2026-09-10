# Purpose: explore the matched cohort this pipeline just built: which comorbidities and
#          medications actually separate HF cases from controls, how lab values differ, and
#          what the age/gender matching ended up looking like. Everything here is computed
#          fresh from this run's own cohort and feature outputs, not read from a report.

import os
import sys
import warnings
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
warnings.filterwarnings("ignore")

import pandas as pd
import numpy as np
from scipy.stats import chi2_contingency
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

BASE_DIR   = os.path.dirname(os.path.abspath(__file__))
MIMIC_DIR  = os.path.join(BASE_DIR, "mimic-iv-3.1", "hosp")
COHORT_DIR   = os.path.join(os.path.dirname(os.path.abspath(__file__)), "outputs", "cohort_construction")
FEATURES_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "outputs", "feature_engineering")
OUT_DIR      = os.path.join(os.path.dirname(os.path.abspath(__file__)), "outputs", "eda_analysis")
os.makedirs(OUT_DIR, exist_ok=True)

HF_COLOR, CTRL_COLOR = "#C44D58", "#2C6FAC"

print("=" * 70)
print("STAGE 6: EXPLORATORY DATA ANALYSIS")
print("=" * 70)

cohort = pd.read_csv(os.path.join(COHORT_DIR, "cohort_12m.csv"),
                      parse_dates=["index_date", "window_start", "window_end"])
print(f"\nUsing the 12-month matched cohort: {len(cohort):,} patients "
      f"({(cohort.hf_label==1).sum():,} HF, {(cohort.hf_label==0).sum():,} controls)")


# ---- comorbidity profiling: which ICD roots separate HF from controls? ----
print("\nComorbidity profiling (any diagnosis on record, HF vs control)...")
diagnoses = pd.read_csv(os.path.join(MIMIC_DIR, "diagnoses_icd.csv.gz"),
                         usecols=["subject_id", "icd_code"], dtype={"icd_code": str})
diagnoses = diagnoses[diagnoses.subject_id.isin(set(cohort.subject_id))].copy()
diagnoses["icd_root"] = diagnoses["icd_code"].str[:3]
diagnoses = diagnoses.merge(cohort[["subject_id", "hf_label"]], on="subject_id")

n_hf, n_ctrl = (cohort.hf_label == 1).sum(), (cohort.hf_label == 0).sum()
hf_ids, ctrl_ids = set(cohort.loc[cohort.hf_label == 1, "subject_id"]), set(cohort.loc[cohort.hf_label == 0, "subject_id"])

rows = []
for root, grp in diagnoses.groupby("icd_root"):
    hf_with = grp.loc[grp.hf_label == 1, "subject_id"].nunique()
    ctrl_with = grp.loc[grp.hf_label == 0, "subject_id"].nunique()
    if hf_with + ctrl_with < 10:
        continue
    table = [[hf_with, n_hf - hf_with], [ctrl_with, n_ctrl - ctrl_with]]
    try:
        chi2, p, _, _ = chi2_contingency(table)
    except ValueError:
        continue
    # +0.5 continuity correction so a zero cell does not blow the odds ratio up to infinity
    odds_ratio = ((hf_with + 0.5) * (n_ctrl - ctrl_with + 0.5)) / ((n_hf - hf_with + 0.5) * (ctrl_with + 0.5))
    rows.append({"icd_root": root, "hf_prevalence_pct": 100 * hf_with / n_hf,
                 "control_prevalence_pct": 100 * ctrl_with / n_ctrl, "odds_ratio": odds_ratio,
                 "p_value": p, "significant": p < 0.05})

comorbidity = pd.DataFrame(rows).sort_values("hf_prevalence_pct", ascending=False)
comorbidity.to_csv(os.path.join(OUT_DIR, "comorbidity_profile.csv"), index=False)
n_sig = comorbidity["significant"].sum()
print(f"  {len(comorbidity)} ICD roots tested (>=10 combined patients), {n_sig} significant at p<0.05")

top15 = comorbidity[comorbidity.significant].head(15)
fig, ax = plt.subplots(figsize=(9, 6))
y = range(len(top15))
ax.barh(y, top15["hf_prevalence_pct"], color=HF_COLOR, height=0.4, align="edge", label="HF")
ax.barh([i - 0.4 for i in y], top15["control_prevalence_pct"], color=CTRL_COLOR, height=0.4,
        align="edge", label="Control")
ax.set_yticks([i - 0.2 for i in y])
ax.set_yticklabels(top15["icd_root"])
ax.set_xlabel("Prevalence (%)")
ax.set_title("Top 15 Comorbidities by HF Prevalence (this cohort)")
ax.invert_yaxis()
ax.legend()
plt.tight_layout()
fig.savefig(os.path.join(OUT_DIR, "comorbidity_prevalence.png"), dpi=150, bbox_inches="tight")
plt.close(fig)
print("  saved comorbidity_prevalence.png")


# ---- lab value shift: reuses this run's own baseline feature matrix ----
print("\nLab value comparison, HF vs control (from this run's own feature matrix)...")
baseline = pd.concat([
    pd.read_csv(os.path.join(FEATURES_DIR, f"baseline_features_{s}_12m.csv"))
    for s in ("train", "val", "test")
], ignore_index=True)
mean_cols = [c for c in baseline.columns if c.endswith("_mean")]
lab_rows = []
for col in mean_cols:
    hf_mean = baseline.loc[baseline.hf_label == 1, col].mean()
    ctrl_mean = baseline.loc[baseline.hf_label == 0, col].mean()
    pct_diff = 100 * (hf_mean - ctrl_mean) / ctrl_mean if ctrl_mean else 0
    lab_rows.append({"lab": col.replace("_mean", ""), "hf_mean": hf_mean, "control_mean": ctrl_mean,
                     "pct_diff": pct_diff})
lab_df = pd.DataFrame(lab_rows).sort_values("pct_diff")
lab_df.to_csv(os.path.join(OUT_DIR, "lab_hf_vs_control.csv"), index=False)

fig, ax = plt.subplots(figsize=(9, 6))
colors = [HF_COLOR if v > 0 else CTRL_COLOR for v in lab_df["pct_diff"]]
ax.barh(lab_df["lab"], lab_df["pct_diff"], color=colors)
ax.axvline(0, color="grey", lw=1)
ax.set_xlabel("HF mean vs control mean (% difference)")
ax.set_title("Lab Value Shift: HF vs Control (this cohort)")
plt.tight_layout()
fig.savefig(os.path.join(OUT_DIR, "lab_hf_vs_control.png"), dpi=150, bbox_inches="tight")
plt.close(fig)
print(f"  saved lab_hf_vs_control.png ({len(lab_df)} labs)")


# ---- lab correlation matrix: how do the labs relate to each other in HF patients? ----
# HF patients only, matching this pipeline's own earlier exploratory pass; reuses the same
# _mean columns and baseline matrix already loaded above, not a fresh read of raw labevents
print("\nLab correlation matrix, HF patients only (from this run's own feature matrix)...")
hf_baseline = baseline.loc[baseline.hf_label == 1, mean_cols]
lab_corr = hf_baseline.corr(method="pearson")
lab_corr.columns = lab_corr.index = [c.replace("_mean", "") for c in lab_corr.columns]
lab_corr.to_csv(os.path.join(OUT_DIR, "lab_correlation_matrix.csv"))

fig, ax = plt.subplots(figsize=(10, 9))
im = ax.imshow(lab_corr, cmap="RdBu_r", vmin=-1, vmax=1)
ax.set_xticks(range(len(lab_corr.columns)))
ax.set_yticks(range(len(lab_corr.columns)))
ax.set_xticklabels(lab_corr.columns, rotation=45, ha="right", fontsize=8)
ax.set_yticklabels(lab_corr.columns, fontsize=8)
for i in range(len(lab_corr)):
    for j in range(len(lab_corr)):
        ax.text(j, i, f"{lab_corr.iloc[i, j]:.2f}", ha="center", va="center", fontsize=6)
fig.colorbar(im, ax=ax, shrink=0.75, label="Pearson r")
ax.set_title("Lab Value Correlation Matrix: HF Patients (this cohort)")
plt.tight_layout()
fig.savefig(os.path.join(OUT_DIR, "lab_correlation_heatmap.png"), dpi=150, bbox_inches="tight")
plt.close(fig)
print(f"  saved lab_correlation_heatmap.png ({len(lab_corr)} labs)")


# ---- medication frequency: ATC group counts, HF vs control ----
print("\nMedication group comparison, HF vs control...")
# the baseline matrix stores ATC groups under their own name (e.g. "Diuretics"), not an
# atc_-prefixed column, since that prefix convention only applies to the GRU's per-admission columns
DRUG_GROUP_NAMES = ["Diuretics", "Beta_Blockers", "ACE_Inhibitors_ARBs", "Anticoagulants", "Statins",
                     "Antiplatelets", "Vasopressors_Inotropes", "Antiarrhythmics", "Analgesics_Opioids",
                     "Antibiotics", "Insulin", "Steroids", "HF_Vasodilators", "Other"]
atc_cols = [c for c in DRUG_GROUP_NAMES if c in baseline.columns]
med_rows = []
for col in atc_cols:
    hf_rate = (baseline.loc[baseline.hf_label == 1, col] > 0).mean() * 100
    ctrl_rate = (baseline.loc[baseline.hf_label == 0, col] > 0).mean() * 100
    med_rows.append({"drug_group": col, "hf_prescribed_pct": hf_rate, "control_prescribed_pct": ctrl_rate})
med_df = pd.DataFrame(med_rows).sort_values("hf_prescribed_pct", ascending=False)
med_df.to_csv(os.path.join(OUT_DIR, "medication_group_comparison.csv"), index=False)

fig, ax = plt.subplots(figsize=(9, 5))
x = np.arange(len(med_df))
ax.bar(x - 0.2, med_df["hf_prescribed_pct"], width=0.4, color=HF_COLOR, label="HF")
ax.bar(x + 0.2, med_df["control_prescribed_pct"], width=0.4, color=CTRL_COLOR, label="Control")
ax.set_xticks(x)
ax.set_xticklabels(med_df["drug_group"], rotation=45, ha="right")
ax.set_ylabel("% of patients prescribed at least once in-window")
ax.set_title("Medication Group Usage: HF vs Control (this cohort)")
ax.legend()
plt.tight_layout()
fig.savefig(os.path.join(OUT_DIR, "medication_group_comparison.png"), dpi=150, bbox_inches="tight")
plt.close(fig)
print("  saved medication_group_comparison.png")

# age-decade matching composition and availability are already covered properly in
# cohort construction (gender_age_distribution.png and control_availability_by_age.png),
# using the pre-matching control pool this script does not have access to, so not repeated here

print("\n" + "=" * 70)
print(f"Stage 6 done. Outputs in {OUT_DIR}")
print("=" * 70)
