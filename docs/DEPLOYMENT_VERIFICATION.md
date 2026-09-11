# Production deployment verification

Deployed on 10 September 2026 to https://heart-failure-representations.vercel.app/.

Vercel project: `dail-llm/heart-failure-representations`, Hobby plan. GitHub source: `abinashprasana/heart-failure-representations`, branch `main`, commit `6225d3857b259dc841d729c5db82a577103b02c7`. Deployment: `dpl_AZxrw43Li5wSou3kXMyJQyiL92xS`.

The import initially selected Python at the repository root. Setting the root directory to `site` correctly selected Next.js. Framework build defaults and the existing static export configuration were retained. No environment variables, paid upgrades, or backend services were added. Vercel reports the production deployment as Ready and identifies pushes to main as the update mechanism.

## Checks against the public deployment

- Anonymous HTTPS requests to `/` and `/lab` return 200.
- All six public JSON files return 200 and match the local verified files byte for byte.
- All 15 unique stylesheet, script, font preload, and icon references extracted from the two HTML pages return 200.
- Representation tabs display their separate explanations.
- The lazy-loaded Three.js schema renders; patient journey, rotation, and reset controls work.
- Both results windows show all eight models, including Random Forest, in the accessible table.
- Both lab windows load models and synthetic patients. Drawing another patient, editing a diagnosis and slider, and resetting edits work. Edited predictions retain the original-patient SHAP notice.
- Mobile Sections navigation opens and closes after selecting Results. The homepage and lab were inspected at a 390px viewport, with no horizontal page overflow detected.
- No browser warning or error was captured during these interactions.

## Production mobile Lighthouse

| Page | Performance | Accessibility | Best practices | SEO | CLS |
|---|---:|---:|---:|---:|---:|
| Home | 88 | 100 | 100 | 100 | 0 |
| Model lab | 91 | 100 | 100 | 100 | 0 |

The homepage remains below the planned 90 performance target in this production run. Its LCP was 2.3 seconds and total blocking time was 340ms. The lab's LCP was 2.8 seconds and total blocking time was 250ms. Both reports have no run warnings or failed requests. See `verification/production-lighthouse-summary.json`.

Both reports were written successfully before Chrome Launcher's temporary-profile cleanup encountered a Windows file-lock permission error. The cleanup error did not prevent report generation.

Earlier local fallback, data accuracy, and broader responsive checks are recorded in `UI_VERIFICATION.md`. Deliberate network failures, WebGL failures, native 200% zoom, and physical touch hardware were not re-tested on production in this deployment pass. These notes and the production audit summary are local delivery artifacts, not part of the deployed commit.
