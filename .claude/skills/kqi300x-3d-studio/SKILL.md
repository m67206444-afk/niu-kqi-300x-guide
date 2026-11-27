---
name: kqi300x-3d-studio
description: Mandatory standard for anything touching the NIU KQi 300X 3D scene, the simulator UI or the dashboard in this repo — geometry/proportions of the KQi 300X only, the dark Three.js studio setup, PBR materials, GLB loading, hotspots and mobile 60FPS rules. Load before editing js/scooter-3d.js, the simulator markup in index.html, or the simulator part of css/styles.css.
---

# KQi 300X 3D Studio — project standard

This repo is a guide for **one scooter only: the NIU KQi 300X**. Never model, name,
or quote data for any other model. Everything below is a hard rule, not a suggestion.
If a change would break a rule, change the plan, not the rule.

## 0. Where things live

| File | Owns |
|---|---|
| `js/scooter-3d.js` | The whole Three.js scene: procedural model, studio, camera, hotspots, GLB loading + calibration |
| `js/core.js` | Shared state `S`, hooks (`state`, `model`, `theme`, `view`, `fold`), helpers, `nav.setCam` |
| `js/data-kqi300x.js` | Every number and every Hebrew string about the scooter (specs, codes, hotspot texts) |
| `css/styles.css` | All styles. Simulator section is marked `/* ===== SIMULATOR ===== */` |
| `js/ble-niu.js` | Web Bluetooth live mode + GATT diagnostics (see §7) |
| `models/manifest.json` + `models/*.glb` | Optional real model; `"glb": null` = procedural model |

Three.js is **r147**, loaded as an ES module through the import map in `index.html`
(`three`, `three/addons/`). Do not bump the version casually: the procedural code
uses r147 APIs (`outputEncoding`, `sRGBEncoding`, physically-incorrect light units).

## 1. Geometry — NIU KQi 300X proportions (metres, scene units = 1 m)

Origin: ground under the deck centre. +X = front, +Y = up, Z = width.

| Part | Spec | Rule |
|---|---|---|
| Wheels | 10.5×2.5″ tubeless → outer radius **R = 0.1335**, tyre width ≈ 0.064 | Axles at **x = ±0.47** (wheelbase ≈ 0.94) |
| Tyre | Lathe profile, round shoulders, fat | **Smooth.** Tread only through a Canvas roughness + very shallow bump map. **Never** cubes/teeth on the tyre |
| Rim | Dark grey, 5 double spokes, thin red pinstripe | Drilled brake **disc** + red **caliper** on each wheel |
| Deck | ≈0.44 × 0.13 grip area, top ≈ 0.17 m off the ground, bevelled, small kick ramp at the tail | Battery belly underneath, side trims |
| Rear end | Slim **swing arms** from deck end to the hub-motor axle, **thin round fender** (arc band), **diagonal metal strut**, **red brake light** at the fender tip | **Forbidden: any box / block / square bump above the rear wheel** |
| Stem | Elliptical section (scale X ≈ 1.28), raked back **≈ 75° to the ground** (RAKE = 15° = 0.2618 rad) | Massive **fold collar + lever + red tab** at the bottom; small, subtle red `niu` logo |
| Front suspension | **Hydraulic dual-tube**: two chrome stanchions sliding into thick lower sleeves, dust seals | Joined by **upper + lower triple clamps**; **thin front fender** between the legs |
| Cockpit | Wide bar (≈ 0.52), right-hand **twist throttle**, brake lever(s), **amber indicators in both bar ends**, recessed tilted **LED display** in the centre, power button | |
| Headlight | Round **hollow Halo** ring (torus) with black shell + glass centre | Glow = `Sprite` + `AdditiveBlending`, plus a `SpotLight` that only lights when the light is on |
| Cables | Brake cables from lever to both calipers | `CatmullRomCurve3` + `TubeGeometry`, curved, black with red ferrules |

Animated parts (must stay named so the mirror copy can sync): `wR`, `wF` (wheel spin),
`fold` (stem fold), `twist` (throttle), `lev` (brake lever).

## 2. Studio scene

- `renderer.toneMapping = ACESFilmicToneMapping`, `outputEncoding = sRGBEncoding`, exposure ≈ 1.05.
- Environment: **procedural softbox HDRI** — a dark sphere + emissive planes (long overhead strip,
  two cool rim boxes, warm fill, thin back kicker) baked with `PMREMGenerator.fromScene`. No external HDR files.
- Lights: weak hemisphere, one shadow-casting key (soft PCF shadows), **two rim lights**, faint fill.
- Background: **dark only**, `#090a0d` → `#15171d` radial (CSS on `.stage-wrap`, canvas is transparent).
- Floor: **unlit** `MeshBasicMaterial` with a graphite radial gradient + radial alpha fade, plus a `ShadowMaterial`
  plane for the key-light shadow. A lit floor catches specular glare from the rim lights at grazing angles and turns
  light grey. **No light-grey floor and no visible horizon line, ever.**
- Colour management: `THREE.ColorManagement.legacyMode = false` must be set before any material is created
  (otherwise r147 treats hex colours as linear and every dark part renders ~2× too light).
- Grounding: soft blob contact shadows under each tyre + the deck, plus a faint mirrored copy for a satin reflection.
- Materials are **separate PBR materials**: satin metal frame, chrome stanchions, brushed alu, matte rubber,
  glossy glass, clearcoat red, emissive halo / tail / amber. Never one uniform plastic.

## 3. GLB model (optional)

- Loader: `GLTFLoader` + `DRACOLoader` (decoder path in `js/scooter-3d.js`).
- Sources, in order: a user file stored in IndexedDB (`kqi-models` / `glb`) → the file named in `models/manifest.json` (`"glb": "kqi300x.glb"`) → procedural. The manifest avoids a 404 console error when no model exists.
- On load: compute the bounding box, scale so the length ≈ 1.175 m, centre on X/Z, put the lowest point on y = 0,
  enable shadows. Calibration (yaw, flip, light intensity) is saved in `localStorage` (`kqi-glb-cal`).
- A GLB never removes features: hotspots switch to bounding-box positions, the dashboard card still works.

## 4. UI rules (Apple / NIU clean)

- Hotspots: **small** (≈11 px) pulsing glass dots, dark glass labels with `backdrop-filter: blur(12px)`,
  44×44 px hit area, hidden when occluded (raycast) or off-screen. A visible toggle hides/shows labels.
  **Never** large solid red circles.
- Camera buttons: one uniform glass style, `aria-pressed` for the active one, eased fly-to (~1.1 s) and
  damped inertia on drag. Presets: full, dash, halo, susp, fold.
- Dashboard card: white crisp digits (tabular numerals), clear mode tag `E-SAVE` / `SPORT` / `CUSTOM` / `WALK`,
  lit/unlit status icons with real contrast, E-codes in red in place of the speed.
- Everything works by touch: short press ×1/×2/×3/×5, long press (1.5 s ring), kick, throttle, brake, indicators.

## 5. Performance (mobile 60 FPS)

- Pixel ratio ≤ 2 on phones; shadow map 1024 on phones, 2048 on desktop.
- Render only while the simulator view is visible and the tab is not hidden.
- Redraw the dashboard canvas texture only when state changes or every 250 ms while on.
- Occlusion raycasts at most every ~160 ms. No per-frame allocations in hot loops beyond small vectors.
- `touch-action: none` on the stage; pinch = zoom, one finger = orbit.

## 6. Before you finish

1. Serve the repo (`python3 -m http.server`) and open it at 390×844 and 1280×800.
2. Console has no errors; no horizontal scroll in RTL; every tab renders.
3. Screenshot the 3D view (full + dash + halo + susp) and check every rule in sections 1–2 by eye.

## 7. Bluetooth live mode (`js/ble-niu.js`)

- **Read + notify only. Never write** to the controller: NIU control commands are proprietary and authenticated.
- Decoded today: battery % (`0x2A19`) and device information (`0x180A`). Everything else is shown raw (HEX + ASCII)
  in the GATT drawer; the "copy GATT report" output (serial number masked) is the input for writing a real parser
  in `handle()`.
- Live state: `S.live = true` → dashboard shows `LIVE`, battery comes from the scooter, simulated drain stops,
  the D3 charge chart follows the real %. On disconnect everything returns to simulation.
- Unsupported browsers (iOS Safari, Firefox, http) get a Hebrew hint (Bluefy on iPhone, Chrome/Edge elsewhere) — never an exception.

## 8. Photo-based rebuild (pending)

The owner asked for the procedural model to be rebuilt 1:1 from photos of their own KQi 300X. Until those photos are
in the repo (`docs/photos/`), do not change the geometry by guesswork. When they arrive: write a short analysis of
the photos first, then rebuild `buildScooter` from scratch, check every joint (no floating parts, both tyres touch
y = 0), and update section 1 with the measured values.
