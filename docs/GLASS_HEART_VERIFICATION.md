# The Glass Heart: verification

Checked locally on 25 December 2026, on the static export served by `npm start`, in headless Chrome.

## Data

- `npm run typecheck`, `npm run verify:data` and `npm run build` pass.
- 80 core metrics, 64 ablation values, 12 secondary values, four HashGNN rows, seven graph variants and the top-ten rankings match their sources.
- Browser inference matches all 800 saved synthetic predictions. The largest difference is 0.00000678, against a limit of 0.00001.
- The beads in the same-patients scene add up to the published test splits.

## Browser

- Every button on both pages was pressed without a console error.
- No sideways scrolling at 320, 390, 768, 1024, 1440 and 1920 CSS pixels on the home page, or at 320, 390 and 1440 in the lab.
- Real Tab presses: 90 stops on desktop, 84 on a phone width and 19 in the lab. Each shows a focus ring and none hides under the menu.
- The heart, graph, vessels, valve and cylinders held 60 frames a second on the test computer.
- With WebGL off, and with reduced motion on, the page stays readable and usable. The menu's motion switch stills every scene.

## Lighthouse, simulated mobile

| Page | Performance | Accessibility | Best practices | SEO |
|---|---:|---:|---:|---:|
| Home | 87 to 93 across runs | 100 | 100 | 100 |
| Model lab | 100 | 100 | 100 | 100 |

## Known limits

- Not tested on a physical phone, or in Safari or Firefox.
- With text doubled on a phone, the buttons under the three vessels need a sideways swipe.
