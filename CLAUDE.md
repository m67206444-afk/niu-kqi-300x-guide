# NIU KQi 300X — Live Guide

A static, no-build web app (Hebrew, RTL, mobile-first) about **one scooter only: the NIU KQi 300X**.
It is served as-is by GitHub Pages: `index.html` + ES modules with relative paths.

## Always

- Before touching the 3D scene, the simulator UI or the dashboard, load the project skill
  **`kqi300x-3d-studio`** (`.claude/skills/kqi300x-3d-studio/SKILL.md`) and follow it as a hard standard.
- For charts (`js/charts-d3.js`), use the `dataviz` skill if it is available.
- Never mention or add data for any other scooter model.
- Keep it build-free: no bundler, no npm dependencies in the page. External libraries come from pinned
  CDN versions in `index.html` (Three.js r147 via import map, D3 7.9.0, Rubik font).

## Layout

```
index.html            markup of all 6 views + import map
css/styles.css        all styles (tokens on :root, light/dark)
js/core.js            shared state S, hooks/emit, helpers ($, store, toast, beep), nav
js/data-kqi300x.js    every number and Hebrew text about the scooter
js/scooter-3d.js      Three.js studio, camera, hotspots, GLB loader/calibration
js/scooter-parts/     the KQi 300X model, one module per part (built and approved one at a time)
js/ble-niu.js         Web Bluetooth live mode + GATT diagnostics
js/charts-d3.js       D3 charts and gauges (Care tab)
js/app.js             dashboard, controls, physics, tabs, routing, boot
models/               optional kqi300x.glb (see models/README.md)
anatomy/              isometric anatomy figure (skill `anatomy`): parts.mjs geometry, live.js model,
                      build.mjs → index.html / index-light.html. Rebuild: node anatomy/build.mjs [--light]
```

## Check before declaring done

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```
Open at phone width (390px) and desktop; no console errors, no horizontal scroll, all tabs work.
