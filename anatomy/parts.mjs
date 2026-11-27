/* NIU KQi 300X — anatomy figure geometry (isometric SVG, kit from .claude/skills/anatomy).
   Pure module: no imports. The build passes the kit (k), lathe helpers (G) and the projection (P);
   the page inlines this same file and rebuilds the moving groups from it.

   Units: millimetres. x = forward, y = rider's left (the near side, toward the viewer), z = up.
   Origin on the ground under the deck centre. Sources (all in the repo or attached by the owner):
   - js/scooter-parts/part1-deck-rear.js: deck/tail side profile, axles x +450 / −430, wheel R 133.5, deck 170 wide.
   - .claude/skills/kqi300x-3d-studio: bar height ≈ 1210, bar width ≈ 550, stem rake 15°, fork, halo, calipers.
   - js/data-kqi300x.js: 10.5×2.5" tyres (267×64), 45 mm fork travel, 17×55 cm deck, folded 117.5×54.2×54.4 cm.
   - KQi 300 user manual: charge port on the left of the neck, fold lever + safety latch, stem hook → rear buckle.
   Internal layout (cell rows, controller, wiring) is illustrative: the official data gives 48 V · 13 Ah only. */

export function makeKqi(k, G, P) {
  const PI = Math.PI;
  const V = G.viewOf(P);
  const L = G.lightOf(P);
  const at = (p) => k.iso(p, P);
  const S = (paths, style) => k.solidSvg(paths, style);
  const Ln = (d, style) => k.lineSvg(d, style);
  const path = (pts, closed) => k.pathOf(pts.map(at), closed);
  const dot = G.dot3, add = G.add3, sub = G.sub3, mul = G.mul3, unit = G.unit3, cross = G.cross3;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];

  /* ---------------- dimensions ---------------- */
  const R = 133.5;                     // tyre radius (267 mm)
  const TW = 32;                       // half tyre width (64 mm)
  const FA = [450, 0, R];              // front axle
  const RA = [-430, 0, R];             // rear axle
  const RAKE = 15 * PI / 180;
  const AX = [-Math.sin(RAKE), 0, Math.cos(RAKE)];   // fork / stem axis, up and back
  const FW = [Math.cos(RAKE), 0, Math.sin(RAKE)];    // forward, square to the axis
  const axisAt = (s) => add(FA, mul(AX, s));
  const LEG_Y = 62;                    // fork leg centre lines
  const TRAVEL = 45;                   // fork travel
  const S_LOWER = 190, S_CROWN = 238, S_HEAD = 268, S_COLLAR = 330, S_HINGE = 350, S_STEM = 370, S_BAR = 1108;
  const BAR = add(axisAt(S_BAR), mul(FW, 6));
  const BAR_HALF = 271;                // 542 mm bar width
  const DECK = { top: 155, bottom: 90, half: 85 };
  const HINGE = add(axisAt(S_HINGE), mul(FW, -31));
  const HOOK_S = 1040;
  const hook0 = add(axisAt(HOOK_S), mul(FW, -21));

  /* ---------------- 2D helpers (profiles in the x–z plane) ---------------- */
  const bez = (p0, p1, p2, p3, n = 10) => Array.from({ length: n }, (_, i) => {
    const t = (i + 1) / n, u = 1 - t;
    return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]];
  });
  const quad = (p0, p1, p2, n = 6) => Array.from({ length: n }, (_, i) => {
    const t = (i + 1) / n, u = 1 - t;
    return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
  });
  // round every corner of a polygon by r (clamped to the shorter neighbour edge)
  function rounded(pts, r, steps = 4) {
    const n = pts.length, out = [];
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
      const da = [a[0] - p[0], a[1] - p[1]], db = [b[0] - p[0], b[1] - p[1]];
      const la = Math.hypot(...da), lb = Math.hypot(...db);
      const rr = Math.min(Array.isArray(r) ? r[i] : r, la * 0.45, lb * 0.45);
      if (rr < 0.2) { out.push(p); continue; }
      const p0 = [p[0] + da[0] / la * rr, p[1] + da[1] / la * rr], p2 = [p[0] + db[0] / lb * rr, p[1] + db[1] / lb * rr];
      out.push(p0, ...quad(p0, p, p2, steps));
    }
    return out;
  }
  const area2 = (pts) => pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
  const ccw = (pts) => (area2(pts) < 0 ? [...pts].reverse() : pts);

  /* ---------------- solids ---------------- */
  // A prism of any (also concave) outline in the frame's u–v plane, extruded along F.a from s0 to s1.
  // Same rules as the kit's extrude: the visible cap is the "top", side faces bucketed by light.
  function prism(ring, F, s0, s1, { bevel = 0 } = {}) {
    ring = ccw(ring);
    const n = ring.length;
    const w = (s, [x, y]) => add(add(F.o, mul(F.a, s)), add(mul(F.u, x), mul(F.v, y)));
    const front = dot(F.a, V) > 0;
    const sT = front ? s1 : s0, sB = front ? s0 : s1;
    const top = ring.map((p) => at(w(sT, p))), bot = ring.map((p) => at(w(sB, p)));
    const normals = ring.map(([x0, y0], j) => { const [x1, y1] = ring[(j + 1) % n]; return unit(add(mul(F.u, y1 - y0), mul(F.v, -(x1 - x0)))); });
    // u×v may point against a: then the outward normal flips
    const flip = dot(cross(F.u, F.v), F.a) < 0 ? -1 : 1;
    const nrm = normals.map((v) => mul(v, flip));
    const facing = nrm.map((v) => dot(v, V) > 1e-6);
    const runs = (want) => {
      const out = []; const start = facing.findIndex((f, i) => f !== facing[(i + n - 1) % n]);
      if (start < 0) return facing[0] === want ? [Array.from({ length: n + 1 }, (_, i) => i % n)] : [];
      let run = null;
      for (let st = 0; st < n; st++) { const i = (start + st) % n; if (facing[i] === want) { if (!run) run = [i]; run.push((i + 1) % n); } else if (run) { out.push(run); run = null; } }
      if (run) out.push(run);
      return out;
    };
    const pth = (pts, c) => k.pathOf(pts, c);
    const sarea = (pts) => pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
    const orient = (pts) => (sarea(pts) < 0 ? [...pts].reverse() : pts);
    const outline = [], crease = [];
    for (const r of runs(false)) outline.push(pth(r.map((i) => top[i])));
    for (const r of runs(true)) { crease.push(pth(r.map((i) => top[i]))); outline.push(pth(r.map((i) => bot[i]))); }
    for (let i = 0; i < n; i++) if (facing[(i + n - 1) % n] !== facing[i]) outline.push(pth([top[i], bot[i]]));
    const fill = [pth(orient(top), true), pth(orient(bot), true)];
    const buckets = [[], [], [], [], []];
    for (let i = 0; i < n; i++) {
      if (!facing[i]) continue;
      const q = orient([top[i], top[(i + 1) % n], bot[(i + 1) % n], bot[i]]);
      fill.push(pth(q, true));
      buckets[G.bandOf(dot(nrm[i], L))].push(pth(q, true));
    }
    const capN = front ? F.a : mul(F.a, -1);
    const capBand = G.bandOf(dot(capN, L));
    const capPath = pth(orient(top), true);
    let bev;
    if (bevel > 0) {
      const inset = ring.map(([x, y], i) => {
        const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n];
        const e1 = [x - a[0], y - a[1]], e2 = [b[0] - x, b[1] - y];
        const l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
        const n1 = [-e1[1] / l1, e1[0] / l1], n2 = [-e2[1] / l2, e2[0] / l2];   // inward normals of a ccw ring
        const m = [n1[0] + n2[0], n1[1] + n2[1]], ml = Math.hypot(...m) || 1;
        return at(w(sT, [x + m[0] / ml * bevel, y + m[1] / ml * bevel]));
      });
      bev = runs(true).map((r) => pth([top[r[0]], ...r.slice(1, -1).map((i) => inset[i]), top[r[r.length - 1]]])).join("");
    }
    const out = { fill: fill.join(""), outline: outline.join(""), crease: crease.join(""), top: "", shades: [0, 1, 2, 3].map((b) => buckets[b].join("")), bevel: bev };
    if (capBand >= 4) out.top = capPath; else out.shades[capBand] += capPath;
    return out;
  }
  // frame helpers
  const side = (o = [0, 0, 0]) => ({ o, a: Y, u: X, v: Z });                  // profile in x–z, extruded along y
  const frameXY = (o, ax, u, v) => ({ o, a: ax, u, v });
  const disc = (c, axis, s0, s1, r, opt) => G.disc(s0, s1, r, G.frameAlong(c, unit(axis)), P, opt);
  const band = (c, axis, s0, s1, ri, ro, opt) => G.ringBand(s0, s1, ri, ro, G.frameAlong(c, unit(axis)), P, opt);
  const box = (c, ax, u, v, hu, hv, s0, s1, r = 0, opt) => prism(rounded([[-hu, -hv], [hu, -hv], [hu, hv], [-hu, hv]], r), frameXY(c, ax, u, v), s0, s1, opt);
  // a rod between two points
  const rod = (p0, p1, r, opt) => { const d = sub(p1, p0); return G.disc(0, G.len3(d), r, G.frameAlong(p0, unit(d)), P, opt); };
  const ringLine = (c, axis, s, r, steps) => G.circleOf(G.frameAlong(c, unit(axis)), s, r, P, steps);
  const arcLine = (c, axis, s, r, opt) => G.arcOf(G.frameAlong(c, unit(axis)), s, r, P, opt);
  const faint = (d) => Ln(d, { tone: "faint" });
  const cls = (name, svg) => `<g class="${name}">${svg}</g>`;

  /* ---------------- transforms (fold) ---------------- */
  const rotXZ = (v, a) => [v[0] * Math.cos(a) - v[2] * Math.sin(a), v[1], v[0] * Math.sin(a) + v[2] * Math.cos(a)];
  const foldOf = (phi) => ({ p: (q) => add(HINGE, rotXZ(sub(q, HINGE), phi)), d: (v) => rotXZ(v, phi) });
  const ID = { p: (q) => q, d: (v) => v };

  /* ---------------- deck + neck + tail: one side profile ---------------- */
  const tail = [[-190, 155], ...bez([-190, 155], [-262, 155], [-285, 300], [-345, 305], 12), [-565, 303], ...quad([-565, 303], [-588, 304], [-588, 286], 5), [-588, 278], [-400, 281], ...quad([-400, 281], [-330, 280], [-315, 250], 6), ...bez([-315, 250], [-295, 205], [-280, 90], [-235, 90], 10)];
  const neckFront = [[290, 90], ...bez([290, 90], [306, 96], [302, 150], [304, 210], 6), ...bez([304, 210], [306, 290], [330, 340], [352, 392], 8)];
  const headRearAt = (z) => { const s = (z - R) / AX[2]; return add(axisAt(s), mul(FW, -27))[0]; };
  const neckTop = [[headRearAt(420) + 2, 420], [headRearAt(450) - 4, 450]];
  const neckBack = [[306, 456], ...bez([306, 456], [236, 430], [176, 320], [150, 225], 10), ...bez([150, 225], [130, 170], [100, 155], [40, 155], 8)];
  // walk: underside front → neck front → neck top → neck back → deck top → tail → underside
  const DECK_RING = [[-235, 90], ...neckFront, ...neckTop, ...neckBack, ...tail.slice(0, -1)];
  const deckOuter = rounded(DECK_RING.map((p) => p), 0);
  const DECK_OUT = ccw(deckOuter);

  function deckBody(cut) {
    const parts = [];
    if (!cut) {
      parts.push(S(prism(DECK_OUT, side(), -DECK.half, DECK.half), { tone: "mid", crease: "lo" }));
      // two-tone: the near side panel is titanium grey, inset 6 from the black top/underside shell
      parts.push(cls("kq-panel", S(prism(insetRing(DECK_OUT, 6), side(), DECK.half, DECK.half + 1.2), { tone: "lo", crease: "none" })));
      // brushed-alu rail along the lower edge of the panel
      parts.push(S(box([0, DECK.half + 1.5, 97], Y, X, Z, 205, 3, -1.5, 1.5, 2), { tone: "mid", crease: "none" }));
      parts.push(k.dotsSvg([-190, 0, 190].map((x) => at([x, DECK.half + 3, 97])), { size: 0.5 }));
      // charge port cap on the left of the neck (manual p. 6 / 14)
      parts.push(cls("kq-rubber", S(disc([262, DECK.half + 1.2, 318], Y, 0, 5, 17), { tone: "lo" })) + faint(ringLine([262, DECK.half + 1.2, 318], Y, 5, 11)));
      // panel screws
      parts.push(k.dotsSvg([[200, 118], [-150, 118], [-400, 270], [250, 380], [-520, 290]].map(([x, z]) => at([x, DECK.half + 1.2, z])), { size: 0.55 }));
    }
    return parts.join("");
  }
  function insetRing(ring, d) {
    // offset a ccw polygon inward by d (miter, fine for gentle outlines)
    const n = ring.length;
    return ring.map(([x, y], i) => {
      const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n];
      const e1 = [x - a[0], y - a[1]], e2 = [b[0] - x, b[1] - y];
      const l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
      const n1 = [-e1[1] / l1, e1[0] / l1], n2 = [-e2[1] / l2, e2[0] / l2];
      const m = [n1[0] + n2[0], n1[1] + n2[1]], ml = Math.hypot(...m) || 1;
      const cosHalf = Math.max(0.35, (m[0] * n1[0] + m[1] * n1[1]) / ml);
      return [x + m[0] / ml * d / cosHalf, y + m[1] / ml * d / cosHalf];
    });
  }

  // grip pad on the deck top: black rubber with chevron ribs
  function gripPad() {
    const z = DECK.top;
    const pad = { x: -180, y: -70, w: 390, d: 140, r: 14 };
    let s = cls("kq-rubber", S(k.slabOf(pad, z, 2.5, P, 6, 0.8), { tone: "lo", crease: "faint" }));
    // chevrons: closed slots pointing forward, a row along the deck
    const slots = [];
    for (let x = -150; x <= 170; x += 26) {
      for (const sgn of [-1, 1]) {
        const a = [x, sgn * 12], b = [x - 22, sgn * 56];
        const nx = (b[1] - a[1]), ny = -(b[0] - a[0]), l = Math.hypot(nx, ny);
        const o = [nx / l * 2.2, ny / l * 2.2];
        slots.push(k.onTop([[a[0] + o[0], a[1] + o[1]], [b[0] + o[0], b[1] + o[1]], [b[0] - o[0], b[1] - o[1]], [a[0] - o[0], a[1] - o[1]]], z + 2.5, P, true));
      }
    }
    s += Ln(slots.join(""), { tone: "faint" });
    s += k.faceTextSvg(k.topMatrix([-60, 0], z + 2.5, P, "x"), "MAKE LIFE ELECTRIC", { size: 9, tone: "faint", anchor: "middle" });
    return s;
  }

  // tail top: red V chevron, fold-latch buckle, reflector/brake light
  const LATCH = solveLatch();
  function solveLatch() {
    // the stem hook swings on a circle round the hinge; the buckle sits where that circle meets the tail top
    const r = G.len3(sub(hook0, HINGE));
    const zTop = 318;
    const dz = zTop - HINGE[2];
    const x = HINGE[0] - Math.sqrt(Math.max(0, r * r - dz * dz));
    const p = [x, 0, zTop];
    const a0 = Math.atan2(hook0[2] - HINGE[2], hook0[0] - HINGE[0]);
    const a1 = Math.atan2(p[2] - HINGE[2], p[0] - HINGE[0]);
    let phi = a1 - a0;
    while (phi > PI) phi -= 2 * PI;
    while (phi < -PI) phi += 2 * PI;
    return { p, phi };
  }
  function tailTop(brake) {
    let s = "";
    // buckle (fender buckle the hook locks into)
    const bx = LATCH.p[0];
    s += S(box([bx, 0, 304], Z, X, Y, 14, 30, 0, 9, 4), { tone: "mid" });
    s += S(box([bx - 4, 0, 313], Z, X, Y, 4, 22, 0, 5, 2), { tone: "hi", crease: "lo" });
    // red V chevron on the slope
    const chev = [[-372, -58], [-404, 0], [-372, 58]];
    s += Ln(k.onTop(chev, 304.6, P), { tone: "red", free: true });   // a printed decal
    s += k.faceTextSvg(k.topMatrix([-470, 0], 303.5, P, "x"), "niu", { size: 16, tone: "lo", anchor: "middle" });
    // reflector / brake light on the upper rear edge
    const lamp = cls(brake > 0.05 ? "kq-lamp kq-on" : "kq-lamp", S(box([-590, 0, 292], X, Y, Z, 62, 7, -3, 4, 6), { tone: "lo", crease: "none" }));
    s += lamp;
    return s;
  }

  /* ---------------- wheels ---------------- */
  const TYRE = [[-28, 96], [-31, 106, 1], [-30.5, 116, 1], [-27, 124, 1], [-20, 129.6, 1], [-10, 132.8, 1], [0, 133.5, 1], [10, 132.8, 1], [20, 129.6, 1], [27, 124, 1], [30.5, 116, 1], [31, 106, 1], [28, 96]];
  const wheelFrame = (c) => G.frameOf(c, Y, X, Z);   // angle 0 = forward, π/2 = up
  function tyre(c) {
    const F = wheelFrame(c);
    let s = cls("kq-rubber", S(G.solidOf(TYRE, F, P), { tone: "lo", crease: "none", inner: faint(G.arcOf(F, 0, 133.5, P)) }));
    // sidewall bead and tread edge on the visible face
    s += faint(G.circleOf(F, 28.2, 99, P));
    return s;
  }
  // rim face: black rim with red lip, five split silver spokes, hub
  function rimFace(c, spin, rear, cut) {
    const F = wheelFrame(c);
    const f = 28.5;
    let s = S(G.ringBand(f - 1, f + 1, 82, 97, F, P), { tone: "mid", crease: "none" });
    s += Ln(G.circleOf(F, f + 1, 95, P), { tone: "red" });
    if (rear && cut) return s + motorCut(c, spin);
    s += S(G.disc(f - 2, f + 2.5, rear ? 74 : 24, F, P), { tone: "mid", crease: "lo" });
    if (!rear) {
      // five spokes from the hub, each splitting in two toward the rim (silver)
      const F2 = { o: [0, 0, 0], a: F.a, u: X, v: Z };
      const flat = (p) => [p[0], p[2]];
      let spokes = "";
      for (let i = 0; i < 5; i++) {
        const a = spin + i * 2 * PI / 5;
        const hub = G.pointOf(F, f + 2, 22, a), mid = G.pointOf(F, f + 2, 50, a);
        const t = unit(sub(mid, hub)), n = cross(F.a, t);
        spokes += S(prism([hub, mid].flatMap((p, j) => [add(p, mul(n, 4.2 - j * 0.8))]).concat([add(mid, mul(n, -3.4)), add(hub, mul(n, -4.2))]).map(flat), F2, f - 1, f + 2.6), { tone: "mid", crease: "lo" });
        for (const off of [-0.075, 0.075]) {
          const r0 = G.pointOf(F, f + 2, 48, a + off * 0.3), r1 = G.pointOf(F, f + 2, 83, a + off);
          const t2 = unit(sub(r1, r0)), n2 = cross(F.a, t2);
          spokes += S(prism([add(r0, mul(n2, 2.2)), add(r1, mul(n2, 2.6)), add(r1, mul(n2, -2.6)), add(r0, mul(n2, -2.2))].map(flat), F2, f - 1, f + 2.4), { tone: "mid", crease: "lo" });
        }
      }
      s += cls("kq-chrome", spokes);
    } else {
      // the hub motor shell is the rear wheel's centre: cover ring + cover bolts
      s += Ln(G.circleOf(F, f + 2.5, 60, P), { tone: "faint" });
      s += k.dotsSvg(G.dotsOf(F, f + 2.5, 66, 10, P, { phase: spin, all: true }), { size: 0.55, tone: "mid" });
    }
    s += S(G.disc(f + 2, f + 7, 16, F, P), { tone: "mid" });
    s += k.dotsSvg(G.dotsOf(F, f + 7, 10, 5, P, { phase: spin, all: true }), { size: 0.5 });
    // valve stem
    const va = spin + PI / 5;
    s += S(rod(G.pointOf(F, f, 84, va), G.pointOf(F, f + 7, 84, va), 2.2), { tone: "mid", crease: "none" });
    return s;
  }
  // hub motor with its cover off: stator teeth (fixed) inside the magnet ring (turning with the wheel)
  function motorCut(c, spin) {
    const F = wheelFrame(c);
    const f = 26;
    let s = cls("kq-cavity", S(G.disc(f - 30, f, 80, F, P), { tone: "lo", crease: "none" }));
    // magnet ring on the rotor (turns with the wheel): 30 magnets
    s += cls("kq-steel", S(G.ringBand(f - 2, f + 1.5, 68, 79, F, P), { tone: "mid", crease: "none" }));
    const mags = [];
    for (let i = 0; i < 30; i++) {
      const a = spin + i * 2 * PI / 30;
      mags.push(k.pathOf([at(G.pointOf(F, f + 1.5, 68.5, a)), at(G.pointOf(F, f + 1.5, 78.5, a))]));
    }
    s += Ln(mags.join(""), { tone: "lo" });
    // stator: laminated core with 27 teeth and copper windings (fixed to the axle)
    s += cls("kq-copper", S(G.disc(f - 1, f + 3, 64, F, P), { tone: "mid", crease: "none" }));
    const teeth = [];
    for (let i = 0; i < 27; i++) {
      const a = i * 2 * PI / 27;
      teeth.push(k.pathOf([at(G.pointOf(F, f + 3, 40, a)), at(G.pointOf(F, f + 3, 64, a))]));
    }
    s += Ln(teeth.join(""), { tone: "lo" });
    s += S(G.disc(f + 2, f + 5, 38, F, P), { tone: "mid" });
    s += faint(G.circleOf(F, f + 5, 30, P));
    s += S(G.disc(f + 4, f + 12, 12, F, P), { tone: "hi", crease: "lo" });
    s += k.dotsSvg(G.dotsOf(F, f + 5, 34, 6, P, { all: true }), { size: 0.5 });
    return s;
  }
  // drilled disc rotor (Ø 120) on the left of each wheel
  function rotor(c, spin, lit) {
    const F = wheelFrame(c);
    const s0 = 38;
    let s = S(G.ringBand(s0, s0 + 2, 44, 60, F, P), { tone: "hi", crease: "lo", lit });
    const holes = [];
    for (let i = 0; i < 18; i++) {
      const a = spin + i * 2 * PI / 18;
      holes.push(at(G.pointOf(F, s0 + 2, 52 + (i % 2) * 3.5, a)));
    }
    s += k.dotsSvg(holes, { size: 0.9, tone: "lo" });
    // spider: five arms from the hub flange to the ring
    const arms = [];
    for (let i = 0; i < 5; i++) {
      const a = spin + i * 2 * PI / 5 + 0.3;
      arms.push(k.pathOf([at(G.pointOf(F, s0 + 2, 18, a)), at(G.pointOf(F, s0 + 2, 44, a + 0.25))]));
    }
    s += S(G.disc(s0, s0 + 2, 22, F, P), { tone: "mid" });
    s += Ln(arms.join(""), { tone: "mid" });
    s += k.dotsSvg(G.dotsOf(F, s0 + 2, 15, 6, P, { phase: spin, all: true }), { size: 0.5 });
    return s;
  }
  // mechanical caliper over the rotor rim at angle a (red), arm + cable stop
  function caliper(c, a, squeeze) {
    const F = wheelFrame(c);
    const p = G.pointOf(F, 39, 57, a);
    const t = G.tangentOf(F, a), r = G.radialOf(F, a);
    let s = cls("kq-red", S(prism(rounded([[-20, -9], [20, -9], [20, 9], [-20, 9]], 4), { o: p, a: Y, u: t, v: r }, -9, 13), { tone: "hi", crease: "lo" }));
    s += k.dotsSvg([at(add(add(p, mul(t, -13)), [0, 13, 0])), at(add(add(p, mul(t, 13)), [0, 13, 0]))], { size: 0.6 });
    // actuating arm: swings when the lever pulls the cable
    const ang = -0.15 - squeeze * 0.5;
    const pivot = add(p, add(mul(t, 6), [0, 13, 0]));
    const dir = add(mul(r, Math.cos(ang)), mul(t, Math.sin(ang)));
    s += S(rod(pivot, add(pivot, mul(dir, 26)), 3), { tone: "hi", crease: "none", lit: squeeze > 0.05 });
    s += S(disc(pivot, Y, 0, 3, 5), { tone: "mid" });
    return { svg: s, stop: add(add(p, mul(t, -16)), [0, 13, 0]), arm: add(pivot, mul(dir, 26)) };
  }

  /* ---------------- rear end ---------------- */
  function rearFar() {
    let s = "";
    s += S(armSolid(-1), { tone: "mid" });
    s += S(disc(add(RA, [0, -LEG_Y - 2, 0]), Y, -12, 0, 20), { tone: "mid" });
    return s;
  }
  function armSolid(sgn) {
    const y0 = sgn * 46, y1 = sgn * 58;
    const ring = rounded([[-455, 118], [-410, 112], [-245, 92], [-240, 112], [-400, 150], [-455, 150]], 8);
    return prism(ring, side(), Math.min(y0, y1), Math.max(y0, y1));
  }
  function rearFender() {
    // thin black fender hanging behind the tyre + mud flap
    const ring = rounded([[-588, 278], [-604, 270], [-604, 140], [-596, 128], [-584, 128], [-584, 270]], [2, 6, 3, 2, 2, 2]);
    let s = cls("kq-shell", S(prism(ring, side(), -40, 40), { tone: "mid" }));
    s += cls("kq-rubber", S(prism([[-602, 128], [-588, 128], [-588, 92], [-602, 92]], side(), -36, 36), { tone: "lo" }));
    return s;
  }
  function rearNear(spin, brake, cut) {
    let s = rotor(RA, spin, brake > 0.05);
    const cal = caliper(RA, PI * 0.86, brake);
    s += S(armSolid(1), { tone: "mid", crease: "lo" });
    s += cal.svg;
    // axle cap + orange side reflector
    const capC = add(RA, [0, LEG_Y - 4, 0]);
    s += cls("kq-shell", S(disc(capC, Y, 0, 14, 21), { tone: "mid", crease: "lo" }));
    s += cls("kq-amber", S(disc(capC, Y, 14, 16, 11), { tone: "hi", crease: "none" }));
    // phase + hall cable from the axle into the deck (inside the arm in reality: drawn as its exit)
    s += k.wireSvg(at(add(capC, [12, 6, 10])), at([-262, 60, 103]), { via: [at([-330, 63, 120])], tone: cut ? "lit" : "lo", size: 1 });
    return { svg: s, cable: cal.stop };
  }

  /* ---------------- front end ---------------- */
  // lower legs (+ wheel, fender, caliper) move with the fork compression c
  function forkLower(sgn, c) {
    const sh = mul(AX, c);
    const base = add(add(FA, sh), [0, sgn * LEG_Y, 0]);
    let s = cls("kq-shell", S(G.solidOf([[-24, 0, 0], [-24, 17], [-14, 19, 1], [S_LOWER - 8, 19], [S_LOWER - 4, 17.5], [S_LOWER, 17.5]], G.frameAlong(base, AX), P), { tone: "mid", crease: "lo", inner: faint(G.arcOf(G.frameAlong(base, AX), S_LOWER - 8, 19, P)) }));
    // axle boss + nut
    s += S(disc(base, Y, sgn > 0 ? 0 : -10, sgn > 0 ? 10 : 0, 13), { tone: "mid" });
    if (sgn > 0) s += k.dotsSvg([at(add(base, [0, 10, 0]))], { size: 0.8, tone: "hi" });
    return s;
  }
  function forkLowerCut(c) {
    // near leg in half section: the lower leg's far half, its oil, the stanchion and the damper inside
    const sh = mul(AX, c);
    const base = add(add(FA, sh), [0, LEG_Y, 0]);
    const F = G.frameOf(base, AX, FW, Y);
    let s = "";
    // far half shell (seen from inside) as a dark cavity strip, walls 3 mm
    const ring = [[-19, -10], [19, -10], [19, S_LOWER], [-19, S_LOWER]];
    s += cls("kq-cavity", S(prism(ring, { o: base, a: Y, u: FW, v: AX }, -19, 0), { tone: "lo", crease: "none" }));
    // oil: below the oil level, tinted (moves with the leg)
    s += cls("kq-oil", S(prism([[-16, 20], [16, 20], [16, 120], [-16, 120]], { o: base, a: Y, u: FW, v: AX }, -16, 0.4), { tone: "lo", crease: "none" }));
    // damper rod + piston (fixed in the lower leg)
    s += S(rod(add(base, mul(AX, 6)), add(base, mul(AX, 150)), 4), { tone: "hi", crease: "none" });
    s += S(disc(add(base, mul(AX, 150)), AX, -4, 4, 12), { tone: "hi", crease: "lo" });
    // section walls
    s += S(prism([[-19, -10], [-16, -10], [-16, S_LOWER], [-19, S_LOWER]], { o: base, a: Y, u: FW, v: AX }, -2, 1), { tone: "mid", crease: "none" });
    s += S(prism([[16, -10], [19, -10], [19, S_LOWER], [16, S_LOWER]], { o: base, a: Y, u: FW, v: AX }, -2, 1), { tone: "mid", crease: "none" });
    s += S(disc(base, Y, 0, 10, 13), { tone: "mid" });
    return s;
  }
  function stanchion(sgn, c, lit) {
    const from = S_LOWER - c - (sgn > 0 ? 0 : 0);
    const o = add(FA, [0, sgn * LEG_Y, 0]);
    const F = G.frameAlong(o, AX);
    let s = cls("kq-chrome", S(G.disc(from, S_CROWN, 14, F, P), { tone: "hi", crease: "none", lit }));
    // dust seal ring on top of the lower leg
    s += S(G.ringBand(from - 1, from + 4, 13.8, 18, F, P), { tone: "mid", crease: "none" });
    return s;
  }
  function stanchionCut(c, lit) {
    // inside the section: stanchion runs down into the oil; the spring sits above the damper
    const o = add(FA, [0, LEG_Y, 0]);
    const F = G.frameAlong(o, AX);
    const from = S_LOWER - c;
    let s = cls("kq-chrome", S(G.disc(from - 70, S_CROWN, 14, F, P), { tone: "hi", crease: "none", lit }));
    // coil spring inside the stanchion, compressed by c (drawn on the cut face)
    const top = S_CROWN - 6, bot = from - 60;
    const turns = 9, pts = [];
    for (let i = 0; i <= turns * 16; i++) {
      const t = i / (turns * 16);
      const a = t * turns * 2 * PI;
      pts.push(G.pointOf(F, lerp(bot, top, t), 10, a));
    }
    // only the half toward the viewer (y > leg centre) shows through the cut
    const runs = []; let run = [];
    for (const p of pts) { if (p[1] >= LEG_Y - 0.5) run.push(at(p)); else if (run.length) { runs.push(run); run = []; } }
    if (run.length) runs.push(run);
    s += Ln(runs.filter((r) => r.length > 1).map((r) => k.pathOf(r)).join(""), { tone: lit ? "lit" : "hi" });
    s += S(G.ringBand(from - 1, from + 4, 13.8, 18, F, P), { tone: "mid", crease: "none" });
    return s;
  }
  function crown() {
    const c = axisAt(S_CROWN);
    let s = S(box(c, AX, FW, Y, 34, LEG_Y + 22, 0, S_HEAD - S_CROWN, 16, { bevel: 2 }), { tone: "mid", crease: "lo" });
    // pinch bolts on the crown face
    s += k.dotsSvg([-LEG_Y, LEG_Y].flatMap((y) => [at(add(add(c, mul(AX, 10)), [0, y, 0])), at(add(add(c, mul(AX, 24)), [0, y, 0]))]).map((p, i) => p), { size: 0.55 });
    return s;
  }
  function headTube() {
    const F = G.frameAlong(axisAt(0), AX);
    let s = cls("kq-gloss", S(G.disc(S_HEAD, S_COLLAR, 27, F, P), { tone: "hi", crease: "none", inner: faint(G.arcOf(F, S_HEAD + 6, 27, P)) }));
    // triangle mark (engraved) on the head tube front
    const m = (sx, sv) => at(add(axisAt(sx), add(mul(FW, 27.2), [0, sv, 0])));
    s += Ln(k.pathOf([m(S_HEAD + 52, -10), m(S_HEAD + 52, 10), m(S_HEAD + 30, 0)], true), { tone: "lo" });
    return s;
  }
  function frontFender(c) {
    const sh = mul(AX, c);
    const F = wheelFrame(add(FA, sh));
    // grey angular fender: a shell over the tyre top, front half longer
    const pts = [];
    for (let i = 0; i <= 14; i++) { const a = lerp(0.18, 2.05, i / 14); pts.push([Math.cos(a) * 146, Math.sin(a) * 146]); }
    for (let i = 14; i >= 0; i--) { const a = lerp(0.18, 2.05, i / 14); pts.push([Math.cos(a) * 140, Math.sin(a) * 140]); }
    const ring = pts.map(([x, z]) => [x, z]);
    let s = cls("kq-panel", S(prism(ring, { o: F.o, a: Y, u: X, v: Z }, -38, 38), { tone: "hi", crease: "lo" }));
    // two side stays down to the leg brace
    return s;
  }
  function frontNear(spin, c, brake) {
    const sh = mul(AX, c);
    const ctr = add(FA, sh);
    let s = rotor(ctr, spin, brake > 0.05);
    const cal = caliper(ctr, PI * 0.72, brake);
    s += cal.svg;
    return { svg: s, stop: cal.stop };
  }

  /* ---------------- fold collar (fixed half) ---------------- */
  function collarLower(open) {
    const F = G.frameAlong(axisAt(0), AX);
    let s = S(G.disc(S_COLLAR, S_HINGE, 31, F, P), { tone: "mid", crease: "lo", inner: faint(G.arcOf(F, S_COLLAR + 6, 31, P)) });
    // hinge knuckles on the rear (the pin the stem turns on)
    s += S(disc(add(HINGE, [0, -34, 0]), Y, 0, 68, 9), { tone: "mid", crease: "lo" });
    s += k.dotsSvg([at(add(HINGE, [0, 34, 0]))], { size: 0.9, tone: "hi" });
    return s;
  }

  /* ---------------- stem, cockpit (folding group) ---------------- */
  function stemGroup(st) {
    const T = foldOf(st.fold * LATCH.phi);
    const p = T.p, d = T.d;
    const ax = d(AX), fw = d(FW), yv = Y;
    const sAt = (s) => p(axisAt(s));
    const items = [];
    const put = (pt, svg) => items.push({ z: dot(pt, V), svg });
    const bar = p(BAR);

    // collar upper half + lever + safety latch
    {
      const F = G.frameAlong(sAt(0), ax);
      let s = S(G.disc(S_HINGE, S_STEM + 6, 31, F, P), { tone: "mid", crease: "lo", inner: faint(G.arcOf(F, S_HINGE + 2, 31, P)) });
      // fold lever on the left of the collar, swings out when opened
      const lv = st.lever;
      const piv = add(sAt(S_HINGE - 6), mul(yv, 31));
      const dir = unit(add(mul(ax, Math.cos(lv * 1.1)), mul(yv, Math.sin(lv * 1.1))));
      const tip = add(piv, mul(dir, 74));
      s += cls(st.lever > 0.05 ? "kq-red" : "", S(prism(rounded([[-9, 0], [9, 0], [7, 74], [-7, 74]], 3), { o: piv, a: unit(cross(fw, dir)), u: fw, v: dir }, -6, 6), { tone: "hi", crease: "lo", lit: st.lever > 0.05 }));
      s += k.dotsSvg([at(piv)], { size: 0.8, tone: "hi" });
      // safety latch: a small slider on the lever tip
      s += S(box(add(tip, mul(dir, -12)), fw, dir, yv, 6, 7, -8, 8, 2), { tone: "mid" });
      put(add(sAt(S_HINGE), mul(Y, 20)), s);
    }
    // stem tube: glossy black, vertical "niu", amber side reflectors near the top
    {
      const F = G.frameAlong(sAt(0), ax);
      let s = cls("kq-gloss", S(G.disc(S_STEM + 6, S_BAR - 34, 20, F, P), { tone: "hi", crease: "none" }));
      s += cls("kq-amber", S(box(add(sAt(S_BAR - 150), mul(Y, 18)), Y, ax, fw, 18, 5, 0, 4, 3), { tone: "hi", crease: "none" }));
      // hook under the bar clamp (locks into the rear buckle when folded)
      const hk = p(hook0);
      s += S(box(hk, Y, ax, fw, 8, 7, -12, 12, 2), { tone: "mid" });
      s += Ln(k.pathOf([at(add(hk, mul(fw, -7))), at(add(add(hk, mul(fw, -14)), mul(ax, -10)))]), { tone: "hi" });
      // vertical niu wordmark (engraved label)
      s += S(G.disc(S_BAR - 40, S_BAR - 26, 22, F, P), { tone: "mid", crease: "lo" });
      put(add(sAt(700), mul(Y, 10)), s);
    }
    // halo headlight: hollow white ring + dark lens on the stem front, reflector below
    {
      const c = add(sAt(S_BAR - 92), mul(fw, 30));
      let s = S(box(add(sAt(S_BAR - 92), mul(fw, 14)), Y, fw, ax, 14, 16, -12, 12, 4), { tone: "mid" });
      s += S(disc(c, fw, -10, 2, 36), { tone: "mid", crease: "lo" });
      s += cls(st.halo ? "kq-halo kq-on" : "kq-halo", S(G.ringBand(2, 6, 25, 34, G.frameAlong(c, fw), P), { tone: "hi", crease: "none", lit: st.halo }));
      s += cls("kq-lens", S(disc(c, fw, 2, 4, 23), { tone: "lo", crease: "none" }));
      s += faint(ringLine(c, fw, 4, 12));
      // small reflector below
      s += cls("kq-amber", S(box(add(sAt(S_BAR - 150), mul(fw, 22)), fw, Y, ax, 6, 14, 0, 4, 2), { tone: "mid", crease: "none" }));
      put(add(c, mul(fw, 10)), s);
    }
    // bar clamp + display pod
    {
      const clampC = bar;
      let s = S(disc(add(clampC, [0, -36, 0]), Y, 0, 72, 17), { tone: "mid", crease: "lo" });
      s += k.dotsSvg([-26, -12, 12, 26].map((yy) => at(add(add(clampC, [0, yy, 0]), mul(fw, 16.5)))), { size: 0.5 });
      put(add(clampC, [0, 0, 0]), s);
      // display pod: tilted to the rider, LED panel + power button
      const up = unit(add(mul(ax, 0.86), mul(fw, -0.5)));
      const back = unit(cross(Y, up));      // along the panel, toward the rider
      const podC = add(clampC, mul(ax, 26));
      let d2 = S(box(podC, up, back, Y, 58, 40, -12, 10, 14, { bevel: 2 }), { tone: "mid", crease: "lo" });
      put(add(podC, mul(up, 2)), d2);
      items.disp = { o: add(podC, mul(up, 10.2)), u: back, v: Y, n: up };
    }
    // handlebar: far half (right hand, throttle), near half (left hand)
    for (const sgn of [-1, 1]) {
      const F = G.frameOf(add(bar, [0, 0, 0]), mul(Y, sgn), fw, ax);
      let s = S(G.disc(17, BAR_HALF - 14, 11, F, P), { tone: "mid", crease: "none" });
      // grip
      const gripF = F;
      if (sgn < 0) {
        // control pod with the four-button pad (owner photo), then the twist throttle
        s += S(G.disc(120, 158, 24, gripF, P), { tone: "mid", crease: "lo" });
        s += cls("kq-rubber", S(G.disc(160, 205, 17, gripF, P), { tone: "lo", crease: "none" }));
        const tw = st.throttle * 1.2;
        s += cls(st.throttle > 0.02 ? "kq-rubber kq-hot" : "kq-rubber", S(G.disc(206, 252, 17.5, gripF, P), { tone: st.throttle > 0.02 ? "lit" : "lo", crease: "none", lit: st.throttle > 0.02 }));
        s += Ln(G.ribsOf(gripF, 209, 249, 17.6, 10, P, { phase: tw, seams: true }), { tone: "faint" });
        s += faint(G.arcOf(gripF, 205.5, 17.4, P));
      } else {
        s += S(G.disc(130, 152, 20, gripF, P), { tone: "mid", crease: "lo" });   // bell
        s += cls("kq-rubber", S(G.disc(158, 252, 17, gripF, P), { tone: "lo", crease: "none" }));
        s += Ln(G.ribsOf(gripF, 162, 248, 17.1, 10, P, { phase: 0.2, seams: true }), { tone: "faint" });
      }
      // bar-end turn signal: clear cap with an amber core
      s += cls("kq-smoke", S(G.disc(252, BAR_HALF, 16, gripF, P), { tone: "mid", crease: "lo" }));
      s += cls("kq-amber", S(G.disc(BAR_HALF - 0.5, BAR_HALF + 1, 9, gripF, P), { tone: "mid", crease: "none" }));
      
      // brake lever: perch + blade under the grip, pivots toward the grip when squeezed
      const b = sgn < 0 ? st.brakeR : st.brakeL;
      const perch = G.pointOf(F, 150, 0, 0);
      s += S(box(add(perch, mul(fw, 16)), mul(Y, sgn), fw, ax, 12, 10, -8, 8, 3), { tone: "mid" });
      const piv = add(perch, mul(fw, 24));
      const bladeEnd = add(add(piv, mul(Y, sgn * 104)), add(mul(fw, 22 - b * 14), mul(ax, -8)));
      s += S(rod(add(piv, mul(Y, sgn * 4)), bladeEnd, 3.4), { tone: b > 0.05 ? "lit" : "mid", crease: "none", lit: b > 0.05 });
      put(add(G.pointOf(F, 200, 0, 0), [0, 0, 0]), s);
    }
    // cable from the right control pod into the stem (owner photo: a short loop)
    {
      const a0 = G.pointOf(G.frameOf(bar, mul(Y, -1), fw, ax), 130, 24, PI);
      const a1 = add(sAt(S_BAR - 60), mul(fw, -20));
      put(add(sAt(S_BAR - 40), mul(Y, -30)), k.wireSvg(at(a0), at(a1), { via: [at(add(add(a0, mul(fw, -30)), mul(ax, -30)))], tone: "lo", size: 0.9 }));
    }
    items.sort((a, b) => a.z - b.z);
    return { svg: items.map((i) => i.svg).join(""), disp: items.disp, T };
  }

  /* ---------------- LED display (in the plane of the pod) ---------------- */
  function displaySvg(D, st) {
    if (!D) return "";
    const pt = (u, v) => at(add(D.o, add(mul(D.u, u), mul(D.v, v))));
    const poly = (list) => k.pathOf(list.map(([u, v]) => pt(u, v)), true);
    let s = `<path class="kq-screen" d="${poly([[-44, -30], [36, -30], [36, 30], [-44, 30]])}"/>`;
    const on = st.power;
    // 7-segment speed, two digits, centred on the panel; segments in (u along the pod, v across)
    const SEG = { a: [[0, 0], [0, 1]], b: [[0, 1], [1, 1]], c: [[1, 1], [2, 1]], d: [[2, 0], [2, 1]], e: [[1, 0], [2, 0]], f: [[0, 0], [1, 0]], g: [[1, 0], [1, 1]] };
    const DIG = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abfgcd"];
    const speed = Math.round(st.kmh);
    const txt = String(Math.min(99, speed)).padStart(2, " ");
    const seg = [];
    [...txt].forEach((ch, i) => {
      if (ch === " ") return;
      const v0 = -15 + i * 17, u0 = -22;
      for (const sKey of DIG[+ch]) {
        const [[a0, b0], [a1, b1]] = SEG[sKey];
        seg.push(k.pathOf([pt(u0 + a0 * 14, v0 + b0 * 11), pt(u0 + a1 * 14, v0 + b1 * 11)]));
      }
    });
    if (on) s += `<path class="kq-led" d="${seg.join("")}"/>`;
    // battery: four bars across the panel (owner photo)
    const bars = Math.max(0, Math.min(4, Math.ceil(st.soc * 4)));
    for (let i = 0; i < 4; i++) {
      const v = -21 + i * 11.5;
      s += `<path class="kq-led${on && i < bars ? "" : " kq-off"}" d="${k.pathOf([pt(14, v), pt(14, v + 8)])}"/>`;
    }
    // mode dot (E-SAVE lamp) and Bluetooth dot
    s += `<circle class="kq-led-dot${on && st.mode === "eco" ? "" : " kq-off"}" cx="${pt(26, -18)[0].toFixed(1)}" cy="${pt(26, -18)[1].toFixed(1)}" r="1.3"/>`;
    s += `<circle class="kq-led-dot kq-bt${on ? "" : " kq-off"}" cx="${pt(26, 18)[0].toFixed(1)}" cy="${pt(26, 18)[1].toFixed(1)}" r="1.3"/>`;
    // power button below the panel
    const bc = add(D.o, mul(D.u, 46));
    s += S(G.disc(-1, 1.5, 8, G.frameAlong(bc, D.n), P), { tone: "mid", crease: "lo" });
    return s;
  }

  /* ---------------- interior (cutaway) ---------------- */
  function interior(st) {
    let s = "";
    // far wall of the shell, seen from inside, and the floor
    s += cls("kq-cavity", S(prism(DECK_OUT, side(), -DECK.half, -DECK.half + 4), { tone: "lo", crease: "none" }));
    s += cls("kq-cavity", S(prism(rounded([[-230, 90], [292, 90], [292, 96], [-230, 96]], 0), side(), -DECK.half + 4, DECK.half - 4), { tone: "lo", crease: "none" }));
    // battery pack: 48 V · 13 Ah · 608 Wh, cells lying across the deck (layout illustrative)
    const packX = [-178, 196], packZ = [98, 146];
    s += cls("kq-pack", S(prism(rounded([[packX[0], packZ[0]], [packX[1], packZ[0]], [packX[1], packZ[1]], [packX[0], packZ[1]]], 4), side(), -70, 70), { tone: "hi", crease: "lo", lit: st.focus === "battery" }));
    const cells = [];
    for (let x = packX[0] + 13; x < packX[1] - 8; x += 20) for (const z of [111, 133]) cells.push(G.circleOf(G.frameAlong([x, 70, z], Y), 0, 8.6, P, 20));
    s += Ln(cells.join(""), { tone: "lo" });
    // nickel strips joining each column, and the pack's end plates
    const strips = [];
    for (let x = packX[0] + 13; x < packX[1] - 8; x += 40) strips.push(k.pathOf([at([x, 70.2, 104]), at([x, 70.2, 140])]));
    s += Ln(strips.join(""), { tone: "faint" });
    // BMS board on the pack's front end
    s += cls("kq-pcb", S(prism([[196, 100], [214, 100], [214, 144], [196, 144]], side(), -56, 56), { tone: "mid", crease: "lo" }));
    s += k.dotsSvg([[204, 110], [204, 122], [204, 134]].map(([x, z]) => at([x, 56, z])), { size: 0.6, tone: "hi" });
    // controller (FOC, sine wave) in the neck: finned aluminium box
    const cx0 = 210, cz0 = 210;
    s += cls("kq-steel", S(prism(rounded([[cx0, cz0], [cx0 + 68, cz0 + 4], [cx0 + 84, cz0 + 112], [cx0 + 22, cz0 + 108]], 6), side(), -44, 44), { tone: "hi", crease: "lo", lit: st.focus === "controller" }));
    const fins = [];
    for (let i = 1; i < 8; i++) { const t = i / 8; fins.push(k.pathOf([at([lerp(cx0, cx0 + 22, t) + 3, 44, lerp(cz0, cz0 + 108, t)]), at([lerp(cx0 + 68, cx0 + 84, t) - 3, 44, lerp(cz0 + 4, cz0 + 112, t)])])); }
    s += Ln(fins.join(""), { tone: "lo" });
    // charge port socket from inside, wired to the BMS
    s += S(disc([262, 70, 318], Y, -8, 14, 12), { tone: "mid" });
    // main power lead pack → controller, charge lead port → BMS, phase leads controller → motor
    const hot = st.amps > 1;
    s += k.wireSvg(at([214, 40, 140]), at([cx0 + 20, 40, cz0 + 20]), { via: [at([240, 40, 160])], tone: hot ? "lit" : "mid", size: 1, flow: hot });
    s += k.wireSvg(at([262, 62, 310]), at([212, 50, 126]), { via: [at([250, 58, 240])], tone: "lo", size: 1 });
    s += k.wireSvg(at([cx0 + 6, 30, cz0 + 8]), at([-262, 60, 103]), { via: [at([180, 30, 152]), at([-200, 30, 152]), at([-240, 60, 120])], tone: hot ? "lit" : "lo", size: 1, flow: hot });
    return s;
  }
  function cutLip() {
    // the near panel is cut away: what is left is its edge, a 4 mm shell ring round the profile
    const near = k.pathOf(DECK_OUT.map(([x, z]) => at([x, DECK.half, z])), true);
    const inner = k.pathOf(insetRing(DECK_OUT, 4).map(([x, z]) => at([x, DECK.half, z])), true);
    return `<path class="kq-lip" d="${near}${inner}" fill-rule="evenodd"/>` + Ln(near, { tone: "mid" }) + Ln(inner, { tone: "lo" });
  }
  /* ---------------- kickstand (left, folded back along the deck) ---------------- */
  function kickstand(out) {
    const piv = [60, DECK.half + 6, 96];
    const dir = out ? unit([-0.25, 0.25, -1]) : unit([-1, 0, -0.08]);
    let s = S(box(piv, Y, X, Z, 12, 9, -6, 2, 3), { tone: "mid" });
    s += cls("kq-steel", S(rod(piv, add(piv, mul(dir, 150)), 5), { tone: "hi", crease: "none" }));
    return s;
  }

  /* ---------------- whole figure ---------------- */
  // groups in painter's order; each lists the state keys it depends on
  function groups() {
    return [
      { id: "shadow", deps: [], fn: () => shadow() },
      { id: "rearFar", deps: [], fn: () => rearFar() },
      { id: "rearFender", deps: [], fn: () => rearFender() },
      { id: "rearTyre", deps: [], fn: () => tyre(RA) },
      { id: "rearRim", deps: ["rear", "cut"], fn: (st) => rimFace(RA, st.rear, true, st.cut) },
      { id: "rearNear", deps: ["rear", "brakeL", "cut", "amps"], fn: (st) => rearNear(st.rear, st.brakeL, st.cut).svg },
      { id: "farLeg", deps: ["sus"], fn: (st) => stanchion(-1, st.sus * TRAVEL, false) + forkLower(-1, st.sus * TRAVEL) },
      { id: "headTube", deps: [], fn: () => headTube() },
      { id: "deck", deps: ["cut"], fn: (st) => (st.cut ? "" : deckBody(false)) },
      { id: "interior", deps: ["cut", "amps", "focus"], fn: (st) => (st.cut ? interior(st) : "") },
      { id: "deckTop", deps: ["cut", "brakeL", "brakeR"], fn: (st) => (st.cut ? cutLip() : "") + deckTopPlate(st) },
      { id: "kick", deps: [], fn: () => kickstand(false) },
      { id: "frontTyre", deps: ["sus"], fn: (st) => tyre(add(FA, mul(AX, st.sus * TRAVEL))) },
      { id: "frontRim", deps: ["front", "sus"], fn: (st) => rimFace(add(FA, mul(AX, st.sus * TRAVEL)), st.front, false, false) },
      { id: "fender", deps: ["sus"], fn: (st) => frontFender(st.sus * TRAVEL) },
      { id: "frontNear", deps: ["front", "sus", "brakeR"], fn: (st) => frontNear(st.front, st.sus * TRAVEL, st.brakeR).svg },
      { id: "nearLeg", deps: ["sus", "cut", "focus"], fn: (st) => (st.cut ? forkLowerCut(st.sus * TRAVEL) + stanchionCut(st.sus * TRAVEL, st.focus === "fork") : stanchion(1, st.sus * TRAVEL, st.focus === "fork") + forkLower(1, st.sus * TRAVEL)) },
      { id: "crown", deps: [], fn: () => crown() + collarLower() },
      { id: "stem", deps: ["fold", "lever", "throttle", "brakeL", "brakeR", "halo"], fn: (st) => { const g = stemGroup(st); cache.disp = g.disp; return g.svg; } },
      { id: "display", deps: ["fold", "kmh", "soc", "mode", "power"], fn: (st) => { if (!cache.disp) stemGroup(st); return displaySvg(cache.disp, st); } },
    ];
  }
  const cache = {};
  function deckTopPlate(st) {
    // the black top shell over the cutaway, and the grip pad + tail details on top
    let s = "";
    if (st.cut) s += S(prism(rounded([[-190, 146], [292, 146], [292, 155], [-190, 155]], 0), side(), -DECK.half, DECK.half), { tone: "mid", crease: "lo" });
    s += gripPad();
    s += tailTop(Math.max(st.brakeL, st.brakeR));
    return s;
  }
  function shadow() {
    const plan = (x, w) => `<path class="iso-halo" d="${k.slabOf({ x: x - w / 2, y: -46, w, d: 92, r: 40 }, 0, 0.1, P).fill}"/>`;
    return plan(FA[0], 150) + plan(RA[0], 150) + `<path class="iso-halo" style="opacity:.45" d="${k.slabOf({ x: -560, y: -70, w: 1000, d: 140, r: 60 }, 0, 0.1, P).fill}"/>`;
  }
  // extreme points (upright and folded) for fitting the camera
  function extremes() {
    const pts = [[FA[0] + R, 0, 0], [FA[0] + R, 0, R * 2], [RA[0] - R, 0, 0], [-610, 0, 300], [FA[0], 80, 0], [RA[0], -80, 0], [-600, DECK.half, 90], [-600, -DECK.half, 300]];
    for (const sg of [-1, 1]) pts.push(add(BAR, [0, sg * BAR_HALF, 30]), add(BAR, [0, sg * BAR_HALF, -40]));
    pts.push(add(BAR, mul(AX, 60)));
    return pts;
  }
  const facts = { R, TW, TRAVEL, BAR_HALF, LATCH, HINGE, FA, RA, wheelbase: FA[0] - RA[0] };
  return { groups, extremes, facts, foldOf };
}
