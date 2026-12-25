"use client";
import { useEffect, useRef, useState } from "react";
import { useGlass, type Setup } from "./useGlass";
import styles from "./DropScene.module.css";

const SHAPES = ["one pool", "one visit after another", "one patient among others"];
/** Seven beads of the same liquid, arranged three ways. Each is x, y, z, radius. */
const FORMS = [
  [[0, 0, 0, 0.6], [0.34, 0.16, 0.12, 0.42], [-0.34, -0.1, 0.1, 0.44], [0.1, -0.34, -0.12, 0.42], [-0.16, 0.34, -0.1, 0.42], [0.28, -0.16, 0.24, 0.36], [-0.2, 0.08, -0.28, 0.36]],
  [[0, 0, 0, 0.255], [0.46, 0.05, 0.05, 0.245], [-0.46, -0.04, 0.05, 0.245], [0.91, 0.1, 0, 0.235], [-0.91, -0.08, 0, 0.235], [1.34, 0.15, -0.06, 0.22], [-1.34, -0.13, -0.06, 0.22]],
  [[0, 0, 0, 0.36], [0.88, 0.42, 0.18, 0.225], [-0.84, 0.36, 0.3, 0.225], [0.05, -0.92, 0.24, 0.225], [0.56, -0.62, -0.62, 0.17], [-0.66, -0.52, -0.52, 0.17], [0.02, 0.86, -0.56, 0.18]],
];

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size;
uniform float time;
uniform vec2 turn;
uniform float blend;      // how readily the beads run together
uniform vec4 bead[7];
uniform float linked;     // threads between the centre and its three neighbours
out vec4 colour;

float join(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
float stick(vec3 p, vec3 b, float r) {
  float h = clamp(dot(p, b) / dot(b, b), 0.0, 1.0);
  return length(p - b * h) - r * (1.0 - 0.45 * sin(h * 3.1416));
}
float shape(vec3 p) {
  float d = 1e3;
  for (int i = 0; i < 7; i++) d = join(d, length(p - bead[i].xyz) - bead[i].w, blend);
  if (linked > 0.01) for (int i = 1; i < 4; i++) d = join(d, stick(p, bead[i].xyz, 0.055 * linked), 0.10);
  return d + sin(p.x * 5.0 + time * 1.3) * sin(p.y * 4.0 - time * 1.1) * sin(p.z * 5.0 + time) * 0.007;
}
vec3 normal(vec3 p) {
  // Four samples at the corners of a tetrahedron, instead of six.
  vec2 e = vec2(1.0, -1.0) * 0.0018;
  return normalize(e.xyy * shape(p + e.xyy) + e.yyx * shape(p + e.yyx) + e.yxy * shape(p + e.yxy) + e.xxx * shape(p + e.xxx));
}
// The gallery: a tall soft window on the upper left, a thin strip on the right, a warm bench below.
vec3 room(vec3 d) {
  vec3 light = vec3(0.030, 0.014, 0.018);
  float window_ = smoothstep(0.42, 0.18, abs(d.x + 0.52)) * smoothstep(0.62, 0.30, abs(d.y - 0.52)) * step(-0.4, d.z);
  light += vec3(1.0, 0.95, 0.90) * window_ * 1.7;
  light += vec3(0.62, 0.72, 0.80) * smoothstep(0.10, 0.02, abs(d.x - 0.86)) * smoothstep(0.75, 0.1, abs(d.y)) * 0.9;
  light += vec3(0.32, 0.16, 0.08) * smoothstep(-0.25, -0.95, d.y) * 0.6;
  return light;
}
mat3 spin(vec2 a) {
  float c = cos(a.x), s = sin(a.x), d = cos(a.y), t = sin(a.y);
  return mat3(c, 0, -s, 0, 1, 0, s, 0, c) * mat3(1, 0, 0, 0, d, t, 0, -t, d);
}
void main() {
  vec2 uv = (gl_FragCoord.xy - size * 0.5) / min(size.y, size.x / 1.5) * 2.0;
  mat3 m = spin(turn);
  vec3 eye = m * vec3(0.0, 0.0, 4.6), ray = m * normalize(vec3(uv, -3.35));
  float b = dot(eye, ray), c = dot(eye, eye) - 2.9, h = b * b - c;
  float near = 1e3, t = 0.0;
  bool hit = false;
  if (h > 0.0) {
    t = -b - sqrt(h);
    float far = -b + sqrt(h);
    for (int i = 0; i < 40; i++) {
      float d = shape(eye + ray * t);
      near = min(near, d / 0.02);
      if (d < 0.0012) { hit = true; break; }
      t += d;
      if (t > far) break;
    }
  }
  // A faint glow around the liquid, and a pool of its light underneath.
  vec2 border = abs(gl_FragCoord.xy / size - 0.5) * 2.0;
  float halo = exp(-dot(uv, uv) * 1.3) * 0.12 * smoothstep(1.0, 0.45, max(border.x, border.y));
  vec3 glow = vec3(0.62, 0.05, 0.08) * halo;
  float alpha = halo * 0.6;
  if (!hit) {
    float edge = smoothstep(1.0, 0.0, near) * 0.6;
    colour = vec4(glow + vec3(0.30, 0.02, 0.03) * edge, max(alpha, edge));
    return;
  }
  vec3 p = eye + ray * t, n = normal(p);
  // Walk through the liquid to find how thick it is here: thin edges glow, deep middles darken.
  vec3 bent = refract(ray, n, 1.0 / 1.33);
  float inside = 0.02;
  for (int i = 0; i < 9; i++) inside += max(0.025, -shape(p + bent * inside));
  vec3 out_ = p + bent * inside, back = normal(out_);
  vec3 through = refract(bent, -back, 1.33);
  if (dot(through, through) < 0.01) through = reflect(bent, -back);
  mat3 fixed_ = transpose(m);
  vec3 soak = exp(-inside * vec3(0.42, 4.4, 3.6));
  vec3 lit = room(fixed_ * through) * soak * 2.6;
  lit += vec3(0.66, 0.020, 0.040) * exp(-inside * 0.85) * 0.80;
  // Light entering from the window gathers on the far side.
  float gather = pow(max(0.0, dot(fixed_ * n, normalize(vec3(0.55, -0.62, 0.35)))), 2.5);
  lit += vec3(0.95, 0.09, 0.08) * gather * 0.62;
  float rim = pow(1.0 - max(0.0, dot(-ray, n)), 4.0);
  lit += room(fixed_ * reflect(ray, n)) * (0.085 + 0.80 * rim) * 1.45;
  lit += vec3(1.0, 0.30, 0.28) * rim * 0.16;
  colour = vec4(lit / (1.0 + lit * 0.28), 1.0);
}`;

export default function DropScene() {
  const [form, setForm] = useState(0);
  const chosen = useRef({ form: 0, held: false });
  const { canvas, live, failed, reduce, wake } = useGlass((): Setup => {
    const beads = FORMS[0].map((b) => [...b]);
    const speeds = beads.map(() => [0, 0, 0, 0]);
    let time = 0;
    let since = 0;
    let blend = 0.42;
    let linked = 0;
    let turn = [-0.25, 0.12];
    let aim = [0, 0];
    return {
      fragment: FRAGMENT,
      pictures: {},
      clear: true,
      density: 1.1,
      step(delta, still) {
        const state = chosen.current;
        const goal = FORMS[state.form];
        const soft = [0.42, 0.13, 0.05][state.form];
        const tie = state.form === 2 ? 1 : 0;
        if (still) {
          goal.forEach((b, i) => b.forEach((v, j) => (beads[i][j] = v)));
          blend = soft;
          linked = tie;
          return;
        }
        time += delta;
        since += delta;
        if (since > 4.6 && !state.held) {
          since = 0;
          state.form = (state.form + 1) % 3;
          setForm(state.form);
        }
        // Each bead is pulled by its own spring, a little later than the one before, so the
        // liquid stretches and follows instead of sliding as one block.
        beads.forEach((bead, i) => {
          const pull = 16 - i * 1.3;
          for (let j = 0; j < 4; j++) {
            speeds[i][j] += ((goal[i][j] - bead[j]) * pull - speeds[i][j] * 4.6) * delta;
            bead[j] += speeds[i][j] * delta;
          }
        });
        blend += (soft - blend) * (1 - Math.exp(-delta * 2.2));
        linked += (tie - linked) * (1 - Math.exp(-delta * 1.6));
        const target = [Math.sin(time * 0.32) * 0.5 + aim[0] * 0.8, 0.12 + Math.sin(time * 0.23) * 0.10 + aim[1] * 0.5];
        turn = turn.map((v, i) => v + (target[i] - v) * (1 - Math.exp(-delta * 2.4)));
      },
      uniforms: () => ({
        time,
        turn,
        blend,
        linked,
        ...Object.fromEntries(beads.map((b, i) => [`bead[${i}]`, b])),
      }),
      pointer(x, y) {
        aim = [(x / 1344 - 0.5) * 2, (y / 756 - 0.5) * 2];
      },
    };
  });
  useEffect(wake, [form, wake]);
  const pick = (next: number) => {
    chosen.current = { form: next, held: true };
    setForm(next);
    wake();
  };
  return (
    // The words beside it make the same point, so without WebGL it simply steps aside.
    <figure className={styles.scene} data-live={live} hidden={failed}>
      <div className={styles.stage}>
        <canvas
          ref={canvas}
          role="img"
          aria-label="A piece of ruby liquid that keeps changing shape: a single pool, a line of beads, then a cluster joined to its neighbours."
        />
      </div>
      <figcaption>
        <span>The same liquid as</span>
        <span className={styles.choices}>
          {SHAPES.map((name, i) => (
            <button type="button" key={name} aria-pressed={form === i} onClick={() => pick(i)}>
              {name}
            </button>
          ))}
        </span>
        {reduce && <span className={styles.hint}>Pick one to change its shape.</span>}
      </figcaption>
    </figure>
  );
}
