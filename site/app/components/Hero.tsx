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
            patient-similarity graph.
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
          <svg
            className={styles.connections}
            viewBox="0 0 520 460"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="hero-halo">
                <stop stopColor="#c65162" stopOpacity=".16" />
                <stop offset="1" stopColor="#c65162" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="hero-link">
                <stop stopColor="#ed929c" stopOpacity=".8" />
                <stop offset="1" stopColor="#ed929c" stopOpacity=".12" />
              </linearGradient>
            </defs>
            <ellipse
              cx="270"
              cy="218"
              rx="245"
              ry="220"
              fill="url(#hero-halo)"
            />
            <g fill="none" stroke="url(#hero-link)" strokeWidth="1.25">
              <path d="M86 108C195 108 142 215 257 215S348 85 438 85" />
              <path d="M86 215H257C350 215 337 325 438 325" />
              <path d="M86 324C196 324 159 215 257 215H438" />
              <ellipse
                cx="257"
                cy="215"
                rx="178"
                ry="116"
                strokeOpacity=".15"
              />
              <ellipse cx="257" cy="215" rx="218" ry="156" strokeOpacity=".1" />
            </g>
            {[108, 215, 324].map((y, i) => (
              <g key={y}>
                <rect
                  x="58"
                  y={y - 25}
                  width="54"
                  height="50"
                  rx="8"
                  fill="#17212b"
                  stroke="#c9d7e035"
                />
                {Array.from({ length: 9 }, (_, j) => (
                  <rect
                    key={j}
                    x={70 + (j % 3) * 10}
                    y={y - 12 + Math.floor(j / 3) * 10}
                    width="5"
                    height="5"
                    rx="1"
                    fill={i === 1 ? "#ed929c" : "#a3a8ad"}
                  />
                ))}
              </g>
            ))}
            <circle
              cx="257"
              cy="215"
              r="38"
              fill="#15202a"
              stroke="#ed929c"
              strokeOpacity=".6"
            />
            <circle cx="257" cy="215" r="24" fill="#c6516222" />
            <path
              d="M237 215h11l5-11 8 23 5-12h11"
              stroke="#ed929c"
              strokeWidth="2"
              fill="none"
            />
            {[85, 215, 325].map((y) => (
              <g key={y}>
                <circle cx="438" cy={y} r="8" fill="#17212b" stroke="#ed929c" />
                <circle cx="438" cy={y} r="3" fill="#ed929c" />
              </g>
            ))}
            <g fontFamily="inherit" fontSize="12" fill="#a3a8ad">
              <text x="50" y="385">
                Patient history
              </text>
              <text x="210" y="385">
                Representation
              </text>
              <text x="407" y="385">
                Evidence
              </text>
            </g>
          </svg>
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
