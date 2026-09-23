"use client";
import { useEffect, useRef, useState } from "react";
import FeatureCells from "./diagrams/FeatureCells";
import styles from "./RepresentationMorph.module.css";
const VIEWS = [
  {
    name: "Aggregated",
    title: "One record, 195 features",
    body: "Diagnosis flags, medication counts, and laboratory summaries become one vector. It preserves what happened within the window, but not the order of admissions.",
    models:
      "Logistic Regression, MLP, SVM, Random Forest, XGBoost, FT-Transformer",
  },
  {
    name: "Sequential",
    title: "Admissions in time order",
    body: "Each admission retains its own features. The GRU reads the sequence from oldest to newest, with gender and polypharmacy count supplied alongside. Only patients with usable in-window sequences enter this comparison.",
    models: "GRU",
  },
  {
    name: "Similarity graph",
    title: "A patient and their neighbours",
    body: "Patients are connected to their three nearest neighbours in the shared feature space. GraphSAGE combines each patient's own features with information from those neighbours.",
    models: "GraphSAGE",
  },
];
const nodes = [
  [305, 170],
  [185, 78],
  [425, 86],
  [435, 269],
  [95, 170],
  [209, 284],
  [510, 175],
  [308, 51],
  [90, 290],
  [524, 310],
  [126, 40],
  [332, 303],
];
export default function RepresentationMorph() {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const panels = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const animation = panels.current[active]?.animate(
      [
        { opacity: 0.65, transform: "translateY(6px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { duration: 200, easing: "ease-out" },
    );
    return () => animation?.cancel();
  }, [active]);
  return (
    <div className={styles.explorer}>
      <div
        className="segmented"
        role="tablist"
        aria-label="Patient representation"
      >
        {VIEWS.map((v, i) => (
          <button
            ref={(el) => {
              refs.current[i] = el;
            }}
            key={v.name}
            role="tab"
            id={`representation-tab-${i}`}
            aria-selected={active === i}
            aria-controls={`representation-panel-${i}`}
            tabIndex={active === i ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={(e) => {
              let next = active;
              if (e.key === "ArrowRight") next = (active + 1) % 3;
              else if (e.key === "ArrowLeft") next = (active + 2) % 3;
              else if (e.key === "Home") next = 0;
              else if (e.key === "End") next = 2;
              else return;
              e.preventDefault();
              setActive(next);
              refs.current[next]?.focus();
            }}
          >
            {v.name}
          </button>
        ))}
      </div>
      {VIEWS.map((v, i) => (
        <div
          key={v.name}
          ref={(element) => {
            panels.current[i] = element;
          }}
          hidden={active !== i}
          role="tabpanel"
          id={`representation-panel-${i}`}
          aria-labelledby={`representation-tab-${i}`}
          tabIndex={0}
        >
          <div className={styles.content}>
            <svg
              className={styles.stage}
              viewBox="0 0 610 350"
              role="img"
              aria-label={
                i === 0
                  ? "195 features arranged in a single vector, with medication features highlighted"
                  : i === 1
                    ? "An illustrative sequence of five admissions ordered from oldest to newest"
                    : "An illustrative patient connected to three nearest neighbours; other patients are shown for context"
              }
            >
              <defs>
                <radialGradient id={`rep-halo-${i}`}>
                  <stop stopColor="#c65162" stopOpacity=".13" />
                  <stop offset="1" stopColor="#c65162" stopOpacity="0" />
                </radialGradient>
              </defs>
              <ellipse
                cx="305"
                cy="175"
                rx="290"
                ry="165"
                fill={`url(#rep-halo-${i})`}
              />
              <g aria-hidden="true" opacity=".3" fill="none" stroke="#718797">
                <ellipse cx="305" cy="185" rx="268" ry="135" />
                <path d="M35 185H55M555 185H575M305 40V58M305 312V330" />
              </g>
              {i === 0 && (
                <g>
                  <rect
                    x="103"
                    y="14"
                    width="400"
                    height="308"
                    rx="12"
                    fill="#17212b"
                    stroke="#718797"
                    opacity=".25"
                    transform="rotate(-5 305 175)"
                  />
                  <rect
                    x="110"
                    y="16"
                    width="389"
                    height="306"
                    rx="10"
                    fill="#10171f"
                    stroke="#718797"
                    opacity=".55"
                  />
                  <FeatureCells
                    id="representation-cell"
                    x={120}
                    y={22}
                    pitchX={25}
                    pitchY={23}
                    width={17}
                    height={15}
                    inset={0}
                    groups={[
                      { count: 130, color: "#455665" },
                      { count: 49, color: "#899dad" },
                      { count: 15, color: "#ed929c" },
                      { count: 1, color: "#f2efea" },
                    ]}
                  />
                </g>
              )}
              {i === 1 && (
                <g>
                  <path
                    d="M48 259H568l-7-5m7 5-7 5"
                    fill="none"
                    stroke="#a3a8ad"
                  />
                  {[0, 1, 2, 3, 4].map((n) => (
                    <g key={n}>
                      <rect
                        x={45 + n * 112}
                        y={70}
                        width="77"
                        height="150"
                        rx="8"
                        fill="#17212b"
                        stroke="#c9d7e035"
                      />
                      {Array.from({ length: 18 }, (_, j) => (
                        <rect
                          key={j}
                          x={60 + n * 112 + (j % 3) * 16}
                          y={89 + Math.floor(j / 3) * 20}
                          width="9"
                          height="11"
                          rx="1"
                          fill={j % 5 === n % 5 ? "#ed929c" : "#737d88"}
                        />
                      ))}
                      <circle cx={83 + n * 112} cy="259" r="4" fill="#ed929c" />
                      <text
                        x={83 + n * 112}
                        y="244"
                        textAnchor="middle"
                        fontSize="12"
                        fill="#c9c8c5"
                      >
                        Visit {n + 1}
                      </text>
                    </g>
                  ))}
                  <text x="48" y="292" fontSize="12" fill="#a3a8ad">
                    Oldest
                  </text>
                  <text
                    x="568"
                    y="292"
                    textAnchor="end"
                    fontSize="12"
                    fill="#a3a8ad"
                  >
                    Newest
                  </text>
                </g>
              )}
              {i === 2 && (
                <g>
                  {[
                    [1, 4],
                    [1, 7],
                    [2, 7],
                    [2, 6],
                    [3, 6],
                    [3, 9],
                    [5, 8],
                    [5, 11],
                    [1, 10],
                  ].map(([a, b], n) => (
                    <line
                      key={n}
                      x1={nodes[a][0]}
                      y1={nodes[a][1]}
                      x2={nodes[b][0]}
                      y2={nodes[b][1]}
                      stroke="#c9d7e02c"
                    />
                  ))}
                  {[1, 2, 3].map((n) => (
                    <line
                      key={n}
                      x1="305"
                      y1="170"
                      x2={nodes[n][0]}
                      y2={nodes[n][1]}
                      stroke="#ed929c"
                      strokeWidth="2"
                    />
                  ))}
                  {nodes.map(([x, y], n) => (
                    <g key={n}>
                      <circle
                        cx={x}
                        cy={y}
                        r={n === 0 ? 28 : n < 4 ? 15 : 7}
                        fill={n === 0 ? "#a43d4d" : "#17212b"}
                        stroke={n < 4 ? "#ed929c" : "#737d88"}
                      />
                      {n === 0 && (
                        <text
                          x={x}
                          y={y + 49}
                          textAnchor="middle"
                          fill="#f2efea"
                          fontSize="13"
                        >
                          Patient
                        </text>
                      )}
                    </g>
                  ))}
                </g>
              )}
            </svg>
            <div className={styles.explanation}>
              <p className="eyebrow">
                {i === 2
                  ? "Connections"
                  : i === 1
                    ? "Order preserved"
                    : "History summarised"}
              </p>
              <h3>{v.title}</h3>
              <p>{v.body}</p>
              <div className={styles.models}>
                <span>Read by</span>
                <p>{v.models}</p>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
