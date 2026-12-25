"use client";
import { useEffect, useRef, useState } from "react";
import { runScene, type SceneHandle } from "./runScene";
import { heartbeatAt } from "../../lib/heartbeat";
import { Fluid } from "./fluid";
import { watchStill } from "./motion";
import { leafletPoint, PLATE, TUBE, VALVE_FRAGMENT, VALVE_X } from "./valveShader";
import styles from "./LeakScene.module.css";

type Rule = "timestamp" | "admission";

/**
 * rest: waiting on its own side. cross: drifting back through the open valve. leave: being taken
 * back out. try: heading for the shut valve. held: turned away.
 */
type Phase = "rest" | "cross" | "leave" | "try" | "held";

const CELL_X = (TUBE.right - TUBE.left) / 168;
const CELL_Y = (TUBE.bottom - TUBE.top) / 40;
const toCell = (x: number, y: number) =>
  [(x - TUBE.left) / CELL_X, (y - TUBE.top) / CELL_Y] as const;

/** Marks the leaflets as solid and returns, for each row, where the valve stands. */
function placeValve(fluid: Fluid, open: number, bump: number, line: Float32Array) {
  fluid.wall.fill(0);
  line.fill(VALVE_X + 78);
  const middle = (373.5 - TUBE.top) / CELL_Y;
  for (let i = 0; i <= 90; i++) {
    const { x, up } = leafletPoint(i / 90, open, bump);
    for (const side of [1, -1]) {
      const row = Math.round(middle + (side * up) / CELL_Y);
      const column = Math.round((x - TUBE.left) / CELL_X);
      if (row < 0 || row >= fluid.height) continue;
      line[row] = x;
      fluid.wall[column + row * fluid.width] = 1;
      fluid.wall[column + 1 + row * fluid.width] = 1;
    }
  }
}
const HOME = { x: 905, y: 372 };
const STAINED = { x: 372, y: 388 };
/** Where a drop meets the shut leaflets. */
const CONTACT = VALVE_X + 52;

const COPY = {
  timestamp: {
    title: "By timestamp, the drop gets through",
    body: "This prescription was logged a few hours before the hospital formally opened the admission. A filter that only reads the clock calls it history. It isn't. It belongs to the admission that gives the patient their label.",
    state: "Counted as history",
  },
  admission: {
    title: "By admission ID, it stays where it belongs",
    body: "Every event carries the ID of its admission. I match that ID to the index admission and drop everything attached to it, whatever the clock says. The same rule covers prescriptions, lab results and the GRU's sequences.",
    state: "Kept out",
  },
} as const;

/** Moves `now` towards `goal` with weight, and reports the new speed. */
function spring(now: number, speed: number, goal: number, pull: number, drag: number, delta: number) {
  const next = speed + ((goal - now) * pull - speed * drag) * delta;
  return [now + next * delta, next] as const;
}

export default function LeakScene() {
  const [rule, setRule] = useState<Rule>("timestamp");
  const [live, setLive] = useState(false);
  const [reduce, setReduce] = useState(true);
  const [playing, setPlaying] = useState(true);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tag = useRef<HTMLDivElement>(null);
  const [through, setThrough] = useState(true);
  const scene = useRef<SceneHandle | null>(null);
  const world = useRef({
    rule: "timestamp" as Rule,
    still: true,
    playing: true,
    time: 0,
    open: 1,
    openSpeed: 0,
    beat: 0,
    bump: 0,
    x: HOME.x,
    y: HOME.y,
    speed: 0,
    /** Seconds until the next phase may begin. */
    wait: 1.4,
    phase: "rest" as Phase,
  });

  useEffect(() => watchStill(setReduce), []);

  useEffect(() => {
    const w = world.current;
    w.still = reduce;
    w.playing = playing;
    scene.current?.wake();
  }, [reduce, playing]);

  useEffect(() => {
    if (!canvas.current) return;
    const w = world.current;
    const surface = canvas.current;
    const fluid = new Fluid(168, 40);
    const line = new Float32Array(fluid.height);
    const touch = { x: 0, y: 0, time: 0 };

    /** One step of the liquid: the valve, the pulse, the two sources and the drop's wake. */
    function flow(delta: number, shut: boolean) {
      placeValve(fluid, w.open, w.bump, line);
      w.beat = heartbeatAt(w.time).ventricular;
      const leaking = !shut && w.phase === "cross";
      const wander = Math.sin(w.time * 1.7) * 5 + Math.sin(w.time * 0.63) * 4;
      const [x, y] = toCell(VALVE_X + (shut ? 150 : 44), 380);
      fluid.stir(x, y + wander, (leaking ? -92 : -26) * (0.25 + w.beat) * delta, wander * 1.6 * delta, 5.5);
      // Slow turning over, so the liquid is never quite dead.
      fluid.stir(38 + Math.sin(w.time * 0.21) * 22, 20, 0, Math.sin(w.time * 0.9) * 5 * delta, 9);
      const [dropX, dropY] = toCell(w.x, w.y);
      fluid.stir(dropX, dropY, (w.speed / CELL_X) * delta * 3.2, 0, 3.2, leaking && w.x < VALVE_X ? 0.9 * delta : 0);
      // The surface answers the pulse, the drop below it and the valve as it swings.
      fluid.slosh((leaking ? 34 : 13) * w.beat * delta * 10, x, 7);
      fluid.slosh(-w.speed * 0.010 * delta * 10, dropX, 8);
      fluid.slosh(w.openSpeed * 1.6 * delta * 10, toCell(VALVE_X, 0)[0], 9);
      fluid.step(delta, { drag: 0.24, curl: 3.2 });
      const keep = Math.exp(-delta * (shut ? 1.05 : 0.085));
      for (let j = 0; j < fluid.dyeHeight; j++)
        for (let i = 0; i < fluid.dyeWidth; i++) {
          const k = i + j * fluid.dyeWidth;
          const stands = line[j >> 1];
          const place = TUBE.left + (i + 0.5) * CELL_X * 0.5;
          if (place > stands + (shut ? 4 : 95)) fluid.dye[k] += (1 - fluid.dye[k]) * (1 - Math.exp(-delta * 5));
          else if (place < stands) fluid.dye[k] *= keep;
        }
    }

    // Start with amber already on its own side.
    placeValve(fluid, 1, 0, line);
    for (let k = 0; k < fluid.dye.length; k++)
      if (TUBE.left + ((k % fluid.dyeWidth) + 0.5) * CELL_X * 0.5 > VALVE_X + 40) fluid.dye[k] = 1;

    // The page itself tips the tube a little: scroll quickly and the liquid takes a moment to settle.
    let lastScroll = scrollY;
    const tip = () => {
      const moved = scrollY - lastScroll;
      lastScroll = scrollY;
      if (!w.still) fluid.slosh(Math.max(-9, Math.min(9, moved * 0.10)));
    };
    addEventListener("scroll", tip, { passive: true });

    function drag(event: PointerEvent) {
      const box = surface.getBoundingClientRect();
      const scale = Math.max(box.width / PLATE.width, box.height / PLATE.height);
      const x = (event.clientX - box.left - box.width / 2) / scale + PLATE.width / 2;
      const y = (event.clientY - box.top - box.height / 2) / scale + PLATE.height / 2;
      const since = (event.timeStamp - touch.time) / 1000;
      if (since > 0 && since < 0.12 && y > TUBE.top && y < TUBE.bottom && !w.still) {
        const [column, row] = toCell(x, y);
        const limit = (v: number) => Math.max(-26, Math.min(26, v));
        fluid.stir(column, row, limit(((x - touch.x) / since / CELL_X) * 0.16), limit(((y - touch.y) / since / CELL_Y) * 0.16), 3.6);
        fluid.slosh(limit(((y - touch.y) / since / CELL_Y) * 0.5), column, 5);
        scene.current?.wake();
      }
      Object.assign(touch, { x, y, time: event.timeStamp });
    }
    surface.addEventListener("pointermove", drag, { passive: true });

    /** Runs the liquid ahead without drawing it, for the finished still. */
    function settle(shut: boolean) {
      const phase = w.phase;
      w.phase = shut ? "held" : "cross";
      w.speed = 0;
      for (let i = 0; i < (shut ? 150 : 270); i++) {
        w.time += 1 / 45;
        flow(1 / 45, shut);
      }
      w.phase = phase;
    }

    let settled: Rule | null = null;
    function step(delta: number) {
      const shut = w.rule === "admission";
      if (w.still) {
        w.open = shut ? 0 : 1;
        w.bump = 0;
        w.x = shut ? CONTACT + 40 : STAINED.x;
        w.y = shut ? HOME.y : STAINED.y;
        if (settled !== w.rule) settle(shut);
        settled = w.rule;
      } else {
        settled = null;
        w.time += delta;
        w.wait -= delta;
        if (w.phase === "rest" && w.wait <= 0) w.phase = shut ? "try" : "cross";
        // A drop that already got through comes back out before the valve shuts behind it.
        if (w.phase === "leave" && w.x > CONTACT + 70) {
          w.phase = "rest";
          w.wait = 1.3;
        }
        const target = shut && w.phase !== "leave" ? 0 : 1;
        [w.open, w.openSpeed] = spring(w.open, w.openSpeed, target, 46, 11, delta);
        w.open = Math.min(1.03, Math.max(0, w.open));
        w.bump *= Math.exp(-delta * 5);

        const goal =
          w.phase === "cross" ? STAINED.x : w.phase === "try" ? CONTACT - 90 : HOME.x;
        const pull = w.phase === "leave" ? 2.6 : 1.5;
        [w.x, w.speed] = spring(w.x, w.speed, goal, pull, 2.1, delta);
        if (w.phase === "try" && w.x < CONTACT) {
          w.x = CONTACT;
          w.speed = 130;
          w.bump = 1;
          w.phase = "held";
        }
        const across = Math.min(1, Math.max(0, (HOME.x - w.x) / (HOME.x - STAINED.x)));
        w.y = HOME.y + (STAINED.y - HOME.y) * across + Math.sin(w.time * 1.1) * 4.5;
        if (delta > 0) flow(delta, shut && w.open < 0.6);
      }
      if (tag.current) {
        tag.current.style.setProperty("--x", String((w.x - PLATE.width / 2) / PLATE.height));
        tag.current.style.setProperty("--y", String(w.y / PLATE.height));
      }
      // React skips the update when the value has not changed.
      setThrough(w.x < VALVE_X);
      return !w.still && w.playing;
    }

    const handle = runScene({
      canvas: surface,
      pictures: { plate: "/art/valve-tube.webp" },
      field: fluid.texture,
      fragment: VALVE_FRAGMENT,
      step,
      uniforms: () => ({
        time: w.time,
        open: w.open,
        beat: w.beat,
        bump: w.bump,
        drop: [w.x, w.y, 1],
      }),
      onReady: () => setLive(true),
      onFailure: () => setLive(false),
    });
    scene.current = handle;
    return () => {
      scene.current = null;
      surface.removeEventListener("pointermove", drag);
      removeEventListener("scroll", tip);
      handle.stop();
    };
  }, []);

  function release(next: Rule) {
    const w = world.current;
    w.rule = next;
    w.wait = 0.45;
    if (w.x > CONTACT) w.phase = "rest";
    else if (next === "admission") w.phase = "leave";
    else {
      // The last drop is already history, so a new one starts from the other side.
      w.phase = "rest";
      w.x = HOME.x + 60;
      w.speed = 0;
    }
    setRule(next);
    setPlaying(true);
    w.playing = true;
    scene.current?.wake();
  }

  const copy = COPY[rule];
  return (
    <figure className={styles.scene} data-rule={rule} data-live={live}>
      <div className={styles.stage}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/art/leak-${rule}.webp`}
          width={1600}
          height={900}
          loading="lazy"
          alt={
            rule === "timestamp"
              ? "A glass tube with an open valve. Amber liquid from the right has leaked into the red liquid on the left."
              : "The same glass tube with its valve shut. Red liquid stays on the left and amber on the right."
          }
        />
        <canvas ref={canvas} aria-hidden="true" />
        <div className={styles.labels}>
          <span className={styles.side} data-side="history">
            Patient history
            <small>Observation window</small>
          </span>
          <span className={styles.side} data-side="index">
            Index admission
            <small>Where the label comes from</small>
          </span>
          <span className={styles.date}>Index date</span>
          <div ref={tag} className={styles.tag} aria-hidden="true">
            <b>Prescription</b>
            {rule === "timestamp" && !through ? "Logged a few hours early" : copy.state}
          </div>
        </div>
      </div>
      <div className={styles.panel}>
        <div className={styles.controls}>
          <div className="segmented" role="group" aria-label="How events are filtered">
            <button
              type="button"
              aria-pressed={rule === "timestamp"}
              onClick={() => release("timestamp")}
            >
              Filter by timestamp
            </button>
            <button
              type="button"
              aria-pressed={rule === "admission"}
              onClick={() => release("admission")}
            >
              Filter by admission ID
            </button>
          </div>
          {live && !reduce && (
            <div className={styles.extra}>
              <button type="button" onClick={() => release(rule)}>
                Send another drop
              </button>
              <button type="button" onClick={() => setPlaying((p) => !p)}>
                {playing ? "Pause" : "Play"}
              </button>
            </div>
          )}
        </div>
        <figcaption aria-live="polite">
          <h3>{copy.title}</h3>
          <p>{copy.body}</p>
        </figcaption>
      </div>
    </figure>
  );
}
