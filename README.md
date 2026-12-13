# OpenDynasty

An open-source, turn-based civilization game for the browser. The founding idea is that the map should tell the history of the player's choices.

## OD-001 · The River Valley

This first visual prototype compares three towns at the same river mouth. Inspect the bare valley, switch layouts while keeping the camera in place, and compare the illustrated world with a small 3D terrain study. The grid and camera work independently of the paintings. The scenes represent possible futures. Orders, AI, campaign saves and victory conditions come in later increments.

![The river mouth with a commercial waterfront](public/concepts/quay.png)

### Run locally

Use Node.js 26 LTS with npm. Node 24.15 also works for the build and unit tests.

```sh
npm ci
npm run dev
```

Open the loopback address printed by Vite. Choose **Explore the valley**. Select **Before** to see the terrain, then **Merchant Quay**, **Hill Keep** or **Garden Port**. Select **Reedhaven → Compare architecture** to inspect three regional variations of the same commercial harbor. A fresh visit always starts with Merchant Quay.

| Action | Controls |
| --- | --- |
| Compare the opening paintings | Click the thumbnails or use the left and right arrow keys |
| See the entire painting | H or the eye button |
| Pan the map | Drag, touch or arrow keys |
| Zoom | Wheel, pinch, plus or minus. Click the percentage to cycle presets |
| Inspect a site | Click a label or use 1 for Reedhaven, 2 for Highgate, 3 for Alder |
| Inspect a hex | Click it. G toggles the grid and L toggles labels |
| Recenter | 0 or the crosshair |
| Close a selection or return to the gallery | Escape |
| Check performance on your machine | Open the map, select ? and run the four-second pan test |

### Build and self-host

```sh
npm test
npm run build
npm run preview
npm run standalone
```

Serve the contents of `dist/` on a static HTTP server. The app has no runtime service, CDN, account or telemetry dependency. The standalone command also produces `OpenDynasty-Preview.html`. Open that file directly for an offline review. The standalone build includes eight full-resolution PNG studies, so expect a large file.

For the browser suite, install the matching Playwright engines once and run the tests.

```sh
npx playwright install chromium webkit
npm run test:browser
```

The tests use port 5182 on the loopback interface. Check Safari separately on Apple hardware. For performance comparisons, record the browser, pixel ratio, viewport, rendering backend, mean frame rate and 95th percentile frame interval. Keep the tab visible. The test measures browser animation callbacks during a pan. It does not measure isolated GPU execution time.

### What to inspect

1. Can you distinguish the river mouth, the pass and the farming town without labels?
2. Can you identify each building tradition by silhouette while still recognizing the same harbor?
3. Does the grid stay legible when you zoom, pan and select a site?
4. Is there a good reason to accept the production cost of 3D?

The paintings are raster concepts. Some terrain boundaries and structures vary between scenes. They are unsuitable for deriving line of sight, movement, or other rules. Use the independent hex model for game logic. Replace the studies with editable terrain and district layers before implementing dynamic growth.

See the [decision record](docs/decisions.md), [art register](docs/art.md) and [licensing policy](LICENSE.md).
