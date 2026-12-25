/**
 * One place that decides whether things move: the visitor's system setting, or the switch in the
 * menu. Every scene listens here, so a single press stills the whole site.
 */
const KEY = "glass-heart-still";
const CHANGED = "glass-motion";
const system = () => matchMedia("(prefers-reduced-motion: reduce)");

export const isStill = () => system().matches || document.documentElement.dataset.still === "true";

export function setStill(still: boolean) {
  document.documentElement.dataset.still = String(still);
  try {
    localStorage.setItem(KEY, String(still));
  } catch {
    /* Private windows may refuse storage. The switch still works for this visit. */
  }
  dispatchEvent(new Event(CHANGED));
}

export function restoreStill() {
  try {
    if (localStorage.getItem(KEY) === "true") setStill(true);
  } catch {
    /* Nothing saved. */
  }
}

/** Calls back now and whenever the answer changes. Returns a way to stop listening. */
export function watchStill(callback: (still: boolean) => void) {
  const query = system();
  const tell = () => callback(isStill());
  tell();
  query.addEventListener("change", tell);
  addEventListener(CHANGED, tell);
  return () => {
    query.removeEventListener("change", tell);
    removeEventListener(CHANGED, tell);
  };
}
