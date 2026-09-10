# Human-readable label lookups for MIMIC-IV-derived feature columns.
#
# Lifted verbatim from the dissertation's assets/08_neo4j_graph_creation.py (lines 32-125),
# which builds these purely as string dictionaries with no Neo4j/pandas dependency of their
# own. Reused here unchanged so the live demo and the static results pages describe features
# in exactly the same language as the original research.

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


def feature_to_name(col):
    """Route any raw column name from the 195-feature schema to a human-readable label."""
    if col.startswith("icd_"):
        return icd_to_name(col)
    if col.endswith("_mean") or col.endswith("_last"):
        return lab_to_name(col)
    if col.endswith("_tested"):
        return lab_to_name(col[: -len("_tested")] + "_mean").replace("(mean)", "(tested)")
    if col == "polypharmacy_count":
        return "Polypharmacy (distinct drug count)"
    if col == "gender_binary":
        return "Gender (male=1)"
    return drug_to_name(col)
