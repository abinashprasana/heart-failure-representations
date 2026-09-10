"use client";
import type { ObservationWindow } from "../lib/research";
export default function WindowToggle({
  value,
  onChange,
}: {
  value: ObservationWindow;
  onChange: (v: ObservationWindow) => void;
}) {
  return (
    <div className="segmented" role="group" aria-label="Observation window">
      {(["12m", "18m"] as const).map((w) => (
        <button
          type="button"
          key={w}
          aria-pressed={value === w}
          onClick={() => onChange(w)}
        >
          {w === "12m" ? "12 months" : "18 months"}
        </button>
      ))}
    </div>
  );
}
