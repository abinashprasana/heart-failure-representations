# Purpose: load the MIMIC-IV patient-journey graph (12-month and 18-month windows) into
#          Neo4j with human-readable node labels applied at creation time
#
# NOTE (portfolio copy): the original script's Neo4j connection used hardcoded plaintext
# credentials pointing at a local Neo4j Desktop instance. Those credentials have been replaced
# below with environment-variable reads before this file was published, since a real (if
# low-value, localhost-only) password should never sit in a public repository. No other logic
# in this file was changed.

import os
import sys
import logging
import warnings
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
warnings.filterwarnings("ignore")
# routine deprecation notices from the Neo4j server itself, not a fault in the queries below
logging.getLogger("neo4j.notifications").setLevel(logging.ERROR)

import numpy as np
import pandas as pd
from neo4j import GraphDatabase

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "Data", "baseline")
OUT_DIR  = os.path.join(BASE_DIR, "outputs")
os.makedirs(OUT_DIR, exist_ok=True)

# credentials read from environment, not hardcoded (redacted for the public portfolio copy)
NEO4J_URI      = os.environ.get("NEO4J_URI", "bolt://127.0.0.1:7687")
NEO4J_USER     = os.environ.get("NEO4J_USER", "neo4j")
NEO4J_PASSWORD = os.environ.get("NEO4J_PASSWORD")
NEO4J_DATABASE = os.environ.get("NEO4J_DATABASE", "neo4j")
if not NEO4J_PASSWORD:
    print("  NEO4J_PASSWORD environment variable not set; set it before running this script.")
    sys.exit(1)

BATCH_SIZE = 200  # patients per batch; tune down if Neo4j Desktop runs out of heap


# ICD-to-clinical-name mapping for graph node labels; codes not in the map display as 'Diagnosis: XXX'
ICD_NAME_MAP = {
    "icd_428": "Heart Failure",
    "icd_427": "Cardiac Dysrhythmia",
    "icd_425": "Cardiomyopathy",
    "icd_410": "Myocardial Infarction",
    "icd_412": "Old Myocardial Infarction",
    "icd_414": "Coronary Artery Disease",
    "icd_401": "Hypertension",
    "icd_402": "Hypertensive Heart Disease",
    "icd_403": "Hypertensive Heart Disease",
    "icd_429": "Ill-defined Heart Disease",
    "icd_440": "Atherosclerosis",
    "icd_443": "Peripheral Vascular Disease",
    "icd_250": "Diabetes Mellitus",
    "icd_272": "High Cholesterol",
    "icd_275": "Mineral Metabolism Disorder",
    "icd_276": "Electrolyte Disorder",
    "icd_285": "Anaemia",
    "icd_288": "White Blood Cell Disorder",
    "icd_300": "Anxiety Disorder",
    "icd_305": "Non-dependent Drug Abuse",
    "icd_311": "Depression",
    "icd_338": "Chronic Pain",
    "icd_357": "Neuropathy",
    "icd_496": "Chronic Airway Obstruction",
    "icd_507": "Pneumonitis",
    "icd_518": "Pulmonary Condition",
    "icd_530": "Oesophageal Condition",
    "icd_584": "Acute Kidney Failure",
    "icd_585": "Chronic Kidney Disease",
    "icd_682": "Skin Infection",
    "icd_707": "Pressure Ulcer",
    "icd_715": "Osteoarthrosis",
    "icd_724": "Back and Spine Problems",
    "icd_729": "Soft Tissue Disorder",
    "icd_780": "General Symptoms",
    "icd_785": "Cardiovascular Symptoms",
    "icd_786": "Respiratory Symptoms",
    "icd_787": "Gastrointestinal Symptoms",
    "icd_789": "Abdominal Pain",
    "icd_790": "Abnormal Lab Findings",
    "icd_799": "Other Conditions",
    "icd_008": "Intestinal Infection",
    "icd_041": "Bacterial Infection",
    "icd_996": "Complications of Procedure",
    "icd_V15": "Personal Health History",
    "icd_V43": "Organ or Tissue Replacement",
    "icd_V44": "Artificial Opening Status",
    "icd_V45": "Post-procedure Status",
    "icd_V58": "Follow-up Care",
    "icd_E84": "Drug Adverse Effect",
    "icd_E87": "Electrolyte Complication",
    "icd_E93": "Other External Cause",
}

# lab name special cases: standard acronyms should stay uppercase, not be title-cased
LAB_SPECIAL_CASES = {
    "bun_mean":   "BUN (mean)",
    "mcv_mean":   "MCV (mean)",
    "mch_mean":   "MCH (mean)",
    "rbc_mean":   "RBC (mean)",
    "wbc_mean":   "WBC (mean)",
    "inr_mean":   "INR (mean)",
    "bun_last":   "BUN (last)",
    "mcv_last":   "MCV (last)",
    "mch_last":   "MCH (last)",
    "rbc_last":   "RBC (last)",
    "wbc_last":   "WBC (last)",
    "inr_last":   "INR (last)",
}


# ---- readable-name helpers for graph node labels ----
def icd_to_name(code):
    return ICD_NAME_MAP.get(code, "Diagnosis: " + code.replace("icd_", ""))


def drug_to_name(group):
    name = group.replace("_", " ")
    if "Analgesics" in name:
        return "Opioids / Analgesics"
    if "HF Vasodilators" in name:
        return "Hydralazine / Isosorbide Nitrates"
    return name


def lab_to_name(lab):
    if lab in LAB_SPECIAL_CASES:
        return LAB_SPECIAL_CASES[lab]
    if lab.endswith("_mean"):
        return lab[:-5].replace("_", " ").title() + " (mean)"
    if lab.endswith("_last"):
        return lab[:-5].replace("_", " ").title() + " (last)"
    return lab.replace("_", " ").title()


# ---- connect to Neo4j and set up uniqueness constraints ----
print("connecting to Neo4j MIMIC-IV instance ...")
try:
    driver = GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASSWORD))
    driver.verify_connectivity()
    print(f"  connected: {NEO4J_URI}  database: {NEO4J_DATABASE}")
except Exception as conn_err:
    print(f"  Neo4j connection failed: {conn_err}")
    print("  check: Neo4j is running and NEO4J_URI/NEO4J_USER/NEO4J_PASSWORD are set correctly")
    sys.exit(1)

print("creating uniqueness constraints ...")
constraint_queries = [
    "CREATE CONSTRAINT IF NOT EXISTS FOR (p:Patient)     REQUIRE p.subject_id   IS UNIQUE",
    "CREATE CONSTRAINT IF NOT EXISTS FOR (a:Admission)   REQUIRE a.admission_key IS UNIQUE",
    "CREATE CONSTRAINT IF NOT EXISTS FOR (c:Condition)   REQUIRE c.code          IS UNIQUE",
    "CREATE CONSTRAINT IF NOT EXISTS FOR (d:Drug)        REQUIRE d.group         IS UNIQUE",
    "CREATE CONSTRAINT IF NOT EXISTS FOR (o:Observation) REQUIRE o.lab           IS UNIQUE",
    "CREATE CONSTRAINT IF NOT EXISTS FOR (oc:Outcome)    REQUIRE oc.label        IS UNIQUE",
]
with driver.session(database=NEO4J_DATABASE) as session:
    for q in constraint_queries:
        session.run(q)
print(f"  {len(constraint_queries)} constraints created")


def load_window(window):
    print(f"\n{'=' * 60}")
    print(f"{window} window")
    print("=" * 60)

    print("loading GRU sequence data ...")
    gru_train = pd.read_csv(os.path.join(DATA_DIR, f"gru_sequence_data_train_{window}.csv"))
    gru_test  = pd.read_csv(os.path.join(DATA_DIR, f"gru_sequence_data_test_{window}.csv"))
    df_raw    = pd.concat([gru_train, gru_test], ignore_index=True)
    print(f"  total rows before padding filter: {len(df_raw)}")

    # filtering padded rows before loading, otherwise Neo4j ends up with fake admission nodes;
    # sequence_length stores how many real admissions each patient has
    df = df_raw[df_raw["admission_number"] <= df_raw["sequence_length"]].copy()
    print(f"  rows after removing padded admissions: {len(df)}")
    print(f"  unique patients in sequences: {df['subject_id'].nunique()}")

    # hf_label and gender_binary are not stored in the GRU sequence CSV, so they are joined from
    # the baseline feature matrix, which is built for flat per-patient modelling and has both
    print("joining hf_label and gender_binary from baseline feature matrices ...")
    base_train = pd.read_csv(os.path.join(DATA_DIR, f"baseline_features_train_{window}.csv"),
                              usecols=["subject_id", "hf_label", "gender_binary"])
    base_test  = pd.read_csv(os.path.join(DATA_DIR, f"baseline_features_test_{window}.csv"),
                              usecols=["subject_id", "hf_label", "gender_binary"])
    base_val   = pd.read_csv(os.path.join(DATA_DIR, f"baseline_features_val_{window}.csv"),
                              usecols=["subject_id", "hf_label", "gender_binary"])
    base_all   = pd.concat([base_train, base_val, base_test], ignore_index=True).drop_duplicates("subject_id")

    df = df.merge(base_all, on="subject_id", how="left")
    n_missing_label = df["hf_label"].isna().sum()
    if n_missing_label > 0:
        print(f"  warning: {n_missing_label} rows could not be matched to a baseline label, "
              f"these will be assigned hf_label = 0")

    atc_cols      = [c for c in df.columns if c.startswith("atc_")]
    icd_cols      = [c for c in df.columns if c.startswith("icd_")]
    lab_mean_cols = [c for c in df.columns if c.endswith("_mean")]
    print(f"  {len(atc_cols)} ATC columns, {len(icd_cols)} ICD columns, {len(lab_mean_cols)} lab mean columns")

    # synthetic admission key (subject_id + admission_number), unambiguous within this dataset
    # and avoids re-joining the raw MIMIC tables just to get a real hadm_id; the 18-month window
    # gets its own "_18m_" tag so the two windows' admission chains never collide
    if window == "12m":
        df["admission_key"] = df["subject_id"].astype(str) + "_" + df["admission_number"].astype(str)
    else:
        df["admission_key"] = df["subject_id"].astype(str) + "_18m_" + df["admission_number"].astype(str)
    print(f"  unique admissions: {df['admission_key'].nunique()}")

    # ---- shared vocabulary nodes: Condition, Drug, Observation, Outcome ----
    # Reference: Jeon, S. (2025) medRxiv DOI: 10.1101/2025.07.20.25322556
    # node schema (Patient-Admission-Condition/Drug/Observation/Outcome) follows this paper
    print("creating shared Condition nodes with readable ICD names ...")
    n_icd_mapped, n_icd_generic = 0, 0
    with driver.session(database=NEO4J_DATABASE) as session:
        for icd in icd_cols:
            readable = icd_to_name(icd)
            if icd in ICD_NAME_MAP:
                n_icd_mapped += 1
            else:
                n_icd_generic += 1
            session.run(
                "MERGE (c:Condition {code: $code}) ON CREATE SET c.name = $name",
                code=icd, name=readable,
            )
    print(f"  {len(icd_cols)} Condition nodes created: {n_icd_mapped} mapped, {n_icd_generic} generic fallback")

    print("creating shared Drug nodes with readable ATC names ...")
    with driver.session(database=NEO4J_DATABASE) as session:
        for atc in atc_cols:
            group    = atc.replace("atc_", "")
            readable = drug_to_name(group)
            session.run(
                "MERGE (d:Drug {group: $grp}) ON CREATE SET d.name = $name",
                grp=group, name=readable,
            )
    print(f"  {len(atc_cols)} Drug nodes created with readable names")

    print("creating shared Observation nodes with readable lab names ...")
    with driver.session(database=NEO4J_DATABASE) as session:
        for lab in lab_mean_cols:
            readable = lab_to_name(lab)
            session.run(
                "MERGE (o:Observation {lab: $lab}) ON CREATE SET o.name = $name",
                lab=lab, name=readable,
            )
    print(f"  {len(lab_mean_cols)} Observation nodes created with readable names")

    print("creating Outcome nodes ...")
    with driver.session(database=NEO4J_DATABASE) as session:
        session.run("MERGE (oc:Outcome {label: 'HF'}) ON CREATE SET oc.hf_label = 1, oc.name = 'Heart Failure'")
        session.run("MERGE (oc:Outcome {label: 'No_HF'}) ON CREATE SET oc.hf_label = 0, oc.name = 'No Heart Failure'")
    print("  2 Outcome nodes created (Heart Failure, No Heart Failure)")

    # ---- per-patient Admission nodes and NEXT edges (patient journey) ----
    # Reference: Boll et al. (2024) arXiv:2411.19742
    # NEXT edges between admissions capture the sequential patient journey structure used later by GraphSAGE
    patients      = df["subject_id"].unique()
    n_patients    = len(patients)
    n_batches     = (n_patients + BATCH_SIZE - 1) // BATCH_SIZE
    patients_done = 0

    print(f"processing {n_patients} patients in batches of {BATCH_SIZE} ({n_batches} batches total) ...")

    for batch_idx in range(n_batches):
        batch_patients = patients[batch_idx * BATCH_SIZE: (batch_idx + 1) * BATCH_SIZE]

        with driver.session(database=NEO4J_DATABASE) as session:
            for pid in batch_patients:
                pat_df      = df[df["subject_id"] == pid].sort_values("admission_number")
                hf_label    = int(pat_df["hf_label"].iloc[0]) if not pd.isna(pat_df["hf_label"].iloc[0]) else 0
                gender      = int(pat_df["gender_binary"].iloc[0]) if "gender_binary" in pat_df.columns else -1
                pat_display = "HF Patient" if hf_label == 1 else "Control Patient"
                pat_name    = f"Patient {int(pid)}"

                session.run(
                    "MERGE (p:Patient {subject_id: $sid}) "
                    "ON CREATE SET p.hf_label = $hf, p.gender = $gender, "
                    "              p.name = $name, p.display = $display",
                    sid=int(pid), hf=hf_label, gender=gender, name=pat_name, display=pat_display,
                )

                adm_rows = list(pat_df.iterrows())

                for i, (_, row) in enumerate(adm_rows):
                    adm_key  = str(row["admission_key"])
                    adm_name = f"Admission {int(row['admission_number'])}"
                    if window == "18m":
                        adm_name += " (18m)"

                    session.run(
                        "MERGE (a:Admission {admission_key: $ak}) "
                        "ON CREATE SET a.subject_id = $sid, "
                        "              a.admission_number = $an, "
                        "              a.hf_label = $hf, "
                        "              a.name = $name, "
                        "              a.window = $window",
                        ak=adm_key, sid=int(pid), an=int(row["admission_number"]), hf=hf_label,
                        name=adm_name, window=window,
                    )

                    session.run(
                        "MATCH (p:Patient {subject_id: $sid}) "
                        "MATCH (a:Admission {admission_key: $ak}) "
                        "MERGE (p)-[:HAS_ADMISSION]->(a)",
                        sid=int(pid), ak=adm_key,
                    )

                    if i > 0:
                        prev_adm_key = str(adm_rows[i - 1][1]["admission_key"])
                        session.run(
                            "MATCH (a1:Admission {admission_key: $ak1}) "
                            "MATCH (a2:Admission {admission_key: $ak2}) "
                            "MERGE (a1)-[:NEXT]->(a2)",
                            ak1=prev_adm_key, ak2=adm_key,
                        )

                    icd_present = [icd for icd in icd_cols if row[icd] == 1]
                    if icd_present:
                        session.run(
                            "MATCH (a:Admission {admission_key: $ak}) "
                            "UNWIND $codes AS code "
                            "MATCH (c:Condition {code: code}) "
                            "MERGE (a)-[:HAS_CONDITION]->(c)",
                            ak=adm_key, codes=icd_present,
                        )

                    # atc_ columns store log(count+1), not the raw count directly, so presence is
                    # a float comparison and the real count is recovered with expm1 for the graph
                    drugs_present = [
                        {"group": atc.replace("atc_", ""), "count": int(round(np.expm1(row[atc])))}
                        for atc in atc_cols if row[atc] > 0
                    ]
                    if drugs_present:
                        session.run(
                            "MATCH (a:Admission {admission_key: $ak}) "
                            "UNWIND $drugs AS drug "
                            "MATCH (d:Drug {group: drug.group}) "
                            "MERGE (a)-[r:HAS_DRUG]->(d) "
                            "SET r.count = drug.count",
                            ak=adm_key, drugs=drugs_present,
                        )

                    labs_present = [
                        {"lab": lab, "value": float(row[lab])}
                        for lab in lab_mean_cols if pd.notna(row[lab]) and row[lab] != 0.0
                    ]
                    if labs_present:
                        session.run(
                            "MATCH (a:Admission {admission_key: $ak}) "
                            "UNWIND $labs AS lab_item "
                            "MATCH (o:Observation {lab: lab_item.lab}) "
                            "MERGE (a)-[r:HAS_OBSERVATION]->(o) "
                            "SET r.value = lab_item.value",
                            ak=adm_key, labs=labs_present,
                        )

                    outcome_label = "HF" if hf_label == 1 else "No_HF"
                    session.run(
                        "MATCH (a:Admission {admission_key: $ak}) "
                        "MATCH (oc:Outcome {label: $label}) "
                        "MERGE (a)-[:HAS_OUTCOME]->(oc)",
                        ak=adm_key, label=outcome_label,
                    )

            patients_done += len(batch_patients)

        print(f"  batch {batch_idx + 1}/{n_batches} complete, {patients_done} patients loaded")

    # ---- summary counts and report file ----
    print("graph loading complete, running summary queries ...")
    with driver.session(database=NEO4J_DATABASE) as session:
        node_result = session.run(
            "MATCH (n) WHERE n.is_schema IS NULL OR n.is_schema = false "
            "RETURN labels(n)[0] AS label, count(n) AS cnt ORDER BY cnt DESC"
        )
        node_counts = {r["label"]: r["cnt"] for r in node_result}

        rel_result = session.run("MATCH ()-[r]->() RETURN type(r) AS rel_type, count(r) AS cnt ORDER BY cnt DESC")
        rel_counts = {r["rel_type"]: r["cnt"] for r in rel_result}

    print(f"  node counts: {node_counts}")
    print(f"  relationship counts: {rel_counts}")

    summary_lines = [
        f"Neo4j Graph Summary: MIMIC-IV {window} Patient Journey",
        "=" * 56,
        "",
        f"Source data: gru_sequence_data_train_{window}.csv + gru_sequence_data_test_{window}.csv",
        f"Patients loaded:               {n_patients}",
        f"Real admissions (post-filter): {df['admission_key'].nunique()}",
        f"ATC Drug node types:           {len(atc_cols)}",
        f"ICD Condition types:           {len(icd_cols)} ({n_icd_mapped} mapped, {n_icd_generic} generic)",
        f"Lab Observation types:         {len(lab_mean_cols)}",
        "",
        "Node counts:",
    ]
    for label, cnt in sorted(node_counts.items(), key=lambda x: -x[1]):
        summary_lines.append(f"  {label}: {cnt:,}")

    summary_lines += ["", "Relationship counts:"]
    for rel_type, cnt in sorted(rel_counts.items(), key=lambda x: -x[1]):
        summary_lines.append(f"  {rel_type}: {cnt:,}")

    summary_path = os.path.join(OUT_DIR, f"neo4j_graph_summary_{window}.txt")
    with open(summary_path, "w", encoding="utf-8") as fh:
        fh.write("\n".join(summary_lines))
    print(f"  summary saved: {summary_path}")
    print(f"{window} window loaded into Neo4j")


# ---- run both windows, then inspect the final schema ----
load_window("12m")
load_window("18m")

print("\nviewing graph schema ...")
with driver.session(database=NEO4J_DATABASE) as session:
    schema_result = list(session.run("CALL db.schema.visualization()"))
for row in schema_result:
    print("nodes:", row["nodes"])
    print("relationships:", row["relationships"])

driver.close()
print("\ndriver closed")
