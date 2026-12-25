/**
 * The leak, drawn inside the photographed tube. Positions are in the picture's own units,
 * 1344 by 756, so the shader, the labels and the motion all share one ruler.
 */
import { LIQUID } from "./glsl";
import { PLATE } from "./plate";
export { PLATE };
export const VALVE_X = 640;

/** The valve's shape, shared by the picture and by the fluid, which has to bump into it. */
export const TUBE = { left: 135, right: 1204, top: 256, bottom: 491 };
const MIDDLE = 373.5;
const RADIUS = 116;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function leafletPoint(t: number, open: number, bump: number) {
  const hinge = [VALVE_X - 34, -RADIUS];
  const tip = [mix(VALVE_X + 34 - bump * 9, VALVE_X + 78, open), mix(-1, -RADIUS * 0.8, open)];
  const belly = [mix(VALVE_X - 30 - bump * 7, VALVE_X + 6, open), mix(-RADIUS * 0.18, -RADIUS * 0.74, open)];
  const at = (i: number) => mix(mix(hinge[i], belly[i], t), mix(belly[i], tip[i], t), t);
  return { x: at(0), up: at(1), middle: MIDDLE };
}

export const VALVE_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D plate;
uniform sampler2D field; // the fluid: amber, then flow
uniform vec2 size;
uniform float time;
uniform float open;    // 0 shut, 1 open
uniform float beat;    // the pulse that pushes the liquid
uniform float bump;    // the leaflets give a little when a drop lands on them
uniform vec3 drop;     // x, y, visibility
out vec4 colour;

const vec2 PLATE = vec2(${PLATE.width}.0, ${PLATE.height}.0);
const float VALVE = ${VALVE_X}.0;
const float MIDDLE = 373.5;
const float RADIUS = 116.0;
const float LEVEL = 302.0;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float cloud(vec2 p) {
  float sum = 0.0, weight = 0.5;
  for (int i = 0; i < 4; i++) { sum += weight * noise(p); p = p * 2.03 + 17.1; weight *= 0.5; }
  return sum;
}
float segment(vec2 p, vec2 a, vec2 b) {
  vec2 d = b - a;
  return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0));
}

// Grain carried along a flow in two overlapping passes, so it never visibly resets.
float carried(vec2 p, vec2 flow, vec2 stretch) {
  float a = fract(time * 0.45), b = fract(time * 0.45 + 0.5);
  return mix(cloud((p - flow * a * 2.2) * stretch + time * 0.02), cloud((p - flow * b * 2.2) * stretch + 9.7 + time * 0.02), abs(2.0 * a - 1.0));
}
${LIQUID}
// One leaflet, hinged on the wall. Its free edge meets the other one downstream when shut
// and lies back along the wall when open. The lower leaflet is the mirror of the upper.
vec2 hinge() { return vec2(VALVE - 34.0, -RADIUS); }
vec2 tip() { return mix(vec2(VALVE + 34.0 - bump * 9.0, -1.0), vec2(VALVE + 78.0, -RADIUS * 0.80), open); }
vec2 belly() { return mix(vec2(VALVE - 30.0 - bump * 7.0, -RADIUS * 0.18), vec2(VALVE + 6.0, -RADIUS * 0.74), open); }
vec2 leaflet(float t) { return mix(mix(hinge(), belly(), t), mix(belly(), tip(), t), t); }

// Distance to the leaflet, and how far along it the nearest point is.
vec2 toLeaflet(vec2 p) {
  vec2 best = vec2(1e4, 0.0);
  vec2 from = leaflet(0.0);
  for (int i = 1; i <= 16; i++) {
    float t = float(i) / 16.0;
    vec2 next = leaflet(t);
    float d = segment(p, from, next);
    if (d < best.x) best = vec2(d, t);
    from = next;
  }
  return best;
}

// The x position of the valve's surface at this height.
float wallOfValve(float depth) {
  float x = tip().x;
  for (int i = 0; i < 16; i++) {
    vec2 a = leaflet(float(i) / 16.0), b = leaflet(float(i + 1) / 16.0);
    if (-depth >= a.y && -depth <= b.y) { x = mix(a.x, b.x, (-depth - a.y) / max(b.y - a.y, 0.001)); break; }
  }
  return x;
}

// The amber in one sheet of liquid at some depth in the tube. Each sheet is folded differently.
float sheetOf(vec2 cell, vec2 p, vec2 flow, float depth) {
  vec2 q = p * 0.021 + depth * vec2(3.7, 5.1) - flow * 0.012;
  vec2 fold = vec2(cloud(q + time * 0.021), cloud(q + 31.0 - time * 0.017)) - 0.47;
  vec2 fine = vec2(noise(q * 5.0 + fold * 3.0), noise(q * 5.0 + 11.0 - fold * 3.0)) - 0.5;
  float ink = smoothly(field, cell + (fold * vec2(30.0, 34.0) + fine * 6.0) / vec2(1069.0, 235.0) + vec2(0.0035, 0.012) * depth).x;
  return smoothstep(0.02, 0.98, ink);
}

// The brass prongs in front of the tube, traced from the photograph. The right one mirrors the left.
float prongs(vec2 p, float px) {
  if (p.x > 673.0) p.x = 1346.0 - p.x;
  float s = clamp((p.y - 432.0) / 68.0, 0.0, 1.3);
  float left = 262.4 + 12.0 * pow(s, 2.6), right = 285.2 + 15.0 * pow(s, 3.2);
  return smoothstep(431.0 - px, 431.0 + px, p.y) * smoothstep(left - px, left + px, p.x) * smoothstep(right + px, right - px, p.x);
}

void main() {
  // Same crop as object-fit: cover.
  vec2 at = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  float scale = max(size.x / PLATE.x, size.y / PLATE.y);
  vec2 p = (at - size * 0.5) / scale + PLATE * 0.5;
  float px = 1.0 / scale;
  vec3 base = texture(plate, p / PLATE).rgb;
  vec3 result = base;

  float v = (p.y - MIDDLE) / RADIUS;
  float round_ = sqrt(max(0.0, 1.0 - v * v));
  // The round mouth at each end is seen as a thin ellipse. The liquid reaches its near edge.
  float left = 149.0 - 14.0 * round_, right = 1190.0 + 14.0 * round_;
  float inside = smoothstep(left - px, left + px, p.x) * smoothstep(right + px, right - px, p.x)
    * smoothstep(1.0 + px / RADIUS, 1.0 - px / RADIUS, abs(v));

  if (inside > 0.0) {
    vec2 cell = (p - vec2(${TUBE.left}.0, ${TUBE.top}.0)) / vec2(${TUBE.right - TUBE.left}.0, ${TUBE.bottom - TUBE.top}.0);
    // The waves come from the fluid; the slow breathing underneath keeps a still tube alive.
    float swell = -(smoothly(field, vec2(cell.x, 0.5)).w * 255.0 - 128.0) / 16.0
      + sin(p.x * 0.011 + time * 0.55) * 0.55;
    // Liquid climbs the glass a little where it touches.
    swell -= 5.0 * (exp(-(p.x - left) / 6.0) + exp(-(right - p.x) / 6.0));
    // The surface is a flat sheet seen from slightly above: a near waterline and a far one.
    float front = LEVEL + swell, back = LEVEL - 13.0 + swell * 0.45;
    float body = smoothstep(front - px, front + px, p.y);
    float across = clamp((front - p.y) / (front - back), 0.0, 1.0);
    float ends = 22.0 * across;
    float top = smoothstep(back - px, back + px, p.y) * (1.0 - body)
      * smoothstep(left + ends - 1.0, left + ends + 1.5, p.x) * smoothstep(right - ends + 1.0, right - ends - 1.5, p.x);

    vec2 flow = (smoothly(field, cell).yz * 255.0 - 128.0) * vec2(1.24, 1.18);
    // Four sheets, one behind another. Seen through each other they make soft, folded plumes.
    float amber = 0.0;
    for (int i = 0; i < 4; i++) amber += sheetOf(cell, p, flow, float(i)) * 0.25;
    float grain = carried(p, flow, vec2(0.009, 0.021));

    // How much liquid the light crosses: most through the middle, least at the round ends.
    float mouth = clamp(min(p.x - left, right - p.x) / max(28.0 * round_, 1.0), 0.0, 1.0);
    float depth = (0.22 + 0.92 * round_) * mix(0.45, 1.0, mouth) * (0.86 + 0.42 * (grain - 0.47));
    // A tube of liquid is a lens. Light from above gathers in a soft band near the floor.
    float ripple = 0.80 + 0.44 * cloud(vec2(p.x * 0.011 + time * 0.05, v * 1.3 - time * 0.03));
    float light = 0.30 + 0.17 * exp(-pow((v + 0.42) / 0.30, 2.0)) + 0.34 * exp(-pow((v - 0.93) / 0.11, 2.0)) * ripple * ripple
      + 0.13 * exp(-pow((v - 0.62) / 0.24, 2.0)) * ripple;
    // Light from the upper left falls off along the tube.
    light *= 1.06 - 0.26 * smoothstep(250.0, 1200.0, p.x);
    vec3 liquid = steeped(vec3(1.0, 0.90, 0.80) * light * mix(1.42, 1.24, amber), amber, depth);
    // A little light scatters back from the ink itself, more where it is folded.
    liquid += mix(vec3(0.060, 0.002, 0.005), vec3(0.075, 0.032, 0.005), amber) * (0.5 + grain);
    // Dark just under the waterline, where the curved edge bends the view away.
    liquid *= 1.0 - 0.48 * exp(-max(p.y - front, 0.0) / 3.6);
    // The far rim of each mouth shows faintly through the liquid.
    float rim = min(abs(p.x - (149.0 + 14.0 * round_)), abs(p.x - (1190.0 - 14.0 * round_)));
    liquid += liquid * smoothstep(3.4, 0.0, rim) * 0.22;
    // The front of the glass keeps one long soft reflection of the window.
    float window_ = smoothstep(0.035, 0.0, abs(v + 0.30 + 0.02 * sin(p.x * 0.004))) * smoothstep(190.0, 420.0, p.x) * smoothstep(1160.0, 860.0, p.x);
    liquid += vec3(0.052, 0.046, 0.046) * window_ * (0.6 + 0.4 * noise(vec2(p.x * 0.01, 4.0)));
    result = mix(result, liquid, body * inside);

    vec3 tint = mix(vec3(0.34, 0.020, 0.030), vec3(0.40, 0.19, 0.050), amber);
    vec3 sheet_ = tint * mix(0.42, 1.05, across) + base * mix(vec3(0.16, 0.05, 0.06), vec3(0.20, 0.13, 0.07), amber);
    result = mix(result, sheet_, top * inside * 0.93);
    float slope = smoothly(field, vec2(cell.x + 0.004, 0.5)).w - smoothly(field, vec2(cell.x - 0.004, 0.5)).w;
    result += (tint * 1.1 + 0.10) * smoothstep(1.35, 0.0, abs(p.y - front)) * inside * clamp(0.62 + slope * 9.0, 0.25, 1.0);
    result += tint * 0.45 * smoothstep(1.0, 0.0, abs(p.y - back)) * inside * smoothstep(left + 22.0, left + 30.0, p.x) * smoothstep(right - 22.0, right - 30.0, p.x);

    // A few small bubbles making their way up.
    for (int i = 0; i < 7; i++) {
      float seed = float(i) * 7.31 + 1.7;
      float life = fract(time * (0.030 + 0.022 * hash(vec2(seed, 2.0))) + hash(vec2(seed, 5.0)));
      vec2 at_ = vec2(190.0 + 960.0 * hash(vec2(seed, 9.0)) + sin(time * 1.4 + seed) * 5.0, mix(478.0, LEVEL + 4.0, life));
      float size_ = 1.7 + 2.0 * hash(vec2(seed, 11.0));
      float d = length(p - at_);
      result += (smoothstep(1.1, 0.0, abs(d - size_)) * 0.13 + smoothstep(1.3, 0.0, length(p - at_ + size_ * 0.35)) * 0.34)
        * mix(vec3(1.0, 0.55, 0.52), vec3(1.0, 0.85, 0.62), amber) * inside * body * smoothstep(0.0, 0.12, life) * smoothstep(1.0, 0.94, life);
    }

    // The tagged drop.
    if (drop.z > 0.01) {
      // A heavier bead of the same amber: dark rim, light gathered low inside it, one small glint.
      vec2 d = (p - drop.xy) / 14.0;
      float r = length(d);
      float ball = smoothstep(1.0 + px / 14.0, 1.0 - px / 14.0, r);
      float thick_ = sqrt(max(0.0, 1.0 - r * r));
      vec3 bead = steeped(vec3(1.25, 1.12, 0.95) * (0.55 + 0.75 * smoothstep(1.0, 0.0, length(d - vec2(0.18, 0.38)))), 1.0, 0.25 + thick_ * 0.55);
      bead *= 0.55 + 0.45 * smoothstep(1.0, 0.72, r);
      bead += vec3(1.0, 0.95, 0.86) * smoothstep(0.26, 0.10, length((d - vec2(-0.34, -0.42)) * vec2(1.0, 1.35))) * 0.85;
      result += vec3(1.0, 0.56, 0.20) * exp(-r * r * 0.42) * 0.15 * drop.z * inside;
      result = mix(result, bead, ball * drop.z * inside);
    }

    // The leaflets: thin curved glass, brightest where it turns edge-on.
    vec2 m = vec2(p.x, -abs(p.y - MIDDLE));
    vec2 hit = toLeaflet(m);
    float lit = p.y < MIDDLE ? 1.0 : 0.74;
    // Seen from the side a leaflet is a curved sheet: a bright cut edge, and the sheet itself
    // turning away behind it as a paler band that fades towards the wall.
    float thick = mix(4.6, 1.9, hit.y);
    float glass = smoothstep(thick + px, thick - px, hit.x) * inside;
    result = mix(result, result * 0.80 + vec3(0.060, 0.055, 0.057), glass);
    result += vec3(0.88, 0.92, 0.94) * inside * lit * (
      smoothstep(1.15, 0.0, abs(hit.x - thick + 0.5)) * 0.34 * (0.45 + 0.55 * noise(m * 0.06))
      + smoothstep(0.9, 0.0, hit.x) * 0.20);
    if (m.x > hinge().x && open < 0.95) {
      float depth_ = m.x - wallOfValve(-m.y);
      float sheet = exp(-abs(depth_) / 30.0) * step(m.y, tip().y + 2.0) * (1.0 - glass) * inside * step(0.0, depth_);
      float streak = 0.35 + 0.65 * smoothstep(0.35, 0.75, noise(vec2(depth_ * 0.055, m.y * 0.020 + 3.0)));
      result += vec3(0.70, 0.66, 0.66) * sheet * streak * 0.19 * lit * (1.0 - open);
    }
    // The bead of glass where each leaflet is fused to the wall.
    float fuse = length(m - (hinge() + vec2(0.0, 3.0)));
    result += vec3(0.80, 0.84, 0.86) * smoothstep(9.0, 3.0, fuse) * 0.20 * inside;

    result = mix(result, base, prongs(p, px));
  }

  // Coloured light spilling through the glass onto the bench.
  float spill = exp(-pow((p.y - 648.0) / 34.0, 2.0)) * smoothstep(606.0, 622.0, p.y);
  float mixed = texture(field, vec2((p.x - 135.0) / 1069.0, 0.72)).x;
  spill *= 0.72 + 0.56 * cloud(vec2(p.x * 0.018 + time * 0.10, p.y * 0.05 - time * 0.06));
  result += mix(vec3(0.20, 0.006, 0.012), vec3(0.15, 0.075, 0.02), mixed) * spill
    * smoothstep(150.0, 330.0, p.x) * smoothstep(1200.0, 1010.0, p.x) * 0.45;

  colour = vec4(result, 1.0);
}`;
