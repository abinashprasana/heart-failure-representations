"use client";
import dynamic from "next/dynamic";
import {
  Component,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  NODE_COLORS,
  NODE_DESCRIPTIONS,
  NODE_TYPES,
  type GraphView,
  type NodeType,
} from "../../lib/clinicalGraph";
import { HASHGNN_RESULTS } from "../../lib/research";
import type { CameraCommand } from "./GraphScene";
import GraphFallback from "./GraphFallback";
import styles from "./GraphResearch.module.css";
const Scene = dynamic(() => import("./GraphScene"), { ssr: false });
class SceneBoundary extends Component<
  { children: ReactNode; fallback: ReactNode; onFailure: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFailure();
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
export default function GraphResearch() {
  const [view, setView] = useState<GraphView>("schema");
  const [selected, setSelected] = useState<NodeType>("Admission");
  const [ready, setReady] = useState(false);
  const [reduce, setReduce] = useState(true);
  const [flat, setFlat] = useState(false);
  const [failed, setFailed] = useState(false);
  const [command, setCommand] = useState<CameraCommand | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const serial = useRef(0);
  const onFailure = useCallback(() => setFailed(true), []);
  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion:reduce)");
    const update = () => setReduce(preference.matches);
    update();
    preference.addEventListener("change", update);
    const observer = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setReady(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    if (host.current) observer.observe(host.current);
    return () => {
      observer.disconnect();
      preference.removeEventListener("change", update);
    };
  }, []);
  const show3D = ready && !reduce && !flat && !failed;
  const fallback = (
    <GraphFallback view={view} selected={selected} onSelect={setSelected} />
  );
  const camera = (action: CameraCommand["action"]) =>
    setCommand({ action, serial: ++serial.current });
  return (
    <div>
      <div ref={host} className={styles.explorer}>
        <div className={styles.toolbar}>
          <div
            className="segmented"
            role="group"
            aria-label="Clinical graph view"
          >
            <button
              aria-pressed={view === "schema"}
              onClick={() => setView("schema")}
            >
              Schema
            </button>
            <button
              aria-pressed={view === "journey"}
              onClick={() => setView("journey")}
            >
              Patient journey
            </button>
          </div>
          <button
            className={styles.viewSwitch}
            onClick={() => setFlat(!flat)}
            aria-pressed={flat}
            disabled={reduce || failed}
          >
            {reduce || failed
              ? "2D diagram"
              : show3D
                ? "View in 2D"
                : "View in 3D"}
          </button>
        </div>
        <div className={styles.body}>
          <div className={styles.canvasColumn}>
            <div className={styles.viewport}>
              {fallback}
              {show3D && (
                <div className={styles.threeLayer}>
                  <SceneBoundary fallback={fallback} onFailure={onFailure}>
                    <Scene
                      view={view}
                      selected={selected}
                      onSelect={setSelected}
                      onFailure={onFailure}
                      command={command}
                    />
                  </SceneBoundary>
                </div>
              )}
            </div>
            <div
              className={styles.cameraControls}
              role="group"
              aria-label="Graph camera"
            >
              <button
                aria-label="Rotate graph left"
                disabled={!show3D}
                onClick={() => camera("left")}
              >
                ↶
              </button>
              <button
                aria-label="Rotate graph right"
                disabled={!show3D}
                onClick={() => camera("right")}
              >
                ↷
              </button>
              <button
                aria-label="Zoom in"
                disabled={!show3D}
                onClick={() => camera("in")}
              >
                +
              </button>
              <button
                aria-label="Zoom out"
                disabled={!show3D}
                onClick={() => camera("out")}
              >
                −
              </button>
              <button disabled={!show3D} onClick={() => camera("reset")}>
                Reset view
              </button>
              <span>
                {show3D
                  ? "Use the camera buttons or drag with a mouse. Scroll to continue."
                  : failed
                    ? "3D is unavailable. The interactive 2D diagram remains available."
                    : reduce
                      ? "Reduced motion enabled. Explore the diagram using the node selectors."
                      : "2D diagram / select a node type"}
              </span>
            </div>
          </div>
          <div className={styles.sidebar}>
            <p className="eyebrow">Six node types</p>
            <div
              className={styles.nodeTypes}
              role="group"
              aria-label="Node type"
            >
              {NODE_TYPES.map((type) => (
                <button
                  key={type}
                  aria-pressed={selected === type}
                  onClick={() => setSelected(type)}
                >
                  <span style={{ background: NODE_COLORS[type] }} />
                  {type}
                  <span aria-hidden="true">{selected === type ? "↗" : ""}</span>
                </button>
              ))}
            </div>
            <div className={styles.description} aria-live="polite">
              <h3>{selected}</h3>
              <p>{NODE_DESCRIPTIONS[selected]}</p>
            </div>
          </div>
        </div>
        <p className={styles.graphCaption}>
          {view === "schema"
            ? "The schema describes node types. The NEXT loop means one admission connects to the next admission for that patient."
            : "Illustrative three-admission chain. These nodes demonstrate the schema and contain no real patient data."}{" "}
          Source: Figure 3.7 and Section 3.4.2.
        </p>
      </div>
      <div className="insights">
        <article>
          <p className="eyebrow">Patient journey / Neo4j</p>
          <h3>How the clinical record connects</h3>
          <p>
            Neo4j stores the admission chain and the clinical entities attached
            to each stay. This heterogeneous graph supported structural
            exploration and the supplementary HashGNN experiment.
          </p>
        </article>
        <article>
          <p className="eyebrow">Patient similarity / GraphSAGE</p>
          <h3>How patients resemble each other</h3>
          <p>
            The primary GraphSAGE model uses a separate graph connecting each
            patient to three neighbours in feature space. It does not train on
            the Neo4j admission chain.
          </p>
        </article>
      </div>
      <details className={`data-table ${styles.results}`}>
        <summary>Explore the native Neo4j results</summary>
        <div className="split">
          <div>
            <h3>HashGNN on the patient-journey graph</h3>
            <p style={{ marginTop: "1rem" }}>
              HashGNN generates embeddings from the heterogeneous graph. XGBoost
              and Random Forest then classify those embeddings.
            </p>
            <p>
              These exploratory runs use generated starting features and a
              smaller sequence-eligible population. They are not directly
              comparable with the primary GraphSAGE results.
            </p>
          </div>
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label="HashGNN results"
          >
            <table>
              <caption>Table 4.5 / supplementary results</caption>
              <thead>
                <tr>
                  <th scope="col">Classifier</th>
                  <th scope="col">Window</th>
                  <th scope="col">AUROC</th>
                  <th scope="col">AUPRC</th>
                </tr>
              </thead>
              <tbody>
                {HASHGNN_RESULTS.map((r) => (
                  <tr key={r.model + r.window}>
                    <th scope="row">{r.model}</th>
                    <td>{r.window}</td>
                    <td>{r.auroc.toFixed(4)}</td>
                    <td>{r.auprc.toFixed(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </details>
    </div>
  );
}
