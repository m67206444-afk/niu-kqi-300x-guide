// Live part of the KQi 300X anatomy figure. Inlined after the kit, the lathe helpers and parts.mjs.
// One model drives every moving part and every number on the card.
const DATA = __DATA__;
const SPEC = DATA.spec;
const P = DATA.P;
const KQ = makeKqi({ iso, pathOf, solidSvg, lineSvg, dotsSvg, wireSvg, faceTextSvg, topMatrix, onTop, slabOf, ringOf }, G, P);
const GROUPS = KQ.groups();
const svg = document.querySelector(".kq-stage svg");
const stage = document.querySelector(".kq-stage");
const readout = document.querySelector("[data-readout]");
const status = document.querySelector("[data-status]");
const info = document.querySelector("[data-info]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const el = Object.fromEntries(GROUPS.map((g) => [g.id, svg.querySelector(`[data-part="${g.id}"]`)]));

const MODES = DATA.modes;   // {ped:6, eco:15, sport:32}
const M = 22.1 + 80;        // scooter + an 80 kg rider (the rider weight the range tests used)
const R_M = SPEC.R / 1000;
const st = {
  v: 0, throttle: 0, throttleIn: 0, brake: 0, brakeIn: 0, mode: "sport", soc: 0.86, power: true,
  sus: 0, susV: 0, fold: 0, foldIn: 0, lever: 0, halo: false, cut: false, focus: "",
  front: 0, rear: 0, amps: 0, watts: 0, kick: 0, hint: "",
};
const view = () => ({
  ...st,
  kmh: st.v * 3.6,
  brakeL: st.brake, brakeR: st.brake,
});

/* ---------------- model ---------------- */
const F_MAX = 200;        // N at the wheel: 0–24 km/h in ≈3.8 s with an 80 kg rider (ERideHero: 3.8 s)
const P_PEAK = SPEC.peak; // W
const V_START = 4 / 3.6;  // the motor only engages from 4 km/h (default zero-start setting)
function step(dt) {
  // inputs ease in (the throttle spring and the hand)
  const ease = (x, to, tau) => (still.matches ? to : x + (to - x) * (1 - Math.exp(-dt / tau)));
  st.throttle = ease(st.throttle, st.throttleIn, 0.12);
  st.brake = ease(st.brake, st.brakeIn, 0.08);
  const vmax = MODES[st.mode] / 3.6;
  let drive = 0;
  st.hint = "";
  if (st.power && st.fold < 0.01 && st.throttle > 0.01) {
    if (st.v < V_START) st.hint = "המנוע מתחיל לעבוד מ-4 קמ״ש — דחפו ברגל";
    else drive = st.throttle * Math.min(F_MAX, P_PEAK / Math.max(st.v, 0.5)) * Math.min(1, Math.max(0, (vmax - st.v) / 0.6));
  }
  if (st.brake > 0.01) drive = 0;   // the brake levers cut the motor
  const regen = st.power && st.throttle < 0.02 && st.v > V_START ? 18 : 0;
  const brake = st.brake * 4.2 * M;        // mechanical discs: about 4 m/s² at full squeeze
  const resist = 0.5 * 1.2 * 0.55 * st.v * st.v + 0.012 * M * 9.81;
  const kick = st.kick > 0 ? 180 : 0;      // a push with the foot
  st.kick = Math.max(0, st.kick - dt);
  const force = drive + kick - (st.v > 0 ? resist + regen + brake : 0);
  st.v = Math.max(0, st.v + (force / M) * dt);
  if (st.v < 0.02 && force <= 0) st.v = 0;
  st.watts = drive * st.v;              // motor output, capped at the 1000 W peak
  st.amps = st.watts / 0.85 / 48;       // battery current at 48 V, ~85 % drive efficiency
  st.soc = Math.max(0, st.soc - (st.watts / 0.85 * dt) / 3600 / SPEC.wh);
  const w = st.v / R_M;
  st.front -= w * dt;
  st.rear -= w * dt;
  // fork: spring + hydraulic damper, 45 mm travel (compression in 0..1)
  const kS = (2 * Math.PI * 2.6) ** 2, cD = 2 * 0.45 * Math.sqrt(kS);
  for (let i = 0; i < 4; i++) {
    const h = dt / 4;
    st.susV += (-kS * st.sus - cD * st.susV) * h;
    st.sus += st.susV * h;
    if (st.sus < 0) { st.sus = 0; st.susV = Math.max(0, st.susV); }
    if (st.sus > 1) { st.sus = 1; st.susV = Math.min(0, st.susV) * -0.2; }
  }
  // fold: the lever opens first, then the stem swings back to the rear buckle (and the reverse)
  const want = st.foldIn;
  if (want > st.fold || (want < st.fold && st.fold > 0)) {
    const leverWant = Math.abs(want - st.fold) > 0.01 ? 1 : 0;
    st.lever = ease(st.lever, leverWant, 0.12);
    if (st.lever > 0.9 || still.matches) st.fold = ease(st.fold, want, 0.38);
    if (Math.abs(want - st.fold) < 0.002) st.fold = want;
  } else st.lever = ease(st.lever, 0, 0.12);
  if (Math.abs(st.lever) < 0.002) st.lever = 0;
}

/* ---------------- drawing ---------------- */
const last = {};
const keyOf = (g, s) => g.deps.map((d) => {
  const v = s[d];
  if (typeof v === "number") return d === "kmh" ? Math.round(v) : d === "soc" ? Math.ceil(v * 4) : d === "amps" ? (v > 1 ? 1 : 0) : v.toFixed(3);
  return String(v);
}).join("|");
function draw() {
  const s = view();
  for (const g of GROUPS) {
    if (!el[g.id]) continue;
    const key = keyOf(g, s);
    if (last[g.id] === key) continue;
    last[g.id] = key;
    el[g.id].innerHTML = g.fn(s);
  }
  const kmh = s.kmh.toFixed(1);
  const text = st.fold > 0.98 ? "מקופל · נעול בתפס האחורי" : st.fold > 0.01 ? `מקפל · ${Math.round(st.fold * 100)}%` :
    `${kmh} קמ״ש · ${Math.round(st.watts)}W · ${st.amps.toFixed(1)}A · מתלה ${(st.sus * SPEC.travel).toFixed(0)} מ״מ`;
  if (readout.textContent !== text) readout.textContent = text;
  const say = st.hint || "";
  if (status.textContent !== say) status.textContent = say;
  stage.setAttribute("aria-valuetext", text);
  syncControls();
}

/* ---------------- loop ---------------- */
let frame = 0, prev = 0, visible = true, touring = !still.matches, clock = 0, idle = 0;
const TOUR = [
  [0, () => { st.kick = 1.0; }],
  [0.7, () => { st.throttleIn = 0.85; }],
  [5.2, () => { st.throttleIn = 0; }],
  [6.4, () => { st.brakeIn = 0.7; }],
  [8.6, () => { st.brakeIn = 0; }],
  [9.4, () => { bump(); }],
  [11.4, () => { bump(0.7); }],
  [13.5, () => { st.halo = true; }],
  [15, () => { st.foldIn = 1; }],
  [19.5, () => { st.foldIn = 0; }],
  [23.5, () => { st.halo = false; }],
];
const TOUR_LEN = 25;
let tourAt = 0;
function tour(dt) {
  const before = clock;
  clock += dt;
  for (const [t, fn] of TOUR) if (t >= before && t < clock) fn();
  if (clock >= TOUR_LEN) clock = 0;
}
function settled() {
  return !touring && st.v === 0 && st.sus === 0 && Math.abs(st.susV) < 1e-4 && st.fold === st.foldIn && st.lever === 0 &&
    Math.abs(st.throttle - st.throttleIn) < 1e-3 && Math.abs(st.brake - st.brakeIn) < 1e-3 && st.kick === 0;
}
function tick(now) {
  const dt = prev ? Math.min((now - prev) / 1000, 1 / 30) : 1 / 60;
  prev = now;
  if (touring) tour(dt);
  else if ((idle += dt) > 9 && !still.matches && settled()) { touring = true; clock = 0; }
  step(dt);
  draw();
  frame = visible && !(settled() && !touring) ? requestAnimationFrame(tick) : 0;
}
function run() { if (!frame && visible) { prev = 0; frame = requestAnimationFrame(tick); } }
function user() { touring = false; idle = 0; st.throttleIn = Math.min(st.throttleIn, 1); run(); }
new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);
document.addEventListener("visibilitychange", () => { visible = !document.hidden; if (visible) run(); });

function bump(size = 1) { if (st.fold < 0.01) { st.susV += 9 * size; run(); } }

/* ---------------- controls ---------------- */
const $ = (s) => document.querySelector(s);
const thr = $("#kq-throttle"), brk = $("#kq-brake");
thr.addEventListener("input", () => { user(); st.throttleIn = thr.value / 100; if (st.throttleIn > 0) st.brakeIn = 0; });
brk.addEventListener("input", () => { user(); st.brakeIn = brk.value / 100; if (st.brakeIn > 0) st.throttleIn = 0; });
for (const r of [thr, brk]) r.addEventListener("change", () => { /* springs back like the real grip and lever */ r.value = 0; (r === thr ? (st.throttleIn = 0) : (st.brakeIn = 0)); run(); });
$("#kq-kick").addEventListener("click", () => { user(); if (st.fold < 0.01) st.kick = 1.0; });
$("#kq-bump").addEventListener("click", () => { user(); bump(); });
$("#kq-fold").addEventListener("click", () => {
  user();
  if (st.v > 0.3 && st.foldIn === 0) { status.textContent = "עצרו לגמרי לפני קיפול"; return; }
  st.foldIn = st.foldIn ? 0 : 1; st.throttleIn = 0;
});
$("#kq-halo").addEventListener("click", () => { user(); st.halo = !st.halo; draw(); });
for (const b of document.querySelectorAll("[data-view]")) b.addEventListener("click", () => { user(); st.cut = b.dataset.view === "in"; draw(); });
for (const b of document.querySelectorAll("[data-mode]")) b.addEventListener("click", () => { user(); st.mode = b.dataset.mode; draw(); });
for (const b of document.querySelectorAll("[data-sys]")) b.addEventListener("click", () => { user(); system(b.dataset.sys); });

// hold-to-act keys: ↑ throttle, ↓ / B brake, space bump, F fold, H halo, I inside/outside, K kick
stage.addEventListener("keydown", (e) => {
  const k = e.key;
  let handled = true;
  if (k === "ArrowUp") { st.throttleIn = Math.min(1, st.throttleIn + 0.25); st.brakeIn = 0; }
  else if (k === "ArrowDown" || k === "b" || k === "B") { st.brakeIn = 0.8; st.throttleIn = 0; }
  else if (k === " ") bump();
  else if (k === "f" || k === "F") $("#kq-fold").click();
  else if (k === "h" || k === "H") st.halo = !st.halo;
  else if (k === "i" || k === "I") st.cut = !st.cut;
  else if (k === "k" || k === "K") st.kick = 1.0;
  else handled = false;
  if (handled) { e.preventDefault(); user(); }
});
stage.addEventListener("keyup", (e) => {
  if (e.key === "ArrowUp") st.throttleIn = 0;
  if (e.key === "ArrowDown" || e.key === "b" || e.key === "B") st.brakeIn = 0;
  run();
});

// systems: each lights its part and shows the true numbers for it
const SYS = DATA.systems;
function system(id) {
  const s = SYS[id];
  if (!s) return;
  for (const b of document.querySelectorAll("[data-sys]")) b.setAttribute("aria-pressed", String(b.dataset.sys === id));
  info.innerHTML = `<b>${s.t}</b><span>${s.b}</span>`;
  st.focus = s.focus || "";
  if (s.cut !== undefined) st.cut = s.cut;
  if (id === "fork") { bump(); }
  if (id === "brakes") { st.brakeIn = 0.8; setTimeout(() => { st.brakeIn = 0; run(); }, 1200); }
  if (id === "fold") { st.foldIn = st.foldIn ? 0 : 1; }
  if (id === "halo") { st.halo = true; }
  if (id === "throttle") { if (st.v < V_START) st.kick = 1.0; st.throttleIn = 0.7; setTimeout(() => { st.throttleIn = 0; run(); }, 2600); }
  if (id === "motor") { st.cut = true; if (st.v < V_START) st.kick = 1.0; setTimeout(() => { st.throttleIn = 0.6; run(); }, 500); setTimeout(() => { st.throttleIn = 0; run(); }, 3200); }
  draw(); run();
}

function syncControls() {
  for (const b of document.querySelectorAll("[data-view]")) b.setAttribute("aria-pressed", String((b.dataset.view === "in") === st.cut));
  for (const b of document.querySelectorAll("[data-mode]")) b.setAttribute("aria-pressed", String(b.dataset.mode === st.mode));
  $("#kq-halo").setAttribute("aria-pressed", String(st.halo));
  $("#kq-fold").setAttribute("aria-pressed", String(st.foldIn === 1));
  if (document.activeElement !== thr && !thr.matches(":active")) thr.value = Math.round(st.throttleIn * 100);
  if (document.activeElement !== brk && !brk.matches(":active")) brk.value = Math.round(st.brakeIn * 100);
}

if (still.matches) touring = false;
draw();
run();
