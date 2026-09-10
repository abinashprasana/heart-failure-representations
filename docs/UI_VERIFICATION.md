# UI refinement verification

Verified locally on 10 September 2026. The delivered static export is `site/out/`. No public deployment was performed.

## Build and research data

- `npm run typecheck`: passed
- `npm run verify:data`: passed
- `npm run build`: passed, exporting `/`, `/lab`, the custom SVG icon, and the error page
- All 48 displayed AUROC, AUPRC, and recall values across eight models and two windows match Tables 4.6 and 4.7 in the final dissertation
- All four top-ten lists were checked against Tables 4.8 and 4.9; charts encode rank only
- Cohort counts, the 195-feature categories, medication-ablation endpoints, and the four HashGNN rows were checked against the final report
- Browser inference matches all 800 saved synthetic predictions, with a largest absolute probability difference of 0.00000502, within the 0.00001 export tolerance
- The six-node schema and the illustrative three-admission `NEXT` chain pass structure checks
- No dissertation PDF, patient-level research data, or original plot image is included in the website's public files

The final dissertation takes precedence over older nearby result CSVs. Data references are recorded in the typed research modules and on the charts.

## Browser checks

Both pages were inspected at 360, 390, 768, 1280, and 1440 CSS pixels. The research page was also checked with expanded result tables, short viewports, and a 640 × 360 CSS viewport for the reflow expected from 200% zoom on a 1280 × 720 display. No horizontal page overflow was found. Native 200% browser zoom could not be applied through the in-app browser, so that specific control remains a manual cross-browser check.

Verified interactions:

- Representation tabs, including Arrow keys, Home/End, visible keyboard focus, and one visible explanation at a time
- Mobile Sections disclosure, keyboard opening, navigation, and automatic closing after choosing a section
- Feature-category selection and before/after leakage states
- All three metric selectors at both observation windows; the accessible table retains all eight core models
- Both medication-ablation windows and interactive top-ten feature comparisons
- Three.js schema and patient journey, rotation, zoom, reset, node-type selection, and switching to the SVG version
- Page scrolling over the WebGL canvas; all other diagrams use ordinary document flow and do not register scroll handlers
- Both lab models, patient drawing, checkbox edits, keyboard slider edits, the visible slider value, and resetting edits
- The original-patient SHAP label and explanation notice after edits
- A model JSON request deliberately returning HTTP 503, followed by successful recovery through Try again

Tests used Chromium browser emulation, not physical touch hardware or every supported browser. Vertical touch scrolling is preserved in code through `touch-action: pan-y`, disabled touch orbit controls, and disabled wheel zoom.

## Fallbacks

Lighthouse was run with a tall inspection viewport so the graph entered the viewport immediately. With WebGL disabled, Three.js failed to create a context and the site displayed the equivalent SVG and its unavailable-3D message. With reduced motion forced, the SVG and reduced-motion message were displayed without console errors. Blocking the Three.js JavaScript chunk also triggered the error boundary and displayed the SVG instead of leaving an empty graph. All three fallback checks retain node roles and connections independently of the renderer.

See [WebGL fallback](verification/webgl-fallback.png), [reduced-motion fallback](verification/reduced-motion.png), and [failed-chunk fallback](verification/chunk-failure.png). These are inspection screenshots of the implemented UI.

## Performance

Final Lighthouse 13.4.1 mobile audits used default simulated mobile throttling, including the default 4× CPU slowdown, against the gzip-enabled local static preview. No CPU calibration override was used for the final scores.

| Route | Performance | Accessibility | Best practices | SEO | CLS | LCP | TBT |
|---|---:|---:|---:|---:|---:|---:|---:|
| `/` | 97 | 100 | 100 | 100 | 0 | 2.5 s | 60 ms |
| `/lab` | 97 | 100 | 100 | 100 | 0 | 2.4 s | 90 ms |

Both final audits contain no warnings or failed asset requests. The full audit completed and wrote its reports; Chrome Launcher's later temporary-profile cleanup encountered a Windows file-lock permission error. This did not interrupt report generation. Summarized results and exact settings are saved in [lighthouse-summary.json](verification/lighthouse-summary.json).

The first audit was slower and included a CPU-capacity warning. Startup work was reduced by simplifying the repeated SVG cells and using ordinary links for the two static routes. These links also avoid a framework prefetch request whose segment path does not match the static export.

Lighthouse scores describe this local test run. Hosting compression, caching, device load, and network conditions can change deployed performance. Automated accessibility checks complement the keyboard and layout checks; they do not replace testing with assistive technology.


