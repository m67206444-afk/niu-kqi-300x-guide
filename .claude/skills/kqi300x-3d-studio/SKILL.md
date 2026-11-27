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
| `js/scooter-parts/partN-*.js` | The model, rebuilt part by part (1 deck+rear ✅, 2 wheels, 3 front suspension, 4 neck+stem+fold, 5 cockpit+halo). Each part gets owner approval before the next one starts |
| `js/ble-niu.js` | Web Bluetooth live mode + GATT diagnostics (see §7) |
| `models/manifest.json` + `models/*.glb` | Optional real model; `"glb": null` = procedural model |

Three.js is **r147**, loaded as an ES module through the import map in `index.html`
(`three`, `three/addons/`). Do not bump the version casually: the procedural code
uses r147 APIs (`outputEncoding`, `sRGBEncoding`, physically-incorrect light units).

## 1. Geometry — built from the owner's photos of their KQi 300X (metres, 1 unit = 1 m)

The model in `js/scooter-3d.js` (section "NIU KQi 300X — built from the owner's photos") was rebuilt from
scratch from 11 photos of the owner's scooter (side, front, rear, rear ¾, fork, cockpit, grips, display).
Those photos are the source of truth; when in doubt, match them, not memory of other scooters.

Origin: ground under the deck centre. +X = front, +Y = up, Z = width (−Z = rider's left).
Overall: length 1.17 · bar height ≈ 1.21 · wheels Ø 0.267 (R = 0.1335) · bar width ≈ 0.55 · deck top ≈ 0.16.
Axles: front **x = +0.45**, rear **x = −0.43**. Both tyres touch y = 0 exactly.

| Part | What the photos show → how it is built |
|---|---|
| Body | **One piece**: flat deck + **wide swan neck** (deck sweeps up in a long curve into the head tube, full deck width) + **raised tail** over the rear wheel. One side-profile `Shape` extruded 0.16 wide; caps (sides) = titanium-grey `panel`, outline (top/front/underside) = black `shell` |
| Deck top | Black grip pad with chevron ribs + "MAKE LIFE ELECTRIC"; battery belly below |
| Tail (rear) | Steep curved ramp up from the deck, black top with **red V chevron**, **black fold-latch hook**, white `niu`; **wide rounded red reflector / brake light** on the upper rear edge; vertical drop behind the tyre + black mud flap. It is a smooth continuation of the deck — **never a separate box/block** |
| Rear axle | Black arms from the deck underside to the hub motor; **bulky black axle caps with orange side reflectors** |
| Wheels | Fat smooth tyres (tread only via roughness/bump maps — never teeth), **black rim with red lip stripe**, 5 split silver spokes, drilled discs (front left, rear right), **red calipers** |
| Fork | Thick black lower legs → **two chrome stanchions** → one wide triple clamp → **glossy black head tube with the triangle mark**; **grey angular front fender** |
| Stem | Slim glossy black, rake 15° (≈ 75° to the ground), vertical white `niu` on both sides, amber side reflectors near the top; **fold collar + black lever at the base** (pulses red while folding); folds to the tail latch (`FOLD_MAX` 1.68 rad) |
| Cockpit | Wide bar; **dark-grey ribbed matte grips**, right one split (twist throttle, `niu`); **switch pod with a cross-shaped 4-button pad on both sides**; **smoked transparent bar-end indicators** (amber inside); bell right; brake lever left; **red brake cables** |
| Display | **Long, narrow, rounded glossy-black pod along the riding direction**, live canvas screen (speed, mode, 4 blue battery bars), round power button at the rear, black fold-hook loop hanging under the front |
| Halo | Round hollow white ring + dark centre lens on the stem front under the bar, small reflector below; glow = `Sprite` + `AdditiveBlending` + `SpotLight` only when on |

Animated parts keep their names (the mirror copy syncs by name): `wR`, `wF`, `fold`, `twist`, `lev`.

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

## 8. Photos

The owner's photos are not committed (they show their home). If the model needs more detail, ask the owner for
a new photo of that part instead of guessing.
