# Purpose: check every MIMIC-IV table is present, then audit completeness, missingness, and
#          duplicate rows per table: the first real step before any cohort or feature work
#          starts, so problems in the raw data get caught early rather than showing up later
#          as a mysterious modelling bug

import os
import sys
import gc
import warnings
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
warnings.filterwarnings("ignore")

import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MIMIC_DIR = os.path.join(BASE_DIR, "mimic-iv-3.1")
OUT_DIR   = os.path.join(os.path.dirname(os.path.abspath(__file__)), "outputs", "data_acquisition_assessment")
os.makedirs(OUT_DIR, exist_ok=True)

RED, GREEN, AMBER = "#D32F2F", "#388E3C", "#FFA000"

# every table the raw MIMIC-IV v3.1 release ships with (hosp + icu modules)
EXPECTED_FILES = [
    "hosp/patients.csv.gz", "hosp/admissions.csv.gz", "hosp/transfers.csv.gz",
    "hosp/services.csv.gz", "hosp/diagnoses_icd.csv.gz", "hosp/d_icd_diagnoses.csv.gz",
    "hosp/procedures_icd.csv.gz", "hosp/d_icd_procedures.csv.gz", "hosp/prescriptions.csv.gz",
    "hosp/pharmacy.csv.gz", "hosp/emar.csv.gz", "hosp/emar_detail.csv.gz",
    "hosp/labevents.csv.gz", "hosp/d_labitems.csv.gz", "hosp/microbiologyevents.csv.gz",
    "hosp/omr.csv.gz", "hosp/drgcodes.csv.gz", "icu/icustays.csv.gz", "icu/chartevents.csv.gz",
    "icu/d_items.csv.gz", "icu/inputevents.csv.gz", "icu/outputevents.csv.gz",
    "icu/procedureevents.csv.gz", "icu/datetimeevents.csv.gz", "icu/ingredientevents.csv.gz",
    "icu/caregiver.csv.gz",
]

# only the lab/vital itemids the modelling pipeline actually uses: auditing the full,
# unfiltered labevents/chartevents tables here would mean decompressing several GB of rows
# this project never touches downstream
HF_LAB_ITEMIDS = [50912, 51006, 50971, 50983, 50882, 51222, 51237, 51214, 50809, 50931,
                   51301, 51265, 50893, 51144, 50902, 51248, 51250, 51279, 50868]
ICU_VITAL_ITEMIDS = [220045, 220050, 220051, 220052, 220210, 220277, 223761, 220739, 223900, 223901]  # same 10 vitals kept downstream in preprocessing


def audit_table(df, name):
    n_rows, n_cols = len(df), df.shape[1]
    missing_pct = df.isnull().mean() * 100
    completeness = 100 - missing_pct.mean()
    n_dupes = df.duplicated().sum()
    heavy_missing = missing_pct[missing_pct > 50].index.tolist()

    print(f"  {name}: {n_rows:,} rows, {n_cols} cols, {completeness:.1f}% complete, "
          f"{n_dupes:,} duplicate rows")
    if heavy_missing:
        print(f"    >50% missing: {heavy_missing}")

    return {"table": name, "rows": n_rows, "cols": n_cols,
            "completeness_pct": round(completeness, 2), "duplicate_rows": int(n_dupes)}


print("=" * 70)
print("STAGE 1: DATA ACQUISITION AND QUALITY ASSESSMENT")
print("=" * 70)


# ---- file inventory ----
print("\nChecking every expected file is where it should be...")
inventory = []
for rel_path in EXPECTED_FILES:
    full_path = os.path.join(MIMIC_DIR, rel_path)
    exists = os.path.isfile(full_path)
    size_mb = os.path.getsize(full_path) / (1024 * 1024) if exists else 0
    inventory.append({"file": rel_path, "status": "PRESENT" if exists else "MISSING",
                       "size_mb": round(size_mb, 2)})
    print(f"  {'OK ' if exists else 'MISSING'}  {size_mb:>9.1f} MB   {rel_path}")

inv_df = pd.DataFrame(inventory)
present = (inv_df["status"] == "PRESENT").sum()
total_gb = inv_df["size_mb"].sum() / 1024
print(f"\n{present}/{len(inv_df)} files present, {total_gb:.2f} GB total")
inv_df.to_csv(os.path.join(OUT_DIR, "file_inventory.csv"), index=False)


# ---- quality audit: small and medium tables load in full ----
print("\nAuditing the tables the modelling pipeline actually reads from...")
quality_rows = []

core_tables = {
    "patients": "hosp/patients.csv.gz",
    "admissions": "hosp/admissions.csv.gz",
    "diagnoses_icd": "hosp/diagnoses_icd.csv.gz",
    "procedures_icd": "hosp/procedures_icd.csv.gz",
    "icustays": "icu/icustays.csv.gz",
    "omr": "hosp/omr.csv.gz",
}
for name, rel_path in core_tables.items():
    df = pd.read_csv(os.path.join(MIMIC_DIR, rel_path))
    quality_rows.append(audit_table(df, name))
    del df
    gc.collect()

# prescriptions is 578MB, fine to chunk-load rather than load in one go
print("  loading prescriptions in chunks...")
rx_chunks = [c for c in pd.read_csv(os.path.join(MIMIC_DIR, "hosp/prescriptions.csv.gz"),
                                     chunksize=2_000_000, dtype={"ndc": str, "gsn": str})]
prescriptions = pd.concat(rx_chunks, ignore_index=True)
del rx_chunks
quality_rows.append(audit_table(prescriptions, "prescriptions"))
del prescriptions
gc.collect()

# emar is 774MB and only used for a sanity check elsewhere in this project, not modelling
# input, and a 300K-row sample is enough to characterise it without loading the whole file
print("  loading a 300K-row emar sample...")
emar_sample = pd.read_csv(os.path.join(MIMIC_DIR, "hosp/emar.csv.gz"), nrows=300_000)
quality_rows.append(audit_table(emar_sample, "emar_sample"))
del emar_sample
gc.collect()

# labevents (2.4GB) and chartevents (3.3GB) only get read in chunks, filtered down to the
# itemids this project's feature engineering actually keeps; reading either one whole
# would mean holding tens of millions of irrelevant rows in memory for nothing
print("  loading labevents in chunks, filtered to the 19 HF-relevant lab itemids...")
lab_chunks = []
for chunk in pd.read_csv(os.path.join(MIMIC_DIR, "hosp/labevents.csv.gz"), chunksize=500_000):
    filtered = chunk[chunk["itemid"].isin(HF_LAB_ITEMIDS)]
    if len(filtered):
        lab_chunks.append(filtered)
labevents = pd.concat(lab_chunks, ignore_index=True) if lab_chunks else pd.DataFrame()
del lab_chunks
quality_rows.append(audit_table(labevents, "labevents_filtered"))
del labevents
gc.collect()

print("  loading chartevents in chunks, filtered to the 10 vital-sign itemids...")
chart_chunks = []
for chunk in pd.read_csv(os.path.join(MIMIC_DIR, "icu/chartevents.csv.gz"), chunksize=500_000):
    filtered = chunk[chunk["itemid"].isin(ICU_VITAL_ITEMIDS)]
    if len(filtered):
        chart_chunks.append(filtered)
chartevents = pd.concat(chart_chunks, ignore_index=True) if chart_chunks else pd.DataFrame()
del chart_chunks
quality_rows.append(audit_table(chartevents, "chartevents_filtered"))
del chartevents
gc.collect()

quality_df = pd.DataFrame(quality_rows)
quality_df.to_csv(os.path.join(OUT_DIR, "table_quality_summary.csv"), index=False)


# ---- patient population snapshot ----
print("\nPatient population snapshot...")
patients = pd.read_csv(os.path.join(MIMIC_DIR, "hosp/patients.csv.gz"),
                        usecols=["subject_id", "gender", "anchor_age"])
admissions = pd.read_csv(os.path.join(MIMIC_DIR, "hosp/admissions.csv.gz"),
                          usecols=["subject_id"])
n_patients = len(patients)
n_with_adm = admissions["subject_id"].nunique()
male_pct = (patients["gender"] == "M").mean() * 100
print(f"  total patients: {n_patients:,}")
print(f"  patients with >=1 admission: {n_with_adm:,}")
print(f"  age: mean={patients['anchor_age'].mean():.1f}, median={patients['anchor_age'].median():.1f}")
print(f"  gender: {male_pct:.1f}% male, {100 - male_pct:.1f}% female")


# ---- completeness chart, real numbers from the audit above ----
fig, ax = plt.subplots(figsize=(10, 6))
colors = [GREEN if c >= 90 else AMBER if c >= 70 else RED for c in quality_df["completeness_pct"]]
ax.barh(quality_df["table"], quality_df["completeness_pct"], color=colors, edgecolor="white")
ax.axvline(90, color=GREEN, linestyle="--", alpha=0.6, label="90% threshold")
ax.set_xlabel("Completeness (%)")
ax.set_xlim(0, 105)
ax.set_title("Table Completeness (Tables This Pipeline Actually Uses)")
ax.invert_yaxis()
ax.legend(loc="lower right")
for i, v in enumerate(quality_df["completeness_pct"]):
    ax.text(v + 0.5, i, f"{v:.1f}%", va="center", fontsize=9)
plt.tight_layout()
chart_path = os.path.join(OUT_DIR, "table_completeness.png")
fig.savefig(chart_path, dpi=150, bbox_inches="tight")
plt.close(fig)
print(f"\n  saved {chart_path}")

print("\n" + "=" * 70)
print(f"Stage 1 done. Outputs in {OUT_DIR}")
print("=" * 70)
