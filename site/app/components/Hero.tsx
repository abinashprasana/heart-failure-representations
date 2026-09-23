import HeartVisual from "./HeartVisual";
import styles from "./Hero.module.css";
export default function Hero() {
  return (
    <header className={styles.hero}>
      <div className={`shell ${styles.inner}`}>
        <div className={styles.copy}>
          <p className="eyebrow">Heart failure research / MIMIC-IV</p>
          <h1>
            Heart failure risk
            <br />
            <span>across three patient representations</span>
          </h1>
          <p className={styles.intro}>
            How much does the shape of a patient&apos;s history matter? Eight
            models compare an aggregated record, an admission sequence, and a
            patient-similarity graph. Less than expected: a well-built flat
            record with a tree model stayed on top.
          </p>
          <div className={styles.actions}>
            <a href="/lab" className="btn btn--primary">
              Open the model lab <span aria-hidden="true">↗</span>
            </a>
            <a href="#results" className="btn btn--ghost">
              View findings <span aria-hidden="true">↓</span>
            </a>
          </div>
          <p className={styles.byline}>
            Research by Abinash Prasana Selvanathan
          </p>
        </div>
        <div className={styles.visual}>
          <HeartVisual />
          <div className={styles.readouts}>
            <div>
              <p>
                12-month leader <span>XGBoost</span>
              </p>
              <strong>0.9545</strong>
            </div>
            <div>
              <p>
                18-month leader <span>Random Forest</span>
              </p>
              <strong>0.9525</strong>
            </div>
            <span className={styles.metricLabel}>
              Test-set AUROC / Tables 4.6 and 4.7
            </span>
          </div>
        </div>
        <div className={styles.facts}>
          <span>
            <b>8</b> core models
          </span>
          <span>
            <b>195</b> aggregated features
          </span>
          <span>
            <b>12 &amp; 18</b> month windows
          </span>
          <span>
            <b>9,371 &amp; 11,496</b> patients
          </span>
        </div>
      </div>
    </header>
  );
}
