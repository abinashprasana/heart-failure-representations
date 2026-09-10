/**
 * Browser-side XGBoost inference.
 *
 * The booster is exported as a flat node list by scripts/export_for_web.py, which also
 * verifies this exact traversal against xgboost's own predict_proba before shipping the
 * file — agreement is asserted to within 1e-5. So this is the real model, not an
 * approximation of it, and it runs with no server and no meaningful latency.
 */

export type TreeNode =
  { v: number } | { f: number; t: number; y: number; n: number; m: number };

export type ModelBundle = {
  base_score: number;
  trees: TreeNode[][];
};

const isLeaf = (node: TreeNode): node is { v: number } => "v" in node;

/** Raw margin (log-odds) before the logistic link. */
export function margin(bundle: ModelBundle, x: number[]): number {
  let sum = Math.log(bundle.base_score / (1 - bundle.base_score));
  for (const tree of bundle.trees) {
    let node = tree[0];
    while (!isLeaf(node)) {
      node = x[node.f] < node.t ? tree[node.y] : tree[node.n];
    }
    sum += node.v;
  }
  return sum;
}

export function predict(bundle: ModelBundle, x: number[]): number {
  return 1 / (1 + Math.exp(-margin(bundle, x)));
}
