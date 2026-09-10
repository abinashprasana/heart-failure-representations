# Purpose: run HashGNN, Neo4j's native GDS message-passing method, directly against the real
#          heterogeneous patient-journey graph already loaded into Neo4j, and score the resulting
#          embeddings against XGBoost/Random Forest on the held-out test set
#
# NOTE (portfolio copy): two redactions were made before publishing this file.
# 1. The Neo4j connection used hardcoded plaintext credentials pointing at a local Neo4j
#    Desktop instance; replaced below with environment-variable reads.
# 2. The original script's final demonstration call queried one real MIMIC-IV patient's real
#    subject_id to draw a "patient journey" figure. That subject_id has been replaced with a
#    placeholder here, and the figure itself was not included in this public repo's static
#    results, since it displayed real per-patient clinical data (a PhysioNet Data Use
#    Agreement restriction) -- see DATA_DISCLOSURE.md. No other logic in this file was changed.

import os
import sys
import logging
import warnings
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
warnings.filterwarnings("ignore")
# gds.graph.project.cypher/id() deprecation notices from the GDS server itself, routine on
# this Neo4j version, not a fault in the queries below, just noisy at the default log level
logging.getLogger("neo4j.notifications").setLevel(logging.ERROR)

import numpy as np
import pandas as pd
import networkx as nx
from neo4j import GraphDatabase
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    roc_auc_score, average_precision_score, f1_score, precision_score, recall_score,
    roc_curve, precision_recall_curve, confusion_matrix,
)
from xgboost import XGBClassifier
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.lines import Line2D

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "Data", "baseline")
OUT_DIR  = os.path.join(BASE_DIR, "outputs", "native_gds_methods")
os.makedirs(OUT_DIR, exist_ok=True)

# credentials read from environment, not hardcoded (redacted for the public portfolio copy)
NEO4J_URI      = os.environ.get("NEO4J_URI", "bolt://127.0.0.1:7687")
NEO4J_USER     = os.environ.get("NEO4J_USER", "neo4j")
NEO4J_PASSWORD = os.environ.get("NEO4J_PASSWORD")
NEO4J_DATABASE = os.environ.get("NEO4J_DATABASE", "neo4j")
if not NEO4J_PASSWORD:
    print("  NEO4J_PASSWORD environment variable not set; set it before running this script.")
    sys.exit(1)

SEED = 42  # project seed, used everywhere in this project for reproducibility
np.random.seed(SEED)


# ---- shared helpers: metrics and classifiers on top of a streamed embedding ----
def get_metrics(y_true, proba):
    pred = (proba >= 0.5).astype(int)
    return {
        "auroc":     round(roc_auc_score(y_true, proba), 4),
        "auprc":     round(average_precision_score(y_true, proba), 4),
        "f1":        round(f1_score(y_true, pred, zero_division=0), 4),
        "precision": round(precision_score(y_true, pred, zero_division=0), 4),
        "recall":    round(recall_score(y_true, pred, zero_division=0), 4),
    }


def fit_xgb_graph(X_tr, y_tr, X_va, y_va):
    # same grid as the baseline XGBoost models, applied here to an embedding instead of raw features
    best_auroc, best_mdl = -1.0, None
    for lr, depth, n_est in [(0.05, 4, 300), (0.1, 4, 200), (0.05, 6, 300), (0.1, 6, 200)]:
        mdl = XGBClassifier(
            learning_rate=lr, max_depth=depth, n_estimators=n_est,
            subsample=0.8, colsample_bytree=0.8,
            eval_metric="logloss", random_state=SEED, verbosity=0,
        )
        mdl.fit(X_tr, y_tr, eval_set=[(X_va, y_va)], verbose=False)
        va_auroc = roc_auc_score(y_va, mdl.predict_proba(X_va)[:, 1])
        if va_auroc > best_auroc:
            best_auroc, best_mdl = va_auroc, mdl
    return best_mdl


def fit_rf_graph(X_tr, y_tr):
    # n_estimators fixed at 500 here, not grid-searched like the baseline RF; balanced_subsample
    # handles the HF minority class without needing SMOTE on top of an already-compressed embedding
    rf = RandomForestClassifier(n_estimators=500, max_features="sqrt",
                                 class_weight="balanced_subsample", random_state=SEED, n_jobs=-1)
    rf.fit(X_tr, y_tr)
    return rf


def assign_native_split(emb_df, window):
    split_frames = {}
    for sp in ("train", "val", "test"):
        df = pd.read_csv(os.path.join(DATA_DIR, f"baseline_features_{sp}_{window}.csv"), usecols=["subject_id"])
        split_frames[sp] = set(df["subject_id"].tolist())
    emb_df = emb_df.copy()
    emb_df["_split"] = emb_df["subject_id"].apply(
        lambda sid: "train" if sid in split_frames["train"]
        else ("val" if sid in split_frames["val"] else ("test" if sid in split_frames["test"] else None))
    )
    return emb_df.dropna(subset=["_split"])


def native_split_arrays(emb_df):
    # this Neo4j population only ever had train and test sequences loaded, so it has 0 val-split
    # patients by construction; an internal 85/15 stratified split is carved out of train for
    # XGBoost's eval_set when that happens
    used_internal_val = (emb_df["_split"] == "val").sum() == 0
    X_all = np.vstack(emb_df["embedding"].values)
    y_all = emb_df["hf_label"].values.astype(int)
    train_mask = (emb_df["_split"] == "train").values
    val_mask   = (emb_df["_split"] == "val").values
    test_mask  = (emb_df["_split"] == "test").values
    X_te, y_te = X_all[test_mask], y_all[test_mask]

    if used_internal_val:
        from sklearn.model_selection import train_test_split
        X_tr_full, y_tr_full = X_all[train_mask], y_all[train_mask]
        X_tr, X_va, y_tr, y_va = train_test_split(X_tr_full, y_tr_full, test_size=0.15,
                                                    stratify=y_tr_full, random_state=SEED)
    else:
        X_tr, y_tr = X_all[train_mask], y_all[train_mask]
        X_va, y_va = X_all[val_mask], y_all[val_mask]
    return X_tr, y_tr, X_va, y_va, X_te, y_te


# ---- ROC/PR curves and confusion matrices for the HashGNN results ----
def plot_roc_pr(probas, colors):
    fig, axes = plt.subplots(1, 2, figsize=(14, 6))
    for label, (y_true, proba) in probas.items():
        fpr, tpr, _ = roc_curve(y_true, proba)
        axes[0].plot(fpr, tpr, color=colors[label], lw=2, label=label)
    axes[0].plot([0, 1], [0, 1], color="dimgrey", lw=1.4, dashes=(6, 3))
    axes[0].set_xlabel("False Positive Rate"); axes[0].set_ylabel("True Positive Rate")
    axes[0].set_title("ROC Curves: HashGNN")

    for label, (y_true, proba) in probas.items():
        prec, rec, _ = precision_recall_curve(y_true, proba)
        axes[1].plot(rec, prec, color=colors[label], lw=2, label=label)
    axes[1].set_xlabel("Recall"); axes[1].set_ylabel("Precision")
    axes[1].set_title("Precision-Recall Curves: HashGNN")

    handles, labels = axes[0].get_legend_handles_labels()
    fig.legend(handles, labels, loc="lower center", bbox_to_anchor=(0.5, -0.02), ncol=4, fontsize=9)
    fig.suptitle("HashGNN: ROC and Precision-Recall Curves", fontsize=13, fontweight="bold")
    plt.tight_layout(rect=[0, 0.08, 1, 0.93])
    fname = os.path.join(OUT_DIR, "native_gds_hashgnn_roc_pr.png")
    fig.savefig(fname, dpi=150, bbox_inches="tight")
    plt.close(fig)
    print(f"  saved {fname}")


def draw_cm_panel(ax, cm_raw, cm_norm):
    for r in range(2):
        for c in range(2):
            rate, count = cm_norm[r, c], cm_raw[r, c]
            if r == c:
                cell_rgba = plt.cm.Blues(0.25 + 0.68 * rate)
                text_col = "white" if rate > 0.62 else "#1a1a1a"
            else:
                cell_rgba = plt.cm.Reds(0.18 + 0.68 * rate)
                text_col = "white" if rate > 0.52 else "#1a1a1a"
            ax.add_patch(plt.Rectangle((c - 0.5, r - 0.5), 1, 1, color=cell_rgba, zorder=1))
            ax.text(c, r - 0.10, f"{rate * 100:.1f}%", ha="center", va="center",
                    fontsize=11, fontweight="bold", color=text_col, zorder=2)
            ax.text(c, r + 0.22, f"n = {count:,}", ha="center", va="center",
                    fontsize=8, color=text_col, alpha=0.82, zorder=2)
    ax.set_xlim(-0.5, 1.5); ax.set_ylim(1.5, -0.5)
    ax.set_xticks([0, 1]); ax.set_yticks([0, 1])
    ax.set_xticklabels(["Pred: Control", "Pred: HF"], fontsize=8)
    ax.set_yticklabels(["True: Control", "True: HF"], fontsize=8)


def plot_confusion_grid(probas, colors, ncols=2):
    n = len(probas)
    nrows = -(-n // ncols)
    fig, axes = plt.subplots(nrows, ncols, figsize=(4.2 * ncols, 4.0 * nrows))
    axes = np.array(axes).reshape(-1)

    for ax, (label, (y_true, proba)) in zip(axes, probas.items()):
        pred = (proba >= 0.5).astype(int)
        cm_raw = confusion_matrix(y_true, pred)
        cm_norm = cm_raw / cm_raw.sum(axis=1, keepdims=True).clip(min=1)
        auroc = roc_auc_score(y_true, proba)
        draw_cm_panel(ax, cm_raw, cm_norm)
        ax.set_title(f"{label}   AUROC = {auroc:.3f}", fontsize=10, fontweight="bold",
                     color=colors[label], pad=8)
        for spine in ax.spines.values():
            spine.set_edgecolor(colors[label])
            spine.set_linewidth(1.8)

    from matplotlib.patches import Patch
    handles = [
        Patch(facecolor=plt.cm.Blues(0.72), label="Correct classification (diagonal)"),
        Patch(facecolor=plt.cm.Reds(0.62), label="Misclassification (off-diagonal)"),
    ]
    fig.legend(handles=handles, loc="lower center", ncol=2, fontsize=9,
               framealpha=0.9, bbox_to_anchor=(0.5, 0.01))
    fig.suptitle("HashGNN: Confusion Matrices", fontsize=13, fontweight="bold", y=0.98)
    plt.tight_layout(rect=[0, 0.06, 1, 0.93])
    fname = os.path.join(OUT_DIR, "native_gds_hashgnn_confusion_matrices.png")
    fig.savefig(fname, dpi=150, bbox_inches="tight", facecolor="white")
    plt.close(fig)
    print(f"  saved {fname}")


# ---- patient-journey graph: one real patient's admission chain, queried live ----
SCHEMA_COLORS = {"Patient": "#C8B89A", "Admission": "#9B59B6", "Condition": "#E07A6E", "Drug": "#D46FA6"}
JOURNEY_GREY, JOURNEY_NAVY = "#6C757D", "#2C4E72"


def plot_patient_journey_graph(subject_id, window, n_admissions=4, n_conditions_shown=3, n_drugs_shown=2):
    with driver.session(database=NEO4J_DATABASE) as session:
        adm_rows = session.run(
            "MATCH (p:Patient {subject_id: $sid})-[:HAS_ADMISSION]->(a:Admission {window: $window}) "
            "RETURN a.admission_key AS ak, a.admission_number AS num "
            "ORDER BY num LIMIT $n",
            sid=subject_id, window=window, n=n_admissions,
        ).data()

        admissions_data = []
        for row in adm_rows:
            detail = session.run(
                "MATCH (a:Admission {admission_key: $ak}) "
                "OPTIONAL MATCH (a)-[:HAS_CONDITION]->(c:Condition) "
                "OPTIONAL MATCH (a)-[:HAS_DRUG]->(d:Drug) "
                "RETURN collect(DISTINCT c.name) AS conditions, collect(DISTINCT d.name) AS drugs",
                ak=row["ak"],
            ).single()
            admissions_data.append({"num": row["num"],
                                     "conditions": sorted(detail["conditions"])[:n_conditions_shown],
                                     "drugs": sorted(detail["drugs"])[:n_drugs_shown]})
        total_adm = session.run(
            "MATCH (p:Patient {subject_id: $sid})-[:HAS_ADMISSION]->(a:Admission {window: $window}) "
            "RETURN count(a) AS n", sid=subject_id, window=window,
        ).single()["n"]

    G = nx.Graph()
    patient_node = f"P_{subject_id}"
    G.add_node(patient_node, kind="Patient")
    prev_adm = None
    for adm in admissions_data:
        adm_node = f"A_{adm['num']}"
        G.add_node(adm_node, kind="Admission")
        G.add_edge(patient_node, adm_node, kind="HAS_ADMISSION")
        if prev_adm is not None:
            G.add_edge(prev_adm, adm_node, kind="NEXT")
        prev_adm = adm_node
        for c in adm["conditions"]:
            cnode = f"C_{adm['num']}_{c}"
            G.add_node(cnode, kind="Condition")
            G.add_edge(adm_node, cnode, kind="HAS_CONDITION")
        for d in adm["drugs"]:
            dnode = f"D_{adm['num']}_{d}"
            G.add_node(dnode, kind="Drug")
            G.add_edge(adm_node, dnode, kind="HAS_DRUG")

    COL_OFFSET = 2.3
    ROW_STEP = 0.9
    max_col_len = max((max(len(adm["conditions"]), len(adm["drugs"])) for adm in admissions_data), default=1)
    ADM_GAP = max(9.0, COL_OFFSET * 2 + 3.0)

    pos = {patient_node: (ADM_GAP * (n_admissions - 1) / 2, 3.0)}
    adm_x = {adm["num"]: i * ADM_GAP for i, adm in enumerate(admissions_data)}
    for adm in admissions_data:
        pos[f"A_{adm['num']}"] = (adm_x[adm["num"]], 1.0)
        for i, c in enumerate(adm["conditions"]):
            pos[f"C_{adm['num']}_{c}"] = (adm_x[adm["num"]] - COL_OFFSET, -1.0 - ROW_STEP * i)
        for i, d in enumerate(adm["drugs"]):
            pos[f"D_{adm['num']}_{d}"] = (adm_x[adm["num"]] + COL_OFFSET, -1.0 - ROW_STEP * i)

    xs = [p[0] for p in pos.values()]
    ys = [p[1] for p in pos.values()]
    pad_x = (max(xs) - min(xs)) * 0.06
    pad_y = (max(ys) - min(ys)) * 0.10

    edge_styles = {"HAS_ADMISSION": (JOURNEY_GREY, 1.6, "-"), "NEXT": (JOURNEY_NAVY, 3.2, "-"),
                   "HAS_CONDITION": (JOURNEY_GREY, 0.9, "--"), "HAS_DRUG": (JOURNEY_GREY, 0.9, "--")}

    fig, ax = plt.subplots(figsize=(13, 4.4 + 0.9 * max_col_len))
    for kind, color in SCHEMA_COLORS.items():
        nodes_of_kind = [n for n, d in G.nodes(data=True) if d["kind"] == kind]
        if not nodes_of_kind:
            continue
        size = 2200 if kind == "Patient" else (1300 if kind == "Admission" else 480)
        nx.draw_networkx_nodes(G, pos, nodelist=nodes_of_kind, node_color=color,
                                node_size=size, ax=ax, edgecolors="white", linewidths=1.2)
    for kind, (color, width, style) in edge_styles.items():
        edges_of_kind = [(u, v) for u, v, d in G.edges(data=True) if d["kind"] == kind]
        nx.draw_networkx_edges(G, pos, edgelist=edges_of_kind, edge_color=color,
                                width=width, style=style, ax=ax, alpha=0.8)

    all_labels, label_sizes, label_weights = {}, {}, {}
    for n, d in G.nodes(data=True):
        if n == patient_node:
            all_labels[n] = f"Patient {subject_id}"
            label_sizes[n], label_weights[n] = 11, "bold"
        elif d["kind"] == "Admission":
            all_labels[n] = n.replace("A_", "Admission ")
            label_sizes[n], label_weights[n] = 11, "bold"
        else:
            all_labels[n] = n.split("_", 2)[-1]
            label_sizes[n], label_weights[n] = 9, "normal"
    label_pos = {n: (x, y - 0.32) for n, (x, y) in pos.items()}
    for n, (x, y) in label_pos.items():
        ax.text(x, y, all_labels[n], fontsize=label_sizes[n], ha="center", va="top",
                fontweight=label_weights[n])

    ax.set_xlim(min(xs) - pad_x, max(xs) + pad_x)
    ax.set_ylim(min(ys) - pad_y - 1.0, max(ys) + pad_y)
    legend_handles = [Line2D([0], [0], marker="o", color="w", markerfacecolor=c, markersize=13, label=k)
                       for k, c in SCHEMA_COLORS.items()]
    legend_handles.append(Line2D([0], [0], color=JOURNEY_NAVY, lw=3, label="NEXT (journey chain)"))
    ax.legend(handles=legend_handles, loc="upper left", framealpha=0.95, fontsize=11, handlelength=2.2)
    ax.axis("off")
    ax.set_title(f"Patient Journey Graph -- Patient {subject_id}", fontsize=15, pad=12)
    fig.text(0.5, 0.01, f"First {n_admissions} of {total_adm} admissions, {window} window, real data "
                        f"from the live Neo4j graph -- top {n_conditions_shown} conditions and "
                        f"{n_drugs_shown} drugs shown per admission.",
              ha="center", fontsize=10.5, style="italic", color=JOURNEY_GREY)
    plt.tight_layout(rect=[0, 0.04, 1, 1])
    fname = os.path.join(OUT_DIR, "patient_journey_graph.png")
    fig.savefig(fname, dpi=300, bbox_inches="tight")
    plt.close(fig)
    print(f"  saved {fname}")


# ---- connect to Neo4j ----
print("connecting to Neo4j MIMIC-IV instance ...")
try:
    driver = GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASSWORD))
    driver.verify_connectivity()
    print(f"  connected: {NEO4J_URI}  database: {NEO4J_DATABASE}")
except Exception as conn_err:
    print(f"  Neo4j connection failed: {conn_err}")
    print("  check: Neo4j is running and NEO4J_URI/NEO4J_USER/NEO4J_PASSWORD are set correctly")
    sys.exit(1)

native_results = []
hashgnn_probas = {}


# ---- HashGNN: message-passing over the full heterogeneous graph ----
# no derived similarity edge here: gds.hashgnn.stream message-passes directly over the real
# heterogeneous structure (heterogeneous=true, every node label and relationship type
# participates). No node carries a property shared across all 6 labels, so HashGNN generates
# its own input features rather than using real Patient properties; only the embeddings
# landing on Patient nodes are kept for the downstream classifiers
def run_hashgnn(window):
    HASHGNN_CONFIG = {
        "heterogeneous": True,
        "iterations": 2,               # matches the graph's own Patient -> Admission -> {Condition,Drug,Observation,Outcome} depth
        "embeddingDensity": 8,          # project decision, kept modest relative to outputDimension
        "generateFeatures": {"dimension": 64, "densityLevel": 1},
        "outputDimension": 64,
        "randomSeed": SEED,
    }

    hashgnn_graph = f"hetero_train_graph_{window}"

    # Cypher is the query language Neo4j runs on; this one just asks for every node
    # already in the graph (all 6 types), so HashGNN has the full node set to work with
    hashgnn_node_query = f"""
MATCH (p:Patient) RETURN id(p) AS id, labels(p) AS labels
UNION
MATCH (a:Admission {{window: "{window}"}}) RETURN id(a) AS id, labels(a) AS labels
UNION
MATCH (c:Condition) RETURN id(c) AS id, labels(c) AS labels
UNION
MATCH (d:Drug) RETURN id(d) AS id, labels(d) AS labels
UNION
MATCH (o:Observation) RETURN id(o) AS id, labels(o) AS labels
UNION
MATCH (out:Outcome) RETURN id(out) AS id, labels(out) AS labels
"""

    # and this one asks for every real edge connecting those nodes for this window's
    # admissions, one MATCH block per relationship type, stacked together with UNION
    hashgnn_rel_query = f"""
MATCH (p:Patient)-[:HAS_ADMISSION]->(a:Admission {{window: "{window}"}})
RETURN id(p) AS source, id(a) AS target, "HAS_ADMISSION" AS type
UNION
MATCH (a:Admission {{window: "{window}"}})-[:HAS_CONDITION]->(c:Condition)
RETURN id(a) AS source, id(c) AS target, "HAS_CONDITION" AS type
UNION
MATCH (a:Admission {{window: "{window}"}})-[:HAS_DRUG]->(d:Drug)
RETURN id(a) AS source, id(d) AS target, "HAS_DRUG" AS type
UNION
MATCH (a:Admission {{window: "{window}"}})-[:HAS_OBSERVATION]->(o:Observation)
RETURN id(a) AS source, id(o) AS target, "HAS_OBSERVATION" AS type
UNION
MATCH (a:Admission {{window: "{window}"}})-[:HAS_OUTCOME]->(out:Outcome)
RETURN id(a) AS source, id(out) AS target, "HAS_OUTCOME" AS type
UNION
MATCH (a1:Admission {{window: "{window}"}})-[:NEXT]->(a2:Admission {{window: "{window}"}})
RETURN id(a1) AS source, id(a2) AS target, "NEXT" AS type
"""

    with driver.session(database=NEO4J_DATABASE) as session:
        # gds.graph.project.cypher loads the query results into Neo4j's in-memory graph catalog,
        # a temporary working copy the GDS algorithm below actually runs on
        print(f"projecting the heterogeneous graph (6 node labels, 6 relationship types, {window} scoped)...")
        session.run(
            "CALL gds.graph.project.cypher($name, $nodeQ, $relQ) YIELD graphName RETURN graphName",
            name=hashgnn_graph, nodeQ=hashgnn_node_query, relQ=hashgnn_rel_query,
        ).consume()

        print(f"streaming gds.hashgnn.stream (heterogeneous=true, {HASHGNN_CONFIG})...")
        hashgnn_embeddings = session.run(
            "CALL gds.hashgnn.stream($name, $config) YIELD nodeId, embedding RETURN nodeId, embedding",
            name=hashgnn_graph, config=HASHGNN_CONFIG,
        ).data()
        print(f"  {len(hashgnn_embeddings)} node embeddings streamed (all node types), "
              f"dimension {len(hashgnn_embeddings[0]['embedding'])}")

        node_ids = [r["nodeId"] for r in hashgnn_embeddings]
        hashgnn_patient_lookup = {}
        for row in session.run(
            "UNWIND $ids AS nid MATCH (p:Patient) WHERE id(p) = nid "
            "AND (p)-[:HAS_ADMISSION]->(:Admission {window: $window}) "
            "RETURN id(p) AS nid, p.subject_id AS sid, p.hf_label AS hf",
            ids=node_ids, window=window,
        ):
            hashgnn_patient_lookup[row["nid"]] = (row["sid"], row["hf"])
        print(f"  {len(hashgnn_patient_lookup)} of {len(hashgnn_embeddings)} streamed nodes are Patient nodes")

        session.run("CALL gds.graph.drop($name)", name=hashgnn_graph).consume()

    hashgnn_emb_rows = []
    for r in hashgnn_embeddings:
        if r["nodeId"] in hashgnn_patient_lookup:
            sid, hf = hashgnn_patient_lookup[r["nodeId"]]
            hashgnn_emb_rows.append({"subject_id": sid, "hf_label": hf, "embedding": r["embedding"]})
    hashgnn_emb_df = assign_native_split(pd.DataFrame(hashgnn_emb_rows), window)
    print(f"{len(hashgnn_emb_df)} patients with a HashGNN embedding and a matched split ({window})")

    X_tr, y_tr, X_va, y_va, X_te, y_te = native_split_arrays(hashgnn_emb_df)

    print(f"fitting XGBoost on the native heterogeneous HashGNN embeddings ({window})...")
    xgb_mdl = fit_xgb_graph(X_tr, y_tr, X_va, y_va)
    xgb_proba = xgb_mdl.predict_proba(X_te)[:, 1]
    xgb_met = get_metrics(y_te, xgb_proba)
    print(f"  AUROC: {xgb_met['auroc']}  AUPRC: {xgb_met['auprc']}  F1: {xgb_met['f1']}")

    print(f"fitting Random Forest on the native heterogeneous HashGNN embeddings ({window})...")
    rf_mdl = fit_rf_graph(X_tr, y_tr)
    rf_proba = rf_mdl.predict_proba(X_te)[:, 1]
    rf_met = get_metrics(y_te, rf_proba)
    print(f"  AUROC: {rf_met['auroc']}  AUPRC: {rf_met['auprc']}  F1: {rf_met['f1']}")

    native_results.append({"model": "Native GDS HashGNN (real heterogeneous graph)-emb+XGBoost", "window": window, **xgb_met})
    native_results.append({"model": "Native GDS HashGNN (real heterogeneous graph)-emb+RF", "window": window, **rf_met})
    hashgnn_probas[f"{window} XGBoost"] = (y_te, xgb_proba)
    hashgnn_probas[f"{window} RF"] = (y_te, rf_proba)


for window in ("12m", "18m"):
    print(f"\n{'=' * 60}\nHashGNN: {window} window\n{'=' * 60}")
    run_hashgnn(window)

print("\nplotting one real patient's journey through the heterogeneous graph...")
# original run used a real subject_id from the study cohort here; redacted to a placeholder
# for this public copy (the resulting figure is likewise excluded from static_results/, since
# it displays real per-patient clinical data -- see DATA_DISCLOSURE.md)
EXAMPLE_SUBJECT_ID = int(os.environ.get("EXAMPLE_SUBJECT_ID", "0"))
plot_patient_journey_graph(EXAMPLE_SUBJECT_ID, "18m", n_admissions=4)


# ---- close the connection, save the results table, and plot ----
driver.close()
print("\ndriver closed")

print("\nplotting ROC/PR curves and confusion matrices...")
hashgnn_colors = {
    "12m XGBoost": "#0072B2", "12m RF": "#56B4E9",
    "18m XGBoost": "#D55E00", "18m RF": "#E69F00",
}
plot_roc_pr(hashgnn_probas, hashgnn_colors)
plot_confusion_grid(hashgnn_probas, hashgnn_colors)

native_all = pd.DataFrame(native_results)[["model", "window", "auroc", "auprc", "f1", "precision", "recall"]]
native_all_path = os.path.join(OUT_DIR, "native_gds_hashgnn_results.csv")
native_all.to_csv(native_all_path, index=False)
print(f"\nsaved: {native_all_path}")
print(native_all)
