import { modelResults, POPULATION_CHECK } from "../../lib/research";
import styles from "./ModelComparison.module.css";
export default function PopulationCheck() {
  return (
    <figure>
      <div className="split">
        {POPULATION_CHECK.map((check) => {
          const gru = modelResults(check.window).find(
            (r) => r.model === "GRU",
          )!.auroc;
          const months = check.window === "12m" ? "12" : "18";
          const rows = [
            ["XGBoost", "All test patients", check.full],
            ["XGBoost", "The GRU's patients only", check.shared],
            ["GRU", "The GRU's patients only", gru],
          ] as const;
          return (
            <div key={check.window}>
              <h3>{months} months</h3>
              <div
                className={styles.chart}
                role="img"
                aria-label={`AUROC, ${months} months. ${rows.map(([m, p, v]) => `${m}, ${p.toLowerCase()}: ${v.toFixed(3)}`).join(". ")}.`}
              >
                {rows.map(([model, population, value], i) => (
                  <div key={i} className={styles.row} data-lead={i > 0}>
                    <div className={styles.name}>
                      {model}
                      <small>{population}</small>
                    </div>
                    <div className={styles.track}>
                      <span
                        className={styles.bar}
                        style={{ transform: `scaleX(${value})` }}
                      />
                    </div>
                    <span className={styles.value}>{value.toFixed(3)}</span>
                  </div>
                ))}
              </div>
              <p className="caption">
                {check.emptyControls}% of controls have no diagnosis or drug in
                the window; no case does. On the {check.patients} shared
                patients, XGBoost&apos;s 95% interval is{" "}
                {check.interval[0].toFixed(3)} to {check.interval[1].toFixed(3)}
                , which contains the GRU&apos;s score.
              </p>
            </div>
          );
        })}
      </div>
      <figcaption className="note note--caveat" style={{ marginTop: "2rem" }}>
        <strong>Added after submission.</strong> This check is not in the
        dissertation. XGBoost was retrained with the study&apos;s settings and
        scored on both groups; the GRU figures are the reported ones. AUROC on
        an axis from 0 to 1.
      </figcaption>
    </figure>
  );
}
