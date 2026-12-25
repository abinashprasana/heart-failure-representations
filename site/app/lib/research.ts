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

// Section 4.4: seven classifiers built on the patient-similarity graph. Table 4.4 reports the
// GraphSAGE rows; the others appear in Figures 4.3 and 4.4 and the exported summary.
const GRAPH_VARIANT_NAMES = {
  "GraphSAGE (end-to-end)": "GraphSAGE, end to end",
  "GraphSAGE-emb+RF": "GraphSAGE embedding, Random Forest",
  "GraphSAGE-emb+XGBoost": "GraphSAGE embedding, XGBoost",
  "RandProj+XGBoost": "Random projection, XGBoost",
  "RandProj+RF": "Random projection, Random Forest",
  "Node2Vec+RF": "Node2Vec, Random Forest",
  "Node2Vec+XGBoost": "Node2Vec, XGBoost",
};
export const GRAPH_VARIANTS = Object.entries(GRAPH_VARIANT_NAMES).map(
  ([key, label]) => {
    const pick = (window: ObservationWindow) => {
      const row = results.graph_models.find(
        (r) => r.model === key && r.window === window,
      );
      if (!row) throw new Error(`Missing graph variant: ${window} ${key}`);
      return row;
    };
    return { label, "12m": pick("12m"), "18m": pick("18m") };
  },
);

// Section 3.3.2 and Figure 3.3: share of two-year pre-diagnosis activity each window captures.
export const WINDOW_CAPTURE = [
  { months: 3, captured: 34.3 },
  { months: 6, captured: 50.27 },
  { months: 9, captured: 61.66 },
  { months: 12, captured: 71.27 },
  { months: 18, captured: 86.65 },
];

// Post-submission check from scripts/check_population.py, not a dissertation result. XGBoost is
// retrained with the study's settings, so its full-cohort AUROC differs slightly from Table 4.6.
export const POPULATION_CHECK = [
  {
    window: "12m",
    emptyControls: 73.0,
    full: 0.956,
    shared: 0.8382,
    interval: [0.806, 0.868],
    patients: 658,
    cases: 379,
    controls: 279,
    absent: 748,
  },
  {
    window: "18m",
    emptyControls: 69.5,
    full: 0.9549,
    shared: 0.8495,
    interval: [0.821, 0.875],
    patients: 842,
    cases: 464,
    controls: 378,
    absent: 883,
  },
] as const;

// Section 2.3. Cohorts and outcomes differ, so these figures are context, not a ranking.
export const PRIOR_STUDIES = [
  ["Choi et al. (2017)", "Sutter Palo Alto, primary care", "GRU", "Heart failure", "0.777 to 0.883"],
  ["Jung, Kim and Hwang (2024)", "MIMIC-IV, diagnoses only", "XGBoost", "Heart failure", "0.557 to 0.693"],
  ["Boll et al. (2024)", "MIMIC-III, similarity graph", "Graph transformer", "Heart failure", "0.7925"],
  ["Li et al. (2022)", "eICU, over 200 hospitals", "XGBoost", "Mortality", "0.824"],
  ["Ashrafi et al. (2024)", "MIMIC-III, heavily filtered", "XGBoost", "Mortality", "0.9228"],
  ["Li et al. (2025)", "MIMIC-IV, acute heart failure", "XGBoost", "Mortality", "0.82"],
] as const;
