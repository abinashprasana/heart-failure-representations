import results from "../../public/data/results.json";

export type ObservationWindow = "12m" | "18m";
export type Metric = "auroc" | "auprc" | "f1" | "precision" | "recall";
export type DetailMetric =
  Metric | "specificity" | "accuracy" | "classification_error";
export const PRIMARY_METRICS: Metric[] = [
  "auroc",
  "auprc",
  "f1",
  "precision",
  "recall",
];
export const DETAIL_METRICS: DetailMetric[] = [
  ...PRIMARY_METRICS,
  "specificity",
  "accuracy",
  "classification_error",
];
export const METRIC_LABELS: Record<Metric, string> = {
  auroc: "AUROC",
  auprc: "AUPRC",
  f1: "F1",
  precision: "Precision",
  recall: "Recall",
};
export const METRICS: Record<
  DetailMetric,
  { label: string; description: string; threshold: boolean; higher: boolean }
> = {
  auroc: {
    label: "AUROC",
    description:
      "How well the model ranks heart failure cases above controls across classification thresholds.",
    threshold: false,
    higher: true,
  },
  auprc: {
    label: "AUPRC",
    description:
      "Area under the precision–recall curve. Its interpretation depends on the prevalence of heart failure in the evaluation population.",
    threshold: false,
    higher: true,
  },
  f1: {
    label: "F1",
    description:
      "The harmonic mean of precision and recall for the heart failure class.",
    threshold: true,
    higher: true,
  },
  precision: {
    label: "Precision",
    description:
      "Of the patients classified as heart failure, the proportion with a heart failure label.",
    threshold: true,
    higher: true,
  },
  recall: {
    label: "Recall",
    description:
      "Of the patients with a heart failure label, the proportion the model identifies.",
    threshold: true,
    higher: true,
  },
  specificity: {
    label: "Specificity",
    description: "The proportion of controls correctly identified.",
    threshold: true,
    higher: true,
  },
  accuracy: {
    label: "Accuracy",
    description:
      "The proportion of correct classifications across both classes.",
    threshold: true,
    higher: true,
  },
  classification_error: {
    label: "Classification error",
    description:
      "The proportion of incorrect classifications; lower is better.",
    threshold: true,
    higher: false,
  },
};
export const signedChange = (before: number, after: number) => {
  const delta = after - before;
  return `${delta > 0 ? "+" : delta < 0 ? "−" : ""}${Math.abs(delta).toFixed(4)}`;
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
  specificity: number;
  accuracy: number;
  classification_error: number;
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
  {
    window: "12m",
    model: "XGBoost",
    auroc: 0.6322,
    auprc: 0.6703,
    f1: 0.6929,
    precision: 0.6483,
    recall: 0.7441,
  },
  {
    window: "12m",
    model: "Random Forest",
    auroc: 0.6265,
    auprc: 0.6706,
    f1: 0.6238,
    precision: 0.6477,
    recall: 0.6016,
  },
  {
    window: "18m",
    model: "XGBoost",
    auroc: 0.678,
    auprc: 0.7248,
    f1: 0.6659,
    precision: 0.6659,
    recall: 0.6659,
  },
  {
    window: "18m",
    model: "Random Forest",
    auroc: 0.6848,
    auprc: 0.7135,
    f1: 0.6629,
    precision: 0.6925,
    recall: 0.6358,
  },
] as const;
