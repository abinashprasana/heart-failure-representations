"use client";
import type { ReactNode } from "react";
import { heartbeatAt, HEART_PERIOD } from "../../lib/heartbeat";
import { Fluid } from "./fluid";
import { HEADER } from "./glsl";
import { useGlass, type Setup } from "./useGlass";
import styles from "./HeartScene.module.css";

/** The heart's place in the photograph. */
const HEART = { x: 925, y: 318, width: 310, height: 400 };
const EMPTY = 520;
const FULL = 96;

const FRAGMENT = `${HEADER}
uniform sampler2D hollow;
uniform sampler2D filled;
uniform sampler2D field;
uniform float level;
uniform vec2 beat;     // atria, ventricles
uniform vec2 turn;
uniform float glow;

const vec2 HEART = vec2(925.0, 318.0);

void main() {
  float px;
  vec2 p = place(px);
  vec2 r = (p - HEART) / vec2(165.0, 232.0);
  float near = smoothstep(1.25, 0.72, length(r));
  // The photograph is flat, so a turn is faked by sliding the near side of the glass further
  // than its edges, as if the picture were wrapped on a rounded form.
  float bulge = sqrt(max(0.0, 1.0 - dot(r, r)));
  vec2 q = p - turn * vec2(13.0, 8.0) * bulge;
  // Upper chambers squeeze first, then the ventricles shorten towards the top.
  float lower = smoothstep(270.0, 350.0, p.y);
  vec2 pull = (p - vec2(925.0, 300.0)) * mix(beat.x * 0.012, beat.y * 0.030, lower) * near * smoothstep(515.0, 440.0, p.y);
  q += pull;

  vec3 clear = texture(hollow, q / PLATE).rgb;
  vec3 ruby = texture(filled, q / PLATE).rgb;
  // Liquid is wherever the two photographs disagree.
  float wet = smoothstep(0.035, 0.12, length(clear - ruby)) * near;

  vec2 cell = (q - vec2(770.0, 90.0)) / vec2(310.0, 430.0);
  vec3 f = texture(field, clamp(cell, 0.0, 1.0)).xyz;
  vec2 flow = (f.yz * 255.0 - 128.0) * 1.1;
  float grain = carried(q, flow, vec2(0.017, 0.022));
  float swell = sin(q.x * 0.03 + time * 1.1) * 0.8 - (texture(field, vec2(cell.x, 0.5)).w * 255.0 - 128.0) / 16.0;
  float surface = level + swell * (1.0 + beat.y * 2.5) + (q.x - 925.0) * sin(time * 1.3) * 0.012;
  float body = smoothstep(surface - 1.2, surface + 1.2, q.y);

  vec3 liquid = ruby * (0.62 + grain * 0.95 + min(length(flow) * 0.004, 0.25));
  liquid += vec3(0.55, 0.030, 0.035) * f.x * (0.35 + grain * 0.6) * wet;
  liquid += ruby * vec3(1.0, 0.30, 0.25) * beat.y * 0.42;
  vec3 result = mix(clear, liquid, body * near);
  // A bright skin on top of the liquid while it is still rising.
  result += vec3(0.95, 0.22, 0.20) * smoothstep(3.2, 0.0, abs(q.y - surface)) * wet * 0.55 * smoothstep(${FULL}.0, ${FULL}.0 + 40.0, level);

  // Coloured light on the bench and a faint glow on the wall behind, both keeping time.
  float full = smoothstep(${EMPTY}.0, 260.0, level);
  float bench = exp(-pow((p.y - 655.0) / 30.0, 2.0)) * exp(-pow((p.x - 905.0) / 150.0, 2.0)) * smoothstep(606.0, 625.0, p.y);
  result += vec3(0.30, 0.012, 0.018) * bench * full * (0.55 + 0.45 * beat.y);
  result += vec3(0.20, 0.010, 0.018) * exp(-dot(r, r) * 0.75) * (1.0 - near) * full * (0.35 + 0.30 * beat.y) * glow;
  result += (hash(p + time) - 0.5) * 0.012;
  colour = vec4(result, 1.0);
}`;

/** One heart, filling on arrival and then beating quietly. */
function makeHeart(filling: boolean): Setup {
  const fluid = new Fluid(62, 86);
  let time = 0;
  let level = filling ? EMPTY : FULL;
  let beat = heartbeatAt(0);
  let turn = [0, 0];
  let aim = [0, 0];
  const cell = (x: number, y: number) =>
    [((x - 770) / 310) * fluid.width, ((y - 90) / 430) * fluid.height] as const;

  function flow(delta: number) {
    // Each contraction sends liquid up through the middle; it comes back down the sides.
    const [x, y] = cell(HEART.x - 8, 430);
    fluid.stir(x, y, Math.sin(time * 0.8) * 16 * beat.ventricular * delta, -150 * beat.ventricular * delta, 7, 1.1 * beat.ventricular * delta);
    const [left, top] = cell(845, 280);
    fluid.stir(left, top, 18 * beat.atrial * delta, 55 * beat.atrial * delta, 6);
    fluid.slosh(90 * beat.ventricular * delta * 10, x + Math.sin(time * 0.8) * 14, 9);
    fluid.step(delta, { drag: 0.55, curl: 4, fade: 0.5 });
  }

  return {
    fragment: FRAGMENT,
    pictures: { hollow: "/art/heart-empty.webp", filled: "/art/heart-full.webp" },
    field: fluid.texture,
    step(delta, still) {
      if (still) {
        level = FULL;
        beat = { atrial: 0, ventricular: 0 };
        turn = [0, 0];
        if (time === 0)
          while (time < 4) {
            time += 1 / 40;
            beat = heartbeatAt(time);
            flow(1 / 40);
          }
        beat = { atrial: 0, ventricular: 0 };
        return;
      }
      time += delta;
      beat = heartbeatAt(time);
      // It fills in surges, one with each beat.
      const rise = 60 + 420 * beat.ventricular + 90 * Math.min(1, time / HEART_PERIOD);
      level = Math.max(FULL, level - rise * delta * 0.62);
      for (const i of [0, 1]) turn[i] += (aim[i] - turn[i]) * (1 - Math.exp(-delta * 3.5));
      if (delta > 0) flow(delta);
    },
    uniforms: () => ({ time, level, beat: [beat.atrial, beat.ventricular], turn, glow: 1 }),
    pointer(x, y, vx, vy) {
      aim = [
        Math.max(-1, Math.min(1, (x - HEART.x) / 520)),
        Math.max(-1, Math.min(1, (y - HEART.y) / 380)),
      ];
      const [column, row] = cell(x, y);
      if (column > 0 && column < fluid.width && row > 0 && row < fluid.height) {
        const limit = (v: number) => Math.max(-22, Math.min(22, v * 0.03));
        fluid.stir(column, row, limit(vx), limit(vy), 4, 0.05);
      }
    },
  };
}

export default function HeartScene({
  opening = false,
  children,
}: {
  opening?: boolean;
  children: ReactNode;
}) {
  const { canvas, live, failed, reduce, playing, setPlaying } = useGlass(() => makeHeart(opening));
  // On arrival the glass is empty and then fills. Without motion it is simply full.
  const empty = opening && !failed && reduce !== true;
  return (
    <div className={styles.scene} data-live={live} data-opening={opening}>
      <div className={styles.stage}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/art/heart-${empty ? "empty" : "full"}.webp`}
          width={2100}
          height={1186}
          fetchPriority={opening ? "high" : "auto"}
          loading={opening ? "eager" : "lazy"}
          alt="A handmade clear glass model of a human heart on a brass stand, filled with ruby red liquid."
        />
        <canvas ref={canvas} aria-hidden="true" />
      </div>
      <div className={`shell ${styles.copy}`}>{children}</div>
      {live && !reduce && (
        <button type="button" className={styles.pause} onClick={() => setPlaying((p) => !p)}>
          {playing ? "Pause the heart" : "Start the heart"}
        </button>
      )}
    </div>
  );
}
