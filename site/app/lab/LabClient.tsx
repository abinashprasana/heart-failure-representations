"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import styles from "./Lab.module.css";
import { predict, type ModelBundle } from "../lib/xgboost";
import { featureLabel, featureGroup, formatValue } from "../lib/naming";
import WindowToggle from "../components/WindowToggle";
import type { ObservationWindow } from "../lib/research";
type Patient = {
  label: number;
  p: number;
  x: number[];
  shap: [number, number][];
};
type Library = { base_value: number; patients: Patient[] };
type Schema = { features: string[] };
type Loaded = {
  window: ObservationWindow;
  schema: Schema;
  model: ModelBundle;
  library: Library;
};
const WHAT_IF_ICD = ["icd_427", "icd_585", "icd_401", "icd_250"];
export default function LabClient() {
  const [window, setWindow] = useState<ObservationWindow>("12m");
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [index, setIndex] = useState(0);
  const [overrides, setOverrides] = useState<Record<number, number>>({});
  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    setLoaded(null);
    const json = async (path: string) => {
      const r = await fetch(path, { signal: controller.signal });
      if (!r.ok) throw new Error("Data unavailable");
      return r.json();
    };
    Promise.all([
      json("/data/schema.json"),
      json(`/data/model_${window}.json`),
      json(`/data/patients_${window}.json`),
    ])
      .then(([schema, model, library]) => {
        if (controller.signal.aborted) return;
        if (
          !schema.features?.length ||
          !model.trees?.length ||
          !library.patients?.length
        )
          throw new Error("Incomplete model data");
        setIndex(Math.floor(Math.random() * library.patients.length));
        setOverrides({});
        setLoaded({ window, schema, model, library });
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [window, attempt]);
  const data = loaded?.window === window ? loaded : null;
  const patient = data?.library.patients[index];
  const featureIndex = useMemo(
    () => Object.fromEntries(data?.schema.features.map((f, i) => [f, i]) ?? []),
    [data],
  );
  const vector = useMemo(() => {
    if (!patient) return null;
    const x = [...patient.x];
    for (const [i, v] of Object.entries(overrides)) x[Number(i)] = v;
    return x;
  }, [patient, overrides]);
  const probability = useMemo(
    () => (data && vector ? predict(data.model, vector) : null),
    [data, vector],
  );
  const edited = Object.keys(overrides).length > 0;
  const draw = useCallback(() => {
    if (!data) return;
    const count = data.library.patients.length;
    setIndex((i) =>
      count > 1 ? (i + 1 + Math.floor(Math.random() * (count - 1))) % count : 0,
    );
    setOverrides({});
  }, [data]);
  const setOverride = (column: string, value: number) => {
    const i = featureIndex[column];
    if (i === undefined || !patient) return;
    setOverrides((prev) => {
      const next = { ...prev };
      if (value === patient.x[i]) delete next[i];
      else next[i] = value;
      return next;
    });
  };
  const current = (column: string) => vector?.[featureIndex[column]] ?? 0;
  const maxShap = patient
    ? Math.max(...patient.shap.map(([, v]) => Math.abs(v)), 0.00001)
    : 1;
  const displayProbability =
    probability === null
      ? ""
      : probability < 0.001
        ? "<0.1"
        : probability > 0.999
          ? ">99.9"
          : (probability * 100).toFixed(1);
  return (
    <div className={`shell ${styles.wrap}`}>
      <a href="/" className={styles.back}>
        ← Back to the research
      </a>
      <div className={styles.heading}>
        <div>
          <p className="eyebrow">Model lab</p>
          <h1>
            A prediction you
            <br />
            can inspect
          </h1>
        </div>
        <p>
          Draw a synthetic patient, adjust a few inputs, and see how the model
          responds. Everything runs in your browser.
        </p>
      </div>
      <div className={styles.banner}>
        <strong>Synthetic patients only</strong>
        <p>
          This model was trained on generated patients matching the study&apos;s
          195-feature schema. It is a demonstration of the inference and
          explanation methods, not the model evaluated on MIMIC-IV. It is not a
          clinical tool.
        </p>
      </div>
      <div className="controls">
        <div className={styles.patientActions}>
          <button className="btn btn--primary" onClick={draw} disabled={!data}>
            Draw another patient <span aria-hidden="true">↻</span>
          </button>
          {edited && (
            <button className="btn btn--ghost" onClick={() => setOverrides({})}>
              Reset edits
            </button>
          )}
        </div>
        <WindowToggle value={window} onChange={setWindow} />
      </div>
      {error ? (
        <div className={styles.error} role="alert">
          <h2>The model could not be loaded</h2>
          <p>Check your connection and try again.</p>
          <button
            className="btn btn--ghost"
            onClick={() => setAttempt((n) => n + 1)}
          >
            Try again
          </button>
        </div>
      ) : !patient || !data || probability === null ? (
        <div className={styles.loading} role="status">
          <span />
          Loading the {window === "12m" ? "12" : "18"}-month model
        </div>
      ) : (
        <div className={styles.grid}>
          <div className={styles.prediction}>
            <p className="eyebrow">Predicted probability</p>
            <div className={styles.gauge} aria-live="polite" aria-atomic="true">
              <span className={styles.gaugeValue}>{displayProbability}</span>
              <span className={styles.gaugeUnit}>%</span>
            </div>
            <p className={styles.explainer}>
              Probability of a heart failure label for this synthetic patient.
            </p>
            <div className={styles.meter} aria-hidden="true">
              <span
                className={styles.meterFill}
                style={{ transform: `scaleX(${probability})` }}
              />
              <span className={styles.meterThreshold} />
            </div>
            <div className={styles.meterLabels}>
              <span>0%</span>
              <span>50% threshold</span>
              <span>100%</span>
            </div>
            <dl className={styles.truth}>
              <div>
                <dt>Original label</dt>
                <dd>{patient.label ? "Heart failure" : "Control"}</dd>
              </div>
              <div>
                <dt>Current classification</dt>
                <dd>{probability >= 0.5 ? "Heart failure" : "Control"}</dd>
              </div>
            </dl>
            <div className={styles.whatIf}>
              <div className={styles.whatIfHead}>
                <h2>Adjust the inputs</h2>
                <span>{edited ? "Edited patient" : "Original patient"}</span>
              </div>
              <p>
                These changes explore model behaviour, not treatment effects.
              </p>
              <div className={styles.checkboxes}>
                {WHAT_IF_ICD.filter((c) => featureIndex[c] !== undefined).map(
                  (column) => (
                    <label key={column}>
                      <input
                        type="checkbox"
                        checked={current(column) >= 0.5}
                        onChange={(e) =>
                          setOverride(column, e.target.checked ? 1 : 0)
                        }
                      />
                      {featureLabel(column)}
                    </label>
                  ),
                )}
              </div>
              <label className={styles.sliderLabel} htmlFor="drugs">
                Distinct drugs prescribed
                <output htmlFor="drugs">{current("polypharmacy_count")}</output>
              </label>
              <input
                id="drugs"
                className={styles.slider}
                type="range"
                min={0}
                max={Math.max(30, patient.x[featureIndex.polypharmacy_count])}
                value={current("polypharmacy_count")}
                onChange={(e) =>
                  setOverride("polypharmacy_count", Number(e.target.value))
                }
              />
            </div>
          </div>
          <div className={styles.explanation}>
            <div className={styles.shapHeading}>
              <div>
                <p className="eyebrow">Exact TreeSHAP</p>
                <h2>What shaped the original prediction</h2>
              </div>
              <span className={styles.badge}>Original patient</span>
            </div>
            {edited && (
              <p role="status" className={`note note--caveat ${styles.stale}`}>
                <strong>The probability reflects your edits.</strong> These
                explanations still describe the original patient. Reset edits to
                bring the prediction and explanation back together.
              </p>
            )}
            <div className={styles.shapLegend}>
              <span>← Toward control</span>
              <span>Toward heart failure →</span>
            </div>
            {patient.shap.slice(0, 12).map(([idx, value]) => {
              const column = data.schema.features[idx];
              const width = (Math.abs(value) / maxShap) * 50;
              return (
                <div key={idx} className={styles.shapRow}>
                  <div className={styles.shapHead}>
                    <span>{featureLabel(column)}</span>
                    <span className={styles.shapValue}>
                      {value > 0 ? "+" : ""}
                      {value.toFixed(3)}
                    </span>
                  </div>
                  <div className={styles.shapMeta}>
                    <span>{featureGroup(column)}</span>
                    <span>{formatValue(column, patient.x[idx])}</span>
                  </div>
                  <div className={styles.shapTrack}>
                    <span className={styles.shapCentre} />
                    <span
                      className={styles.shapBar}
                      style={{
                        width: `${width}%`,
                        left: value > 0 ? "50%" : `${50 - width}%`,
                        background:
                          value > 0 ? "var(--rose-400)" : "var(--steel-400)",
                      }}
                    />
                  </div>
                </div>
              );
            })}
            <p className="caption">
              The twelve largest absolute contributions are shown. Positive
              values push toward heart failure; negative values push toward
              control. These precomputed TreeSHAP values explain the
              model&apos;s log-odds output for the original patient.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
