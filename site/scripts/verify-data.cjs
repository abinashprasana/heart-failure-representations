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
const { modelResults, FEATURE_RANKINGS, HASHGNN_RESULTS } = loadTs(
  "app/lib/research.ts",
);
const { clinicalGraph } = loadTs("app/lib/clinicalGraph.ts");
const { predict } = loadTs("app/lib/xgboost.ts");
// Independent transcription of dissertation Tables 4.6 and 4.7, in canonical display order.
// Each entry is AUROC, AUPRC, recall. Do not replace this fixture with a data-file import.
const expected = {
  "12m": [
    [0.9459, 0.8537, 0.8786],
    [0.9462, 0.8257, 0.8074],
    [0.9412, 0.7979, 0.9314],
    [0.9499, 0.8175, 0.8918],
    [0.9545, 0.8536, 0.8496],
    [0.9435, 0.8285, 0.8839],
    [0.8087, 0.7893, 0.8971],
    [0.9452, 0.8356, 0.9446],
  ],
  "18m": [
    [0.9436, 0.8099, 0.8901],
    [0.9396, 0.8074, 0.7931],
    [0.948, 0.8096, 0.9289],
    [0.9525, 0.8459, 0.9009],
    [0.9524, 0.8361, 0.8384],
    [0.9412, 0.8142, 0.8836],
    [0.845, 0.8199, 0.944],
    [0.9471, 0.8178, 0.9461],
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
      [r.auroc, r.auprc, r.recall],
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
  HASHGNN_RESULTS.map((r) => [r.auroc, r.auprc]),
  [
    [0.6322, 0.6703],
    [0.6265, 0.6706],
    [0.678, 0.7248],
    [0.6848, 0.7135],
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
  `Verified 48 core metric values, four top-ten ranking structures, four HashGNN rows, both graph structures, and ${patientsChecked} synthetic predictions (largest error ${largestError.toExponential(2)}).`,
);
