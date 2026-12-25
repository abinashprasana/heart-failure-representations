import { PLATE } from "./valveShader";

/** Shared by the scenes: the picture's ruler, noise, and the crop that matches object-fit: cover. */
export const HEADER = `#version 300 es
precision highp float;
uniform vec2 size;
uniform vec2 anchor;   // the crop's focus, as object-position
uniform float time;
out vec4 colour;
const vec2 PLATE = vec2(${PLATE.width}.0, ${PLATE.height}.0);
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
vec2 place(out float px) {
  float scale = max(size.x / PLATE.x, size.y / PLATE.y);
  px = 1.0 / scale;
  vec2 at = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  return (at - (size - PLATE * scale) * anchor) / scale;
}
// Grain carried along a flow in two overlapping passes, so it never visibly resets.
float carried(vec2 p, vec2 flow, vec2 stretch) {
  float a = fract(time * 0.45), b = fract(time * 0.45 + 0.5);
  return mix(cloud((p - flow * a * 2.2) * stretch + time * 0.02), cloud((p - flow * b * 2.2) * stretch + 9.7 + time * 0.02), abs(2.0 * a - 1.0));
}
`;
