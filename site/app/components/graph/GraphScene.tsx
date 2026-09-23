"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  CSS2DObject,
  CSS2DRenderer,
} from "three/addons/renderers/CSS2DRenderer.js";
import {
  clinicalGraph,
  graphSelection,
  NODE_COLORS,
  type GraphView,
  type NodeType,
} from "../../lib/clinicalGraph";
import styles from "./GraphResearch.module.css";
export type CameraCommand = {
  action: "left" | "right" | "in" | "out" | "reset";
  serial: number;
};
type Props = {
  view: GraphView;
  admission: number | null;
  selected: NodeType;
  onSelect: (type: NodeType) => void;
  onFailure: () => void;
  command: CameraCommand | null;
};
export default function GraphScene({
  view,
  selected,
  admission,
  onSelect,
  onFailure,
  command,
}: Props) {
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
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
      });
    } catch {
      callbacks.current.onFailure();
      return;
    }
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(37, 1, 0.1, 100);
    camera.position.set(0.5, 1.1, 11);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setClearColor(0x0b1016, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);
    const labels = new CSS2DRenderer();
    labels.domElement.className = styles.labels;
    container.appendChild(labels.domElement);
    // Mouse drag rotates. Wheel zoom and touch gestures never capture document scrolling.
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableDamping = false;
    controls.autoRotate = false;
    controls.minPolarAngle = 0.55;
    controls.maxPolarAngle = 2.5;
    controls.target.set(0, -0.1, 0);
    controls.update();
    controls.saveState();
    const fine = window.matchMedia("(pointer:fine)");
    controls.enabled = fine.matches;
    renderer.domElement.style.touchAction = "pan-y";
    const pointerChange = () => {
      controls.enabled = fine.matches;
      renderer.domElement.style.touchAction = "pan-y";
    };
    fine.addEventListener("change", pointerChange);
    scene.add(new THREE.AmbientLight(0xffffff, 2));
    const light = new THREE.DirectionalLight(0xffe5db, 3);
    light.position.set(-3, 5, 6);
    scene.add(light);
    const rim = new THREE.DirectionalLight(0x8aaed6, 2);
    rim.position.set(3, -1, -4);
    scene.add(rim);
    const { nodes, links } = clinicalGraph(view);
    const meshes: THREE.Mesh<
      THREE.SphereGeometry,
      THREE.MeshStandardMaterial
    >[] = [];
    const nodeLabels: HTMLElement[] = [];
    const edgeObjects: {
      object: THREE.Group;
      source: string;
      target: string;
    }[] = [];
    const geo = new THREE.SphereGeometry(
      view === "schema" ? 0.28 : 0.17,
      24,
      16,
    );
    for (const node of nodes) {
      const color = new THREE.Color(NODE_COLORS[node.type]);
      const material = new THREE.MeshStandardMaterial({
        color,
        metalness: 0.25,
        roughness: 0.35,
        emissive: color,
        emissiveIntensity: 0.05,
      });
      const mesh = new THREE.Mesh(geo, material);
      mesh.position.set(...node.position);
      mesh.userData = { type: node.type, id: node.id };
      scene.add(mesh);
      meshes.push(mesh);
      const label = document.createElement("span");
      label.textContent = node.label;
      label.className = styles.nodeLabel;
      nodeLabels.push(label);
      const obj = new CSS2DObject(label);
      obj.position.set(0, -(view === "schema" ? 0.48 : 0.34), 0);
      mesh.add(obj);
    }
    for (const edge of links) {
      const a = new THREE.Vector3(
        ...nodes.find((n) => n.id === edge.source)!.position,
      );
      const b = new THREE.Vector3(
        ...nodes.find((n) => n.id === edge.target)!.position,
      );
      const self = edge.source === edge.target;
      const curve = self
        ? new THREE.CubicBezierCurve3(
            a.clone().add(new THREE.Vector3(-0.2, 0.15, 0)),
            a.clone().add(new THREE.Vector3(-1, 1.7, 0)),
            a.clone().add(new THREE.Vector3(1, 1.7, 0)),
            a.clone().add(new THREE.Vector3(0.2, 0.22, 0)),
          )
        : new THREE.LineCurve3(a, b);
      const group = new THREE.Group();
      const color = edge.type === "NEXT" ? 0xed929c : 0x536b7c;
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, self ? 32 : 1, 0.012, 5, false),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8 }),
      );
      group.add(tube);
      const t = self
        ? 0.95
        : Math.max(0.1, 1 - (view === "schema" ? 0.4 : 0.28) / a.distanceTo(b));
      const arrow = new THREE.Mesh(
        new THREE.ConeGeometry(0.065, 0.18, 8),
        new THREE.MeshBasicMaterial({ color }),
      );
      arrow.position.copy(curve.getPoint(t));
      arrow.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        curve.getTangent(t).normalize(),
      );
      group.add(arrow);
      if (view === "schema" || edge.type === "NEXT") {
        const label = document.createElement("span");
        label.className = styles.edgeLabel;
        label.textContent = edge.type;
        const obj = new CSS2DObject(label);
        obj.position
          .copy(curve.getPoint(0.5))
          .add(new THREE.Vector3(0, 0.12, 0));
        group.add(obj);
      }
      scene.add(group);
      edgeObjects.push({
        object: group,
        source: edge.source,
        target: edge.target,
      });
    }
    let frame = 0;
    let visible = true;
    let disposed = false;
    const render = () => {
      frame = 0;
      if (disposed || !visible || document.hidden) return;
      renderer.render(scene, camera);
      labels.render(scene, camera);
    };
    const request = () => {
      if (!frame && !disposed && visible && !document.hidden)
        frame = requestAnimationFrame(render);
    };
    let fitDistance = 11;
    const resize = () => {
      const { width, height } = container.getBoundingClientRect();
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      fitDistance = Math.max(
        (view === "schema" ? 5.7 : 6.5) / (2 * tangent),
        (view === "schema" ? 7.5 : 9.5) / (2 * tangent * camera.aspect),
      );
      const offset = camera.position
        .clone()
        .sub(controls.target)
        .normalize()
        .multiplyScalar(fitDistance);
      camera.position.copy(controls.target).add(offset);
      controls.update();
      controls.saveState();
      renderer.setSize(width, height);
      labels.setSize(width, height);
      request();
    };
    const select = (type: NodeType, admission: number | null) => {
      const { roots, connected } = graphSelection(view, type, admission);
      meshes.forEach((mesh, i) => {
        const on = roots.has(mesh.userData.id);
        mesh.material.opacity = connected.has(mesh.userData.id) ? 1 : 0.35;
        mesh.material.transparent = true;
        mesh.material.emissiveIntensity = on ? 0.4 : 0.02;
        mesh.scale.setScalar(on ? 1.17 : 1);
        nodeLabels[i].dataset.selected = String(on);
      });
      const ids = roots;
      edgeObjects.forEach(({ object, source, target }) => {
        object.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.material.opacity = ids.has(source) || ids.has(target) ? 1 : 0.25;
            o.material.transparent = true;
          }
        });
      });
      request();
    };
    engine.current = {
      select,
      command: (cmd) => {
        if (cmd.action === "reset") {
          controls.reset();
        } else if (cmd.action === "left" || cmd.action === "right") {
          const offset = camera.position.clone().sub(controls.target);
          offset.applyAxisAngle(
            new THREE.Vector3(0, 1, 0),
            cmd.action === "left" ? -0.25 : 0.25,
          );
          camera.position.copy(controls.target).add(offset);
        } else {
          const offset = camera.position.clone().sub(controls.target);
          offset.setLength(
            THREE.MathUtils.clamp(
              offset.length() * (cmd.action === "in" ? 0.85 : 1.18),
              fitDistance * 0.7,
              fitDistance * 1.8,
            ),
          );
          camera.position.copy(controls.target).add(offset);
        }
        controls.update();
        request();
      },
    };
    const raycaster = new THREE.Raycaster();
    let down: [number, number] = [0, 0];
    const pointerDown = (e: PointerEvent) => {
      down = [e.clientX, e.clientY];
    };
    const pointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
      const r = renderer.domElement.getBoundingClientRect();
      raycaster.setFromCamera(
        new THREE.Vector2(
          ((e.clientX - r.left) / r.width) * 2 - 1,
          (-(e.clientY - r.top) / r.height) * 2 + 1,
        ),
        camera,
      );
      const hit = raycaster.intersectObjects(meshes, false)[0];
      if (hit) callbacks.current.onSelect(hit.object.userData.type as NodeType);
    };
    const contextLost = (e: Event) => {
      e.preventDefault();
      callbacks.current.onFailure();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      request();
    });
    intersection.observe(container);
    controls.addEventListener("change", request);
    document.addEventListener("visibilitychange", request);
    renderer.domElement.addEventListener("pointerdown", pointerDown);
    renderer.domElement.addEventListener("pointerup", pointerUp);
    renderer.domElement.addEventListener("webglcontextlost", contextLost);
    resize();
    select(selection.current.selected, selection.current.admission);
    return () => {
      disposed = true;
      engine.current = null;
      cancelAnimationFrame(frame);
      observer.disconnect();
      intersection.disconnect();
      fine.removeEventListener("change", pointerChange);
      document.removeEventListener("visibilitychange", request);
      controls.removeEventListener("change", request);
      controls.dispose();
      renderer.domElement.removeEventListener("pointerdown", pointerDown);
      renderer.domElement.removeEventListener("pointerup", pointerUp);
      renderer.domElement.removeEventListener("webglcontextlost", contextLost);
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (Array.isArray(o.material) ? o.material : [o.material]).forEach(
            (m: THREE.Material) => m.dispose(),
          );
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
      container.replaceChildren();
    };
  }, [view]);
  useEffect(() => {
    engine.current?.select(selected, admission);
  }, [selected, admission]);
  useEffect(() => {
    if (command) engine.current?.command(command);
  }, [command]);
  return <div ref={host} className={styles.scene} aria-hidden="true" />;
}
