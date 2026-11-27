/* NIU KQi 300X — 3D studio (Three.js r147, ES modules).
   Standard: .claude/skills/kqi300x-3d-studio/SKILL.md — read it before editing. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {$, $$, S, hooks, nav, store, toast, modeTag} from './core.js';
import {HOTSPOTS} from './data-kqi300x.js';

const DRACO_PATH = 'https://cdn.jsdelivr.net/npm/three@0.147.0/examples/js/libs/draco/gltf/';
const MANIFEST = 'models/manifest.json'; // {"glb": "kqi300x.glb"} enables a repo model; null = procedural
const GLB_LEN = 1.175;            // real length of the KQi 300X in metres
const PI = Math.PI;
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z), V2 = (x, y) => new THREE.Vector2(x, y);

/* ---------- IndexedDB: a user-loaded GLB survives reloads ---------- */
function idb(mode, fn){
 return new Promise((res, rej) => {
  let r; try{r = indexedDB.open('kqi-models', 1)}catch(e){return rej(e)}
  r.onupgradeneeded = () => r.result.createObjectStore('files');
  r.onerror = () => rej(r.error);
  r.onsuccess = () => {const db = r.result, tx = db.transaction('files', mode), q = fn(tx.objectStore('files'));
   tx.oncomplete = () => {res(q && q.result); db.close()}; tx.onerror = () => rej(tx.error)};
 });
}
const idbGet = () => idb('readonly', s => s.get('glb')).catch(() => null);
const idbPut = blob => idb('readwrite', s => s.put(blob, 'glb'));
const idbDel = () => idb('readwrite', s => s.delete('glb')).catch(() => {});

export function init3D(){
 // hex colours are sRGB: without this r147 treats them as linear and every dark part renders ~2× too light
 THREE.ColorManagement.legacyMode = false;
 const host = $('#stage');
 const fail = () => {$('#fallback3d').style.display = 'grid'; $('#loading3d').classList.add('done')};
 let renderer;
 try{renderer = new THREE.WebGLRenderer({antialias:true, alpha:true, powerPreference:'high-performance'})}catch(e){fail(); return null}
 const mobile = Math.min(innerWidth, innerHeight) < 700;
 renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
 renderer.setClearColor(0x000000, 0);
 renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
 renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
 host.appendChild(renderer.domElement);
 const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .02, 40);

 /* ---------- procedural softbox HDRI (PMREM): overhead strip, two cool rims, warm fill, back kicker ---------- */
 {const pm = new THREE.PMREMGenerator(renderer), env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.MeshBasicMaterial({color:0x07080a, side:THREE.BackSide})));
  const box = (w, h, p, k, c = [1, 1, 1]) => {const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color:new THREE.Color(c[0]*k, c[1]*k, c[2]*k), side:THREE.DoubleSide})); m.position.set(...p); m.lookAt(0, 0, 0); env.add(m)};
  box(9, .9, [0, 6, .4], 6.5);
  box(1.2, 5.5, [-4.8, 2.6, -3.6], 7, [.82, .9, 1]);
  box(1.2, 5.5, [4.6, 2.2, -3], 4, [.9, .95, 1]);
  box(3, 3, [4, 2, 4.5], 1.6, [1, .97, .93]);
  box(.4, 4, [0, 1.5, -7], 2.2);
  scene.environment = pm.fromScene(env, .015).texture; pm.dispose()}

 /* ---------- direct lights ---------- */
 scene.add(new THREE.HemisphereLight(0xcfd8ff, 0x050506, .18));
 const key = new THREE.DirectionalLight(0xfff3e8, 1.15); key.position.set(1.6, 4.6, 2.2); key.castShadow = true;
 Object.assign(key.shadow.camera, {left:-1, right:1, top:1.4, bottom:-.6, near:1.5, far:9}); key.shadow.camera.updateProjectionMatrix();
 key.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048); key.shadow.bias = -.0003; key.shadow.normalBias = .012; key.shadow.radius = 8; scene.add(key);
 const rim = new THREE.DirectionalLight(0xd6e6ff, 1.7); rim.position.set(-3.2, 2.4, -3); scene.add(rim);
 const rim2 = new THREE.DirectionalLight(0xffffff, .75); rim2.position.set(3, 1.8, -3.2); scene.add(rim2);
 const fill = new THREE.DirectionalLight(0xffffff, .28); fill.position.set(-2, 1, 3); scene.add(fill);

 /* ---------- canvas textures ---------- */
 const cv = (w, h, f) => {const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c};
 const tex = (c, srgb) => {const t = new THREE.CanvasTexture(c); if(srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t};
 const radial = (stops, n = 128) => tex(cv(n, n, g => {const r = g.createRadialGradient(n/2, n/2, 0, n/2, n/2, n/2); stops.forEach(([o, c]) => r.addColorStop(o, c)); g.fillStyle = r; g.fillRect(0, 0, n, n)}));
 const glowTex = radial([[0, 'rgba(255,255,255,1)'], [.2, 'rgba(255,255,255,.6)'], [1, 'rgba(255,255,255,0)']]);
 const ringTex = tex(cv(256, 256, g => {const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, 'rgba(255,255,255,.15)'); r.addColorStop(.3, 'rgba(255,255,255,.35)'); r.addColorStop(.42, 'rgba(255,255,255,1)'); r.addColorStop(.5, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256)}));
 const blobTex = radial([[0, 'rgba(0,0,0,.95)'], [.35, 'rgba(0,0,0,.55)'], [1, 'rgba(0,0,0,0)']], 256);
 const floorA = radial([[0, '#fff'], [.42, '#fff'], [1, '#000']], 512);
 const gripC = cv(1024, 256, (g, w, h) => {g.fillStyle = '#141518'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2a2c31'; g.lineWidth = 6; g.lineCap = 'round';
  for(let x = -120; x < w + 120; x += 30){g.beginPath(); g.moveTo(x, 30); g.lineTo(x + 46, h/2); g.lineTo(x, h - 30); g.stroke()}
  g.fillStyle = '#34363c'; g.font = '600 22px Rubik,sans-serif'; g.textAlign = 'center'; g.fillText('MAKE LIFE ELECTRIC', w*.72, h - 10)});
 const gripMap = tex(gripC, true), gripBump = tex(gripC);
 [gripMap, gripBump].forEach(t => {t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1/.36, 1/.13); t.offset.set(.5, .5)});
 // tyre: smooth rubber, fine curved sipes via roughness + very shallow bump — never blocky teeth
 // roughness map multiplies roughness → keep it near white (matte); sipes slightly darker
 const treadC = cv(2048, 128, (g, w, h) => {g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b8b8b8'; g.lineWidth = 3;
  for(let i = 0; i < 48; i++){const x = i*w/48; g.beginPath(); g.moveTo(x, h*.3); g.quadraticCurveTo(x + 22, h*.5, x + 6, h*.7); g.stroke()}});
 const treadR = tex(treadC), treadB = tex(treadC); [treadR, treadB].forEach(t => t.wrapS = THREE.RepeatWrapping);
 const fluteB = tex(cv(256, 32, (g, w, h) => {g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#000'; for(let i = 0; i < 14; i++) g.fillRect(i*w/14, 0, 4, h)}));

 /* ---------- separate PBR materials (colours taken from the owner's photos) ---------- */
 const textTex = (txt, color, w = 256, h = 96, font = '500 64px Rubik,sans-serif') => tex(cv(w, h, (g) => {g.fillStyle = color; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w/2, h/2 + 4)}), true);
 const P = o => new THREE.MeshPhysicalMaterial(o), Sd = o => new THREE.MeshStandardMaterial(o), Bm = map => new THREE.MeshBasicMaterial({map, transparent:true, depthWrite:false, toneMapped:false});
 const mat = {
  panel:P({color:0x7d858e, metalness:.72, roughness:.36, clearcoat:.5, clearcoatRoughness:.3}),   // titanium-grey deck side panels
  shell:P({color:0x111215, metalness:.35, roughness:.45, clearcoat:.6, clearcoatRoughness:.25}),  // black top / front / underside
  black:P({color:0x0b0c0e, metalness:.55, roughness:.22, clearcoat:1, clearcoatRoughness:.06}),   // glossy black stem / head tube
  satin:Sd({color:0x15171b, metalness:.55, roughness:.5}),
  gripGrey:Sd({color:0x34373c, metalness:0, roughness:.82, bumpMap:fluteB, bumpScale:.6}),        // dark-grey ribbed grips
  rimBlack:P({color:0x121316, metalness:.7, roughness:.32, clearcoat:.6}),
  spoke:Sd({color:0xa7adb5, metalness:.95, roughness:.24}),
  chrome:Sd({color:0xf2f4f7, metalness:1, roughness:.08}),
  alu:Sd({color:0xb9bec6, metalness:.95, roughness:.22}),
  rotor:Sd({color:0xd2d6dc, metalness:1, roughness:.2}),
  red:P({color:0xc8102e, metalness:.3, roughness:.3, clearcoat:1, clearcoatRoughness:.08}),
  fold:P({color:0x121315, metalness:.5, roughness:.35, clearcoat:.8, emissive:0xff2a3a, emissiveIntensity:0}),
  fender:P({color:0x5c6269, metalness:.6, roughness:.46, clearcoat:.3}),                        // grey angular front fender
  rubber:Sd({color:0x0c0d0f, metalness:0, roughness:.95, roughnessMap:treadR, bumpMap:treadB, bumpScale:.35, envMapIntensity:.5}),
  deck:Sd({map:gripMap, bumpMap:gripBump, bumpScale:.8, roughness:.9, metalness:0}),
  glass:P({color:0x040507, metalness:0, roughness:.04, clearcoat:1, clearcoatRoughness:.02}),    // piano-black display pod
  smoke:P({color:0x2a2c30, metalness:0, roughness:.08, clearcoat:1, transparent:true, opacity:.55}),
  halo:Sd({color:0xe8edf2, metalness:.2, roughness:.2, emissive:0xe6f8ff, emissiveIntensity:.05}),
  tailL:P({color:0x5a0712, roughness:.18, clearcoat:1, emissive:0xff1a2e, emissiveIntensity:.05}),
  ambL:P({color:0x3a2200, roughness:.12, clearcoat:1, emissive:0xff9a1a, emissiveIntensity:0}),
  ambR:P({color:0x3a2200, roughness:.12, clearcoat:1, emissive:0xff9a1a, emissiveIntensity:0}),
  orange:P({color:0xff7a12, roughness:.2, clearcoat:1, emissive:0x2a0e00}),
  refl:Sd({color:0xdfe4ea, metalness:.6, roughness:.25}),
  cable:Sd({color:0xb3121f, metalness:0, roughness:.45}),                                          // red brake cable (owner's photos)
  logoW:Bm(textTex('niu', '#f4f6f8')), logoStem:Bm(tex(cv(64, 256, (g, w, h) => {g.translate(w/2, h/2); g.rotate(-PI/2); g.fillStyle = '#f4f6f8'; g.font = '500 46px Rubik,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('niu', 0, 0)}), true)),
  tri:Bm(tex(cv(64, 64, (g) => {g.strokeStyle = '#f4f6f8'; g.lineWidth = 6; g.beginPath(); g.moveTo(32, 8); g.lineTo(56, 54); g.lineTo(8, 54); g.closePath(); g.stroke()}), true))
 };
 const pickables = [];
 const add = (p, g, m, pos, rot, cast = true) => {const o = new THREE.Mesh(g, m); if(pos) o.position.copy(pos); if(rot) o.rotation.set(...rot); o.castShadow = cast; o.receiveShadow = true; p.add(o); if(!(m.isMeshBasicMaterial)) pickables.push(o); return o};
 const rr = (w, h, r, cx = 0, cy = 0) => {const s = new THREE.Shape(), x = cx - w/2, y = cy - h/2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s};
 const ext = (sh, d, b = .004, seg = 4, cs = 24, bs = b) => {const g = new THREE.ExtrudeGeometry(sh, {depth:d, bevelEnabled:b > 0, bevelThickness:b, bevelSize:bs, bevelSegments:seg, curveSegments:cs}); g.translate(0, 0, -d/2); return g};
 const flat = g => {g.rotateX(-PI/2); return g};                        // lay an XY-shape extrusion flat (thickness along Y)
 const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(p => V2(p[0], p[1])), seg);
 const band = (r0, r1, a0, a1) => {const s = new THREE.Shape(); s.absarc(0, 0, r1, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true); return s};
 const tube = (p, pts, r, m, seg = 48, rs = 10) => add(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, rs), m);
 // a plane lying on a horizontal surface whose text reads left→right along +Z with its top toward +X
 const topDecal = (p, w, h, m, pos) => {const o = add(p, new THREE.PlaneGeometry(w, h), m, pos, null, false); o.setRotationFromMatrix(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0))); return o};

 /* =====================================================================================
    NIU KQi 300X — built from the owner's photos (see SKILL.md §1). Units: metres.
    Origin on the ground under the deck centre, +X front, +Y up, Z = width (−Z = rider's left).
    Length 1.17 · bar height ≈1.21 · wheels Ø0.267 · bar width 0.55 · deck top 0.16.
    ===================================================================================== */
 const sc = new THREE.Group(); scene.add(sc);
 const R = .1335, FX = .45, RX = -.43, RAKE = .2618, FOLD_MAX = 1.68;

 /* ---------- 1. one-piece body: deck + swan neck + raised tail that wraps the rear wheel ----------
    Side profile from the side photos. Extrusion caps (= the two sides) get the titanium-grey panel,
    the extruded outline (top, front of the neck, underside) is black — exactly the photos' two-tone look. */
 {const s = new THREE.Shape();
  s.moveTo(-.575, .19);                                     // inner foot of the rear drop (behind the tyre)
  s.lineTo(-.595, .19);
  s.lineTo(-.595, .272);
  s.quadraticCurveTo(-.595, .312, -.56, .312);              // rounded rear top edge (reflector sits here)
  s.lineTo(-.35, .302);                                     // tail top over the rear wheel
  s.bezierCurveTo(-.30, .30, -.26, .155, -.19, .155);       // steep curved ramp down to the deck
  s.lineTo(.17, .155);                                      // flat standing deck
  s.bezierCurveTo(.25, .155, .30, .30, .32, .50);           // swan neck, rear edge, up into the head tube
  s.lineTo(.385, .47);
  s.bezierCurveTo(.36, .36, .33, .16, .21, .09);            // swan neck, front edge, back down to the deck
  s.lineTo(-.235, .09);                                     // deck underside
  s.bezierCurveTo(-.275, .09, -.29, .19, -.305, .245);      // ramp underside, clear of the tyre
  s.quadraticCurveTo(-.318, .284, -.35, .284);
  s.lineTo(-.55, .288);                                     // tail underside (≥ 2 cm above the tyre)
  s.quadraticCurveTo(-.575, .288, -.575, .265);
  s.closePath();
  add(sc, ext(s, .16, .01, 4, 48, .006), [mat.panel, mat.shell]);
  const pad = flat(ext(rr(.36, .13, .03), .002, 0)); add(sc, pad, mat.deck, V(-.01, .1625, 0));         // black grip, MAKE LIFE ELECTRIC
  add(sc, flat(ext(rr(.42, .024, .01), .11, .006)), mat.satin, V(-.02, .078, 0));                       // battery belly
  // tail details: red V chevron, black fold-latch hook, niu logo, red reflector / brake light, mud flap
  const ch = new THREE.Shape(); ch.moveTo(-.02, .05); ch.lineTo(.024, 0); ch.lineTo(-.02, -.05); ch.lineTo(-.03, -.042); ch.lineTo(.01, 0); ch.lineTo(-.03, .042);
  add(sc, flat(ext(ch, .002, 0)), mat.red, V(-.38, .3105, 0), null, false);
  add(sc, ext(rr(.034, .016, .006), .03, .003), mat.satin, V(-.42, .318, 0));
  topDecal(sc, .075, .028, mat.logoW, V(-.505, .318, 0));
  const refl = add(sc, ext(rr(.014, .032, .006), .11, .004), mat.tailL, V(-.6, .285, 0)); refl.rotation.z = -.35;
  add(sc, ext(rr(.006, .11, .003), .1, .002), mat.satin, V(-.588, .136, 0));
 }
 const tailPos = V(-.61, .285, 0);
 const tailGlow = new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex, color:0xff2236, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, opacity:0}));
 tailGlow.scale.set(.2, .14, 1); tailGlow.position.copy(tailPos); sc.add(tailGlow);

 /* ---------- 2. rear: black arms to the hub-motor axle, bulky axle caps with orange side reflectors ---------- */
 {const s = new THREE.Shape(); s.moveTo(-.21, .102); s.lineTo(-.25, .088); s.lineTo(-.42, .112); s.quadraticCurveTo(-.458, .1335, -.42, .155); s.lineTo(-.29, .142); s.closePath();
  [.058, -.058].forEach(z => {add(sc, ext(s, .01, .002), mat.satin, V(0, 0, z));
   add(sc, ext(rr(.05, .036, .012), .028, .004), mat.satin, V(RX, R, z > 0 ? .078 : -.078));
   add(sc, ext(rr(.03, .014, .004), .003, .001), mat.orange, V(RX - .004, R, z > 0 ? .0945 : -.0945))})}
 tube(sc, [V(.03, .084, -.086), V(-.05, .074, -.09), V(-.15, .07, -.09)], .0058, mat.alu, 16, 8);    // kickstand (left, folded)

 /* ---------- 3. wheels: fat smooth tyre (tread only in maps), black rim + red lip stripe, silver split spokes ---------- */
 function wheel(x, rear, name, discZ){
  const w = new THREE.Group(); w.position.set(x, R, 0); sc.add(w); const spin = new THREE.Group(); spin.name = name; w.add(spin);
  const pr = []; for(let i = 0; i <= 24; i++){const t = -PI/2 + i/24*PI; pr.push([.111 + Math.cos(t)*.0225, Math.sin(t)*.032])}
  const tyre = lathe([[.088, -.025], [.1, -.031], ...pr, [.1, .031], [.088, .025]], 96); tyre.rotateX(PI/2); add(spin, tyre, mat.rubber);
  const rimG = lathe([[.084, -.026], [.089, -.028], [.091, 0], [.089, .028], [.084, .026]], 72); rimG.rotateX(PI/2); add(spin, rimG, mat.rimBlack);
  [-.0285, .0285].forEach(z => add(spin, new THREE.RingGeometry(.082, .0905, 96), mat.red, V(0, 0, z), [0, z > 0 ? 0 : PI, 0], false));   // red lip stripe
  const hub = rear ? lathe([[0, -.034], [.06, -.034], [.066, -.022], [.066, .022], [.06, .034], [0, .034]], 56) : lathe([[0, -.026], [.03, -.026], [.033, 0], [.03, .026], [0, .026]], 40);
  hub.rotateX(PI/2); add(spin, hub, rear ? mat.satin : mat.rimBlack);
  for(let i = 0; i < 5; i++){const a = i*2*PI/5;                                     // 5 split (Y) spokes, silver faces
   for(const d of [-.1, .1]){const m = add(spin, ext(rr(.05, .009, .004), .012, .002), mat.spoke); m.rotation.z = a + d; m.position.set(Math.cos(a + d)*.06, Math.sin(a + d)*.06, 0)}}
  const rs = new THREE.Shape(); rs.absarc(0, 0, .068, 0, PI*2, false); const hole = new THREE.Path(); hole.absarc(0, 0, .036, 0, PI*2, true); rs.holes.push(hole);
  for(let i = 0; i < 18; i++){const a = i*2*PI/18, r2 = i % 2 ? .048 : .056, h = new THREE.Path(); h.absarc(Math.cos(a)*r2, Math.sin(a)*r2, .0036, 0, PI*2, true); rs.holes.push(h)}
  add(spin, ext(rs, .0026, 0, 1, 64), mat.rotor, V(0, 0, discZ*.042));
  const ca = rear ? 1.75 : 2.05, cal = add(w, ext(rr(.05, .032, .01), .024, .005), mat.red, V(Math.cos(ca)*.063, Math.sin(ca)*.063, discZ*.049)); cal.rotation.z = ca - PI/2;
  return {w, spin, cal};
 }
 const WR = wheel(RX, true, 'wR', 1), WF = wheel(FX, false, 'wF', -1);    // rear disc right, front disc left

 /* ---------- 4. steering axis (raked 15° → stem ≈75° to the ground): dual-tube hydraulic fork ---------- */
 const axis = new THREE.Group(); axis.position.set(FX, R, 0); axis.rotation.z = RAKE; sc.add(axis);
 [.062, -.062].forEach(z => {
  add(axis, lathe([[0, -.03], [.021, -.03], [.026, -.012], [.026, .15], [.023, .168], [0, .168]], 40), mat.black, V(0, 0, z));      // thick black lower legs
  add(axis, lathe([[0, .15], [.0165, .15], [.0165, .336], [0, .336]], 40), mat.chrome, V(0, 0, z));                                  // chrome stanchions
  add(axis, lathe([[0, .158], [.0195, .158], [.0205, .166], [.0175, .174], [0, .174]], 40), mat.satin, V(0, 0, z));                  // dust seals
  add(axis, lathe([[0, 0], [.012, 0], [.012, .01], [0, .01]], 24), mat.alu, V(0, 0, z + (z > 0 ? .026 : -.026)), [z > 0 ? PI/2 : -PI/2, 0, 0]);
 });
 add(axis, flat(ext(rr(.075, .19, .03), .034, .005)), mat.satin, V(.003, .342, 0));                                                   // triple clamp
 add(axis, flat(ext(rr(.06, .17, .026), .004, .001)), mat.alu, V(.003, .362, 0));
 add(axis, lathe([[0, .355], [.036, .355], [.038, .37], [.037, .48], [.034, .495], [0, .495]], 48), mat.black);                        // glossy head tube
 add(axis, new THREE.PlaneGeometry(.022, .022), mat.tri, V(.0385, .425, 0), [0, PI/2, 0], false);                                      // NIU triangle mark
 add(axis, ext(band(.147, .155, .05, 1.62), .078, .005, 3, 48), mat.fender);                                                          // grey front fender
 [.04, -.04].forEach(z => add(axis, ext(rr(.012, .03, .004), .006, .001), mat.alu, V(.022, .148, z)));

 /* ---------- 5. fold mechanism at the base + stem ---------- */
 const fold = new THREE.Group(); fold.position.set(0, .495, 0); fold.name = 'fold'; axis.add(fold);
 add(fold, lathe([[0, 0], [.035, 0], [.037, .012], [.035, .06], [.026, .076], [0, .076]], 48), mat.satin);                            // massive fold collar
 add(fold, ext(rr(.014, .075, .006), .02, .004), mat.fold, V(.036, .04, -.026));                                                       // fold lever (black, pulses red when used)
 const st = new THREE.Group(); fold.add(st);
 const L = .62;                                                                                                                       // collar top → bar centre
 add(st, lathe([[0, .07], [.0225, .07], [.0225, L], [0, L]], 40), mat.black).scale.set(1.15, 1, 1);                                  // slim elliptical stem
 [.0262, -.0262].forEach(z => {add(st, new THREE.PlaneGeometry(.024, .09), mat.logoStem, V(0, .3, z), [0, z > 0 ? 0 : PI, 0], false);   // vertical white niu
  add(st, ext(rr(.012, .04, .005), .003, .001), mat.orange, V(.004, .5, z + (z > 0 ? .001 : -.001)))});                                // amber side reflectors
 const B = V(-.004, L + .012, 0), gY = B.y, gX = B.x;
 add(st, ext(rr(.05, .036, .012), .075, .007), mat.satin, B.clone().add(V(0, -.006, 0)));                                              // bar clamp
 add(st, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-.014, .008, -.262), V(-.004, .004, -.15), V(0, 0, 0), V(-.004, .004, .15), V(-.014, .008, .262)].map(v => v.add(B))), 64, .0115, 16), mat.satin);
 const gripG = (a, b) => {const g = lathe([[.0168, a], [.0192, a + .005], [.0202, (a + b)/2], [.0192, b - .005], [.017, b]], 36); g.rotateX(PI/2); return g};
 const gEnd = .258;
 add(st, gripG(0, .108), mat.gripGrey, V(gX - .013, gY + .008, -gEnd));                                                                  // left grip
 const twist = add(st, gripG(0, .05), mat.gripGrey, V(gX - .013, gY + .008, gEnd - .108)); twist.name = 'twist';                         // right twist throttle (inner half)
 add(st, gripG(.054, .108), mat.gripGrey, V(gX - .013, gY + .008, gEnd - .108));                                                        // right outer half
 add(st, new THREE.PlaneGeometry(.02, .008), mat.logoW, V(gX - .013, gY + .028, gEnd - .03), [-PI/2, 0, 0], false);
 // smoked transparent bar-end indicators with the amber lamp inside
 const endCap = (z, m) => {const s = z > 0 ? 1 : -1, g1 = lathe([[0, 0], [.021, 0], [.0215, .012], [.02, .024], [0, .024]], 40), g2 = lathe([[0, .004], [.012, .004], [.012, .016], [0, .016]], 24);
  g1.rotateX(s*PI/2); g2.rotateX(s*PI/2); add(st, g2, m, V(gX - .013, gY + .008, z)); return add(st, g1, mat.smoke, V(gX - .013, gY + .008, z))};
 endCap(gEnd, mat.ambR); endCap(-gEnd, mat.ambL);
 const glowS = c => {const s = new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex, color:c, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, opacity:0})); s.scale.set(.14, .14, 1); return s};
 const gL = glowS(0xff9a1a), gR = glowS(0xff9a1a); gL.position.set(gX - .013, gY + .008, -gEnd - .02); gR.position.set(gX - .013, gY + .008, gEnd + .02); st.add(gL, gR);
 // switch pods with the cross-shaped 4-button pad, both sides inboard of the grips
 [.13, -.13].forEach(z => {add(st, ext(rr(.05, .054, .016), .036, .005), mat.satin, V(gX - .006, gY + .008, z));
  [[0, .013, .03, .011], [0, -.013, .03, .011], [.011, 0, .011, .012], [-.011, 0, .011, .012]].forEach(([a, b, w, h]) =>
   add(st, ext(rr(h, w, .004), .003, .001), mat.black, V(gX - .036, gY + .008 + b, z + a), [0, PI/2, 0]))});
 add(st, lathe([[0, 0], [.016, 0], [.017, .006], [.012, .015], [0, .017]], 36), mat.chrome, V(B.x, B.y + .012, .095));                 // bell (right)
 const lev = new THREE.Group(); lev.position.set(B.x + .018, gY + .004, -.168); lev.name = 'lev'; st.add(lev);                        // brake lever (left)
 {const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(.013, 0); s.quadraticCurveTo(.05, .03, .046, .112); s.lineTo(.035, .112); s.quadraticCurveTo(.036, .035, 0, .013);
  add(lev, flat(ext(s, .007, .002)), mat.satin)}
 // long glossy display pod laid along the riding direction: blue LED battery bars + round power button
 const dash = new THREE.Group(); dash.position.copy(B.clone().add(V(.012, .03, 0))); dash.rotation.z = .1; st.add(dash);
 add(dash, flat(ext(rr(.172, .074, .035), .006, .003)), mat.satin, V(.018, -.008, 0));
 add(dash, flat(ext(rr(.166, .068, .032), .016, .004)), mat.glass, V(.018, .004, 0));
 const dashCv = cv(512, 256, () => {}), dashTex = tex(dashCv, true);
 const screen = new THREE.Mesh(new THREE.PlaneGeometry(.058, .029), new THREE.MeshBasicMaterial({map:dashTex, toneMapped:false, transparent:true}));
 screen.setRotationFromMatrix(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0))); screen.position.set(.035, .0165, 0); dash.add(screen);
 add(dash, lathe([[0, 0], [.0125, 0], [.013, .002], [.0115, .0035], [0, .0035]], 36), mat.satin, V(-.042, .0162, 0));                   // power button
 tube(dash, [V(.085, -.008, -.028), V(.112, -.045, -.03), V(.112, -.045, .03), V(.085, -.008, .028)], .0045, mat.satin, 24, 8);       // fold hook loop under the pod
 // hollow round Halo headlight on the stem front, small reflector below
 const HP = V(.03, L - .07, 0);
 {const hs = lathe([[.02, .004], [.05, 0], [.054, .01], [.052, .032], [.047, .035], [.038, .03], [.02, .02]], 64); hs.rotateZ(-PI/2); add(st, hs, mat.black, HP.clone());
  add(st, new THREE.TorusGeometry(.04, .0058, 20, 96), mat.halo, HP.clone().add(V(.034, 0, 0)), [0, PI/2, 0]);
  const inner = lathe([[0, 0], [.022, 0], [.022, .012], [0, .012]], 40); inner.rotateZ(-PI/2); add(st, inner, mat.glass, HP.clone().add(V(.012, 0, 0)));
  add(st, ext(rr(.016, .026, .005), .03, .002), mat.refl, V(.03, HP.y - .075, 0))}
 const haloRing = new THREE.Sprite(new THREE.SpriteMaterial({map:ringTex, color:0xeaf9ff, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, opacity:0}));
 haloRing.scale.set(.2, .2, 1); haloRing.position.copy(HP.clone().add(V(.045, 0, 0))); st.add(haloRing);
 const haloGlow = new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex, color:0xcdf2ff, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, opacity:0}));
 haloGlow.scale.set(.42, .42, 1); haloGlow.position.copy(HP.clone().add(V(.06, 0, 0))); st.add(haloGlow);
 const spot = new THREE.SpotLight(0xe6f7ff, 0, 6, .4, .55, 1.2); spot.position.copy(HP.clone().add(V(.04, 0, 0))); st.add(spot);
 const spotT = new THREE.Object3D(); spotT.position.set(3, -1.3, 0); st.add(spotT); spot.target = spotT;

 /* ---------- 6. red brake cables (CatmullRom + Tube): left lever → down the stem → front caliper, and under the deck → rear caliper ---------- */
 tube(st, [V(B.x + .022, gY - .002, -.152), V(.05, gY - .05, -.1), V(.036, .45, -.03), V(.03, .22, -.026), V(.03, .02, -.024)], .0032, mat.cable, 64, 8);
 tube(axis, [V(.04, .5, -.03), V(.046, .43, -.05), V(.04, .33, -.104), V(.01, .17, -.095), V(-.008, .085, -.062)], .0032, mat.cable, 48, 8);
 tube(sc, [V(.34, .40, -.06), V(.30, .25, -.075), V(.18, .07, -.07), V(-.1, .056, -.05), V(-.25, .062, .03), V(-.38, .15, .066), V(-.435, .19, .056)], .0032, mat.cable, 96, 8);

 /* ---------- studio floor: graphite satin, radial fade (no horizon), soft mirror, contact shadows ---------- */
 // The floor is UNLIT on purpose: a lit floor picks up specular glare from the rim lights at grazing
 // angles and turns light grey. Graphite radial gradient (soft satin sheen under the scooter) + alpha fade,
 // then a ShadowMaterial plane on top for the real key-light shadow.
 const floorTex = tex(cv(512, 512, (g, w) => {const r = g.createRadialGradient(w/2, w/2, 0, w/2, w/2, w/2); r.addColorStop(0, '#1c1f25'); r.addColorStop(.25, '#14161b'); r.addColorStop(.6, '#0d0e12'); r.addColorStop(1, '#0a0b0e'); g.fillStyle = r; g.fillRect(0, 0, w, w)}), true);
 const fmat = new THREE.MeshBasicMaterial({map:floorTex, alphaMap:floorA, transparent:true, opacity:.9, depthWrite:false});
 const floor = new THREE.Mesh(new THREE.CircleGeometry(4.5, 96), fmat); floor.rotation.x = -PI/2; floor.renderOrder = 1; scene.add(floor);
 const shadowPlane = new THREE.Mesh(new THREE.CircleGeometry(2.2, 64), new THREE.ShadowMaterial({opacity:.55, depthWrite:false}));
 shadowPlane.rotation.x = -PI/2; shadowPlane.position.y = .001; shadowPlane.receiveShadow = true; shadowPlane.renderOrder = 2; scene.add(shadowPlane);
 const blobs = [];
 const blob = (w, d, x, o) => {const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({map:blobTex, transparent:true, depthWrite:false, opacity:o})); m.rotation.x = -PI/2; m.position.set(x, .002, 0); m.renderOrder = 2; scene.add(m); blobs.push(m); return m};
 blob(1.5, .4, 0, .8); blob(.3, .13, FX, 1); blob(.3, .13, RX, 1);
 const mirror = sc.clone(true); mirror.scale.y = -1; scene.add(mirror);
 {const drop = []; mirror.traverse(o => {if(o.isLight) drop.push(o, o.target); if(o.isMesh) o.castShadow = false}); drop.forEach(o => o && o.parent && o.parent.remove(o))}
 const syncs = ['wR', 'wF', 'fold', 'twist', 'lev'].map(n => [sc.getObjectByName(n), mirror.getObjectByName(n)]);

 /* ---------- live LED dashboard texture ---------- */
 let dashDirty = true; hooks.state.push(() => dashDirty = true);
 function drawDash(now){
  const g = dashCv.getContext('2d'), w = 512, h = 256; g.clearRect(0, 0, w, h); g.fillStyle = '#020306'; g.fillRect(0, 0, w, h);
  if(!S.on){dashTex.needsUpdate = true; return}
  const ph = Math.floor(now/500) % 2 === 0, led = '#f2f8ff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#4fb4ff'; g.shadowBlur = 12;
  if(S.err){g.fillStyle = ph ? '#ff4d5e' : '#3a1016'; g.shadowColor = '#ff4d5e'; g.font = '700 118px Rubik,sans-serif'; g.fillText('E' + S.err, w/2, 124)}
  else{g.fillStyle = led; g.font = '700 132px Rubik,sans-serif'; g.fillText(Math.round(S.unit === 'kmh' ? S.speed : S.speed*.6214), w/2, 124)}
  g.shadowBlur = 6; g.font = '600 24px Rubik,sans-serif'; g.fillStyle = '#8fa6bd'; g.fillText(S.unit === 'kmh' ? 'km/h' : 'mph', w/2, 196);
  const mt = modeTag(); g.font = '800 26px Rubik,sans-serif'; g.fillStyle = mt.c; g.shadowColor = mt.c; g.fillText(mt.t, w/2, 30);
  const bars = Math.ceil(S.batt/25); g.shadowColor = '#4fb4ff'; for(let i = 0; i < 4; i++){g.fillStyle = i < bars ? (S.batt <= 25 ? '#ff4d5e' : '#8fd0ff') : '#142131'; g.fillRect(176 + i*42, 226, 34, 12)}
  const Lb = (S.blink === 'L' || S.blink === 'H') && ph, Rb = (S.blink === 'R' || S.blink === 'H') && ph; g.shadowColor = '#ff9a1a';
  g.fillStyle = Lb ? '#ff9a1a' : '#141b24'; g.beginPath(); g.moveTo(26, 40); g.lineTo(66, 14); g.lineTo(66, 66); g.fill();
  g.fillStyle = Rb ? '#ff9a1a' : '#141b24'; g.beginPath(); g.moveTo(486, 40); g.lineTo(446, 14); g.lineTo(446, 66); g.fill();
  g.shadowColor = '#4fb4ff'; g.fillStyle = S.light ? led : '#141b24'; g.beginPath(); g.arc(62, 214, 18, PI/2, PI*1.5); g.fill(); [198, 212, 226].forEach(y => g.fillRect(86, y - 2, 20, 5));
  g.strokeStyle = S.paired || ph ? '#4fb4ff' : '#141b24'; g.lineWidth = 6; g.beginPath(); g.moveTo(436, 196); g.lineTo(460, 220); g.lineTo(448, 232); g.lineTo(448, 186); g.lineTo(460, 198); g.lineTo(436, 222); g.stroke();
  dashTex.needsUpdate = true;
 }

 /* ================= GLB model (optional) ================= */
 const glb = {on:false, wrap:null, mirror:null, pivot:null, box:new THREE.Box3(), meshes:[]};
 let cal = Object.assign({yaw:0, light:1}, store.get('kqi-glb-cal', {}));
 const draco = new DRACOLoader().setDecoderPath(DRACO_PATH);
 const loader = new GLTFLoader().setDRACOLoader(draco);
 const bbPoint = f => V(glb.box.min.x + f[0]*(glb.box.max.x - glb.box.min.x), glb.box.min.y + f[1]*(glb.box.max.y - glb.box.min.y), glb.box.min.z + f[2]*(glb.box.max.z - glb.box.min.z));

 function fitGLB(){
  const p = glb.pivot; p.position.set(0, 0, 0); p.scale.setScalar(1); p.rotation.set(0, cal.yaw*PI/180, 0); p.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(p), size = b.getSize(V(0, 0, 0));
  const k = GLB_LEN/Math.max(size.x, size.z, 1e-6); p.scale.setScalar(k); p.updateMatrixWorld(true);
  b.setFromObject(p); const c = b.getCenter(V(0, 0, 0)); p.position.set(-c.x, -b.min.y, -c.z); p.updateMatrixWorld(true);
  glb.box.setFromObject(p);
  if(glb.mirror) scene.remove(glb.mirror);
  glb.mirror = new THREE.Group(); glb.mirror.scale.y = -1; const mp = p.clone(true); mp.traverse(o => {if(o.isMesh) o.castShadow = false}); glb.mirror.add(mp); scene.add(glb.mirror);
  // contact shadows follow the model footprint
  const sz = glb.box.getSize(V(0, 0, 0)); blobs[0].scale.set(sz.x/1.5*1.15, Math.max(.5, sz.z/.4*.5), 1);
  blobs[1].position.x = glb.box.max.x - sz.x*.12; blobs[2].position.x = glb.box.min.x + sz.x*.12;
  renderer.toneMappingExposure = 1.05*cal.light;
 }
 function useGLB(gltf, label){
  if(glb.wrap) scene.remove(glb.wrap);
  glb.wrap = new THREE.Group(); glb.pivot = new THREE.Group(); glb.wrap.add(glb.pivot); glb.pivot.add(gltf.scene); glb.meshes = [];
  gltf.scene.traverse(o => {if(o.isMesh){o.castShadow = o.receiveShadow = true; glb.meshes.push(o)}});
  scene.add(glb.wrap); glb.on = true; sc.visible = mirror.visible = false; fitGLB();
  $('#calStatus').textContent = 'מוצג: ' + label + '. כוונו כך שחזית הקורקינט (הפנס) תפנה לאותו כיוון כמו במודל המובנה.';
  $('#calAdjust').hidden = false; setCam('full');
 }
 function useProcedural(){
  if(glb.wrap){scene.remove(glb.wrap); glb.wrap = null} if(glb.mirror){scene.remove(glb.mirror); glb.mirror = null}
  glb.on = false; sc.visible = mirror.visible = true; renderer.toneMappingExposure = 1.05;
  blobs[0].scale.set(1, 1, 1); blobs[1].position.x = FX; blobs[2].position.x = RX;
  $('#calStatus').textContent = 'מוצג: המודל המובנה של ה-KQi 300X. אפשר לטעון קובץ ‎.glb‎ אמיתי — הוא יישמר בדפדפן הזה.';
  $('#calAdjust').hidden = true;
 }
 const parse = (buf, label) => new Promise(res => loader.parse(buf, '', g => {useGLB(g, label); res(true)}, e => {console.warn('GLB', e); toast('לא הצלחנו לקרוא את קובץ ה-GLB'); res(false)}));
 async function loadInitialGLB(){
  if(store.get('kqi-glb-use', true) === false) return;
  const blob = await idbGet();
  if(blob){if(await parse(await blob.arrayBuffer(), 'קובץ GLB שטענתם')) return}
  try{const m = await (await fetch(MANIFEST, {cache:'no-cache'})).json(); if(!m.glb) return;
   const url = 'models/' + m.glb, r = await fetch(url, {cache:'no-cache'}); if(r.ok) await parse(await r.arrayBuffer(), url)}catch(e){}
 }

 /* ---------- calibration panel ---------- */
 {const panel = $('#cal'), btn = $('#calBtn');
  const show = on => {panel.classList.toggle('show', on); btn.setAttribute('aria-pressed', on)};
  btn.addEventListener('click', () => show(!panel.classList.contains('show')));
  $('#calClose').addEventListener('click', () => show(false));
  $('#calFile').addEventListener('change', async e => {const f = e.target.files[0]; e.target.value = ''; if(!f) return;
   if(f.size > 80e6) return toast('הקובץ גדול מדי (מעל 80MB)');
   if(await parse(await f.arrayBuffer(), f.name)){store.set('kqi-glb-use', true); idbPut(f).catch(() => toast('המודל מוצג, אבל הדפדפן לא שמר אותו לפעם הבאה')); toast('המודל נטען ונשמר בדפדפן')}});
  $('#calLoad').addEventListener('click', () => $('#calFile').click());
  $('#calBuiltin').addEventListener('click', () => {idbDel(); store.set('kqi-glb-use', false); useProcedural(); toast('חזרה למודל המובנה')});
  const yaw = $('#calYaw'), lt = $('#calLight');
  const sync = () => {yaw.value = cal.yaw; lt.value = Math.round(cal.light*100); $('#calYawOut').textContent = cal.yaw + '°'; $('#calLightOut').textContent = Math.round(cal.light*100) + '%'};
  const save = () => {store.set('kqi-glb-cal', cal); sync(); if(glb.on) fitGLB()};
  yaw.addEventListener('input', () => {cal.yaw = +yaw.value; save()});
  lt.addEventListener('input', () => {cal.light = lt.value/100; save()});
  $('#calFlip').addEventListener('click', () => {cal.yaw = (cal.yaw + 180) % 360; save()});
  $('#calReset').addEventListener('click', () => {cal = {yaw:0, light:1}; save()});
  sync(); useProcedural()}

 /* ---------- orbit camera with damped inertia (mouse + touch + pinch) ---------- */
 const C = {t:V(0, .5, 0), r:3, rT:3, th:.95, ph:1.27, vth:0, vph:0, tw:null};
 const W = o => {o.updateWorldMatrix(true, false); return o.getWorldPosition(V(0, 0, 0))};
 const PRE = {
  full:() => ({t:glb.on ? bbPoint([.5, .45, .5]) : V(0, .5, 0), r:3, th:.95, ph:1.27}),
  dash:() => ({t:glb.on ? bbPoint([.82, .97, .5]) : W(screen), r:.56, th:-1.35, ph:.82}),
  halo:() => ({t:glb.on ? bbPoint([.97, .72, .5]) : st.localToWorld(HP.clone()), r:.78, th:1.15, ph:1.42}),
  susp:() => ({t:glb.on ? bbPoint([.92, .22, .5]) : axis.localToWorld(V(0, .2, 0)), r:.92, th:2.25, ph:1.36}),
  fold:() => ({t:glb.on ? bbPoint([.8, .4, .5]) : V(0, .4, 0), r:1.75, th:.4, ph:1.2})};
 const ease = t => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3)/2;
 function flyTo(to, dur = 1100){const d = ((to.th - C.th + PI) % (PI*2) + PI*2) % (PI*2) - PI; C.tw = {t0:performance.now(), dur, from:{t:C.t.clone(), r:C.r, th:C.th, ph:C.ph}, to:{...to, th:C.th + d}}; C.vth = C.vph = 0}
 function setCam(k){flyTo(PRE[k]()); $$('[data-cam]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cam === k))}
 nav.setCam = setCam;
 $$('[data-cam]').forEach(b => b.addEventListener('click', () => {setCam(b.dataset.cam); hideCard()}));
 const ptrs = new Map(); let pinch0 = 0, r0 = 0, lastMove = 0; const el = renderer.domElement;
 el.addEventListener('pointerdown', e => {el.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, {x:e.clientX, y:e.clientY}); C.tw = null; C.vth = C.vph = 0;
  if(ptrs.size === 2){const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); r0 = C.rT}});
 el.addEventListener('pointermove', e => {const p = ptrs.get(e.pointerId); if(!p) return;
  if(ptrs.size === 1){const dx = e.clientX - p.x, dy = e.clientY - p.y; C.vth = -dx*.0072; C.vph = -dy*.0052; C.th += C.vth; C.ph += C.vph; lastMove = performance.now()}
  p.x = e.clientX; p.y = e.clientY;
  if(ptrs.size === 2){const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if(pinch0) C.rT = r0*pinch0/d}});
 const upP = e => {ptrs.delete(e.pointerId); if(ptrs.size < 2) pinch0 = 0; if(performance.now() - lastMove > 80) C.vth = C.vph = 0};
 el.addEventListener('pointerup', upP); el.addEventListener('pointercancel', upP);
 el.addEventListener('wheel', e => {e.preventDefault(); C.tw = null; C.rT *= 1 + Math.sign(e.deltaY)*Math.min(.18, Math.abs(e.deltaY)*.0016)}, {passive:false});

 /* ---------- hotspots: small glass pulsing dots + optional labels ---------- */
 const ANCHOR = {
  halo:{o:st, p:HP.clone().add(V(.06, 0, 0)), cam:{r:.72, th:1.2, ph:1.42}},
  dash:{o:dash, p:V(-.06, .02, .03), cam:{r:.5, th:-1.35, ph:.8}},
  thr:{o:st, p:V(gX, gY + .035, .18), cam:{r:.55, th:-.6, ph:.95}},
  susp:{o:axis, p:V(.03, .25, .065), cam:{r:.82, th:1.05, ph:1.33}},
  brake:{o:WF.w, p:V(-.03, .06, -.085), cam:{r:.72, th:2.3, ph:1.32}},
  fold:{o:axis, p:V(.05, .53, -.03), cam:{r:.9, th:.55, ph:1.25}},
  motor:{o:WR.w, p:V(0, .02, .1), cam:{r:.85, th:.6, ph:1.35}},
  tyre:{o:WF.w, p:V(.105, .05, .04), cam:{r:.7, th:.75, ph:1.32}}};
 const HS = HOTSPOTS.map(h => ({...h, ...ANCHOR[h.k], vis:1}));
 const hsWorld = s => glb.on ? bbPoint(s.bb) : s.o.localToWorld(s.p.clone());
 const layer = $('#hsLayer'), card = $('#hsCard');
 HS.forEach(h => {const b = document.createElement('button'); b.type = 'button'; b.className = 'hs'; b.setAttribute('aria-label', h.t); b.innerHTML = '<i></i><span class="hs-l">' + h.l + '</span>';
  b.addEventListener('click', e => {e.stopPropagation(); openHS(h)}); layer.appendChild(b); h.el = b});
 function hideCard(){card.classList.remove('show'); HS.forEach(x => x.el.classList.remove('sel'))}
 $('#hsClose').addEventListener('click', hideCard);
 function openHS(h){flyTo({t:hsWorld(h), ...h.cam}, 1150);
  $('#hsT').textContent = h.t; $('#hsB').textContent = h.b; card.classList.add('show'); HS.forEach(x => x.el.classList.toggle('sel', x === h));
  $$('[data-cam]').forEach(b => b.setAttribute('aria-pressed', 'false'))}
 const ray = new THREE.Raycaster(); let occT = 0;
 function updHotspots(now, w, h){const doOcc = now - occT > 160; if(doOcc) occT = now;
  for(const s of HS){const p = hsWorld(s), q = p.clone().project(camera), inV = q.z < 1 && Math.abs(q.x) < 1.02 && Math.abs(q.y) < 1.02;
   if(doOcc && inV){const d = p.clone().sub(camera.position), dist = d.length(); ray.set(camera.position, d.normalize()); ray.far = dist - (glb.on ? .04 : .015);
    s.vis = ray.intersectObjects(glb.on ? glb.meshes : pickables, false).length ? 0 : 1}
   const x = (q.x*.5 + .5)*w, y = (-q.y*.5 + .5)*h; s.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
   s.el.classList.toggle('off', !(inV && s.vis)); s.el.classList.toggle('flip', x < w*.38); s.x = x; s.y = y; s.show = inV && s.vis}
  // labels must never cover each other: keep the first, hide the label (not the dot) of later overlaps
  const boxes = [];
  for(const s of HS){if(!s.show){s.el.classList.remove('nolab'); continue}
   const lw = s.lw || (s.lw = s.l.length*6.6 + 22), flip = s.x < w*.38, x0 = flip ? s.x + 14 : s.x - 14 - lw, b = [x0, s.y - 13, x0 + lw, s.y + 13];
   const hit = boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
   s.el.classList.toggle('nolab', hit); if(!hit) boxes.push(b)}}

 /* ---------- fold ---------- */
 let foldT = 0, foldGoal = 0, foldPulse = 0;
 hooks.fold.push(() => {foldGoal = S.folded ? 1 : 0; foldPulse = 1; setCam('fold')});

 if(/[?&]debug/.test(location.search)) window.__kqi = {THREE, scene, renderer, floor, mirror, blobs, sc, mat, screen, st, dash, fly:(t, r, th, ph) => flyTo({t:V(...t), r, th, ph}, 10)};
 const resize = () => {const w = host.clientWidth, h = host.clientHeight; if(!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w/h; camera.fov = w < 500 ? 36 : 30; camera.updateProjectionMatrix()};
 new ResizeObserver(resize).observe(host); resize();
 loadInitialGLB();
 let firstFrame = true;

 let haloI = 0, tailI = 0, brakeI = 0, last = performance.now(), dashLast = 0;
 return now => {
  const dt = Math.min(.05, (now - last)/1000); last = now; const w = host.clientWidth, h = host.clientHeight;
  if(C.tw){const k = Math.min(1, (now - C.tw.t0)/C.tw.dur), e = ease(k), f = C.tw.from, to = C.tw.to; C.t.lerpVectors(f.t, to.t, e); C.r = C.rT = f.r + (to.r - f.r)*e; C.th = f.th + (to.th - f.th)*e; C.ph = f.ph + (to.ph - f.ph)*e; if(k >= 1) C.tw = null}
  else{if(!ptrs.size){const k = Math.pow(.9, dt*60); C.th += C.vth*dt*60; C.ph += C.vph*dt*60; C.vth *= k; C.vph *= k; if(Math.abs(C.vth) < 1e-5) C.vth = 0; if(Math.abs(C.vph) < 1e-5) C.vph = 0}
   C.rT = Math.min(5, Math.max(.32, C.rT)); C.r += (C.rT - C.r)*Math.min(1, dt*10)}
  C.ph = Math.min(1.5, Math.max(.22, C.ph));
  camera.position.set(C.t.x + C.r*Math.sin(C.ph)*Math.sin(C.th), C.t.y + C.r*Math.cos(C.ph), C.t.z + C.r*Math.sin(C.ph)*Math.cos(C.th)); camera.lookAt(C.t);
  if(!glb.on){
   const om = S.speed/3.6/R*dt; WR.spin.rotation.z -= om; WF.spin.rotation.z -= om;
   twist.rotation.z += ((S.thr && S.on ? -.45 : 0) - twist.rotation.z)*Math.min(1, dt*14);
   brakeI += ((S.brake ? 1 : 0) - brakeI)*Math.min(1, dt*16); lev.rotation.y = brakeI*.28;
   foldT += (foldGoal - foldT)*Math.min(1, dt*2.8); fold.rotation.z = ease(Math.min(1, Math.max(0, foldT)))*FOLD_MAX;
   foldPulse = Math.max(0, foldPulse - dt*.4); mat.fold.emissiveIntensity = foldPulse > 0 ? (.5 + .5*Math.sin(now/110))*foldPulse*2 : 0;
   for(const [a, b] of syncs) if(a && b){b.position.copy(a.position); b.quaternion.copy(a.quaternion)}
   const lightOn = S.on && S.light; haloI += ((lightOn ? 1 : 0) - haloI)*Math.min(1, dt*7);
   mat.halo.emissiveIntensity = .05 + haloI*4.2; haloRing.material.opacity = haloI; haloGlow.material.opacity = haloI*.55; spot.intensity = haloI*8;
   const tgt = S.brake ? 1 : lightOn ? .42 : S.on ? .12 : .03; tailI += (tgt - tailI)*Math.min(1, dt*12); mat.tailL.emissiveIntensity = tailI*4.5; tailGlow.material.opacity = Math.max(0, tailI - .08);
   const ph = Math.floor(now/500) % 2 === 0, on = S.on && ph, Lb = on && (S.blink === 'L' || S.blink === 'H'), Rb = on && (S.blink === 'R' || S.blink === 'H');
   mat.ambL.emissiveIntensity = Lb ? 3.4 : 0; mat.ambR.emissiveIntensity = Rb ? 3.4 : 0; gL.material.opacity = Lb ? .95 : 0; gR.material.opacity = Rb ? .95 : 0;
   if(dashDirty || (now - dashLast > 250 && S.on)){drawDash(now); dashDirty = false; dashLast = now}
  }
  renderer.render(scene, camera); updHotspots(now, w, h);
  if(firstFrame){firstFrame = false; $('#loading3d').classList.add('done')}
 };
}
