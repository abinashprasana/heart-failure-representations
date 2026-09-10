"use client";
import { useState } from "react";
import { FEATURE_RANKINGS, type ObservationWindow } from "../../lib/research";
import { featureLabel } from "../../lib/naming";
import WindowToggle from "../WindowToggle";
import styles from "./FeatureRankings.module.css";
const label = (name: string) =>
  name === "Other"
    ? "Other medications"
    : name === "icd_Y92"
      ? "Place of occurrence (Y92)"
      : featureLabel(name);
export default function FeatureRankings() {
  const [window, setWindow] = useState<ObservationWindow>("12m");
  const [selected, setSelected] = useState<string | null>("polypharmacy_count");
  const rank = (model: "XGBoost" | "GRU") =>
    selected ? FEATURE_RANKINGS[window][model].indexOf(selected) + 1 : 0;
  return (
    <div>
      <div className="controls">
        <p className={styles.label}>Top ten features / reported order</p>
        <WindowToggle
          value={window}
          onChange={(w) => {
            setWindow(w);
            setSelected("polypharmacy_count");
          }}
        />
      </div>
      <div className={styles.lists}>
        {(["XGBoost", "GRU"] as const).map((model) => (
          <div key={model}>
            <div className={styles.heading}>
              <h3>{model}</h3>
              <span>{model === "XGBoost" ? "TreeSHAP" : "GradientSHAP"}</span>
            </div>
            <ol>
              {FEATURE_RANKINGS[window][model].map((feature, i) => (
                <li key={feature}>
                  <button
                    type="button"
                    aria-pressed={selected === feature}
                    onClick={() =>
                      setSelected(selected === feature ? null : feature)
                    }
                  >
                    <span className={styles.rank}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span>{label(feature)}</span>
                    <span className={styles.connection} aria-hidden="true">
                      {selected === feature ? "↔" : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
      <p className={styles.selection} aria-live="polite">
        {selected
          ? `${label(selected)}: ${rank("XGBoost") ? `rank ${rank("XGBoost")} in XGBoost` : "outside XGBoost's top ten"}; ${rank("GRU") ? `rank ${rank("GRU")} in the GRU` : "outside the GRU's top ten"}.`
          : "Select a feature to compare its position across models."}
      </p>
      <p className="caption">
        Dissertation Table {window === "12m" ? "4.8" : "4.9"}. Positions show
        rank by mean absolute SHAP value, not the size or direction of an
        effect. Magnitudes from the two explanation methods should not be
        compared directly.
      </p>
    </div>
  );
}
