/**
 * Human-readable names for the raw feature columns.
 *
 * Ported directly from the study's own assets/08_neo4j_graph_creation.py, which built these
 * maps to label nodes in the clinical graph. Reused unchanged so the site describes features
 * in exactly the same language as the research did.
 */

const ICD_NAMES: Record<string, string> = {
  icd_427: "Cardiac dysrhythmia",
  icd_425: "Cardiomyopathy",
  icd_410: "Myocardial infarction",
  icd_412: "Old myocardial infarction",
  icd_414: "Coronary artery disease",
  icd_401: "Hypertension",
  icd_402: "Hypertensive heart disease",
  icd_403: "Hypertensive heart disease",
  icd_429: "Ill-defined heart disease",
  icd_440: "Atherosclerosis",
  icd_443: "Peripheral vascular disease",
  icd_250: "Diabetes mellitus",
  icd_272: "High cholesterol",
  icd_275: "Mineral metabolism disorder",
  icd_276: "Electrolyte disorder",
  icd_285: "Anaemia",
  icd_288: "White blood cell disorder",
  icd_300: "Anxiety disorder",
  icd_305: "Non-dependent drug abuse",
  icd_311: "Depression",
  icd_338: "Chronic pain",
  icd_357: "Neuropathy",
  icd_496: "Chronic airway obstruction",
  icd_507: "Pneumonitis",
  icd_518: "Pulmonary condition",
  icd_530: "Oesophageal condition",
  icd_584: "Acute kidney failure",
  icd_585: "Chronic kidney disease",
  icd_682: "Skin infection",
  icd_707: "Pressure ulcer",
  icd_715: "Osteoarthrosis",
  icd_724: "Back and spine problems",
  icd_729: "Soft tissue disorder",
  icd_780: "General symptoms",
  icd_785: "Cardiovascular symptoms",
  icd_786: "Respiratory symptoms",
  icd_787: "Gastrointestinal symptoms",
  icd_789: "Abdominal pain",
  icd_790: "Abnormal lab findings",
  icd_799: "Other conditions",
  icd_008: "Intestinal infection",
  icd_041: "Bacterial infection",
  icd_996: "Complications of procedure",
  icd_V15: "Personal health history",
  icd_V43: "Organ or tissue replacement",
  icd_V44: "Artificial opening status",
  icd_V45: "Post-procedure status",
  icd_V58: "Follow-up care",
  icd_E84: "Drug adverse effect",
  icd_E87: "Electrolyte complication",
  icd_E93: "Other external cause",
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
