import HeartScene from "./glass/HeartScene";
import styles from "./Hero.module.css";

const FACTS = [
  ["8", "models compared"],
  ["195", "features per patient"],
  ["0.9545", "best AUROC at 12 months, XGBoost"],
  ["0.9525", "best AUROC at 18 months, Random Forest"],
];

export default function Hero() {
  return (
    <header>
      <HeartScene opening>
        <h1 className={styles.title}>Predicting heart failure from hospital histories</h1>
        <p className={styles.intro}>
          I took hospital histories, wrote each one down in three different ways, and asked eight
          models to pick out heart failure. The plainest version held up best.
        </p>
        <p className={styles.study}>
          My MSc dissertation: Comparing Aggregated, Sequential, and Graph-Based Patient
          Representations for Heart Failure Risk Stratification Using MIMIC-IV.
        </p>
        <div className={styles.actions}>
          <a href="#question" className="btn btn--primary">
            Follow the history
          </a>
          <a href="/lab" className="btn btn--ghost">
            Try the model
          </a>
        </div>
      </HeartScene>
      <div className="shell">
        <dl className={styles.facts}>
          {FACTS.map(([value, label]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </header>
  );
}
