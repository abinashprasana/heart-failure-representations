"use client";
import { useEffect, useRef } from "react";
import { watchStill } from "./motion";
import { runScene } from "./runScene";

/** Dust in the light of a dark gallery. It sits behind every dark section and under every sheet. */
const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size;
uniform float time;
uniform float scroll;
uniform vec2 pointer;
out vec4 colour;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }

float dust(vec2 p, float cell, float radius, float speed) {
  vec2 id = floor(p / cell);
  float sum = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 at = id + vec2(x, y);
    float seed = hash(at), other = hash(at + 7.7);
    if (seed < 0.45) continue;
    vec2 wander = vec2(sin(time * speed * (0.6 + seed) + other * 6.3), cos(time * speed * (0.5 + other) + seed * 6.3)) * 0.32;
    float d = length(p - (at + 0.5 + wander) * cell);
    float twinkle = 0.55 + 0.45 * sin(time * (0.5 + seed) + other * 20.0);
    sum += smoothstep(radius * (0.6 + other), 0.0, d) * twinkle;
  }
  return sum;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size.y;
  float wide = size.x / size.y;
  // A shaft from the upper left, the same side the photographs are lit from.
  float across = dot(p - vec2(0.05, -0.15), normalize(vec2(0.80, -0.52)));
  float along = dot(p - vec2(0.05, -0.15), normalize(vec2(0.52, 0.80)));
  float shaft = exp(-pow(across / (0.16 + along * 0.26), 2.0)) * exp(-along * 0.85) * smoothstep(-0.1, 0.25, along);
  shaft *= 0.92 + 0.08 * sin(time * 0.23 + across * 9.0);
  float torch = exp(-dot(p - pointer, p - pointer) * 9.0);
  float lit = 0.16 + shaft * 1.0 + torch * 0.55;
  vec2 drift = vec2(time * 0.006, -time * 0.004);
  float motes = dust(p + drift + vec2(0.0, scroll * 0.35), 0.085, 0.0030, 0.30) * 0.55
    + dust(p * 1.0 + drift * 1.7 + vec2(3.0, scroll * 0.62), 0.16, 0.0048, 0.22) * 0.85;
  vec3 room = vec3(20.0, 10.0, 13.0) / 255.0;
  vec3 result = room + vec3(0.070, 0.043, 0.041) * shaft + vec3(0.018, 0.006, 0.008) * torch;
  result += vec3(0.62, 0.50, 0.45) * motes * lit * 0.55;
  result += (hash(gl_FragCoord.xy + fract(time)) - 0.5) / 160.0;
  colour = vec4(result, 1.0);
}`;

export default function Atmosphere() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    // On a small screen the scenes fill the view, so this would cost battery and show nothing.
    if (!canvas.current || !matchMedia("(min-width: 900px)").matches) return;
    const surface = canvas.current;
    let still = true;
    let time = 20;
    let scroll = 0;
    const pointer = [-1, -1];
    const aim = [-1, -1];
    const move = (event: PointerEvent) => {
      aim[0] = event.clientX / innerHeight;
      aim[1] = event.clientY / innerHeight;
      if (pointer[0] < 0) pointer.splice(0, 2, ...aim);
    };
    addEventListener("pointermove", move, { passive: true });
    const scene = runScene({
      canvas: surface,
      fragment: FRAGMENT,
      pictures: {},
      density: 0.8,
      rate: 30,
      step(delta) {
        if (!still) time += delta;
        scroll += (scrollY / innerHeight - scroll) * (still ? 1 : 1 - Math.exp(-delta * 7));
        for (const i of [0, 1]) pointer[i] += (aim[i] - pointer[i]) * (1 - Math.exp(-delta * 4));
        return !still;
      },
      uniforms: () => ({ time, scroll, pointer }),
      onReady: () => (surface.style.opacity = "1"),
      onFailure: () => (surface.style.opacity = "0"),
    });
    const stop = watchStill((value) => {
      still = value;
      scene.wake();
    });
    return () => {
      stop();
      removeEventListener("pointermove", move);
      scene.stop();
    };
  }, []);
  return <canvas ref={canvas} className="atmosphere" aria-hidden="true" />;
}
