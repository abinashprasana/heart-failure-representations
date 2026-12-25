"use client";
import { useEffect, useRef, useState } from "react";
import { heartbeatAt } from "../../lib/heartbeat";
import { Fluid } from "./fluid";
import { HEADER } from "./glsl";
import { useGlass, type Setup } from "./useGlass";
import styles from "./VesselScene.module.css";

const VIEWS = [
  {
    name: "Aggregated",
    title: "Pour it all together",
    body: "Every diagnosis, drug and lab result goes into one flask, and one row of 195 numbers comes out. You can still tell what happened to the patient. You can't tell when.",
    models: "Logistic Regression, MLP, SVM, Random Forest, XGBoost, FT-Transformer",
  },
  {
    name: "Sequence",
    title: "Keep the visits apart",
    body: "Each admission stays in its own bulb, oldest first. The GRU reads them in that order, then gets gender and the drug count at the end. It needs at least one admission in the window, and a little over half the cohort has none.",
    models: "GRU",
  },
  {
    name: "Similarity graph",
    title: "Ask the neighbours",
    body: "Here each patient is tied to the three others whose records look most like theirs. GraphSAGE judges a patient on their own features and on those three. It's a different graph from the clinical one further down.",
    models: "GraphSAGE",
  },
];

const FRAGMENT = `${HEADER}
uniform sampler2D hollow;
uniform sampler2D filled;
uniform sampler2D field;
uniform vec3 view;      // centre x, centre y, zoom
uniform vec3 lit;       // how awake each vessel is
uniform float beat;

// Brightness of a pulse running from one point to another.
float runner(vec2 p, vec2 a, vec2 b, float t) {
  return exp(-dot(p - mix(a, b, t), p - mix(a, b, t)) / 90.0) * smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.86, t);
}

void main() {
  float px;
  vec2 p = view.xy + (place(px) - PLATE * 0.5) / view.z;
  px /= view.z;
  vec3 clear = texture(hollow, p / PLATE).rgb;
  vec3 ruby = texture(filled, p / PLATE).rgb;
  float wet = smoothstep(0.03, 0.11, length(clear - ruby)) * smoothstep(612.0, 596.0, p.y);
  float drift = cloud(p * vec2(0.020, 0.026) + vec2(time * 0.05, -time * 0.07));
  // Light falls off gradually between the vessels, so there is no seam where one gives way.
  float awake = mix(mix(lit.x, lit.y, smoothstep(430.0, 600.0, p.x)), lit.z, smoothstep(740.0, 890.0, p.x));
  vec3 liquid = ruby * (0.60 + drift * 0.75);
  float amount = 1.0;

  if (p.x < 480.0) {
    // The flask: everything that falls in swirls, then becomes one colour.
    float surface = mix(395.0, 300.0, lit.x) + sin(p.x * 0.03 + time * 0.9) * 0.6
      - (smoothly(field, vec2((p.x - 162.0) / 260.0, 0.5)).w * 255.0 - 128.0) / 16.0;
    amount = smoothstep(surface - 1.2, surface + 1.2, p.y);
    vec2 cell = (p - vec2(162.0, 258.0)) / vec2(260.0, 262.0);
    vec3 f = smoothly(field, clamp(cell, 0.0, 1.0)).xyz;
    vec2 flow = (f.yz * 255.0 - 128.0) * 1.1;
    float grain = carried(p, flow, vec2(0.018, 0.024));
    // What falls in is a denser drop of the same history: it folds, thins and disappears.
    vec2 fold = vec2(cloud(p * 0.034 - flow * 0.012 + time * 0.03), cloud(p * 0.034 + 31.0 - flow * 0.012)) - 0.47;
    float dye = smoothstep(0.0, 1.0, (smoothly(field, clamp(cell + fold * 0.10, 0.0, 1.0)).x + smoothly(field, clamp(cell - fold.yx * 0.07 + 0.012, 0.0, 1.0)).x) * 0.55);
    float glint = min(ruby.r, max(ruby.g, ruby.b));
    liquid = (ruby - glint) * exp((grain - 0.47) * 1.7);
    liquid += vec3(0.30, 0.020, 0.016) * dye * dye * (0.25 + grain * 1.2) * (1.0 - smoothstep(0.08, 0.35, glint)) + glint;
    liquid += vec3(0.60, 0.13, 0.11) * smoothstep(1.8, 0.0, abs(p.y - surface)) * 0.45;
  } else if (p.x < 850.0) {
    // The chain: the same liquid, kept apart, lit one visit at a time.
    float nearest = clamp(floor((p.y - 111.5) / 96.6), 0.0, 4.0);
    float turn = fract(time * 0.16) * 6.4;
    float now = exp(-pow((turn - nearest - 0.5) * 1.5, 2.0));
    vec3 shade = mix(vec3(1.18, 1.12, 1.0), vec3(0.92, 0.85, 1.0), nearest / 4.0);
    liquid = (ruby * shade + ruby * 1.0 * now + vec3(0.09, 0.006, 0.008) * now) * (0.62 + drift * 0.7);
    float neck = smoothstep(30.0, 24.0, abs(p.x - 672.0)) * step(abs(mod(p.y - 111.5, 96.6) - 48.3), 0.0);
    amount = 1.0 - neck;
  } else {
    // The network: three neighbours pass something on to the patient in the middle.
    vec2 me = vec2(1051.0, 373.0), a = vec2(1051.0, 220.0), b = vec2(925.0, 447.0), c = vec2(1180.0, 453.0);
    float mine = smoothstep(56.0, 46.0, length(p - me));
    float ours = max(mine, max(smoothstep(42.0, 34.0, length(p - a)), max(smoothstep(42.0, 34.0, length(p - b)), smoothstep(42.0, 34.0, length(p - c)))));
    float rods = smoothstep(9.0, 6.0, min(segment(p, me, a), min(segment(p, me, b), segment(p, me, c))));
    float member = max(ours, rods);
    liquid *= mix(0.42, 1.12 + mine * beat * 0.5, member);
    amount = mix(0.55, 1.0, member);
    float t = fract(time * 0.42);
    float pulse = runner(p, a, me, t) + runner(p, b, me, fract(t + 0.33)) + runner(p, c, me, fract(t + 0.66));
    liquid += vec3(1.0, 0.42, 0.30) * pulse * lit.z * 0.95;
    wet = max(wet, pulse * lit.z);
  }
  vec3 result = mix(clear, liquid, wet * amount);
  result = mix(result * 0.13 + vec3(0.066, 0.032, 0.041), result, awake);
  result += vec3(0.24, 0.010, 0.016) * exp(-pow((p.y - 652.0) / 26.0, 2.0)) * smoothstep(606.0, 625.0, p.y)
    * (exp(-pow((p.x - 290.0) / 120.0, 2.0)) * lit.x + exp(-pow((p.x - 672.0) / 80.0, 2.0)) * lit.y * 0.8 + exp(-pow((p.x - 1051.0) / 130.0, 2.0)) * lit.z * 0.8);
  result += (hash(p + time) - 0.5) * 0.012;
  colour = vec4(result, 1.0);
}`;

/** Where the camera stands for each vessel: beside the text on a wide screen, centred on a tall one. */
const WIDE = [
  [477, 398, 1.42],
  [560, 378, 1.24],
  [884, 392, 1.42],
];
const TALL = [
  [322, 392, 1.16],
  [672, 372, 1.2],
  [1026, 392, 1.16],
];

export default function VesselScene() {
  const [active, setActive] = useState(0);
  const steps = useRef<(HTMLLIElement | null)[]>([]);
  const goal = useRef(0);

  const { canvas, live, reduce, playing, setPlaying, wake } = useGlass((): Setup => {
    const fluid = new Fluid(72, 72);
    const view = [...WIDE[0]];
    const lit = [1, 0, 0];
    let time = 0;
    let next = 0;
    let beat = 0;
    let placed = false;
    const cell = (x: number, y: number) =>
      [((x - 162) / 260) * fluid.width, ((y - 258) / 262) * fluid.height] as const;

    // Keep the liquid inside the round of the flask.
    for (let j = 0; j < fluid.height; j++)
      for (let i = 0; i < fluid.width; i++) {
        const x = 162 + ((i + 0.5) / fluid.width) * 260;
        const y = 258 + ((j + 0.5) / fluid.height) * 262;
        if (Math.hypot(x - 292, y - 385) > 126 || y < 296) fluid.wall[i + j * fluid.width] = 1;
      }

    function flow(delta: number) {
      if (time > next) next = time + 1.9;
      const falling = 1 - Math.min(1, (next - time - 1.2) / 0.7);
      const [x, y] = cell(292 + Math.sin(next * 5.3) * 46, 322);
      if (next - time > 1.2) fluid.stir(x, y, Math.cos(next * 3.1) * 14 * delta, 115 * delta * (1 - falling), 3.0, 3.6 * delta);
      const [left, middle] = cell(230, 400);
      fluid.stir(left, middle, 0, -18 * delta, 9);
      const [right, low] = cell(345 + Math.sin(time * 0.4) * 18, 425);
      fluid.stir(right, low, Math.sin(time * 0.7) * 16 * delta, -15 * delta, 8);
      if (next - time > 1.2) fluid.slosh(26 * delta * 10, x, 4);
      fluid.step(delta, { drag: 0.24, curl: 4, fade: 0.16 });
    }

    return {
      fragment: FRAGMENT,
      pictures: { hollow: "/art/vessels-empty.webp", filled: "/art/vessels-full.webp" },
      field: fluid.texture,
      step(delta, still) {
        const surface = canvas.current;
        const tall = !surface || surface.clientWidth / surface.clientHeight < 1.25;
        const target = (tall ? TALL : WIDE)[goal.current];
        if (still && time === 0)
          while (time < 5) {
            time += 1 / 40;
            flow(1 / 40);
          }
        const move = still || !placed ? 1 : 1 - Math.exp(-delta * 2.6);
        placed = true;
        for (const i of [0, 1, 2]) {
          view[i] += (target[i] - view[i]) * move;
          lit[i] += ((i === goal.current ? 1 : 0) - lit[i]) * (still ? 1 : 1 - Math.exp(-delta * 3));
        }
        if (still || delta === 0) return;
        time += delta;
        beat = heartbeatAt(time).ventricular;
        flow(delta);
      },
      uniforms: () => ({ time, view, lit, beat }),
      pointer(x, y, vx, vy) {
        const px = view[0] + (x - 672) / view[2];
        const py = view[1] + (y - 378) / view[2];
        const [column, row] = cell(px, py);
        if (column < 1 || column > fluid.width - 1 || row < 1 || row > fluid.height - 1) return;
        const limit = (v: number) => Math.max(-20, Math.min(20, v * 0.03));
        fluid.stir(column, row, limit(vx), limit(vy), 4);
      },
    };
  });

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.step));
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    steps.current.forEach((step) => step && observer.observe(step));
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    goal.current = active;
    wake();
  }, [active, wake]);

  const show = (index: number) =>
    steps.current[index]?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });

  return (
    <div className={styles.scene} data-live={live} data-active={active}>
      <div className={styles.stage}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/art/vessels-full.webp"
          width={2100}
          height={1186}
          loading="lazy"
          alt="Three glass vessels of ruby liquid: a round flask, a chain of five bulbs, and a network of joined spheres."
        />
        <canvas ref={canvas} aria-hidden="true" />
        <div className={styles.texts}>
          {VIEWS.map((v, i) => (
            <article key={v.name} data-active={active === i} data-side={i === 0 ? "right" : "left"}>
              <p className={styles.name}>{v.name}</p>
              <h3>{v.title}</h3>
              <p>{v.body}</p>
              <p className={styles.models}>
                <span>Read by</span> {v.models}
              </p>
            </article>
          ))}
        </div>
        <div className={styles.controls}>
          <div className="segmented" role="group" aria-label="Patient representation">
            {VIEWS.map((v, i) => (
              <button type="button" key={v.name} aria-pressed={active === i} onClick={() => show(i)}>
                {v.name}
              </button>
            ))}
          </div>
          {live && !reduce && (
            <button type="button" className={styles.pause} onClick={() => setPlaying((p) => !p)}>
              {playing ? "Pause" : "Play"}
            </button>
          )}
        </div>
      </div>
      <ol className={styles.steps}>
        {VIEWS.map((v, i) => (
          <li
            key={v.name}
            data-step={i}
            aria-hidden="true"
            ref={(node) => {
              steps.current[i] = node;
            }}
          />
        ))}
      </ol>
    </div>
  );
}
