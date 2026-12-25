"use client";
import { useEffect, useState } from "react";
import { restoreStill, setStill, watchStill } from "./glass/motion";

export default function MotionSwitch({ className }: { className?: string }) {
  const [still, setNow] = useState(false);
  useEffect(() => {
    restoreStill();
    return watchStill(setNow);
  }, []);
  return (
    <button type="button" className={className} aria-pressed={still} onClick={() => setStill(!still)}>
      <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
        {still ? <path d="M3 1.500v11l9-5.500z" /> : <path d="M3 2h3v10H3zM8 2h3v10H8z" />}
      </svg>
      <span>{still ? "Motion is off" : "Stop motion"}</span>
    </button>
  );
}
