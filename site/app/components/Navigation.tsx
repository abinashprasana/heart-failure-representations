"use client";

import { useRef, useEffect, useState } from "react";
import styles from "./Navigation.module.css";
const links = [
  ["Overview", "/#question"],
  ["Methods", "/#representations"],
  ["Graph research", "/#graph-research"],
  ["Results", "/#results"],
  ["Model lab", "/lab"],
];
export default function Navigation() {
  const [active, setActive] = useState("");
  useEffect(() => {
    if (location.pathname.startsWith("/lab")) {
      setActive("Model lab");
      return;
    }
    const targets = links
      .filter(([, href]) => href.includes("#"))
      .map(([name, href]) => ({
        name,
        el: document.getElementById(href.split("#")[1]),
      }));
    const observer = new IntersectionObserver(
      () => {
        const threshold = window.innerHeight * 0.45;
        const current = targets
          .filter((t) => t.el && t.el.getBoundingClientRect().top < threshold)
          .at(-1);
        setActive(current?.name ?? "Overview");
      },
      { rootMargin: "-15% 0px -50% 0px", threshold: 0 },
    );
    targets.forEach((t) => t.el && observer.observe(t.el));
    return () => observer.disconnect();
  }, []);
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
            <a
              key={name}
              href={href}
              aria-current={active === name ? "location" : undefined}
            >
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
                aria-current={active === name ? "location" : undefined}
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
