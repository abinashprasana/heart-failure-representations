/**
 * Human-readable names for the raw feature columns.
 *
 * Started from the maps in the study's 08_neo4j_graph_creation.py, then checked against the
 * official ICD titles: 403, E84 and E93 were mislabelled there, and 86 codes had no name.
 *
 * The study truncates ICD-9 and ICD-10 codes to a shared three-character root, so a few roots
 * cover two meanings. E87 and E88 name both; elsewhere the clinically relevant one is used.
 */

const ICD_NAMES: Record<string, string> = {
  icd_008: "Intestinal infection",
  icd_038: "Septicaemia",
  icd_041: "Bacterial infection",
  icd_244: "Acquired hypothyroidism",
  icd_250: "Diabetes mellitus",
  icd_272: "High cholesterol",
  icd_274: "Gout",
  icd_275: "Mineral metabolism disorder",
  icd_276: "Electrolyte disorder",
  icd_278: "Overweight and obesity",
  icd_280: "Iron deficiency anaemia",
  icd_285: "Anaemia",
  icd_287: "Low platelets and bleeding disorders",
  icd_288: "White blood cell disorder",
  icd_300: "Anxiety disorder",
  icd_305: "Non-dependent drug abuse",
  icd_311: "Depression",
  icd_327: "Organic sleep disorder",
  icd_338: "Chronic pain",
  icd_357: "Neuropathy",
  icd_362: "Retinal disorder",
  icd_401: "Hypertension",
  icd_402: "Hypertensive heart disease",
  icd_403: "Hypertensive chronic kidney disease",
  icd_410: "Myocardial infarction",
  icd_412: "Old myocardial infarction",
  icd_414: "Coronary artery disease",
  icd_424: "Heart valve disorder",
  icd_425: "Cardiomyopathy",
  icd_427: "Cardiac dysrhythmia",
  icd_429: "Ill-defined heart disease",
  icd_440: "Atherosclerosis",
  icd_443: "Peripheral vascular disease",
  icd_458: "Hypotension",
  icd_486: "Pneumonia",
  icd_493: "Asthma",
  icd_496: "Chronic airway obstruction",
  icd_507: "Pneumonitis",
  icd_511: "Pleural effusion",
  icd_518: "Pulmonary condition",
  icd_530: "Oesophageal condition",
  icd_564: "Functional bowel disorder",
  icd_571: "Chronic liver disease",
  icd_584: "Acute kidney failure",
  icd_585: "Chronic kidney disease",
  icd_599: "Urinary tract disorder",
  icd_600: "Enlarged prostate",
  icd_682: "Skin infection",
  icd_707: "Pressure ulcer",
  icd_715: "Osteoarthrosis",
  icd_724: "Back and spine problems",
  icd_729: "Soft tissue disorder",
  icd_733: "Bone and cartilage disorder",
  icd_780: "General symptoms",
  icd_782: "Skin symptoms",
  icd_785: "Cardiovascular symptoms",
  icd_786: "Respiratory symptoms",
  icd_787: "Gastrointestinal symptoms",
  icd_788: "Urinary symptoms",
  icd_789: "Abdominal pain",
  icd_790: "Abnormal lab findings",
  icd_799: "Other conditions",
  icd_995: "Systemic reaction or inflammation",
  icd_996: "Complications of procedure",
  icd_997: "Complications affecting body systems",
  icd_998: "Other surgical complications",
  icd_A41: "Sepsis",
  icd_B95: "Streptococcal or staphylococcal infection",
  icd_B96: "Other bacterial infection",
  icd_D50: "Iron deficiency anaemia",
  icd_D62: "Anaemia after acute bleeding",
  icd_D63: "Anaemia in chronic disease",
  icd_D64: "Other anaemia",
  icd_D68: "Coagulation defect",
  icd_D69: "Low platelets and bleeding disorders",
  icd_D72: "White blood cell disorder",
  icd_E03: "Hypothyroidism",
  icd_E11: "Type 2 diabetes",
  icd_E66: "Overweight and obesity",
  icd_E78: "High cholesterol",
  icd_E83: "Mineral metabolism disorder",
  icd_E84: "Place of occurrence",
  icd_E86: "Volume depletion",
  icd_E87: "Electrolyte disorder or procedure reaction",
  icd_E88: "Metabolic disorder or accidental fall",
  icd_E93: "Drug adverse effect",
  icd_F17: "Nicotine dependence",
  icd_F32: "Depression",
  icd_F41: "Anxiety disorder",
  icd_G47: "Sleep disorder",
  icd_G89: "Pain disorder",
  icd_I10: "Hypertension",
  icd_I12: "Hypertensive chronic kidney disease",
  icd_I25: "Chronic ischaemic heart disease",
  icd_I48: "Atrial fibrillation or flutter",
  icd_I95: "Hypotension",
  icd_J18: "Pneumonia",
  icd_J44: "Chronic obstructive pulmonary disease",
  icd_J45: "Asthma",
  icd_J96: "Respiratory failure",
  icd_K21: "Gastro-oesophageal reflux",
  icd_K59: "Functional bowel disorder",
  icd_M54: "Back pain",
  icd_M79: "Soft tissue disorder",
  icd_N17: "Acute kidney failure",
  icd_N18: "Chronic kidney disease",
  icd_N39: "Urinary tract disorder",
  icd_N40: "Enlarged prostate",
  icd_R00: "Abnormal heartbeat",
  icd_R07: "Throat and chest pain",
  icd_R09: "Circulatory and respiratory symptoms",
  icd_R19: "Digestive symptoms",
  icd_R33: "Urinary retention",
  icd_T45: "Reaction to systemic or blood agents",
  icd_V10: "History of cancer",
  icd_V12: "History of other disease",
  icd_V15: "Personal health history",
  icd_V43: "Organ or tissue replacement",
  icd_V44: "Artificial opening status",
  icd_V45: "Post-procedure status",
  icd_V49: "Limb and other problems",
  icd_V58: "Follow-up care",
  icd_V85: "Body mass index",
  icd_Y83: "Reaction to surgery",
  icd_Y84: "Reaction to medical procedure",
  icd_Y92: "Place of occurrence",
  icd_Z20: "Exposure to infection",
  icd_Z23: "Immunisation",
  icd_Z68: "Body mass index",
  icd_Z79: "Long-term drug therapy",
  icd_Z85: "History of cancer",
  icd_Z86: "History of certain diseases",
  icd_Z87: "History of other conditions",
  icd_Z91: "Personal risk factors",
  icd_Z95: "Cardiac or vascular implant",
  icd_Z96: "Other implant",
  icd_Z99: "Dependence on a device",
};

/** Acronyms that should stay uppercase rather than being title-cased. */
const LAB_ACRONYMS = new Set(["bun", "mcv", "mch", "rbc", "wbc", "inr"]);

const titleCase = (s: string) =>
  s
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

function labName(lab: string, suffix: string) {
  const base = LAB_ACRONYMS.has(lab) ? lab.toUpperCase() : titleCase(lab);
  return `${base} (${suffix})`;
}

const DRUG_NAMES: Record<string, string> = {
  Analgesics_Opioids: "Opioids / analgesics",
  HF_Vasodilators: "Hydralazine / isosorbide nitrates",
  ACE_Inhibitors_ARBs: "ACE inhibitors / ARBs",
  Vasopressors_Inotropes: "Vasopressors / inotropes",
  Other: "Other medications",
};

/** Route any column in the 195-feature schema to something a person can read. */
export function featureLabel(column: string): string {
  if (column.startsWith("icd_")) {
    return ICD_NAMES[column] ?? `Diagnosis ${column.replace("icd_", "")}`;
  }
  if (column.endsWith("_mean")) return labName(column.slice(0, -5), "mean");
  if (column.endsWith("_last")) return labName(column.slice(0, -5), "last");
  if (column.endsWith("_tested")) return labName(column.slice(0, -7), "tested");
  if (column === "polypharmacy_count") return "Distinct drugs prescribed";
  if (column === "gender_binary") return "Gender";
  return DRUG_NAMES[column] ?? titleCase(column);
}

/** Which of the seven schema groups a column belongs to. */
export function featureGroup(column: string): string {
  if (column.startsWith("icd_")) return "Diagnosis";
  if (column.endsWith("_tested")) return "Lab recorded";
  if (column.endsWith("_mean") || column.endsWith("_last")) return "Laboratory";
  if (column === "gender_binary") return "Demographic";
  return "Medication";
}

/** How to render a raw value for display. */
export function formatValue(column: string, value: number): string {
  if (column.startsWith("icd_") || column.endsWith("_tested")) {
    return value >= 0.5 ? "present" : "absent";
  }
  if (column === "gender_binary") return value >= 0.5 ? "male" : "female";
  if (column.endsWith("_mean") || column.endsWith("_last"))
    return value.toFixed(1);
  return String(Math.round(value));
}
