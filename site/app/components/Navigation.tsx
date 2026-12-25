"use client";

import { useRef, useEffect, useState } from "react";
import Logo from "./Logo";
import MotionSwitch from "./MotionSwitch";
import styles from "./Navigation.module.css";
const links = [
  ["The question", "/#question"],
  ["Three vessels", "/#representations"],
  ["The leak", "/#leakage"],
  ["Clinical graph", "/#graph-research"],
  ["Results", "/#results"],
  ["Conclusions", "/#conclusions"],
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
    const update = () => {
      const threshold = window.innerHeight * 0.45;
      const current = targets
        .filter((t) => t.el && t.el.getBoundingClientRect().top < threshold)
        .at(-1);
      setActive(current?.name ?? "");
    };
    update();
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    addEventListener("load", update);
    return () => {
      removeEventListener("scroll", update);
      removeEventListener("resize", update);
      removeEventListener("load", update);
    };
  }, []);
  const menu = useRef<HTMLDetailsElement>(null);
  return (
    <nav className={styles.nav} aria-label="Main navigation">
      <div className={`shell ${styles.inner}`}>
        <a href="/" className={styles.brand} aria-label="The Glass Heart, home">
          <Logo size={34} />
          The Glass Heart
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
        <MotionSwitch className={styles.motion} />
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
