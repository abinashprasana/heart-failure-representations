"use client";

import { useEffect, useId, useRef } from "react";
import styles from "./Logo.module.css";

/** The glass is one line that rises into two vessels. The liquid is cut to sit just inside it. */
const GLASS =
  "M38 5v11.500c-2.600 1-4.700 2.800-6 5.100-2.300-4-6.300-6.600-11.200-6.600C13.600 15 8 20.700 8 28.200 8 41 20 49.700 32 58c12-8.300 24-17 24-29.800 0-5.700-3.300-10.300-8-12.200V9.500";
const INSIDE = "M13.200 32.200c1.800 7.900 9.400 13.900 18.800 20.300 9.600-6.600 17.500-13.500 18.800-22.200L51 22H12.500Z";
const LIQUID =
  "M-24 31.500c12 4.500 27 4 37.200.7 5.200-3.400 10.600 1.300 18.300.4 7.600-.9 12.500-4.700 19.300-2.300 8 2.800 18 3 36 1V90H-24Z";

export default function Logo({ size, empty = false }: { size: number; empty?: boolean }) {
  const clip = useId();
  const mark = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      mark.current?.setAttribute("data-play", "");
      watcher.disconnect();
    });
    if (mark.current) watcher.observe(mark.current);
    return () => watcher.disconnect();
  }, []);
  return (
    <svg ref={mark} className={styles.mark} width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <clipPath id={clip}>
        <path d={INSIDE} />
      </clipPath>
      {!empty && (
        <g clipPath={`url(#${clip})`}>
          <g className={styles.pour}>
            <path className={styles.sway} d={LIQUID} fill="var(--rose-500)" />
          </g>
        </g>
      )}
      <path
        className={styles.glass}
        d={GLASS}
        pathLength={1}
        stroke="currentColor"
        strokeWidth={size < 48 ? 4 : 3.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
