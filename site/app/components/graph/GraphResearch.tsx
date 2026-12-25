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
  GRAPH_TOTALS,
  NODE_COLORS,
  NODE_DESCRIPTIONS,
  NODE_TYPES,
  type GraphView,
  type NodeType,
} from "../../lib/clinicalGraph";
import MetricTable from "../charts/MetricTable";
import { HASHGNN_RESULTS, PRIMARY_METRICS } from "../../lib/research";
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
  const [admission, setAdmission] = useState<number | null>(null);
  const selectType = (type: NodeType) => {
    setSelected(type);
    setAdmission(null);
  };
  const [ready, setReady] = useState(false);
  const [flat, setFlat] = useState(false);
  const [failed, setFailed] = useState(false);
  const [command, setCommand] = useState<CameraCommand | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const serial = useRef(0);
  const onFailure = useCallback(() => setFailed(true), []);
  useEffect(() => {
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
    return () => observer.disconnect();
  }, []);
  const show3D = ready && !flat && !failed;
  const fallback = (
    <GraphFallback
      view={view}
      selected={selected}
      admission={admission}
      onSelect={selectType}
    />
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
            onClick={() => {
              // After a graphics failure this tries the 3D version again.
              setFlat(failed ? false : !flat);
              setFailed(false);
            }}
            aria-pressed={flat}
          >
            {failed ? "Try 3D again" : flat ? "See it in 3D" : "See it flat"}
          </button>
        </div>
        {view === "journey" && (
          <div className={styles.journeySteps}>
            <div
              className="segmented"
              role="group"
              aria-label="Select an illustrative admission"
            >
              {[0, 1, 2].map((n) => (
                <button
                  key={n}
                  aria-pressed={admission === n}
                  onClick={() => {
                    setAdmission(n);
                    setSelected("Admission");
                  }}
                >
                  Admission {n + 1}
                </button>
              ))}
              <button
                aria-pressed={admission === null}
                onClick={() => setAdmission(null)}
              >
                All admissions
              </button>
            </div>
            <p className="caption" aria-live="polite">
              {admission === null
                ? "Follow the red chain from the first admission to the third."
                : `Admission ${admission + 1}: its clinical entities and immediate admission links are highlighted.`}{" "}
             
            </p>
          </div>
        )}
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
                      admission={admission}
                      onSelect={selectType}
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
                  ? "Use the buttons to turn it, or drag with a mouse."
                  : failed
                    ? "3D isn't available here, so this is the flat version."
                    : "Pick a kind of node to follow its links."}
              </span>
            </div>
          </div>
          <div className={styles.sidebar}>
            <p className={styles.listTitle}>Six kinds of node, and how many I loaded</p>
            <div
              className={styles.nodeTypes}
              role="group"
              aria-label="Node type"
            >
              {NODE_TYPES.map((type) => (
                <button key={type} aria-pressed={selected === type} onClick={() => selectType(type)}>
                  <i style={{ "--bead": NODE_COLORS[type] } as React.CSSProperties} aria-hidden="true" />
                  {type}
                  <b>{GRAPH_TOTALS[type].nodes.toLocaleString("en-GB")}</b>
                </button>
              ))}
            </div>
            <div className={styles.description} aria-live="polite">
              <h3>{selected}</h3>
              <p>{NODE_DESCRIPTIONS[selected]}</p>
              <p>
                {GRAPH_TOTALS[selected].links.toLocaleString("en-GB")} {GRAPH_TOTALS[selected].link} links in the
                twelve-month graph.
              </p>
            </div>
          </div>
        </div>
        <p className={styles.graphCaption}>
          {view === "schema"
            ? "Each bead is a kind of node, not a person. The loop is NEXT: one admission leads to the next."
            : "Three made-up admissions, to show how a record hangs together. No real patient is shown."}{" "}
          Totals are for the twelve-month graph, training and test patients. Source: Figure 3.7, Section 3.4.2 and the
          loading script&apos;s summary.
        </p>
      </div>
      <div className="insights">
        <article>
          <h3>This one follows a patient</h3>
          <p>
            It holds each person&apos;s admissions in order, with everything
            recorded during the stay. I used it to look around the data, to
            check it, and for one side experiment.
          </p>
        </article>
        <article>
          <h3>The other one compares patients</h3>
          <p>
            GraphSAGE, the model in the results, never sees this graph. It
            trains on the similarity graph, where each patient is tied to
            three others with a similar record.
          </p>
        </article>
      </div>
      <details className={`data-table ${styles.results}`}>
        <summary>What happened when I trained on this graph</summary>
        <div className="split">
          <div>
            <h3>HashGNN on the patient-journey graph</h3>
            <p style={{ marginTop: "1rem" }}>
              HashGNN turns the graph into a set of numbers for each patient, and
              XGBoost and Random Forest classify those.
            </p>
            <p>
              It scored much lower. But it started from generated features, used
              fewer patients, and I didn&apos;t tune it, so please don&apos;t
              read it as a fair fight with GraphSAGE.
            </p>
          </div>
          <MetricTable
            metrics={PRIMARY_METRICS}
            rows={HASHGNN_RESULTS.map((r) => ({
              label: `${r.model} / ${r.window}`,
              values: r,
            }))}
            caption="Table 4.5 / exploratory HashGNN results"
          />
        </div>
      </details>
    </div>
  );
}
