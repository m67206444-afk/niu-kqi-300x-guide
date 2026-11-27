/* NIU KQi 300X — PART 1: deck + rear end.
   Built from the owner's photos (side IMG_1569, rear IMG_1577, rear ¾ render IMG_1568, deck IMG_1567,
   front ¾ IMG_1566/IMG_1570). Units: metres. Origin on the ground under the deck centre, +X front, +Y up,
   Z = width (−Z = rider's left). Front axle x = +0.45, rear axle x = −0.43, wheel radius 0.1335.

   What the photos show, and how it is built here:
   • Deck: long, flat, low (top 0.155 m), 0.17 m wide. Two-tone: titanium-grey side panels, black top and
     underside, thin brushed-alu rail along the lower side edge. Black rubber grip pad with chevron ribs and
     "MAKE LIFE ELECTRIC".
   • Rear: the deck's side panel sweeps up in a steep, large-radius curve into a raised tail over the rear
     wheel (≈0.31 m). It is a sculpted continuation of the deck — no box, no square step. On its top: red V
     chevron on the front slope, black fold-latch hook, white "niu", wide rounded red reflector / brake light
     on the upper rear edge.
   • Rear fender: a separate, narrower black shell that hangs behind the tyre (vertical, rounded corners)
     and ends in a black mud-flap plate.
   • Rear axle: black arms from the deck underside to the hub-motor axle, bulky black axle caps with orange
     side reflectors.
   • Kickstand: thin brushed-alu bar on the left, pivot bracket under the deck, folded back along the deck.
   Clearances checked against the tyre (R 0.1335 at x −0.43): tail underside ≥ 2 cm above the tyre,
   rear fender ≥ 2 cm behind it, ramp underside in front of it. */

export const DECK = {top:.155, bottom:.09, width:.17, frontX:.22, rearX:-.60};

export function buildDeckRear(k){
 const {THREE, V, add, ext, rr, flat, tube, topDecal, mat, parent} = k;
 const PI = Math.PI, W = DECK.width;
 const out = {};

 /* ---------- materials owned by this part ---------- */
 const P = o => new THREE.MeshPhysicalMaterial(o), Sd = o => new THREE.MeshStandardMaterial(o);
 const m = {
  panel:P({color:0x7d858e, metalness:.72, roughness:.36, clearcoat:.5, clearcoatRoughness:.3}),     // titanium-grey side panels
  shell:P({color:0x111215, metalness:.3, roughness:.5, clearcoat:.5, clearcoatRoughness:.3}),       // black top / underside
  fender:P({color:0x16181c, metalness:.2, roughness:.55, clearcoat:.35, clearcoatRoughness:.4}),    // dark plastic rear fender
  rubberPlate:Sd({color:0x101113, metalness:0, roughness:.85}),
  rail:Sd({color:0xaeb3ba, metalness:.95, roughness:.28}),
  lens:P({color:0x5a0712, roughness:.15, clearcoat:1, clearcoatRoughness:.05, emissive:0xff1a2e, emissiveIntensity:.05})
 };
 out.tailLight = m.lens; out.panel = m.panel; out.shell = m.shell;

 /* ---------- 1. deck + raised tail: one side profile, extruded W wide ----------
    caps (= both sides) → titanium panel, outline (top / ends / underside) → black shell */
 {const s = new THREE.Shape();
  s.moveTo(DECK.frontX, DECK.bottom);
  s.lineTo(DECK.frontX, DECK.top);                         // front end (hidden inside the neck, part 4)
  s.lineTo(-.19, DECK.top);                                // flat standing deck
  s.bezierCurveTo(-.26, .155, -.285, .30, -.345, .305);    // steep large-radius sweep up into the tail
  s.lineTo(-.565, .303);                                   // tail top, sloping very slightly down to the back
  s.quadraticCurveTo(-.588, .304, -.588, .286);            // rounded upper rear edge (reflector sits here)
  s.lineTo(-.588, .278);
  s.lineTo(-.40, .281);                                    // tail underside, ≥ 2 cm over the tyre top (0.267)
  s.quadraticCurveTo(-.33, .28, -.315, .25);
  s.bezierCurveTo(-.295, .205, -.28, .09, -.235, DECK.bottom);   // ramp underside, in front of the tyre
  s.closePath();
  const g = ext(s, W, .009, 4, 48, .006), pos = g.attributes.position;
  for(let i = 0; i < pos.count; i++){const x = pos.getX(i), t = Math.min(1, Math.max(0, (-.36 - x)/.235));   // 0 at the ramp top → 1 at the rear edge
   pos.setZ(i, pos.getZ(i)*(1 - .16*t - .14*t*t*t))}                                                    // plan-view taper + rounded rear corners
  add(parent, g, [m.panel, m.shell]);
 }
 // grip pad (black rubber, chevron ribs + MAKE LIFE ELECTRIC) and battery belly
 add(parent, flat(ext(rr(.37, .135, .03), .002, 0)), mat.deck, V(-.005, DECK.top + .0075, 0));
 add(parent, flat(ext(rr(.40, .026, .01), .12, .006)), m.shell, V(-.01, .077, 0));
 // brushed-alu rails along the lower side edges
 [1, -1].forEach(sd => add(parent, ext(rr(.40, .006, .003), .004, .001), m.rail, V(-.01, .097, sd*(W/2 + .0075))));

 /* ---------- 2. tail details ---------- */
 {const ch = new THREE.Shape(); ch.moveTo(-.02, .05); ch.lineTo(.024, 0); ch.lineTo(-.02, -.05); ch.lineTo(-.03, -.042); ch.lineTo(.01, 0); ch.lineTo(-.03, .042);
  const c = add(parent, flat(ext(ch, .0015, 0)), mat.red, V(-.2885, .2795, 0), null, false); c.rotation.z = -1.02;  // red V chevron on the ramp's front slope
  add(parent, ext(rr(.036, .016, .006), .032, .003), mat.satin, V(-.415, .322, 0));                               // fold-latch hook
  add(parent, ext(rr(.008, .01, .003), .02, .001), mat.satin, V(-.398, .332, 0));
  topDecal(parent, .075, .028, mat.logoW, V(-.51, .3245, 0));                                                     // niu
  // wide rounded red reflector / brake light on the upper rear edge, tilted back-up like the photo
  const lens = add(parent, ext(rr(.014, .03, .007), .072, .006, 5, 24, .005), m.lens, V(-.59, .289, 0)); lens.rotation.z = -.42;
 }
 out.tailGlowPos = V(-.615, .29, 0);

 /* ---------- 3. rear fender: narrower black shell behind the tyre + mud-flap plate ---------- */
 {const s = new THREE.Shape();                              // side profile of the fender shell
  s.moveTo(-.556, .286); s.lineTo(-.588, .286); s.lineTo(-.592, .17); s.quadraticCurveTo(-.592, .148, -.58, .145); s.lineTo(-.57, .15); s.lineTo(-.566, .27); s.closePath();
  add(parent, ext(s, .1, .004, 3, 24, .003), m.fender);
  add(parent, ext(rr(.008, .1, .014), .088, .002), m.rubberPlate, V(-.586, .1, 0));                                  // mud flap / plate
 }

 /* ---------- 4. rear arms, axle caps with orange reflectors ---------- */
 {const s = new THREE.Shape(); s.moveTo(-.2, .104); s.lineTo(-.25, .088); s.lineTo(-.415, .11); s.quadraticCurveTo(-.458, .1335, -.415, .157); s.lineTo(-.3, .148); s.quadraticCurveTo(-.24, .14, -.2, .104);
  [1, -1].forEach(sd => {
   add(parent, ext(s, .012, .003, 3, 24), mat.satin, V(0, 0, sd*.06));
   add(parent, ext(rr(.052, .038, .013), .03, .005), mat.satin, V(-.43, .1335, sd*.08));                            // bulky axle cap
   add(parent, ext(rr(.03, .014, .005), .003, .001), mat.orange, V(-.434, .1335, sd*.0975));                       // orange side reflector
  });
 }

 /* ---------- 5. kickstand (left), pivot bracket under the deck, folded back ---------- */
 add(parent, ext(rr(.03, .018, .005), .016, .003), mat.satin, V(.05, .082, -.075));
 tube(parent, [V(.05, .078, -.088), V(-.02, .072, -.091), V(-.12, .07, -.091), V(-.15, .072, -.09)], .0058, m.rail, 24, 10);
 add(parent, new THREE.SphereGeometry(.009, 16, 12), m.rail, V(-.152, .072, -.09));

 return out;
}
