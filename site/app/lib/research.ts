import results from "../../public/data/results.json";

export type ObservationWindow = "12m" | "18m";
export type Metric = "auroc" | "auprc" | "recall";
export const METRIC_LABELS: Record<Metric, string> = {
  auroc: "AUROC",
  auprc: "AUPRC",
  recall: "Recall",
};
export const MODEL_NAMES = [
  "Logistic Regression",
  "MLP",
  "SVM",
  "Random Forest",
  "XGBoost",
  "FT-Transformer",
  "GRU",
  "GraphSAGE",
] as const;
export type ModelName = (typeof MODEL_NAMES)[number];
export type ModelResult = {
  window: ObservationWindow;
  model: ModelName;
  auroc: number;
  auprc: number;
  recall: number;
  precision: number;
  f1: number;
};
const ALIASES: Record<string, ModelName> = {
  LR: "Logistic Regression",
  RF: "Random Forest",
  "GraphSAGE (end-to-end)": "GraphSAGE",
};
// Dissertation Tables 4.6 and 4.7; the shipped aggregate export preserves reported precision.
export function modelResults(window: ObservationWindow): ModelResult[] {
  const all = [
    ...results.all_models,
    ...results.graph_models.filter((r) => r.model === "GraphSAGE (end-to-end)"),
  ];
  return MODEL_NAMES.map((name) => {
    const row = all.find(
      (r) => r.window === window && (ALIASES[r.model] ?? r.model) === name,
    );
    if (!row) throw new Error(`Missing reported result: ${window} ${name}`);
    return { ...row, window, model: name };
  });
}
export function representation(name: ModelName) {
  return name === "GRU"
    ? "Sequence"
    : name === "GraphSAGE"
      ? "Similarity graph"
      : "Aggregated";
}

// Dissertation Tables 4.8 and 4.9, PDF pages 64–66. These are ranks, not magnitudes.
export const FEATURE_RANKINGS: Record<
  ObservationWindow,
  Record<"XGBoost" | "GRU", readonly string[]>
> = {
  "12m": {
    XGBoost: [
      "Other",
      "polypharmacy_count",
      "Anticoagulants",
      "Diuretics",
      "Beta_Blockers",
      "Antibiotics",
      "Antiplatelets",
      "Statins",
      "glucose_serum_mean",
      "hemoglobin_last",
    ],
    GRU: [
      "polypharmacy_count",
      "gender_binary",
      "sodium_last",
      "platelets_last",
      "platelets_mean",
      "mcv_mean",
      "glucose_serum_mean",
      "mcv_last",
      "chloride_last",
      "sodium_mean",
    ],
  },
  "18m": {
    XGBoost: [
      "Other",
      "polypharmacy_count",
      "Diuretics",
      "Antiplatelets",
      "calcium_tested",
      "Anticoagulants",
      "Antibiotics",
      "bun_mean",
      "icd_786",
      "icd_Y92",
    ],
    GRU: [
      "gender_binary",
      "platelets_last",
      "sodium_last",
      "polypharmacy_count",
      "glucose_serum_mean",
      "glucose_serum_last",
      "platelets_mean",
      "chloride_last",
      "mcv_mean",
      "sodium_mean",
    ],
  },
};
// Dissertation Table 4.5. Exploratory Neo4j patient-journey results, a different population.
export const HASHGNN_RESULTS = [
  { window: "12m", model: "XGBoost", auroc: 0.6322, auprc: 0.6703 },
  { window: "12m", model: "Random Forest", auroc: 0.6265, auprc: 0.6706 },
  { window: "18m", model: "XGBoost", auroc: 0.678, auprc: 0.7248 },
  { window: "18m", model: "Random Forest", auroc: 0.6848, auprc: 0.7135 },
] as const;
