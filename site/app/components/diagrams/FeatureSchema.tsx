"use client";
import { useState } from "react";
import FeatureCells from "./FeatureCells";
import styles from "./diagrams.module.css";
// Dissertation Table 3.3, shared 195-feature schema.
const GROUPS = [
  {
    name: "Diagnosis flags",
    count: 130,
    color: "#7a5a55",
    note: "Three-character diagnosis roots retained by the study's feature-selection rule.",
  },
  {
    name: "Laboratory values",
    count: 30,
    color: "#35617f",
    note: "Mean and most recent values for the 15 retained laboratory tests.",
  },
  {
    name: "Tests recorded",
    count: 19,
    color: "#7fa7c4",
    note: "Whether each of 19 laboratory tests was recorded, including tests whose values failed the missingness filter.",
  },
  {
    name: "Medication groups",
    count: 13,
    color: "#b3182f",
    note: "Thirteen drug classes identified by keyword matching.",
  },
  {
    name: "Other medications",
    count: 1,
    color: "#d4605f",
    note: "Medications outside the named drug classes.",
  },
  {
    name: "Polypharmacy count",
    count: 1,
    color: "#e39a8f",
    note: "The number of distinct drugs prescribed within the observation window.",
  },
  {
    name: "Gender",
    count: 1,
    color: "#241418",
    note: "A binary feature in the model, also used in cohort matching.",
  },
];
export default function FeatureSchema() {
  const [selected, setSelected] = useState(0);
  return (
    <figure className={styles.schema}>
      <div className={styles.schemaVisual}>
        <div className={styles.schemaCount}>
          <strong>195</strong>
          <span>
            features
            <br />
            at both windows
          </span>
        </div>
        <svg
          viewBox="0 0 450 390"
          role="img"
          aria-label={`195 feature cells. Highlighted: ${GROUPS[selected].count} ${GROUPS[selected].name.toLowerCase()}.`}
        >
          <FeatureCells
            id="schema-cell"
            groups={GROUPS.map((g, i) => ({
              ...g,
              opacity: selected === i ? 1 : 0.2,
            }))}
          />
        </svg>
      </div>
      <div>
        <div
          className={styles.categories}
          role="group"
          aria-label="Feature categories"
        >
          {GROUPS.map((g, i) => (
            <button
              key={g.name}
              aria-pressed={selected === i}
              onClick={() => setSelected(i)}
            >
              <span className={styles.swatch} style={{ background: g.color }} />
              <span>{g.name}</span>
              <b>{g.count}</b>
            </button>
          ))}
        </div>
        <p className={styles.categoryNote} aria-live="polite">
          {GROUPS[selected].note}
        </p>
      </div>
      <figcaption className="caption">
        Select a category to locate its features. One cell equals one feature.
        Source: Table 3.3.
      </figcaption>
    </figure>
  );
}
