import * as THREE from "three";

/** The same gallery the photographs were lit in, written as light arriving from each direction. */
const ROOM = `
vec3 room(vec3 d) {
  vec3 light = vec3(0.050, 0.026, 0.032);
  light += vec3(1.0, 0.96, 0.92) * smoothstep(0.40, 0.16, abs(d.x + 0.50)) * smoothstep(0.60, 0.26, abs(d.y - 0.50)) * 1.8;
  light += vec3(0.62, 0.74, 0.84) * smoothstep(0.12, 0.02, abs(d.x - 0.84)) * smoothstep(0.8, 0.1, abs(d.y)) * 0.9;
  light += vec3(0.30, 0.15, 0.08) * smoothstep(-0.2, -0.95, d.y) * 0.7;
  return light;
}`;

const VERTEX = `
varying vec3 vNormal_;
varying vec3 vView;
varying vec2 vUv_;
varying float vDepth;
void main() {
  vec4 seen = modelViewMatrix * vec4(position, 1.0);
  vNormal_ = normalize(normalMatrix * normal);
  vView = normalize(-seen.xyz);
  vUv_ = uv;
  vDepth = -seen.z;
  gl_Position = projectionMatrix * seen;
}`;

export type GlassUniforms = Record<string, THREE.IUniform>;

/** A hollow glass bead with liquid in it. The level stays flat however the graph is turned. */
export function beadMaterial(colour: THREE.Color, fill: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      liquid: { value: colour },
      fill: { value: fill },
      glow: { value: 0 },
      dim: { value: 0 },
      time: { value: 0 },
      reach: { value: new THREE.Vector2(9, 15) },
    },
    vertexShader: VERTEX,
    fragmentShader: `
varying vec3 vNormal_; varying vec3 vView; varying float vDepth;
uniform vec3 liquid; uniform float fill; uniform float glow; uniform float dim; uniform float time; uniform vec2 reach;
${ROOM}
void main() {
  vec3 n = normalize(vNormal_), v = normalize(vView);
  float facing = max(0.0, dot(n, v));
  float rim = pow(1.0 - facing, 3.2);
  // On a ball the normal is also the position, so the liquid can be worked out from it.
  float swell = sin(n.x * 4.0 + time * 1.4) * 0.025;
  float level = mix(-1.0, 1.0, fill) + swell;
  float front = smoothstep(level + 0.03, level - 0.03, n.y);
  float back = smoothstep(level + 0.03, level - 0.03, n.y - facing * 0.16);
  float inner = smoothstep(0.30, 0.42, facing);
  float deep = facing * facing;
  vec3 body = liquid * mix(0.92, 0.17, deep) + liquid * pow(max(0.0, dot(n, normalize(vec3(0.45, -0.70, 0.30)))), 2.0) * 0.72;
  vec3 skin = liquid * 0.85 + 0.03;
  vec3 col = vec3(0.045, 0.026, 0.031);
  col = mix(col, skin, back * (1.0 - front) * inner * 0.85);
  col = mix(col, body * (1.0 + glow * 0.55), front * mix(0.55, 1.0, inner));
  col += room(reflect(-v, n)) * (0.075 + 0.62 * rim);
  col += vec3(0.86, 0.92, 0.95) * smoothstep(0.62, 0.98, 1.0 - facing) * 0.42;
  col += liquid * glow * 0.10;
  float alpha = mix(0.34 + rim * 0.66, 0.97, front);
  float fog = smoothstep(reach.y, reach.x, vDepth);
  col *= mix(0.30, 1.0, fog) * mix(1.0, 0.26, dim);
  gl_FragColor = vec4(col, alpha * mix(1.0, 0.55, dim));
  #include <colorspace_fragment>
}`,
  });
}

/** A glass rod with light running along it, in the direction the relationship points. */
export function rodMaterial(colour: THREE.Color, offset: number, length: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      liquid: { value: colour },
      glow: { value: 0 },
      dim: { value: 0 },
      time: { value: 0 },
      offset: { value: offset },
      span: { value: length },
      reach: { value: new THREE.Vector2(9, 15) },
    },
    vertexShader: VERTEX,
    fragmentShader: `
varying vec3 vNormal_; varying vec3 vView; varying vec2 vUv_; varying float vDepth;
uniform vec3 liquid; uniform float glow; uniform float dim; uniform float time; uniform float offset; uniform float span; uniform vec2 reach;
void main() {
  float facing = max(0.0, dot(normalize(vNormal_), normalize(vView)));
  float edge = smoothstep(0.55, 0.05, facing);
  float core = smoothstep(0.72, 0.98, facing);
  // Drops of light, evenly spaced in real distance, with a tail behind each one.
  float place = fract(vUv_.x * span * 0.42 - time * 0.30 + offset);
  float pulse = pow(place, 9.0);
  vec3 col = vec3(0.78, 0.83, 0.86) * edge * 0.42 + liquid * core * (0.30 + glow * 0.55);
  col += (liquid * 1.5 + 0.30) * pulse * (0.35 + glow * 1.25) * smoothstep(0.2, 0.9, facing);
  float alpha = max(edge * 0.55, max(core * 0.55, pulse * 0.95));
  float fog = smoothstep(reach.y, reach.x, vDepth);
  gl_FragColor = vec4(col * mix(0.32, 1.0, fog) * mix(1.0, 0.22, dim), alpha * mix(1.0, 0.45, dim));
  #include <colorspace_fragment>
}`,
  });
}
