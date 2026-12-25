"use client";
import { useEffect, useRef, useState } from "react";
import results from "../../../public/data/results.json";
import { DETAIL_METRICS, METRICS, signedChange, type Metric, type ObservationWindow } from "../../lib/research";
import MetricControls from "../charts/MetricControls";
import MetricTable from "../charts/MetricTable";
import WindowToggle from "../WindowToggle";
import { HEADER } from "./glsl";
import { useGlass, type Setup } from "./useGlass";
import styles from "./MedicationScene.module.css";

/** Heights of 0 and 1 on the glass, in the picture's units. */
const ZERO = 620;
const ONE = 236;
const MODELS = [
  { name: "XGBoost", x: 498 },
  { name: "GRU", x: 847 },
] as const;

const FRAGMENT = `${HEADER}
uniform sampler2D plate;
uniform vec2 level;    // liquid in each cylinder, 0 to 1
uniform vec2 before;   // where it stood with medication
uniform vec2 pour;     // how open each tap is
const float ZERO = ${ZERO}.0;
const float SPAN = ${ZERO - ONE}.0;

void cylinder(inout vec3 result, vec3 base, vec2 p, float px, float middle, float tap, float amount, float was, float open) {
  float u = (p.x - middle) / 47.5;
  float bow = sqrt(max(0.0, 1.0 - u * u));
  float inside = smoothstep(1.0 + px / 47.0, 1.0 - px / 47.0, abs(u));
  float surface = ZERO - amount * SPAN;
  float lap = sin(p.x * 0.16 + time * 3.1) * 0.8 * (0.35 + open * 2.2);

  // The stream from the tap.
  if (open > 0.01 && p.y > 160.0 && p.y < surface + 4.0) {
    float sway = sin(p.y * 0.045 - time * 9.0) * 0.9;
    float half_ = mix(4.6, 2.6, smoothstep(160.0, 420.0, p.y)) * open;
    float d = abs(p.x - tap - sway);
    float stream = smoothstep(half_ + px, half_ - px, d);
    vec3 red = mix(vec3(0.62, 0.035, 0.05), vec3(0.30, 0.008, 0.02), smoothstep(0.0, half_, d));
    result = mix(result, red + vec3(0.6, 0.35, 0.33) * smoothstep(1.2, 0.0, abs(p.x - tap - sway + half_ * 0.45)), stream * 0.94);
  }

  if (inside > 0.0) {
    float front = surface + bow * 4.5 + lap, back = surface - bow * 4.5 + lap * 0.5;
    float floor_ = ZERO + 5.0 * bow;
    float body = smoothstep(front - px, front + px, p.y) * smoothstep(floor_ + px, floor_ - px, p.y);
    float skin = smoothstep(back - px, back + px, p.y) * smoothstep(front + px, front - px, p.y);
    vec2 plunge = vec2(sin(p.y * 0.05) * 6.0, -26.0) * open * exp(-pow((p.x - tap) / 16.0, 2.0));
    float grain = carried(p, plunge + vec2(0.0, 3.0), vec2(0.030, 0.017));
    // Deep in the middle, glowing at the sides where the glass gathers the light behind it.
    float depth = (0.10 + 1.05 * bow) * (0.88 + 0.55 * (grain - 0.47));
    float light = 0.34 + 0.52 * exp(-pow((abs(u) - 0.93) / 0.10, 2.0)) + 0.10 * exp(-pow((u + 0.50) / 0.16, 2.0))
      + 0.42 * smoothstep(46.0, 0.0, floor_ - p.y) * (0.75 + 0.5 * grain);
    vec3 red = steeped(vec3(1.0, 0.88, 0.80) * light * 1.18, 0.0, depth) + vec3(0.050, 0.002, 0.004) * (0.5 + grain);
    red *= 1.0 - 0.45 * exp(-max(p.y - front, 0.0) / 3.2);
    // Only true reflections on the front of the glass survive, not what stood behind it empty.
    float shine = smoothstep(0.26, 0.60, dot(base, vec3(0.333)));
    result = mix(result, red + shine * vec3(0.34, 0.26, 0.26), body * inside);
    result = mix(result, base * 0.28 + vec3(0.36, 0.022, 0.032) * (0.8 + grain * 0.5), skin * inside * 0.92);
    result += vec3(0.55, 0.13, 0.12) * smoothstep(1.3, 0.0, abs(p.y - front)) * inside * bow * 0.55;
    // Froth where the stream lands.
    float churn = exp(-pow((p.x - tap) / 15.0, 2.0)) * smoothstep(30.0, 0.0, p.y - front) * body * open;
    result += vec3(0.9, 0.42, 0.38) * churn * smoothstep(0.42, 0.78, cloud(p * vec2(0.20, 0.13) + vec2(time * 0.7, -time * 2.6))) * 0.26;
  }

  // An exact scale on the glass: ten divisions between 0 and 1.
  float mark = (ZERO - p.y) / SPAN * 10.0;
  float whole = floor(mark + 0.5);
  float major = step(abs(mod(whole, 5.0)), 0.1);
  float line = smoothstep(0.75 + px * 0.5, 0.0, abs(mark - whole) * SPAN / 10.0) * step(-0.1, mark) * step(mark, 10.1);
  float reach = mix(12.0, 24.0, major);
  result += vec3(0.86, 0.90, 0.92) * line * smoothstep(reach + px, reach - px, abs(p.x - middle + 47.5 - reach)) * mix(0.26, 0.60, major);
  // Where the liquid stood with medication.
  float old = smoothstep(1.3, 0.2, abs(p.y - (ZERO - was * SPAN))) * smoothstep(58.0, 57.0, abs(p.x - middle)) * step(0.5, fract(p.x * 0.09));
  result = mix(result, vec3(0.97, 0.80, 0.55), old * smoothstep(0.004, 0.012, was - amount));
}

void main() {
  float px;
  vec2 p = place(px);
  vec3 base = texture(plate, p / PLATE).rgb;
  vec3 result = base;
  if (p.x < 672.0) cylinder(result, base, p, px, 498.0, 496.5, level.x, before.x, pour.x);
  else cylinder(result, base, p, px, 847.5, 848.5, level.y, before.y, pour.y);
  float bench = exp(-pow((p.y - 668.0) / 20.0, 2.0)) * smoothstep(612.0, 630.0, p.y);
  result += vec3(0.24, 0.008, 0.014) * bench * (exp(-pow((p.x - 498.0) / 90.0, 2.0)) * level.x + exp(-pow((p.x - 847.0) / 90.0, 2.0)) * level.y);
  result += (hash(p + time) - 0.5) * 0.012;
  colour = vec4(result, 1.0);
}`;

export default function MedicationScene() {
  const [window_, setWindow] = useState<ObservationWindow>("18m");
  const [metric, setMetric] = useState<Metric>("auroc");
  const [medication, setMedication] = useState(true);
  const rows = window_ === "12m" ? results.ablation_12m : results.ablation_18m;
  const value = (model: string, kind: "with" | "without") =>
    rows.find((r) => r.model === model && r.medication === kind)!;
  const pairs = MODELS.map(({ name }) => ({
    with: value(name, "with")[metric],
    without: value(name, "without")[metric],
  }));
  const goal = useRef({ level: [0, 0], before: [0, 0] });

  const { canvas, live, failed, reduce, wake } = useGlass((): Setup => {
    const level = [0, 0];
    const pour = [0, 0];
    let time = 0;
    return {
      fragment: FRAGMENT,
      pictures: { plate: "/art/cylinders.webp" },
      step(delta, still) {
        time += delta;
        for (const i of [0, 1]) {
          const gap = goal.current.level[i] - level[i];
          if (still) {
            level[i] = goal.current.level[i];
            pour[i] = 0;
            continue;
          }
          // Pouring in is steady; running out starts fast and slows, like a real drain.
          const rate = gap > 0 ? Math.min(gap * 2.4 + 0.03, 0.62) : Math.max(gap * 2.1 - 0.012, -0.6);
          level[i] = Math.abs(gap) < Math.abs(rate * delta) ? goal.current.level[i] : level[i] + rate * delta;
          pour[i] += ((gap > 0.006 ? 1 : 0) - pour[i]) * (1 - Math.exp(-delta * 9));
        }
      },
      uniforms: () => ({ time, level, pour, before: goal.current.before }),
    };
  });

  const key = JSON.stringify([pairs, medication]);
  useEffect(() => {
    const [now, open] = JSON.parse(key) as [typeof pairs, boolean];
    goal.current = {
      level: now.map((p) => (open ? p.with : p.without)),
      before: now.map((p) => (open ? 0 : p.with)),
    };
    wake();
  }, [key, wake]);

  const table = window_ === "12m" ? "4.10" : "4.11";
  return (
    <figure className={styles.scene} data-live={live}>
      <div className={`shell ${styles.top}`}>
        <div className="segmented" role="group" aria-label="Medication history">
          <button type="button" aria-pressed={medication} onClick={() => setMedication(true)}>
            With medication
          </button>
          <button type="button" aria-pressed={!medication} onClick={() => setMedication(false)}>
            Without it
          </button>
        </div>
        <WindowToggle value={window_} onChange={setWindow} />
      </div>
      <div className={styles.stage}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/art/cylinders.webp"
          width={2100}
          height={1186}
          loading="lazy"
          alt="Two glass measuring cylinders under brass taps. The liquid in each marks a model's score from 0 to 1."
        />
        <canvas ref={canvas} aria-hidden="true" />
        <div className={styles.labels}>
          {MODELS.map(({ name, x }, i) => {
            const side = i === 0 ? 1 : -1;
            const now = medication ? pairs[i].with : pairs[i].without;
            return (
              <div key={name}>
                {failed && (
                  <i
                    className={styles.fill}
                    style={{ "--x": (x - 672) / 756, "--y": (ZERO - now * (ZERO - ONE)) / 756, "--tall": (now * (ZERO - ONE)) / 756 } as React.CSSProperties}
                  />
                )}
                {[0, 0.5, 1].map((mark) => (
                  <span
                    key={mark}
                    className={styles.mark}
                    data-side={side}
                    style={{ "--x": (x - side * 62 - 672) / 756, "--y": (ZERO - mark * (ZERO - ONE)) / 756 } as React.CSSProperties}
                  >
                    {mark}
                  </span>
                ))}
                <p
                  className={styles.readout}
                  data-side={side}
                  style={{ "--x": (x + side * 74 - 672) / 756, "--y": i === 0 ? 0.42 : 0.66 } as React.CSSProperties}
                >
                  {name}
                  <strong>{now.toFixed(4)}</strong>
                  <small>{medication ? METRICS[metric].label : `${signedChange(pairs[i].with, pairs[i].without)} ${METRICS[metric].label}`}</small>
                </p>
              </div>
            );
          })}
        </div>
      </div>
      <div className={`shell ${styles.bottom}`}>
        <p className={styles.reading} aria-live="polite">
          {METRICS[metric].description}
          {metric === "auroc" && " Halfway up the glass, 0.5, is no better than guessing."}
          {live && !medication && " The dashed line shows where each model stood with medication."}
        </p>
        <MetricControls value={metric} onChange={setMetric} />
      </div>
      <div className="shell">
        <details className="data-table">
          <summary>All eight measures, with and without medication</summary>
          <MetricTable
            metrics={DETAIL_METRICS}
            rows={rows.map((r) => ({ label: `${r.model} / ${r.medication} medication`, values: r }))}
            caption={`Table ${table}, ${window_ === "12m" ? "12" : "18"} months`}
          />
        </details>
        <figcaption className="caption">
          I retrained both models with every medication feature removed. Source: Table {table}.
          {reduce ? "" : " The liquid is to scale."}
        </figcaption>
      </div>
    </figure>
  );
}
