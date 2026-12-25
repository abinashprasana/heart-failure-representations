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
uniform sampler2D mask;    // exactly where liquid can be
uniform sampler2D field;
uniform float level;
uniform vec2 beat;     // atria, ventricles
uniform vec2 turn;

void main() {
  float px;
  vec2 p = place(px);
  // The glass never moves. Only what is inside it does, and the mask is traced from the glass, so
  // nothing that changes with the beat is ever drawn beyond it.
  float inside = texture(mask, p / PLATE).r;
  vec2 cell = (p - vec2(770.0, 90.0)) / vec2(310.0, 430.0);
  vec4 f = smoothly(field, clamp(cell, 0.0, 1.0));
  float wave = (smoothly(field, vec2(clamp(cell.x, 0.0, 1.0), 0.5)).w * 255.0 - 128.0) / 16.0;

  // Each beat lifts the liquid in the two upright vessels. Their walls are straight there, so the
  // waterline can ride up and down without disturbing the glass.
  float neck = smoothstep(818.0, 832.0, p.x) * smoothstep(938.0, 922.0, p.x) * smoothstep(150.0, 168.0, p.y) * smoothstep(214.0, 188.0, p.y);
  vec2 q = p + vec2(0.0, (beat.y * 5.5 - beat.x * 2.5 + clamp(wave, -3.0, 3.0) * 0.8) * neck * inside);

  vec3 clear = texture(hollow, p / PLATE).rgb;
  vec3 ruby = texture(filled, q / PLATE).rgb;

  vec2 flow = (f.yz * 255.0 - 128.0) * 1.1;
  float grain = carried(p, flow, vec2(0.012, 0.015));
  float fold = carried(p * 1.0 + 40.0, flow * 1.5, vec2(0.028, 0.034));
  float surface = level - wave + sin(p.x * 0.03 + time * 1.1) * 0.8 + (p.x - 925.0) * sin(time * 1.3) * 0.012;
  float body = smoothstep(surface - 1.2, surface + 1.2, p.y);

  // White light on the front of the glass stays put. The colour behind it thickens and thins.
  float glint = min(ruby.r, max(ruby.g, ruby.b));
  vec3 colour_ = ruby - glint;
  float dense = (grain - 0.47) * 2.1 + (fold - 0.47) * 0.9;
  vec3 liquid = colour_ * exp(dense * 0.85);
  // Ink drawn up through the middle by each beat, lit from below.
  float plume = smoothstep(0.04, 0.85, f.x) * (0.45 + fold);
  liquid += vec3(0.26, 0.007, 0.014) * plume;
  // The squeeze travels: the upper chambers brighten first, then the lower ones.
  float lower = smoothstep(265.0, 345.0, p.y);
  liquid *= 1.0 + mix(beat.x * 0.26, beat.y * 0.42, lower);
  liquid += glint;
  vec3 inner = mix(clear, liquid, body);
  // A bright skin on top of the liquid while it is still rising.
  inner += vec3(0.55, 0.10, 0.09) * smoothstep(2.4, 0.0, abs(p.y - surface)) * smoothstep(${FULL}.0, ${FULL}.0 + 40.0, level);

  // Outside, the photograph simply changes from the empty glass to the full one, once.
  float full = smoothstep(${EMPTY}.0, ${FULL}.0, level);
  vec3 result = mix(mix(clear, ruby, full), inner, inside);
  float bench = exp(-pow((p.y - 655.0) / 30.0, 2.0)) * exp(-pow((p.x - 905.0) / 150.0, 2.0)) * smoothstep(606.0, 625.0, p.y);
  result += vec3(0.16, 0.007, 0.010) * bench * full;
  result += (hash(p + time) - 0.5) * 0.012;
  colour = vec4(result, 1.0);
}`;

/** One heart, filling on arrival and then beating quietly. */
function makeHeart(filling: boolean): Setup {
  const fluid = new Fluid(62, 86);
  let time = 0;
  let level = filling ? EMPTY : FULL;
  let beat = heartbeatAt(0);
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
    pictures: { hollow: "/art/heart-empty.webp", filled: "/art/heart-full.webp", mask: "/art/heart-mask.webp" },
    field: fluid.texture,
    step(delta, still) {
      if (still) {
        level = FULL;
        beat = { atrial: 0, ventricular: 0 };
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
      if (delta > 0) flow(delta);
    },
    uniforms: () => ({ time, level, beat: [beat.atrial, beat.ventricular] }),
    pointer(x, y, vx, vy) {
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
