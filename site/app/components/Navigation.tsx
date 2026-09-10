"use client";

import { useRef } from "react";
import styles from "./Navigation.module.css";
const links = [
  ["Overview", "/#question"],
  ["Methods", "/#representations"],
  ["Graph research", "/#graph-research"],
  ["Results", "/#results"],
  ["Model lab", "/lab"],
];
export default function Navigation() {
  const menu = useRef<HTMLDetailsElement>(null);
  return (
    <nav className={styles.nav} aria-label="Main navigation">
      <div className={`shell ${styles.inner}`}>
        <a href="/" className={styles.brand} aria-label="HF / Research home">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M2 12h5l3-7 4 14 3-7h5"
              stroke="currentColor"
              strokeWidth="1.5"
            />
          </svg>
          HF / Research
        </a>
        <div className={styles.desktop}>
          {links.map(([name, href]) => (
            <a key={name} href={href}>
              {name}
            </a>
          ))}
        </div>
        <details
          ref={menu}
          className={styles.mobile}
          onKeyDown={(e) => {
            if (e.key === "Escape" && menu.current) {
              menu.current.open = false;
              menu.current.querySelector("summary")?.focus();
            }
          }}
        >
          <summary>Sections</summary>
          <div>
            {links.map(([name, href]) => (
              <a
                key={name}
                href={href}
                onClick={() => {
                  if (menu.current) menu.current.open = false;
                }}
              >
                {name}
              </a>
            ))}
          </div>
        </details>
      </div>
    </nav>
  );
}
