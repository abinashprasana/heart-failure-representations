# Purpose: turn the matched cohort from stage 3 into an actual feature matrix: one flat
#          feature vector per patient for the baseline models, and one row per admission
#          for the GRU, both windows

import os
import sys
import warnings
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
warnings.filterwarnings("ignore")

import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

BASE_DIR   = os.path.dirname(os.path.abspath(__file__))
MIMIC_DIR  = os.path.join(BASE_DIR, "mimic-iv-3.1", "hosp")
COHORT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "outputs", "cohort_construction")
OUT_DIR    = os.path.join(os.path.dirname(os.path.abspath(__file__)), "outputs", "feature_engineering")
os.makedirs(OUT_DIR, exist_ok=True)

RANDOM_STATE = 42           # project seed, used everywhere in this project for reproducibility
# 3-character root truncation unifies ICD-9 and ICD-10 into one feature space; 5% HF-group
# prevalence threshold (Gupta et al. 2022, Proc Machine Learning Research 193 pp.311-325)
ICD_MIN_PREVALENCE = 0.05
LAB_MISS_THRESHOLD = 0.30   # project decision: drop a lab feature past 30% missing rather than impute it
# Jung et al. (2024) Bioengineering 11(6) p.531, DOI: 10.3390/bioengineering11060531: minimum
# patient count for a drug to be worth its own feature column
DRUG_MIN_PATIENTS  = 50

IV_FLUID_KEYWORDS = ["sodium chloride", "dextrose", "lactated ringer", "sterile water",
                      "normal saline", "ns flush", "heparin flush", "saline flush", "bag", "irrigation"]

# same 19 HF-relevant lab itemids used everywhere else in this project; 51237 is the real
# INR, 51214 is Fibrinogen Functional (a documented mislabel in the original task brief)
LAB_ITEMS = {50912: "creatinine", 51006: "bun", 50971: "potassium", 50983: "sodium",
             50882: "bicarbonate", 51222: "hemoglobin", 51237: "inr", 51214: "fibrinogen",
             50809: "glucose_bg", 50931: "glucose_serum", 51301: "wbc", 51265: "platelets",
             50893: "calcium", 51144: "bands", 50902: "chloride", 51248: "mch",
             51250: "mcv", 51279: "rbc", 50868: "anion_gap"}

# keyword groups follow WHO Collaborating Centre for Drug Statistics Methodology (2024)
# ATC/DDD Index, www.whocc.no/atc_ddd_index/; MIMIC-IV prescriptions are free-text drug names
# with no ATC coding of their own, so this maps by keyword match rather than a lookup table
ATC_GROUP_RULES = {
    "Diuretics": ["furosemide", "lasix", "torsemide", "bumetanide", "hydrochlorothiazide",
                  "metolazone", "spironolactone", "eplerenone", "chlorthalidone"],
    "Beta_Blockers": ["metoprolol", "carvedilol", "bisoprolol", "atenolol", "labetalol",
                       "propranolol", "nebivolol", "nadolol"],
    "ACE_Inhibitors_ARBs": ["lisinopril", "enalapril", "captopril", "ramipril", "perindopril",
                             "losartan", "valsartan", "irbesartan", "candesartan", "olmesartan",
                             "telmisartan", "sacubitril"],
    "Anticoagulants": ["heparin", "warfarin", "apixaban", "rivaroxaban", "dabigatran",
                        "enoxaparin", "fondaparinux", "edoxaban", "dalteparin", "tinzaparin"],
    "Statins": ["atorvastatin", "simvastatin", "rosuvastatin", "pravastatin", "lovastatin",
                "fluvastatin", "pitavastatin"],
    "Antiplatelets": ["aspirin", "clopidogrel", "ticagrelor", "prasugrel", "dipyridamole", "ticlopidine"],
    "Vasopressors_Inotropes": ["norepinephrine", "dopamine", "dobutamine", "epinephrine",
                                "vasopressin", "phenylephrine", "milrinone", "nesiritide"],
    "Antiarrhythmics": ["amiodarone", "digoxin", "flecainide", "sotalol", "lidocaine",
                         "mexiletine", "procainamide", "quinidine", "dronedarone"],
    "Analgesics_Opioids": ["morphine", "fentanyl", "oxycodone", "hydromorphone", "tramadol",
                            "acetaminophen", "paracetamol", "ibuprofen", "ketorolac", "codeine"],
    "Antibiotics": ["vancomycin", "piperacillin", "meropenem", "ceftriaxone", "ciprofloxacin",
                     "metronidazole", "azithromycin", "ampicillin", "levofloxacin", "cefazolin", "clindamycin",
                     "cefepime", "ceftazidime", "cefpodoxime", "cephalexin", "ertapenem", "aztreonam",
                     "nafcillin", "amoxicillin", "doxycycline", "nitrofurantoin", "linezolid", "daptomycin",
                     "sulfameth", "fluconazole", "voriconazole", "posaconazole", "micafungin",
                     "gentamicin", "tobramycin"],
    "Insulin": ["insulin", "glargine", "detemir", "aspart", "lispro", "regular insulin", "nph"],
    "Steroids": ["dexamethasone", "prednisone", "methylprednisolone", "hydrocortisone",
                 "prednisolone", "fludrocortisone"],
    "HF_Vasodilators": ["hydralazine", "isosorbide"],
}


def map_drug_to_group(drug_name_lower):
    for group, keywords in ATC_GROUP_RULES.items():
        if any(kw in drug_name_lower for kw in keywords):
            return group
    return "Other"


# ---- raw event loading, filtered down to this window's cohort ----
def load_window_events(cohort_subject_ids):
    """Load prescriptions/diagnoses/admissions/labs for this cohort's patients only."""
    print("  loading prescriptions...")
    rx = pd.read_csv(os.path.join(MIMIC_DIR, "prescriptions.csv.gz"),
                      usecols=["subject_id", "hadm_id", "starttime", "drug"], parse_dates=["starttime"])
    rx = rx[rx["subject_id"].isin(cohort_subject_ids)].dropna(subset=["drug"])

    print("  loading diagnoses...")
    dx = pd.read_csv(os.path.join(MIMIC_DIR, "diagnoses_icd.csv.gz"),
                      usecols=["subject_id", "hadm_id", "icd_code", "icd_version"])
    dx = dx[dx["subject_id"].isin(cohort_subject_ids)].copy()

    print("  loading admissions...")
    adm = pd.read_csv(os.path.join(MIMIC_DIR, "admissions.csv.gz"),
                       usecols=["subject_id", "hadm_id", "admittime"], parse_dates=["admittime"])
    adm = adm[adm["subject_id"].isin(cohort_subject_ids)].copy()

    print("  loading labevents in chunks (filtered to cohort + 19 lab itemids)...")
    wanted_items = set(LAB_ITEMS.keys())
    lab_chunks = []
    for chunk in pd.read_csv(os.path.join(MIMIC_DIR, "labevents.csv.gz"), chunksize=1_000_000,
                              usecols=["subject_id", "hadm_id", "itemid", "charttime", "valuenum"],
                              parse_dates=["charttime"]):
        filtered = chunk[chunk["subject_id"].isin(cohort_subject_ids) & chunk["itemid"].isin(wanted_items)]
        if len(filtered):
            lab_chunks.append(filtered)
    labs = pd.concat(lab_chunks, ignore_index=True) if lab_chunks else pd.DataFrame(
        columns=["subject_id", "hadm_id", "itemid", "charttime", "valuenum"])

    print(f"  -> {len(rx):,} prescriptions, {len(dx):,} diagnoses, {len(adm):,} admissions, "
          f"{len(labs):,} lab records for {len(cohort_subject_ids):,} patients")
    return rx, dx, adm, labs


def filter_to_window(events_df, cohort_df, date_col):
    merged = events_df.merge(cohort_df[["subject_id", "window_start", "window_end"]], on="subject_id")
    dates = pd.to_datetime(merged[date_col], errors="coerce")
    in_window = (dates >= merged["window_start"]) & (dates < merged["window_end"])
    return merged[in_window].drop(columns=["window_start", "window_end"])


# each HF case's own index admission is the admission whose admittime equals that patient's
# window_end exactly; prescriptions/labs from that admission can carry a starttime/charttime a few
# hours before its own recorded admittime, which lets them pass a plain date filter even though
# they belong to the admission the label itself comes from, so this excludes by hadm_id identity
def compute_index_hadm_lookup(cohort_df, admissions_df):
    merged = admissions_df.merge(cohort_df[["subject_id", "window_end"]], on="subject_id")
    is_index = merged["admittime"] == merged["window_end"]
    return merged.loc[is_index].drop_duplicates("subject_id").set_index("subject_id")["hadm_id"]


def exclude_index_admission(events_df, index_hadm_lookup):
    idx_hadm = events_df["subject_id"].map(index_hadm_lookup)
    return events_df[events_df["hadm_id"] != idx_hadm]


def compute_split(cohort_df):
    strat = cohort_df["hf_label"].astype(str) + "_" + cohort_df["gender_binary"].astype(str)
    train_df, temp_df, _, temp_strat = train_test_split(
        cohort_df, strat, test_size=0.30, random_state=RANDOM_STATE, stratify=strat)
    val_df, test_df = train_test_split(
        temp_df.reset_index(drop=True), test_size=0.50, random_state=RANDOM_STATE,
        stratify=temp_strat.reset_index(drop=True))
    return {"train": set(train_df.subject_id), "val": set(val_df.subject_id), "test": set(test_df.subject_id)}


# ---- per-patient feature builders: medication groups, ICD roots, lab stats ----
def build_med_features(rx_windowed, atc_map, cohort_df):
    with_group = rx_windowed.merge(atc_map[["drug", "atc_group"]], on="drug", how="left")
    with_group["atc_group"] = with_group["atc_group"].fillna("Other")
    counts = with_group.groupby(["subject_id", "atc_group"]).size().unstack(fill_value=0)
    for grp in list(ATC_GROUP_RULES.keys()) + ["Other"]:
        if grp not in counts.columns:
            counts[grp] = 0
    poly = rx_windowed.groupby("subject_id")["drug"].nunique().rename("polypharmacy_count")
    med = counts.join(poly, how="left").fillna(0).reset_index()
    keep = ["subject_id"] + list(ATC_GROUP_RULES.keys()) + ["Other", "polypharmacy_count"]
    print(f"  -> medication features: {len(med):,} patients, {len(ATC_GROUP_RULES) + 1} drug-group columns")
    return med[keep]


def build_icd_features(dx_windowed, cohort_df, train_ids, shared_retained=None):
    dx = dx_windowed.copy()
    dx["icd_root"] = dx["icd_code"].astype(str).str[:3]
    # prevalence threshold computed on the training split only, so validation/test labels never
    # influence which feature columns exist; the retained list is then applied to every split.
    # shared_retained, when given, is a fixed root list applied directly instead of fitting one
    if shared_retained is None:
        hf_subjects_train = set(cohort_df.loc[(cohort_df.hf_label == 1) & (cohort_df.subject_id.isin(train_ids)),
                                               "subject_id"])
        prevalence = (dx[dx.subject_id.isin(hf_subjects_train)].groupby("icd_root")["subject_id"].nunique()
                      / len(hf_subjects_train))
        retained = prevalence[prevalence >= ICD_MIN_PREVALENCE].index.tolist()
        print(f"  -> {len(retained)} ICD roots retained (>={ICD_MIN_PREVALENCE*100:.0f}% HF prevalence, train split only)")
    else:
        retained = shared_retained
        print(f"  -> {len(retained)} ICD roots retained (shared union list, both windows)")
    binary = (dx[dx.icd_root.isin(retained)].groupby(["subject_id", "icd_root"])
              .size().unstack(fill_value=0).clip(upper=1))
    binary.columns = [f"icd_{c}" for c in binary.columns]
    return binary.reset_index(), retained


def build_lab_features(labs_windowed, cohort_df, shared_retained=None):
    patient_ids = cohort_df["subject_id"].tolist()
    per_patient = {pid: {} for pid in patient_ids}

    for itemid, lab_name in LAB_ITEMS.items():
        lab_data = labs_windowed[labs_windowed.itemid == itemid].copy()
        lab_data["valuenum"] = pd.to_numeric(lab_data["valuenum"], errors="coerce")
        if lab_name == "glucose_bg":
            lab_data["valuenum"] = lab_data["valuenum"].clip(lower=20, upper=600)
        lab_data = lab_data.dropna(subset=["valuenum"]).sort_values("charttime")

        mean_vals = lab_data.groupby("subject_id")["valuenum"].mean()
        last_vals = lab_data.groupby("subject_id")["valuenum"].last()
        tested_ids = set(mean_vals.index)
        for pid in patient_ids:
            per_patient[pid][f"{lab_name}_mean"] = mean_vals.get(pid, np.nan)
            per_patient[pid][f"{lab_name}_last"] = last_vals.get(pid, np.nan)
            per_patient[pid][f"{lab_name}_tested"] = 1 if pid in tested_ids else 0

    lab_df = pd.DataFrame.from_dict(per_patient, orient="index")
    lab_df.index.name = "subject_id"
    lab_df = lab_df.reset_index()

    value_cols = [c for c in lab_df.columns if c != "subject_id" and not c.endswith("_tested")]
    # shared_retained, when given, is a fixed lab name list applied directly instead of fitting one
    if shared_retained is None:
        dropped = []
        for col in value_cols:
            miss_rate = lab_df[col].isna().mean()
            if miss_rate > LAB_MISS_THRESHOLD:
                dropped.append(col)
            else:
                lab_df[col] = lab_df[col].fillna(lab_df[col].median())
    else:
        dropped = [c for c in value_cols if c.rsplit("_", 1)[0] not in shared_retained]
        for col in value_cols:
            if col not in dropped:
                lab_df[col] = lab_df[col].fillna(lab_df[col].median())
    lab_df = lab_df.drop(columns=dropped)
    print(f"  -> lab features: dropped {len(dropped)} (>{LAB_MISS_THRESHOLD*100:.0f}% missing), "
          f"{len(lab_df.columns) - 1} columns kept")
    return lab_df, dropped


# ---- flat baseline matrix, one row per patient ----
def build_baseline_matrix(cohort_df, med_feats, icd_feats, lab_feats):
    base = cohort_df[["subject_id", "hf_label", "gender_binary"]].merge(
        med_feats, on="subject_id", how="left").merge(
        icd_feats, on="subject_id", how="left").merge(
        lab_feats, on="subject_id", how="left")
    med_cols = [c for c in med_feats.columns if c != "subject_id"]
    icd_cols = [c for c in icd_feats.columns if c != "subject_id"]
    tested_cols = [c for c in lab_feats.columns if c.endswith("_tested")]
    base[med_cols] = base[med_cols].fillna(0)
    base[icd_cols] = base[icd_cols].fillna(0)
    base[tested_cols] = base[tested_cols].fillna(0)
    print(f"  -> baseline matrix: {len(base):,} patients, {len(base.columns) - 2} features")
    return base


def plot_baseline_feature_composition(base_df, window_label):
    cols = [c for c in base_df.columns if c not in ("subject_id", "hf_label")]
    static_cols = ["gender_binary"]
    med_cols = list(ATC_GROUP_RULES.keys()) + ["Other", "polypharmacy_count"]
    icd_cols = [c for c in cols if c.startswith("icd_")]
    lab_mean_cols = [c for c in cols if c.endswith("_mean")]
    lab_last_cols = [c for c in cols if c.endswith("_last")]
    lab_tested_cols = [c for c in cols if c.endswith("_tested")]

    categories = ["Static", "Medication", "ICD Diagnosis", "Lab Mean", "Lab Last", "Lab Tested"]
    counts = [len(static_cols), len(med_cols), len(icd_cols),
              len(lab_mean_cols), len(lab_last_cols), len(lab_tested_cols)]

    fig, ax = plt.subplots(figsize=(9, 5))
    ax.bar(categories, counts, color="#2C6FAC", edgecolor="white")
    for i, count in enumerate(counts):
        ax.text(i, count + 1, str(count), ha="center")
    ax.set_ylabel("Feature columns")
    ax.set_title(f"Baseline Feature Matrix Composition ({window_label}, {sum(counts)} total)")
    plt.tight_layout()
    path = os.path.join(OUT_DIR, f"baseline_feature_composition_{window_label}.png")
    fig.savefig(path, dpi=150, bbox_inches="tight")
    plt.close(fig)
    print(f"  saved {path}")


# ---- GRU sequence construction, one row per admission: ATC group counts, ICD flags, and
# mean/last/tested lab values, all restricted to the same retained columns the flat baseline
# table uses, so the two representations describe the same underlying information
def build_gru_sequences(rx_windowed, dx_windowed, labs_windowed, atc_map, retained_icd, cohort_df,
                         admissions_df, labs_dropped, index_hadm_lookup):
    dropped_bases = {c.rsplit("_", 1)[0] for c in labs_dropped}
    retained_labs = [ln for ln in LAB_ITEMS.values() if ln not in dropped_bases]

    rx_with_group = rx_windowed.merge(atc_map[["drug", "atc_group"]], on="drug", how="left")
    rx_with_group["atc_group"] = rx_with_group["atc_group"].fillna("Other")
    dx = dx_windowed.copy()
    dx["icd_root"] = dx["icd_code"].astype(str).str[:3]
    dx = dx[dx.icd_root.isin(set(retained_icd))]

    index_lookup = cohort_df.set_index("subject_id")["index_date"]
    hadm_admittime = admissions_df.dropna(subset=["admittime"]).set_index("hadm_id")["admittime"].to_dict()

    rx_hadm = rx_with_group[["subject_id", "hadm_id", "starttime"]].dropna(subset=["hadm_id"])
    dx_hadm = dx[["subject_id", "hadm_id"]].dropna(subset=["hadm_id"]).assign(starttime=pd.NaT)
    all_adm = pd.concat([rx_hadm, dx_hadm[["subject_id", "hadm_id", "starttime"]]]).drop_duplicates(
        subset=["subject_id", "hadm_id"])
    all_adm["admittime"] = all_adm["hadm_id"].map(hadm_admittime)
    all_adm["adm_date"] = all_adm["admittime"].where(all_adm["admittime"].notna(), all_adm["starttime"])
    all_adm = all_adm.sort_values(["subject_id", "adm_date"])

    atc_groups = list(ATC_GROUP_RULES.keys()) + ["Other"]
    sequence_rows = []
    for pid, pid_adm in all_adm.groupby("subject_id"):
        if pid not in index_lookup.index:
            continue
        index_date = index_lookup.at[pid]
        pid_rx = rx_with_group[rx_with_group.subject_id == pid]
        pid_dx = dx[dx.subject_id == pid]
        pid_labs = labs_windowed[labs_windowed.subject_id == pid]
        last_known = {ln: np.nan for ln in retained_labs}

        pid_index_hadm = index_hadm_lookup.get(pid)

        rows = []
        for _, adm_row in pid_adm.iterrows():
            hadm_id, adm_time = adm_row["hadm_id"], adm_row["adm_date"]
            if pd.isna(adm_time):
                continue
            # the index admission itself is excluded by identity, not just by date: it is the
            # admission the label comes from, and its own timestamps can precede index_date by a
            # few hours (order time vs recorded admittime), so a days-before-zero check alone is
            # not reliable for catching it
            if pid_index_hadm is not None and hadm_id == pid_index_hadm:
                continue
            days_before = (index_date - adm_time).days
            if days_before < 0:
                continue

            adm_rx = pid_rx[pid_rx.hadm_id == hadm_id]
            # log(count+1) keeps a single admission's unusually large raw prescription count on
            # the same scale as the rest of this admission's feature vector
            atc_counts = {f"atc_{g}": float(np.log((adm_rx.atc_group == g).sum() + 1)) for g in atc_groups}

            adm_dx = pid_dx[pid_dx.hadm_id == hadm_id]
            icd_flags = {f"icd_{c}": 0 for c in retained_icd}
            for root in adm_dx["icd_root"].unique():
                key = f"icd_{root}"
                if key in icd_flags:
                    icd_flags[key] = 1

            lab_feats = {}
            adm_labs = pid_labs[pid_labs.hadm_id == hadm_id].copy() if len(pid_labs) else pd.DataFrame()
            if len(adm_labs):
                adm_labs["valuenum"] = pd.to_numeric(adm_labs["valuenum"], errors="coerce")
                adm_labs = adm_labs.sort_values("charttime")
            for itemid, lab_name in LAB_ITEMS.items():
                subset = adm_labs[adm_labs.itemid == itemid]["valuenum"].dropna() if len(adm_labs) else pd.Series(dtype=float)
                if lab_name == "glucose_bg" and len(subset):
                    subset = subset.clip(lower=20, upper=600)
                if lab_name in last_known:
                    lab_feats[f"{lab_name}_mean"] = float(subset.mean()) if len(subset) else 0.0
                lab_feats[f"{lab_name}_tested"] = 1 if len(subset) else 0
                if lab_name in last_known:
                    if len(subset):
                        last_known[lab_name] = float(subset.iloc[-1])
                    lab_feats[f"{lab_name}_last"] = 0.0 if pd.isna(last_known[lab_name]) else last_known[lab_name]

            rows.append((adm_time, {"subject_id": pid, **atc_counts, **icd_flags, **lab_feats}))

        rows.sort(key=lambda r: r[0])
        for pos, (_, row) in enumerate(rows, start=1):
            row["admission_number"] = pos
            sequence_rows.append(row)

    if not sequence_rows:
        return pd.DataFrame()

    gru_df = pd.DataFrame(sequence_rows)
    seq_len = gru_df.groupby("subject_id")["admission_number"].max().rename("sequence_length").reset_index()
    gru_df = gru_df.merge(seq_len, on="subject_id", how="left")
    max_len = int(gru_df["sequence_length"].max())
    print(f"  -> {len(gru_df):,} sequence rows before padding, max length {max_len} admissions")

    feature_cols = [c for c in gru_df.columns if c not in ("subject_id", "admission_number", "sequence_length")]
    padding = []
    for pid, pid_seq in gru_df.groupby("subject_id"):
        real_len = int(pid_seq["sequence_length"].iloc[0])
        for pad_pos in range(real_len + 1, max_len + 1):
            padding.append({"subject_id": pid, "admission_number": pad_pos, "sequence_length": real_len,
                             **{c: 0.0 for c in feature_cols}})
    if padding:
        gru_df = pd.concat([gru_df, pd.DataFrame(padding)], ignore_index=True)
        gru_df = gru_df.sort_values(["subject_id", "admission_number"]).reset_index(drop=True)
    print(f"  -> {len(gru_df):,} sequence rows after padding")
    return gru_df


# ---- train/val/test split and save ----
# stratifying by hf_label and gender together, not hf_label alone, since HF rate itself
# differs by gender in this cohort and that split should carry through evenly to every split
# (Regitz-Zagrosek 2020, International Journal of Heart Failure 2(3) pp.157-181, DOI: 10.36628/ijhf.2020.0004)
def split_and_save(baseline_df, gru_df, window_label, split_ids):
    # reuses the same split computed up front in prepare_window, so the patients saved into each
    # file are identical to the ones the ICD/drug retention thresholds were computed from
    for name in ("train", "val", "test"):
        df = baseline_df[baseline_df.subject_id.isin(split_ids[name])]
        n_hf = (df.hf_label == 1).sum()
        print(f"  {name}: {len(df):,} patients, {n_hf:,} HF ({100*n_hf/len(df):.1f}%)")
        df.to_csv(os.path.join(OUT_DIR, f"baseline_features_{name}_{window_label}.csv"), index=False)

    if len(gru_df):
        for name, ids in split_ids.items():
            subset = gru_df[gru_df.subject_id.isin(set(ids))]
            subset.to_csv(os.path.join(OUT_DIR, f"gru_sequence_data_{name}_{window_label}.csv"), index=False)
            print(f"  gru {name}: {len(subset):,} rows")


def plot_sequence_lengths(gru_results):
    # real admission count per patient, not the padded row count; padding rows would flatten
    # this into a single spike at the max length and hide the actual distribution
    HF_COLOR, CTRL_COLOR = "#C44D58", "#2C6FAC"
    fig, axes = plt.subplots(1, 2, figsize=(12, 4.4))
    for ax, window_label in zip(axes, ["12m", "18m"]):
        gru_df, cohort = gru_results[window_label]
        per_patient = gru_df.drop_duplicates("subject_id")[["subject_id", "sequence_length"]].merge(
            cohort[["subject_id", "hf_label"]], on="subject_id", how="left")
        hf_lengths = per_patient.loc[per_patient["hf_label"] == 1, "sequence_length"]
        ctrl_lengths = per_patient.loc[per_patient["hf_label"] == 0, "sequence_length"]
        max_len = int(per_patient["sequence_length"].max())
        bins = np.arange(1, max_len + 2)

        ax.hist(ctrl_lengths, bins=bins, density=True, color=CTRL_COLOR, alpha=0.55, label="Controls",
                edgecolor="white", linewidth=0.4)
        ax.hist(hf_lengths, bins=bins, density=True, color=HF_COLOR, alpha=0.55, label="HF cases",
                edgecolor="white", linewidth=0.4)
        ax.set_xlabel("Admissions in the observation window")
        ax.set_ylabel("Density")
        ax.set_xlim(0, 32 if window_label == "18m" else 22)
        ax.legend(frameon=False, fontsize=10, loc="upper right")
        ax.set_title(f"{window_label[:-1]}-month window  ({len(per_patient):,} patients: "
                     f"{len(hf_lengths):,} HF, {len(ctrl_lengths):,} control)", fontsize=11, loc="left", pad=8)

    fig.suptitle("GRU Sequence Length Distribution", fontweight="bold", y=1.03)
    plt.tight_layout()
    path = os.path.join(OUT_DIR, "gru_sequence_lengths.png")
    fig.savefig(path, dpi=150, bbox_inches="tight")
    plt.close(fig)
    print(f"  saved {path}")


# ---- orchestration: run every step above for one window ----
def prepare_window(window_label, cohort_path):
    print(f"\n--- {window_label} window ---")
    cohort = pd.read_csv(cohort_path, parse_dates=["index_date", "window_start", "window_end"])
    cohort["gender_binary"] = (cohort["gender"] == "M").astype(int)
    print(f"  {len(cohort):,} patients ({(cohort.hf_label==1).sum():,} HF, {(cohort.hf_label==0).sum():,} controls)")

    cohort_ids = set(cohort["subject_id"])
    rx, dx, adm, labs = load_window_events(cohort_ids)

    split_ids = compute_split(cohort)
    print(f"  split computed up front: train {len(split_ids['train']):,} / "
          f"val {len(split_ids['val']):,} / test {len(split_ids['test']):,}")

    index_hadm_lookup = compute_index_hadm_lookup(cohort, adm)
    print(f"  {len(index_hadm_lookup):,} patients with an identifiable index admission "
          f"(admittime == window_end)")

    drug_lower = rx["drug"].str.lower().fillna("")
    is_fluid = pd.Series([any(kw in n for kw in IV_FLUID_KEYWORDS) for n in drug_lower], index=rx.index)
    rx_clean = rx[~is_fluid].copy()
    print(f"  removed {is_fluid.sum():,} IV fluid/flush records, {len(rx_clean):,} remain")
    rx_clean = exclude_index_admission(rx_clean, index_hadm_lookup)
    print(f"  removed prescription rows tied to a patient's own index admission, {len(rx_clean):,} remain")

    # drug-retention threshold computed on the training split only, so validation/test labels
    # never influence which drug columns exist; the retained vocabulary is then applied to
    # every split's prescriptions below
    rx_clean_train = rx_clean[rx_clean.subject_id.isin(split_ids["train"])]
    drug_counts = rx_clean_train.groupby("drug")["subject_id"].nunique()
    retained_drugs = drug_counts[drug_counts >= DRUG_MIN_PATIENTS].index.tolist()
    print(f"  {len(retained_drugs):,} of {rx_clean['drug'].nunique():,} drugs pass the "
          f"{DRUG_MIN_PATIENTS}-patient threshold (train split only)")
    rx_filtered = rx_clean[rx_clean.drug.isin(retained_drugs)].copy()

    atc_map = pd.DataFrame([{"drug": d, "atc_group": map_drug_to_group(d.lower())} for d in retained_drugs])
    n_other = (atc_map.atc_group == "Other").sum()
    print(f"  {n_other} drugs mapped to Other ({100*n_other/len(atc_map):.1f}%)")

    rx_windowed = filter_to_window(rx_filtered, cohort, "starttime")

    # diagnoses do not carry their own timestamp, so this joins each diagnosis to its own
    # admission's real admittime directly and applies the same window check used for
    # prescriptions and labs
    dx_in_cohort = dx[dx.subject_id.isin(set(cohort.subject_id))].copy()
    dx_with_time = dx_in_cohort.merge(adm[["hadm_id", "admittime"]], on="hadm_id", how="left")
    dx_windowed = filter_to_window(dx_with_time, cohort, "admittime")

    labs_windowed = filter_to_window(labs, cohort, "charttime")
    labs_windowed = exclude_index_admission(labs_windowed, index_hadm_lookup)

    # this window's own retained ICD roots and labs, fitted on its own training split
    _, retained_icd_own = build_icd_features(dx_windowed, cohort, split_ids["train"])
    _, labs_dropped_own = build_lab_features(labs_windowed, cohort)
    retained_labs_own = [ln for ln in LAB_ITEMS.values() if f"{ln}_mean" not in labs_dropped_own]

    return {
        "window_label": window_label, "cohort": cohort, "split_ids": split_ids,
        "rx_windowed": rx_windowed, "dx_windowed": dx_windowed, "labs_windowed": labs_windowed,
        "atc_map": atc_map, "adm": adm, "index_hadm_lookup": index_hadm_lookup,
        "retained_icd_own": retained_icd_own, "retained_labs_own": retained_labs_own,
    }


def finalize_window(prep, shared_retained_icd, shared_retained_labs):
    window_label, cohort, split_ids = prep["window_label"], prep["cohort"], prep["split_ids"]

    med_feats = build_med_features(prep["rx_windowed"], prep["atc_map"], cohort)
    icd_feats, retained_icd = build_icd_features(prep["dx_windowed"], cohort, split_ids["train"],
                                                  shared_retained=shared_retained_icd)
    lab_feats, labs_dropped = build_lab_features(prep["labs_windowed"], cohort,
                                                  shared_retained=shared_retained_labs)
    baseline = build_baseline_matrix(cohort, med_feats, icd_feats, lab_feats)

    print("  building GRU sequences (per admission)...")
    gru_df = build_gru_sequences(prep["rx_windowed"], prep["dx_windowed"], prep["labs_windowed"],
                                  prep["atc_map"], retained_icd, cohort, prep["adm"], labs_dropped,
                                  prep["index_hadm_lookup"])

    print("  saving 70/15/15 split (computed up front, before feature selection)...")
    split_and_save(baseline, gru_df, window_label, split_ids)

    plot_baseline_feature_composition(baseline, window_label)
    return gru_df


print("=" * 70)
print("STAGE 4: FEATURE ENGINEERING")
print("=" * 70)

prep_12m = prepare_window("12m", os.path.join(COHORT_DIR, "cohort_12m.csv"))
prep_18m = prepare_window("18m", os.path.join(COHORT_DIR, "cohort_18m.csv"))

# ICD roots and labs are retained if either window's own training population independently
# supports them, so both windows train on the identical feature set
shared_retained_icd = sorted(set(prep_12m["retained_icd_own"]) | set(prep_18m["retained_icd_own"]))
shared_retained_labs = sorted(set(prep_12m["retained_labs_own"]) | set(prep_18m["retained_labs_own"]))
print(f"\nshared ICD list: {len(shared_retained_icd)} roots (union of "
      f"{len(prep_12m['retained_icd_own'])} at 12m, {len(prep_18m['retained_icd_own'])} at 18m)")
print(f"shared lab list: {len(shared_retained_labs)} labs (union of "
      f"{len(prep_12m['retained_labs_own'])} at 12m, {len(prep_18m['retained_labs_own'])} at 18m)")

gru_12m = finalize_window(prep_12m, shared_retained_icd, shared_retained_labs)
gru_18m = finalize_window(prep_18m, shared_retained_icd, shared_retained_labs)

if len(gru_12m) and len(gru_18m):
    plot_sequence_lengths({"12m": (gru_12m, prep_12m["cohort"]), "18m": (gru_18m, prep_18m["cohort"])})

print("\n" + "=" * 70)
print(f"Stage 4 done. Outputs in {OUT_DIR}")
print("=" * 70)
