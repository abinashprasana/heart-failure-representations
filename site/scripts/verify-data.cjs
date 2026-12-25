const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");
const ts = require("typescript");
const root = path.resolve(__dirname, "..");
function readJson(name) {
  return JSON.parse(
    fs.readFileSync(path.join(root, "public/data", name), "utf8"),
  );
}
function loadTs(relative) {
  const file = path.join(root, relative);
  const js = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText;
  const module = { exports: {} };
  new Function("require", "module", "exports", js)(
    createRequire(file),
    module,
    module.exports,
  );
  return module.exports;
}
const {
  modelResults,
  FEATURE_RANKINGS,
  HASHGNN_RESULTS,
  GRAPH_VARIANTS,
  WINDOW_CAPTURE,
  POPULATION_CHECK,
  signedChange,
} =
  loadTs("app/lib/research.ts");
const { clinicalGraph, graphSelection } = loadTs("app/lib/clinicalGraph.ts");
const { predict } = loadTs("app/lib/xgboost.ts");
const { featureLabel } = loadTs("app/lib/naming.ts");
// Independent transcription of dissertation Tables 4.6 and 4.7, in canonical display order.
// Each entry is AUROC, AUPRC, F1, precision, recall. Do not replace this fixture with a data-file import.
const expected = {
  "12m": [
    [0.9459, 0.8537, 0.7835, 0.707, 0.8786],
    [0.9462, 0.8257, 0.7836, 0.7612, 0.8074],
    [0.9412, 0.7979, 0.7942, 0.6922, 0.9314],
    [0.9499, 0.8175, 0.7962, 0.7191, 0.8918],
    [0.9545, 0.8536, 0.8111, 0.7759, 0.8496],
    [0.9435, 0.8285, 0.7864, 0.7082, 0.8839],
    [0.8087, 0.7893, 0.8303, 0.7727, 0.8971],
    [0.9452, 0.8356, 0.7817, 0.6667, 0.9446],
  ],
  "18m": [
    [0.9436, 0.8099, 0.8019, 0.7297, 0.8901],
    [0.9396, 0.8074, 0.7772, 0.7619, 0.7931],
    [0.948, 0.8096, 0.8071, 0.7136, 0.9289],
    [0.9525, 0.8459, 0.8117, 0.7385, 0.9009],
    [0.9524, 0.8361, 0.8121, 0.7874, 0.8384],
    [0.9412, 0.8142, 0.7953, 0.7231, 0.8836],
    [0.845, 0.8199, 0.8415, 0.7591, 0.944],
    [0.9471, 0.8178, 0.7946, 0.6849, 0.9461],
  ],
};
const schema = readJson("schema.json");
assert.equal(schema.features.length, 195);
let patientsChecked = 0,
  largestError = 0;
for (const window of ["12m", "18m"]) {
  const rows = modelResults(window);
  assert.equal(rows.length, 8);
  assert.equal(new Set(rows.map((r) => r.model)).size, 8);
  assert.equal(rows[3].model, "Random Forest");
  rows.forEach((r, i) =>
    assert.deepEqual(
      [r.auroc, r.auprc, r.f1, r.precision, r.recall],
      expected[window][i],
      `${window}: ${r.model}`,
    ),
  );
  for (const ranking of Object.values(FEATURE_RANKINGS[window])) {
    assert.equal(ranking.length, 10);
    assert.equal(new Set(ranking).size, 10);
    ranking.forEach((f) =>
      assert.ok(schema.features.includes(f), `Unknown ranked feature ${f}`),
    );
  }
  const model = readJson(`model_${window}.json`);
  for (const patient of readJson(`patients_${window}.json`).patients) {
    assert.equal(patient.x.length, 195);
    assert.ok(patient.x.every(Number.isFinite));
    const actual = predict(model, patient.x);
    const error = Math.abs(actual - patient.p);
    largestError = Math.max(largestError, error);
    assert.ok(
      error < 1e-5,
      `Inference mismatch for ${window} patient ${patientsChecked}`,
    );
    patientsChecked++;
  }
}
assert.deepEqual(
  HASHGNN_RESULTS.map((r) => [r.auroc, r.auprc, r.f1, r.precision, r.recall]),
  [
    [0.6322, 0.6703, 0.6929, 0.6483, 0.7441],
    [0.6265, 0.6706, 0.6238, 0.6477, 0.6016],
    [0.678, 0.7248, 0.6659, 0.6659, 0.6659],
    [0.6848, 0.7135, 0.6629, 0.6925, 0.6358],
  ],
);
const schemaGraph = clinicalGraph("schema");
assert.equal(schemaGraph.nodes.length, 6);
assert.equal(schemaGraph.links.length, 6);
assert.equal(schemaGraph.links.filter((l) => l.type === "NEXT").length, 1);
const journey = clinicalGraph("journey");
assert.equal(journey.nodes.filter((n) => n.type === "Admission").length, 3);
assert.deepEqual(
  journey.links
    .filter((l) => l.type === "NEXT")
    .map((l) => [l.source, l.target]),
  [
    ["admission-0", "admission-1"],
    ["admission-1", "admission-2"],
  ],
);
for (const graph of [schemaGraph, journey]) {
  const ids = new Set(graph.nodes.map((n) => n.id));
  assert.equal(ids.size, graph.nodes.length);
  graph.links.forEach((l) => assert.ok(ids.has(l.source) && ids.has(l.target)));
}
console.log(
  `Verified 80 core metric values, four top-ten ranking structures, four HashGNN rows, both graph structures, and ${patientsChecked} synthetic predictions (largest error ${largestError.toExponential(2)}).`,
);

// Independent transcription, Tables 4.10 and 4.11; ordered by model and medication status.
const ablation = {
  "12m": [
    [0.9545, 0.8536, 0.8111, 0.7759, 0.8496, 0.9094, 0.8933, 0.1067],
    [0.942, 0.8333, 0.7708, 0.7373, 0.8074, 0.8939, 0.8706, 0.1294],
    [0.8087, 0.7893, 0.8303, 0.7727, 0.8971, 0.6416, 0.7888, 0.2112],
    [0.7986, 0.7902, 0.8245, 0.7706, 0.8865, 0.6416, 0.7827, 0.2173],
  ],
  "18m": [
    [0.9524, 0.8361, 0.8121, 0.7874, 0.8384, 0.9167, 0.8957, 0.1043],
    [0.9435, 0.8049, 0.7786, 0.7728, 0.7845, 0.9151, 0.88, 0.12],
    [0.845, 0.8199, 0.8415, 0.7591, 0.944, 0.6323, 0.804, 0.196],
    [0.639, 0.675, 0.5237, 0.5498, 0.5, 0.4974, 0.4988, 0.5012],
  ],
};
const exported = readJson("results.json");
const keys = [
  "auroc",
  "auprc",
  "f1",
  "precision",
  "recall",
  "specificity",
  "accuracy",
  "classification_error",
];
for (const window of ["12m", "18m"]) {
  const rows = exported[`ablation_${window}`];
  [
    ["XGBoost", "with"],
    ["XGBoost", "without"],
    ["GRU", "with"],
    ["GRU", "without"],
  ].forEach(([model, medication], i) => {
    const row = rows.find(
      (r) => r.model === model && r.medication === medication,
    );
    assert.deepEqual(
      keys.map((k) => row[k]),
      ablation[window][i],
    );
    if (medication === "with")
      assert.deepEqual(
        keys
          .slice(5)
          .map((k) => modelResults(window).find((r) => r.model === model)[k]),
        ablation[window][i].slice(5),
      );
  });
}
assert.equal(signedChange(0.7893, 0.7902), "+0.0009");
for (let admission = 0; admission < 3; admission++) {
  const { roots, connected } = graphSelection(
    "journey",
    "Admission",
    admission,
  );
  assert.deepEqual([...roots], [`admission-${admission}`]);
  assert.ok(connected.has(`drug-${admission}`));
  assert.ok(!connected.has(`drug-${(admission + 1) % 3}`));
}
console.log(
  "Verified 64 ablation values, 12 displayed secondary values, signed improvement, and all three admission selections.",
);

// Independent transcription of Table 4.4, plus Section 3.3.2's capture figure.
assert.equal(GRAPH_VARIANTS.length, 7);
for (const [label, w12, w18] of [
  ["GraphSAGE, end to end", [0.9452, 0.8356], [0.9471, 0.8178]],
  ["GraphSAGE embedding, XGBoost", [0.9432, 0.8367], [0.9452, 0.8124]],
  ["GraphSAGE embedding, Random Forest", [0.9435, 0.8191], [0.9466, 0.8193]],
]) {
  const v = GRAPH_VARIANTS.find((r) => r.label === label);
  assert.deepEqual([v["12m"].auroc, v["12m"].auprc], w12);
  assert.deepEqual([v["18m"].auroc, v["18m"].auprc], w18);
}
assert.equal(WINDOW_CAPTURE.find((w) => w.months === 12).captured, 71.27);
// Every diagnosis code has a readable name.
for (const f of schema.features)
  assert.ok(!featureLabel(f).startsWith("Diagnosis "), `Unnamed code ${f}`);
// The lab is only useful if predictions vary and the fill for untested labs ignores the label.
for (const window of ["12m", "18m"]) {
  const { patients } = readJson(`patients_${window}.json`);
  const middle = patients.filter((q) => q.p > 0.1 && q.p < 0.9).length;
  assert.ok(middle / patients.length > 0.4, `${window}: predictions too extreme`);
  for (const tested of schema.features.filter((f) => f.endsWith("_tested"))) {
    const mean = schema.features.indexOf(tested.replace("_tested", "_mean"));
    if (mean < 0) continue;
    const fills = new Set(
      patients
        .filter((q) => q.x[schema.features.indexOf(tested)] === 0)
        .map((q) => q.x[mean]),
    );
    assert.ok(fills.size <= 1, `${window}: ${tested} fill depends on the patient`);
  }
}
console.log(
  "Verified seven graph variants, diagnosis names, and that the lab data varies without leaking its label.",
);
// Every bead in the same-patients scene is one test patient from Table 3.5.
for (const [i, total] of [1406, 1725].entries()) {
  const c = POPULATION_CHECK[i];
  assert.equal(c.cases + c.controls + c.absent, total);
  assert.equal(c.cases + c.controls, c.patients);
}
console.log("Verified that the beads add up to the published test splits.");
