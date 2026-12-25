"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { watchStill } from "./motion";
import { runScene, type SceneHandle, type SceneOptions, type Uniforms } from "./runScene";
import { PLATE } from "./valveShader";

export type Setup = Pick<SceneOptions, "fragment" | "pictures" | "field" | "clear" | "density"> & {
  /** Moves the scene on. With `still`, jump straight to the finished picture instead. */
  step: (delta: number, still: boolean) => void;
  uniforms: () => Uniforms;
  /** A finger or cursor at x, y in the picture's units, moving at vx, vy units a second. */
  pointer?: (x: number, y: number, vx: number, vy: number) => void;
};

/** Mounts one glass scene and handles what they all share: fallback, pausing, touch, still mode. */
export function useGlass(make: () => Setup) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const handle = useRef<SceneHandle | null>(null);
  const settings = useRef({ still: true, playing: true });
  const build = useRef(make);
  const [status, setStatus] = useState<"waiting" | "live" | "failed">("waiting");
  const [reduce, setReduce] = useState<boolean | null>(null);
  const [playing, setPlaying] = useState(true);

  useEffect(
    () =>
      watchStill((still) => {
        settings.current.still = still;
        setReduce(still);
        handle.current?.wake();
      }),
    [],
  );

  useEffect(() => {
    settings.current.playing = playing;
    handle.current?.wake();
  }, [playing]);

  useEffect(() => {
    const surface = canvas.current;
    if (!surface) return;
    const setup = build.current();
    let anchor: [number, number] = [0.5, 0.5];
    const measure = () => {
      const [x, y] = getComputedStyle(surface).objectPosition.split(" ").map(parseFloat);
      anchor = [x / 100, y / 100];
    };
    measure();
    addEventListener("resize", measure);

    const last = { x: 0, y: 0, time: 0 };
    const move = (event: PointerEvent) => {
      const box = surface.getBoundingClientRect();
      const scale = Math.max(box.width / PLATE.width, box.height / PLATE.height);
      const x = (event.clientX - box.left - (box.width - PLATE.width * scale) * anchor[0]) / scale;
      const y = (event.clientY - box.top - (box.height - PLATE.height * scale) * anchor[1]) / scale;
      const since = (event.timeStamp - last.time) / 1000;
      if (since > 0 && since < 0.12 && !settings.current.still)
        setup.pointer?.(x, y, (x - last.x) / since, (y - last.y) / since);
      Object.assign(last, { x, y, time: event.timeStamp });
    };
    // Listening on the scene, not the canvas, so text laid over the picture does not block it.
    const area = surface.parentElement!;
    area.addEventListener("pointermove", move, { passive: true });

    handle.current = runScene({
      canvas: surface,
      fragment: setup.fragment,
      pictures: setup.pictures,
      field: setup.field,
      clear: setup.clear,
      density: setup.density,
      step(delta) {
        const { still, playing } = settings.current;
        setup.step(delta, still);
        return !still && playing;
      },
      uniforms: () => ({ anchor, ...setup.uniforms() }),
      onReady: () => setStatus("live"),
      onFailure: () => setStatus("failed"),
    });
    return () => {
      removeEventListener("resize", measure);
      area.removeEventListener("pointermove", move);
      handle.current?.stop();
      handle.current = null;
    };
  }, []);

  const wake = useCallback(() => handle.current?.wake(), []);
  return { canvas, live: status === "live", failed: status === "failed", reduce, playing, setPlaying, wake };
}
