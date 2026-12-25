/**
 * The leak, drawn inside the photographed tube. Positions are in the picture's own units,
 * 1344 by 756, so the shader, the labels and the motion all share one ruler.
 */
export const PLATE = { width: 1344, height: 756 };
export const VALVE_X = 640;

/** The valve's shape, shared by the picture and by the fluid, which has to bump into it. */
export const TUBE = { left: 150, right: 1196, top: 256, bottom: 491 };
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
  float left = 157.0 + 15.0 * v * v, right = 1189.0 - 15.0 * v * v;
  float inside = smoothstep(left - px, left + px, p.x) * smoothstep(right + px, right - px, p.x)
    * smoothstep(1.0 + px / RADIUS, 1.0 - px / RADIUS, abs(v));

  if (inside > 0.0) {
    vec2 cell = vec2((p.x - 150.0) / 1046.0, (p.y - 256.0) / 235.0);
    // The waves come from the fluid; the slow breathing underneath keeps a still tube alive.
    float swell = -(texture(field, vec2(cell.x, 0.5)).w * 255.0 - 128.0) / 16.0
      + sin(p.x * 0.011 + time * 0.55) * 0.55;
    // Liquid climbs the glass a little where it touches.
    swell -= 6.0 * (exp(-(p.x - left) / 7.0) + exp(-(right - p.x) / 7.0));
    // The far wall's waterline sits a little higher, which is what gives the surface its depth.
    float front = LEVEL + swell, back = LEVEL - 11.0 + swell * 0.6;
    float body = smoothstep(front - px, front + px, p.y);
    float top = smoothstep(back - px, back + px, p.y) * (1.0 - body);

    // What the fluid says is here, and which way it is moving.
    vec2 flow = (texture(field, cell).yz * 255.0 - 128.0) * vec2(1.24, 1.18);
    // Fine grain is carried along that flow in two overlapping passes, so it never visibly resets.
    float a = fract(time * 0.45), b = fract(time * 0.45 + 0.5);
    vec2 stretch = vec2(0.010, 0.026);
    float grain = mix(cloud((p - flow * a * 2.2) * stretch + time * 0.02), cloud((p - flow * b * 2.2) * stretch + 9.7 + time * 0.02), abs(2.0 * a - 1.0));
    vec2 curl = vec2(cloud(p * 0.030 - flow * 0.02), cloud(p * 0.030 + 31.0 - flow * 0.02)) - 0.47;
    vec2 near = cell + curl * vec2(0.010, 0.040), step_ = vec2(0.0026, 0.0105);
    float dye = (texture(field, near + step_).x + texture(field, near - step_).x + texture(field, near + step_ * vec2(1, -1)).x + texture(field, near + step_ * vec2(-1, 1)).x) * 0.25;
    float blend = dye * (1.0 - dye) * 4.0;
    float amber = smoothstep(0.06, 0.80, dye + (grain - 0.47) * 0.55 * blend);
    float thread = grain;

    vec3 ruby = mix(vec3(0.42, 0.010, 0.030), vec3(0.185, 0.004, 0.012), round_);
    vec3 gold = mix(vec3(0.60, 0.330, 0.085), vec3(0.285, 0.128, 0.026), round_);
    vec3 liquid = mix(ruby, gold, amber);
    // Where the two meet they make a hot vermilion, not a muddy average.
    float meet = amber * (1.0 - amber) * 4.0;
    liquid = mix(liquid, mix(vec3(0.78, 0.150, 0.035), vec3(0.42, 0.055, 0.016), round_), meet * 0.72);
    liquid *= 0.72 + thread * 0.74 + min(length(flow) * 0.0035, 0.22);
    // Light gathers along the floor of the tube, as it does in the photograph.
    float floor_ = smoothstep(0.80, 0.985, v);
    liquid += mix(vec3(0.62, 0.055, 0.050), vec3(0.50, 0.275, 0.085), amber) * floor_ * (0.55 + 0.45 * smoothstep(0.95, 0.985, v));
    liquid += mix(vec3(0.16, 0.0, 0.010), vec3(0.17, 0.085, 0.015), amber) * exp(-(p.y - front) * 0.09) * body;

    // The glass in front keeps its reflections; everything behind it takes the liquid's colour.
    float shine = max(0.0, dot(base, vec3(0.333)) - 0.20);
    vec3 filled = liquid + base * mix(vec3(0.34, 0.02, 0.03), vec3(0.36, 0.20, 0.07), amber) + shine * mix(vec3(0.20, 0.05, 0.06), vec3(0.20, 0.15, 0.09), amber);
    result = mix(result, filled, body * inside);
    result = mix(result, base * 0.65 + mix(vec3(0.24, 0.015, 0.03), vec3(0.32, 0.18, 0.06), amber), top * inside * 0.75);
    result += mix(vec3(0.42, 0.10, 0.11), vec3(0.45, 0.30, 0.14), amber) * smoothstep(1.9, 0.0, abs(p.y - front)) * inside * 0.7;

    // A few small bubbles making their way up.
    for (int i = 0; i < 7; i++) {
      float seed = float(i) * 7.31 + 1.7;
      float life = fract(time * (0.030 + 0.022 * hash(vec2(seed, 2.0))) + hash(vec2(seed, 5.0)));
      vec2 at_ = vec2(190.0 + 960.0 * hash(vec2(seed, 9.0)) + sin(time * 1.4 + seed) * 5.0, mix(478.0, LEVEL + 4.0, life));
      float size_ = 1.7 + 2.0 * hash(vec2(seed, 11.0));
      float d = length(p - at_);
      result += (smoothstep(1.1, 0.0, abs(d - size_)) * 0.30 + smoothstep(1.4, 0.0, length(p - at_ + size_ * 0.35)) * 0.42)
        * mix(vec3(1.0, 0.55, 0.52), vec3(1.0, 0.85, 0.62), amber) * inside * body * smoothstep(0.0, 0.12, life) * smoothstep(1.0, 0.94, life);
    }

    // The tagged drop.
    if (drop.z > 0.01) {
      vec2 d = (p - drop.xy) / 15.0;
      float r = length(d);
      float ball = smoothstep(1.0 + px / 15.0, 1.0 - px / 15.0, r);
      float rim = smoothstep(0.55, 1.0, r);
      vec3 glow = vec3(1.0, 0.70, 0.30);
      vec3 bead = mix(vec3(1.0, 0.80, 0.46), vec3(0.72, 0.36, 0.08), rim) + smoothstep(0.42, 0.0, length(d - vec2(-0.32, -0.38))) * 0.7;
      result += glow * exp(-r * r * 0.32) * 0.34 * drop.z * inside;
      result = mix(result, bead, ball * drop.z * inside);
    }

    // The leaflets: thin curved glass, brightest where it turns edge-on.
    vec2 m = vec2(p.x, -abs(p.y - MIDDLE));
    vec2 hit = toLeaflet(m);
    float lit = p.y < MIDDLE ? 1.0 : 0.74;
    // Seen from the side a leaflet is a curved sheet: a bright cut edge, and the sheet itself
    // turning away behind it as a paler band that fades towards the wall.
    float thick = mix(6.5, 4.2, hit.y);
    float glass = smoothstep(thick + px, thick - px, hit.x) * inside;
    float across_ = hit.x / thick;
    vec3 seen = texture(plate, (p + vec2(9.0, 5.0) * (1.0 - across_)) / PLATE).rgb;
    result = mix(result, result * 0.78 + seen * 0.10 + vec3(0.060, 0.055, 0.058), glass);
    result += vec3(0.88, 0.93, 0.95) * inside * lit * (
      smoothstep(1.5, 0.0, abs(hit.x - thick + 0.7)) * 0.62
      + smoothstep(1.3, 0.0, abs(hit.x - thick * 0.36)) * 0.30 * (0.4 + 0.6 * noise(m * 0.045)));
    if (m.x > hinge().x && open < 0.95) {
      float depth_ = m.x - wallOfValve(-m.y);
      float sheet = exp(-abs(depth_) / 30.0) * step(m.y, tip().y + 2.0) * (1.0 - glass) * inside * step(0.0, depth_);
      float streak = 0.35 + 0.65 * smoothstep(0.35, 0.75, noise(vec2(depth_ * 0.055, m.y * 0.020 + 3.0)));
      result += vec3(0.70, 0.66, 0.66) * sheet * streak * 0.19 * lit * (1.0 - open);
    }
    // The bead of glass where each leaflet is fused to the wall.
    float fuse = length(m - (hinge() + vec2(0.0, 3.0)));
    result += vec3(0.80, 0.84, 0.86) * smoothstep(9.0, 3.0, fuse) * 0.38 * inside;

    // The front prongs of the two stands hold the tube, so no liquid is drawn over them.
    float hold = min(min(segment(p, vec2(273.5, 435.0), vec2(277.0, 470.0)), segment(p, vec2(277.0, 470.0), vec2(290.0, 500.0))),
      min(segment(p, vec2(1071.0, 435.0), vec2(1067.0, 470.0)), segment(p, vec2(1067.0, 470.0), vec2(1053.0, 500.0))));
    result = mix(result, base, smoothstep(12.0 + px, 12.0 - px, hold));
  }

  // Coloured light spilling through the glass onto the bench.
  float spill = exp(-pow((p.y - 648.0) / 34.0, 2.0)) * smoothstep(606.0, 622.0, p.y);
  float mixed = texture(field, vec2((p.x - 150.0) / 1046.0, 0.72)).x;
  spill *= 0.72 + 0.56 * cloud(vec2(p.x * 0.018 + time * 0.10, p.y * 0.05 - time * 0.06));
  result += mix(vec3(0.20, 0.006, 0.012), vec3(0.15, 0.075, 0.02), mixed) * spill
    * smoothstep(150.0, 330.0, p.x) * smoothstep(1200.0, 1010.0, p.x) * 0.72;

  colour = vec4(result, 1.0);
}`;
