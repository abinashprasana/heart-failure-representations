# Purpose: build the matched case-control cohort for both observation windows: identify HF
#          patients, filter to the ones with enough pre-diagnosis history, then match each
#          case to controls from the same age decade and gender so the comparison is not
#          confounded by age/sex differences between the two groups

import os
import sys
import random
import warnings
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
warnings.filterwarnings("ignore")

import pandas as pd
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

random.seed(42)
np.random.seed(42)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MIMIC_DIR = os.path.join(BASE_DIR, "mimic-iv-3.1", "hosp")
OUT_DIR   = os.path.join(os.path.dirname(os.path.abspath(__file__)), "outputs", "cohort_construction")
os.makedirs(OUT_DIR, exist_ok=True)

# 12-month primary, 18-month secondary: Chen et al. (2019) Circulation: Cardiovascular Quality
# and Outcomes 12(10) p.e005114, the source of the 18-month secondary window length; the 12-month
# choice itself is a project decision, checked against this project's own window-selection study
WINDOWS = {"12m": 365, "18m": 548}
# Choi et al. (2017) JAMIA 24(2) pp.361-370, DOI: 10.1093/jamia/ocw112: GRU needs at least 2
# admissions to have anything temporal to learn from
MIN_ADMISSIONS_IN_WINDOW = 2
# Stuart (2010) Statistical Science 25(1) pp.1-21, DOI: 10.1214/09-STS313: 3:1 case-control
# matching, relaxed to 2:1 past 80 where the control pool runs short
STANDARD_MATCH_RATIO = 3
RELAXED_MATCH_RATIO = 2
RELAXED_AGE_THRESHOLD = 80         # project decision, no external threshold cited for this cutoff
# Jung et al. (2024) Bioengineering 11(6) p.531: hypertensive heart disease codes are a clinically
# ambiguous group, dropped from both HF and control rather than folded into either
HHD_EXCLUSION_CODES = {"I110", "I130", "I132"}


def identify_hf_and_exclusions(diagnoses):
    icd9_hf  = (diagnoses["icd_version"] == 9)  & diagnoses["icd_code"].str.startswith("428")
    icd10_hf = (diagnoses["icd_version"] == 10) & diagnoses["icd_code"].str.startswith("I50")
    hf_ids = set(diagnoses.loc[icd9_hf | icd10_hf, "subject_id"].unique())

    excl_mask = (diagnoses["icd_version"] == 10) & diagnoses["icd_code"].isin(HHD_EXCLUSION_CODES)
    excl_ids = set(diagnoses.loc[excl_mask, "subject_id"].unique())
    print(f"  HF patients (ICD-9 428.x / ICD-10 I50.x): {len(hf_ids):,}")
    print(f"  excluded as hypertensive heart disease (not HF, not clean control): {len(excl_ids):,}")
    return hf_ids, excl_ids, icd9_hf, icd10_hf


def hf_index_dates(hf_ids, admissions, diagnoses, hf_dx_mask):
    hf_dx_hadm_ids = set(diagnoses.loc[hf_dx_mask, "hadm_id"].unique())
    hf_admissions = admissions[admissions["subject_id"].isin(hf_ids)]
    hf_coded = hf_admissions[hf_admissions["hadm_id"].isin(hf_dx_hadm_ids)]
    idx = hf_coded.groupby("subject_id")["admittime"].idxmin()
    dates = hf_coded.loc[idx, ["subject_id", "hadm_id", "admittime"]].rename(
        columns={"hadm_id": "index_hadm_id", "admittime": "index_date"}
    ).reset_index(drop=True)
    return dates


def admissions_in_window(index_dates, admissions, window_days):
    merged = index_dates.merge(admissions[["subject_id", "hadm_id", "admittime"]], on="subject_id")
    window_start = merged["index_date"] - pd.Timedelta(days=window_days)
    in_window = (merged["admittime"] >= window_start) & (merged["admittime"] < merged["index_date"])
    not_index = merged["hadm_id"] != merged["index_hadm_id"]
    counts = (merged[in_window & not_index].groupby("subject_id")["hadm_id"]
              .nunique().reset_index().rename(columns={"hadm_id": "admissions_in_window"}))
    result = index_dates.merge(counts, on="subject_id", how="left")
    result["admissions_in_window"] = result["admissions_in_window"].fillna(0).astype(int)
    return result


# age at index = anchor_age + (index year - anchor_year); valid because MIMIC-IV shifts every
# date for a given patient by the same offset, so the year difference is real even though the
# calendar year itself is not (MIMIC-IV documentation, PhysioNet)
def add_age(df, patients):
    merged = df.merge(patients, on="subject_id", how="left")
    index_year = merged["index_date"].dt.year
    merged["age_at_index"] = (merged["anchor_age"] + (index_year - merged["anchor_year"])).clip(0, 110)
    merged["age_decade"] = (merged["age_at_index"] // 10 * 10).astype(int)
    return merged


def match_cases_to_controls(hf_df, controls_df):
    matched_rows, group_id = [], 0
    used_controls = set()
    for gender in ("M", "F"):
        hf_gender = hf_df[hf_df["gender"] == gender].sample(frac=1, random_state=42)
        ctrl_gender = controls_df[controls_df["gender"] == gender]
        n_cases = n_ctrls = 0
        for _, case in hf_gender.iterrows():
            decade = case["age_decade"]
            pool = ctrl_gender[(ctrl_gender["age_decade"] == decade) &
                                (~ctrl_gender["subject_id"].isin(used_controls))]
            if len(pool) == 0:
                continue
            ratio = RELAXED_MATCH_RATIO if decade >= RELAXED_AGE_THRESHOLD else STANDARD_MATCH_RATIO
            n_sample = min(len(pool), ratio)
            sampled = pool.sample(n=n_sample, random_state=group_id)
            used_controls.update(sampled["subject_id"].tolist())

            matched_rows.append({"subject_id": case["subject_id"], "gender": gender,
                                  "age_at_index": case["age_at_index"], "age_decade": decade,
                                  "hf_label": 1, "index_date": case["index_date"],
                                  "matched_group_id": group_id})
            n_cases += 1
            for _, ctrl in sampled.iterrows():
                matched_rows.append({"subject_id": ctrl["subject_id"], "gender": gender,
                                      "age_at_index": ctrl["age_at_index"], "age_decade": decade,
                                      "hf_label": 0, "index_date": ctrl["index_date"],
                                      "matched_group_id": group_id})
                n_ctrls += 1
            group_id += 1
        print(f"    {gender}: {n_cases:,} cases matched to {n_ctrls:,} controls")
    return pd.DataFrame(matched_rows)


print("=" * 70)
print("STAGE 3: COHORT CONSTRUCTION")
print("=" * 70)

print("\nLoading patients, admissions, diagnoses...")
patients = pd.read_csv(os.path.join(MIMIC_DIR, "patients.csv.gz"),
                        usecols=["subject_id", "gender", "anchor_age", "anchor_year"])
admissions = pd.read_csv(os.path.join(MIMIC_DIR, "admissions.csv.gz"),
                          usecols=["subject_id", "hadm_id", "admittime"], parse_dates=["admittime"])
diagnoses = pd.read_csv(os.path.join(MIMIC_DIR, "diagnoses_icd.csv.gz"),
                         usecols=["subject_id", "hadm_id", "icd_code", "icd_version"], dtype={"icd_code": str})
diagnoses["icd_code"] = diagnoses["icd_code"].str.strip().str.upper()
all_patient_ids = set(patients["subject_id"].unique())
print(f"  total patients: {len(all_patient_ids):,}")

print("\nIdentifying HF patients and the hypertensive-heart-disease exclusion group...")
hf_ids, excl_ids, icd9_hf, icd10_hf = identify_hf_and_exclusions(diagnoses)
index_dates = hf_index_dates(hf_ids, admissions, diagnoses, icd9_hf | icd10_hf)
print(f"  HF index dates assigned: {len(index_dates):,}")

print("\nControls: no HF, not in the exclusion group, at least one admission...")
clean_control_ids = all_patient_ids - hf_ids - excl_ids
patients_with_adm = set(admissions["subject_id"].unique())
clean_control_ids &= patients_with_adm
ctrl_last_adm = (admissions[admissions["subject_id"].isin(clean_control_ids)]
                 .sort_values("admittime").groupby("subject_id").tail(1)
                 [["subject_id", "hadm_id", "admittime"]]
                 .rename(columns={"hadm_id": "index_hadm_id", "admittime": "index_date"}))
print(f"  clean controls available: {len(ctrl_last_adm):,}")

controls_with_age = add_age(ctrl_last_adm, patients)

cohorts = {}
eligible_12m = None  # kept for the control-availability chart below
for label, window_days in WINDOWS.items():
    print(f"\n--- {label} window ({window_days} days) ---")
    with_window = admissions_in_window(index_dates, admissions, window_days)
    with_age = add_age(with_window, patients)
    eligible = with_age[with_age["admissions_in_window"] >= MIN_ADMISSIONS_IN_WINDOW].copy()
    print(f"  HF patients with >={MIN_ADMISSIONS_IN_WINDOW} admissions in window: {len(eligible):,}")
    if label == "12m":
        eligible_12m = eligible

    print(f"  matching {label} cohort (3:1 age-decade + gender, relaxed to 2:1 for 80+)...")
    cohort = match_cases_to_controls(eligible, controls_with_age)

    cohort["window_end"] = cohort["index_date"]
    cohort["window_start"] = cohort["index_date"] - pd.Timedelta(days=window_days)

    n_hf, n_ctrl = (cohort["hf_label"] == 1).sum(), (cohort["hf_label"] == 0).sum()
    print(f"  final {label} cohort: {len(cohort):,} total ({n_hf:,} HF, {n_ctrl:,} controls)")
    print(f"  HF median age: {cohort[cohort.hf_label==1]['age_at_index'].median():.1f} | "
          f"control median age: {cohort[cohort.hf_label==0]['age_at_index'].median():.1f}")

    cohort.to_csv(os.path.join(OUT_DIR, f"cohort_{label}.csv"), index=False)
    cohorts[label] = cohort

print(f"\nSaved: cohort_12m.csv, cohort_18m.csv -> {OUT_DIR}")


# ---- funnel + age/gender plots, real numbers from the run above ----
print("\nBuilding funnel and matching plots...")
funnel_common = [
    ("All MIMIC-IV patients", len(all_patient_ids)),
    ("HF patients identified", len(hf_ids)),
    ("HF with index date found", len(index_dates)),
]
funnel_windows = {
    label: funnel_common + [
        (f"HF eligible ({MIN_ADMISSIONS_IN_WINDOW}+ admissions)", int((cohorts[label]["hf_label"] == 1).sum())),
        ("Final matched cohort", len(cohorts[label])),
    ]
    for label in WINDOWS
}
NAVY, NAVY_LIGHT, NAVY_DARK = "#2C4E72", "#7FA0C4", "#1B3350"

fig, axes = plt.subplots(1, 2, figsize=(12, 4.4))
for ax, window_label in zip(axes, ["12m", "18m"]):
    funnel = funnel_windows[window_label]
    names = [s[0] for s in funnel]
    vals = [s[1] for s in funnel]
    colors = [NAVY_LIGHT, NAVY, NAVY, NAVY_DARK, NAVY_DARK]
    ax.barh(range(len(names)), vals, color=colors, height=0.6, edgecolor="white", linewidth=0.5)
    ax.set_yticks(range(len(names)))
    ax.set_yticklabels(names, fontsize=10)
    ax.invert_yaxis()
    ax.set_xscale("log")
    ax.set_xlim(1, 10**6.3)
    ax.set_xlabel("Number of patients (log scale)")
    for i, v in enumerate(vals):
        ax.text(v * 1.15, i, f"{v:,}", va="center", ha="left", fontsize=10)
    ax.set_title(f"{window_label[:-1]}-month window", fontsize=11.5, loc="left", pad=8)
    ax.spines["left"].set_visible(False)
    ax.tick_params(left=False)

fig.suptitle("Cohort Construction Funnel", fontweight="bold", y=1.03)
plt.tight_layout()
fig.savefig(os.path.join(OUT_DIR, "cohort_funnel.png"), dpi=150, bbox_inches="tight")
plt.close(fig)
print("  saved cohort_funnel.png")

# reported by gender separately, not just pooled, since HF presentation and outcomes differ
# meaningfully by sex (Regitz-Zagrosek 2020, International Journal of Heart Failure 2(3) pp.157-181,
# DOI: 10.36628/ijhf.2020.0004), and pooling would hide whether matching held up for both
fig, axes = plt.subplots(1, 4, figsize=(16, 4.5))
c12 = cohorts["12m"]
decades = sorted(c12["age_decade"].unique())
groups = [("M", 1, "Male HF", "#C44D58"), ("F", 1, "Female HF", "#C44D58"),
          ("M", 0, "Male Control", "#2C6FAC"), ("F", 0, "Female Control", "#5B9BD5")]
for ax, (gender, label, title, color) in zip(axes, groups):
    subset = c12[(c12.gender == gender) & (c12.hf_label == label)]
    counts = subset["age_decade"].value_counts().reindex(decades, fill_value=0)
    ax.bar([f"{d}s" for d in decades], counts.values, color=color)
    ax.set_title(title, fontsize=10)
    ax.tick_params(axis="x", rotation=45)
fig.suptitle("Age Decade Distribution by Gender and Label (12m cohort)", fontweight="bold")
plt.tight_layout()
fig.savefig(os.path.join(OUT_DIR, "gender_age_distribution.png"), dpi=150, bbox_inches="tight")
plt.close(fig)
print("  saved gender_age_distribution.png")

# control-to-case ratio available BEFORE matching, by age decade. Availability keeps shrinking
# with age, which is the general reasoning behind capping the ratio past 80 as a safety margin;
# it is a fixed rule applied by age, not a per-decade check against how many controls are
# actually left, so this chart shows the trend behind that decision, not a literal shortfall.
# In this specific run the 80s/90s pool is still well above 3:1, and 80/90 both land at exactly
# 2.0 in the matched cohort because the rule applies regardless of local availability
hf_counts = eligible_12m["age_decade"].value_counts()
ctrl_counts = controls_with_age["age_decade"].value_counts()
avail_decades = sorted(hf_counts.index)
avail_ratio = [ctrl_counts.get(d, 0) / hf_counts[d] if hf_counts[d] else 0 for d in avail_decades]

fig, ax = plt.subplots(figsize=(8, 5))
bar_colors = ["#2C6FAC" if d < RELAXED_AGE_THRESHOLD else "grey" for d in avail_decades]
ax.bar([f"{d}s" for d in avail_decades], avail_ratio, color=bar_colors)
ax.axhline(STANDARD_MATCH_RATIO, color="#C44D58", linestyle="--", label=f"{STANDARD_MATCH_RATIO}:1 target")
ax.set_yscale("log")
ax.set_ylabel("Controls available per HF case (log scale)")
ax.set_xlabel("Age decade")
ax.set_title("Control Availability Before Matching Declines With Age (12m window)")
ax.legend()
plt.tight_layout()
fig.savefig(os.path.join(OUT_DIR, "control_availability_by_age.png"), dpi=150, bbox_inches="tight")
plt.close(fig)
print("  saved control_availability_by_age.png")

print("\n" + "=" * 70)
print(f"Stage 3 done. Outputs in {OUT_DIR}")
print("=" * 70)
