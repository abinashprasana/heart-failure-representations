"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js";
import { clinicalGraph, graphSelection, NODE_COLORS, type GraphView, type NodeType } from "../../lib/clinicalGraph";
import { isStill, watchStill } from "../glass/motion";
import { beadMaterial, rodMaterial } from "./glassMaterials";
import styles from "./GraphResearch.module.css";

export type CameraCommand = { action: "left" | "right" | "in" | "out" | "reset"; serial: number };
type Props = {
  view: GraphView;
  admission: number | null;
  selected: NodeType;
  onSelect: (type: NodeType) => void;
  onFailure: () => void;
  command: CameraCommand | null;
};

const SIZE: Record<GraphView, Partial<Record<NodeType, number>> & { other: number }> = {
  schema: { Admission: 0.52, Patient: 0.4, other: 0.34 },
  journey: { Admission: 0.36, Patient: 0.32, other: 0.19 },
};
const FILL: Record<NodeType, number> = {
  Patient: 0.62,
  Admission: 0.7,
  Condition: 0.58,
  Drug: 0.55,
  Observation: 0.6,
  Outcome: 0.5,
};

export default function GraphScene({ view, selected, admission, onSelect, onFailure, command }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<{
    select: (type: NodeType, admission: number | null) => void;
    command: (cmd: CameraCommand) => void;
  } | null>(null);
  const callbacks = useRef({ onSelect, onFailure });
  callbacks.current = { onSelect, onFailure };
  const selection = useRef({ selected, admission });
  selection.current = { selected, admission };

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
    } catch {
      callbacks.current.onFailure();
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);
    const labels = new CSS2DRenderer();
    labels.domElement.className = styles.labels;
    container.appendChild(labels.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(33, 1, 0.1, 100);
    camera.position.set(1.6, 1.5, 12);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minPolarAngle = 0.7;
    controls.maxPolarAngle = 2.3;
    // Dragging needs a mouse. A finger keeps scrolling the page, and the buttons do the turning.
    const fine = matchMedia("(pointer: fine)");
    const pointerChange = () => {
      controls.enabled = fine.matches;
      renderer.domElement.style.touchAction = "pan-y";
    };
    pointerChange();
    fine.addEventListener("change", pointerChange);

    const { nodes, links } = clinicalGraph(view);
    const centre = new THREE.Vector3();
    nodes.forEach((n) => centre.add(new THREE.Vector3(...n.position)));
    centre.divideScalar(nodes.length);
    if (view === "schema") centre.set(-0.1, 0, 0);
    controls.target.copy(centre);

    const ball = new THREE.SphereGeometry(1, 40, 28);
    const beads = nodes.map((node, index) => {
      const radius = SIZE[view][node.type] ?? SIZE[view].other;
      const material = beadMaterial(new THREE.Color(NODE_COLORS[node.type]), FILL[node.type]);
      const mesh = new THREE.Mesh(ball, material);
      mesh.position.set(...node.position);
      mesh.scale.setScalar(radius);
      mesh.renderOrder = 2;
      scene.add(mesh);
      const text = document.createElement("span");
      text.textContent = node.label;
      text.className = styles.nodeLabel;
      const label = new CSS2DObject(text);
      label.position.set(0, -1.45, 0);
      mesh.add(label);
      return { mesh, material, radius, home: mesh.position.clone(), text, node, phase: index * 1.7, glow: 0, dim: 0, aimGlow: 0, aimDim: 0 };
    });
    const find = (id: string) => beads.find((b) => b.node.id === id)!;

    const rods = links.map((link, index) => {
      const from = find(link.source);
      const to = find(link.target);
      const loop = from === to;
      let curve: THREE.Curve<THREE.Vector3>;
      if (loop) {
        const p = from.home;
        curve = new THREE.CubicBezierCurve3(
          p.clone().add(new THREE.Vector3(-0.24, 0.42, 0)),
          p.clone().add(new THREE.Vector3(-1.25, 2.1, 0.3)),
          p.clone().add(new THREE.Vector3(1.25, 2.1, -0.3)),
          p.clone().add(new THREE.Vector3(0.24, 0.42, 0)),
        );
      } else {
        // Rods stop at the glass, and bow a little so that crossings read as over and under.
        const along = to.home.clone().sub(from.home).normalize();
        const a = from.home.clone().addScaledVector(along, from.radius * 0.96);
        const b = to.home.clone().addScaledVector(along, -to.radius * 0.96);
        const bow = new THREE.Vector3(0, 0, link.type === "NEXT" ? 0 : 0.10 + (index % 3) * 0.05);
        curve = new THREE.QuadraticBezierCurve3(a, a.clone().add(b).multiplyScalar(0.5).add(bow), b);
      }
      const length = curve.getLength();
      const colour = new THREE.Color(link.type === "NEXT" ? NODE_COLORS.Admission : NODE_COLORS[to.node.type]);
      const material = rodMaterial(colour, index * 0.37, length);
      const thick = link.type === "NEXT" ? 0.058 : view === "schema" ? 0.046 : 0.026;
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, loop ? 64 : 24, thick, 12, false), material);
      mesh.renderOrder = 1;
      scene.add(mesh);
      const text = document.createElement("span");
      text.className = styles.edgeLabel;
      text.textContent = link.type;
      const label = new CSS2DObject(text);
      label.position.copy(curve.getPoint(0.5));
      mesh.add(label);
      return { link, mesh, material, text, glow: 0, dim: 0, aimGlow: 0, aimDim: 0 };
    });

    let still = isStill();
    let visible = true;
    let disposed = false;
    let frame = 0;
    let last = 0;
    let time = 0;
    let touched = 0;
    let distance = 12;
    let fit = 12;
    let swing = 0;
    const labelled = new THREE.Vector3(Infinity, 0, 0);
    let drawn = 0;

    function draw(delta: number) {
      const ease = still ? 1 : 1 - Math.exp(-delta * 6);
      if (!still) time += delta;
      for (const part of [...beads, ...rods]) {
        part.glow += (part.aimGlow - part.glow) * ease;
        part.dim += (part.aimDim - part.dim) * ease;
        part.material.uniforms.glow.value = part.glow;
        part.material.uniforms.dim.value = part.dim;
        part.material.uniforms.time.value = time;
        part.material.uniforms.reach.value.set(distance - 0.5, distance + 4.5);
      }
      for (const b of beads) b.mesh.scale.setScalar(b.radius * (1 + b.glow * 0.09 + (still ? 0 : Math.sin(time * 1.1 + b.phase) * 0.008)));
      // Turning slowly helps the eye read depth. It gives way as soon as someone takes hold.
      const idle = still || time < touched ? 0 : Math.min(1, (time - touched) / 2);
      const offset = camera.position.clone().sub(controls.target);
      const sway = Math.cos(time * 0.22) * 0.075 * idle * delta + swing * ease;
      swing -= swing * ease;
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), sway);
      const now = offset.length();
      offset.setLength(now + (distance - now) * ease);
      camera.position.copy(controls.target).add(offset);
      controls.update();
      renderer.render(scene, camera);
      // Moving the names is the costly part, and nobody can see a twentieth of a pixel.
      if (camera.position.distanceToSquared(labelled) > 0.000004 || still || time - drawn > 0.5) {
        labels.render(scene, camera);
        labelled.copy(camera.position);
        drawn = time;
      }
    }
    const wake = () => {
      if (!frame && !disposed) frame = requestAnimationFrame(tick);
    };
    function tick(now: number) {
      frame = 0;
      if (disposed || !visible || document.hidden) {
        last = 0;
        return;
      }
      const delta = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
      last = now;
      draw(delta);
      // Drawing moves the camera, which may already have asked for the next frame.
      if (!still) wake();
      else if (!frame) last = 0;
    }

    const resize = () => {
      const { width, height } = container.getBoundingClientRect();
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const [tall, wide] = view === "schema" ? [6.2, 8.1] : [6.4, 10.6];
      fit = Math.max(tall / (2 * tangent), wide / (2 * tangent * camera.aspect));
      distance = fit;
      renderer.setSize(width, height);
      labels.setSize(width, height);
      labelled.setScalar(Infinity);
      wake();
    };
    const select = (type: NodeType, chosen: number | null) => {
      const { roots, connected } = graphSelection(view, type, chosen);
      for (const b of beads) {
        b.aimGlow = roots.has(b.node.id) ? 1 : 0;
        b.aimDim = connected.has(b.node.id) ? 0 : 1;
        b.text.dataset.selected = String(roots.has(b.node.id));
        b.text.dataset.away = String(!connected.has(b.node.id));
      }
      for (const r of rods) {
        const on = roots.has(r.link.source) || roots.has(r.link.target);
        r.aimGlow = on ? 1 : 0;
        r.aimDim = on ? 0 : 1;
        // Names only on the links in question, or in the journey only on the chain of visits.
        r.text.dataset.on = String(on && (view === "schema" || r.link.type === "NEXT"));
      }
      wake();
    };
    engine.current = {
      select,
      command({ action }) {
        touched = time + 4;
        if (action === "left") swing -= 0.45;
        else if (action === "right") swing += 0.45;
        else if (action === "reset") {
          distance = fit;
          camera.position.copy(controls.target).add(new THREE.Vector3(1.6, 1.5, 12).setLength(fit));
        } else distance = THREE.MathUtils.clamp(distance * (action === "in" ? 0.84 : 1.19), fit * 0.55, fit * 1.5);
        wake();
      },
    };

    const caster = new THREE.Raycaster();
    const under = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      caster.setFromCamera(
        new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, (-(e.clientY - r.top) / r.height) * 2 + 1),
        camera,
      );
      const hit = caster.intersectObjects(beads.map((b) => b.mesh), false)[0];
      return hit && beads.find((b) => b.mesh === hit.object);
    };
    let down = [0, 0];
    const pointerDown = (e: PointerEvent) => {
      down = [e.clientX, e.clientY];
      touched = time + 5;
    };
    const pointerUp = (e: PointerEvent) => {
      touched = time + 5;
      if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
      const bead = under(e);
      if (bead) callbacks.current.onSelect(bead.node.type);
    };
    const pointerMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && !e.buttons) renderer.domElement.style.cursor = under(e) ? "pointer" : "grab";
    };
    const lost = (e: Event) => {
      e.preventDefault();
      callbacks.current.onFailure();
    };
    const size = new ResizeObserver(resize);
    size.observe(container);
    const sight = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
    });
    sight.observe(container);
    const unwatch = watchStill((value) => {
      still = value;
      wake();
    });
    controls.addEventListener("change", wake);
    document.addEventListener("visibilitychange", wake);
    const canvas = renderer.domElement;
    canvas.addEventListener("pointerdown", pointerDown);
    canvas.addEventListener("pointerup", pointerUp);
    canvas.addEventListener("pointermove", pointerMove);
    canvas.addEventListener("webglcontextlost", lost);
    resize();
    camera.position.copy(controls.target).add(new THREE.Vector3(1.6, 1.5, 12).setLength(fit));
    select(selection.current.selected, selection.current.admission);

    return () => {
      disposed = true;
      engine.current = null;
      cancelAnimationFrame(frame);
      size.disconnect();
      sight.disconnect();
      unwatch();
      fine.removeEventListener("change", pointerChange);
      document.removeEventListener("visibilitychange", wake);
      controls.dispose();
      canvas.removeEventListener("webglcontextlost", lost);
      ball.dispose();
      beads.forEach((b) => b.material.dispose());
      rods.forEach((r) => {
        r.mesh.geometry.dispose();
        r.material.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
      container.replaceChildren();
    };
  }, [view]);

  useEffect(() => engine.current?.select(selected, admission), [selected, admission]);
  useEffect(() => {
    if (command) engine.current?.command(command);
  }, [command]);
  return <div ref={host} className={styles.scene} aria-hidden="true" />;
}
