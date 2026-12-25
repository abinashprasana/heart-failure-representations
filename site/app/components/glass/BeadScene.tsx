"use client";
import { useEffect, useRef, useState } from "react";
import { modelResults, POPULATION_CHECK, type ObservationWindow } from "../../lib/research";
import { isStill } from "./motion";
import WindowToggle from "../WindowToggle";
import styles from "./BeadScene.module.css";

type Group = { x: number; width: number };
type Bead = { x: number; y: number; kind: 0 | 1 | 2; delay: number };
const GAP = 26;
const MOVE = 0.75;

/** Packs the three groups side by side with the largest bead that fits. */
function arrange(counts: number[], width: number, height: number) {
  let cell = 16;
  let rows = 1;
  for (; cell > 4; cell -= 0.25) {
    rows = Math.floor(height / cell);
    const columns = counts.reduce((sum, n) => sum + Math.ceil(n / rows), 0);
    if (columns * cell + GAP * 2 <= width) break;
  }
  const beads: Bead[] = [];
  const groups: Group[] = [];
  let left = 0;
  counts.forEach((count, kind) => {
    const columns = Math.ceil(count / rows);
    for (let i = 0; i < count; i++) {
      const column = Math.floor(i / rows);
      const row = i % rows;
      beads.push({
        x: left + (column + 0.5) * cell,
        y: height - (row + 0.5) * cell,
        kind: kind as Bead["kind"],
        delay: (column / columns) * 0.55 + (1 - row / rows) * 0.12 + Math.random() * 0.16,
      });
    }
    groups.push({ x: left, width: columns * cell });
    left += columns * cell + GAP;
  });
  return { beads, groups, cell };
}

/** One glass bead, drawn once and stamped for every patient. */
function bead(kind: number, size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.ceil(size);
  const c = canvas.getContext("2d")!;
  const r = size / 2;
  const [core, rim, edge] = [
    ["#8f0d22", "#ff4a55", "#ffb3ae"],
    ["#5d7c93", "#b9d3e4", "#eef6fa"],
    ["#f0dcd612", "#f0dcd62e", "#f0dcd68c"],
  ][kind];
  const body = c.createRadialGradient(r, r * 1.35, r * 0.1, r, r, r * 0.92);
  body.addColorStop(0, rim);
  body.addColorStop(0.55, core);
  body.addColorStop(1, rim);
  c.fillStyle = body;
  c.beginPath();
  c.arc(r, r, r * 0.86, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = edge;
  c.lineWidth = Math.max(0.6, size * 0.045);
  c.globalAlpha = 0.8;
  c.stroke();
  const shine = c.createRadialGradient(r * 0.68, r * 0.6, 0, r * 0.68, r * 0.6, r * 0.42);
  shine.addColorStop(0, "#ffffffe6");
  shine.addColorStop(1, "#ffffff00");
  c.fillStyle = shine;
  c.fillRect(0, 0, size, size);
  return canvas;
}

const ease = (t: number) => 1 - Math.pow(1 - t, 3);

export default function BeadScene() {
  const [window_, setWindow] = useState<ObservationWindow>("12m");
  const [everyone, setEveryone] = useState(true);
  const [groups, setGroups] = useState<Group[]>([]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const score = useRef<HTMLElement>(null);
  const shown = useRef(1);
  const check = POPULATION_CHECK.find((c) => c.window === window_)!;
  const gru = modelResults(window_).find((r) => r.model === "GRU")!.auroc;

  useEffect(() => {
    const surface = canvas.current!;
    const c = surface.getContext("2d")!;
    const still = isStill();
    const goal = everyone ? 1 : 0;
    let frame = 0;
    let start = 0;
    let scene: ReturnType<typeof arrange>;
    let stamps: HTMLCanvasElement[];
    let width = 0;
    let height = 0;
    const from = shown.current;

    function draw(elapsed: number) {
      c.clearRect(0, 0, surface.width, surface.height);
      const density = surface.width / width;
      const size = scene.cell * density;
      for (const b of scene.beads) {
        let there = 1;
        if (b.kind === 2) {
          const t = Math.min(1, Math.max(0, (elapsed - b.delay) / MOVE));
          there = from + (goal - from) * ease(t);
          if (there < 0.01) continue;
        }
        c.globalAlpha = there;
        c.drawImage(stamps[b.kind], b.x * density - size / 2, (b.y - (1 - there) * 90) * density - size / 2, size, size);
      }
      const t = ease(Math.min(1, elapsed / (MOVE + 0.75)));
      shown.current = from + (goal - from) * t;
      if (score.current)
        score.current.textContent = (check.shared + (check.full - check.shared) * shown.current).toFixed(3);
    }
    function tick(now: number) {
      start ||= now;
      const elapsed = (now - start) / 1000;
      draw(elapsed);
      if (elapsed < MOVE + 0.9) frame = requestAnimationFrame(tick);
      else shown.current = goal;
    }
    function lay() {
      width = surface.clientWidth;
      height = surface.clientHeight;
      const density = Math.min(devicePixelRatio, 2);
      surface.width = Math.round(width * density);
      surface.height = Math.round(height * density);
      scene = arrange([check.cases, check.controls, check.absent], width, height);
      stamps = [0, 1, 2].map((kind) => bead(kind, scene.cell * density));
      setGroups(scene.groups);
    }
    lay();
    if (still || from === goal) draw(9);
    else {
      draw(0);
      frame = requestAnimationFrame(tick);
    }
    const resize = new ResizeObserver(() => {
      if (surface.clientWidth === width) return;
      lay();
      draw(9);
    });
    resize.observe(surface);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
    };
  }, [everyone, check]);

  const labels = [
    [check.cases, "had heart failure"],
    [check.controls, "controls admitted in the window"],
    [check.absent, "controls who weren't"],
  ] as const;
  const months = window_ === "12m" ? "12" : "18";
  return (
    <figure className={styles.scene}>
      <div className="controls">
        <div className="segmented" role="group" aria-label="Patients scored">
          <button type="button" aria-pressed={everyone} onClick={() => setEveryone(true)}>
            All test patients
          </button>
          <button type="button" aria-pressed={!everyone} onClick={() => setEveryone(false)}>
            Only the GRU&apos;s patients
          </button>
        </div>
        <WindowToggle value={window_} onChange={setWindow} />
      </div>
      <div className={styles.field}>
        <ul className={styles.labels}>
          {labels.map(([count, text], i) => (
            <li
              key={text}
              data-kind={i}
              data-away={i === 2 && !everyone}
              style={{ left: groups[i]?.x ?? 0, width: groups[i]?.width }}
            >
              <b>{count}</b>
              {text}
            </li>
          ))}
        </ul>
        <canvas
          ref={canvas}
          role="img"
          aria-label={`One bead for each test patient at ${months} months: ${check.cases} with heart failure, ${check.controls} controls with an admission in the window and ${check.absent} controls without one.`}
        />
      </div>
      <div className={styles.scores}>
        <p>
          <span>XGBoost, {everyone ? "all test patients" : "the GRU's patients"}</span>
          <strong ref={score}>{(everyone ? check.full : check.shared).toFixed(3)}</strong>
        </p>
        <p>
          <span>GRU, its own patients</span>
          <strong>{gru.toFixed(3)}</strong>
        </p>
        <p className={styles.reading} aria-live="polite">
          {everyone
            ? `At ${months} months, ${check.emptyControls}% of controls in the full cohort have no diagnosis or drug in the window, and no case does. A model can rule those people out without learning much about heart failure.`
            : `Without them, XGBoost drops to ${check.shared.toFixed(3)} on the same ${check.patients} patients the GRU was tested on. Its 95% interval, ${check.interval[0].toFixed(3)} to ${check.interval[1].toFixed(3)}, takes in the GRU's score.`}
        </p>
      </div>
      <figcaption className="note note--caveat">
        <strong>Added after I submitted.</strong> This check isn&apos;t in the dissertation. I retrained XGBoost with the
        study&apos;s settings and scored it on both groups. The GRU figure is the reported one. All scores are AUROC.
      </figcaption>
    </figure>
  );
}
