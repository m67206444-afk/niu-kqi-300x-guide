// App shell: dashboard card, controls, physics, every tab's content, routing, boot.
import {$, $$, esc, store, toast, beep, hooks, emit, nav, S, M, modeObj, capOf, rangeOf, cap, modeTag, tg} from './core.js';
import * as D from './data-kqi300x.js';
import {initCharts} from './charts-d3.js';
import {initBLE} from './ble-niu.js';

const setLog = html => $('#log').innerHTML = html;

/* ================= DASHBOARD CARD ================= */
$('#d-batt').innerHTML = '<i></i><i></i><i></i><i></i>';
function renderDash(){
 $('#dash').classList.toggle('off', !S.on);
 const sp = S.unit === 'kmh' ? S.speed : S.speed*0.6214, errOn = !!(S.err && S.on);
 $('#d-speed').textContent = errOn ? 'E' + S.err : Math.round(sp);
 $('#d-speed').classList.toggle('d-err', errOn);
 $('#d-unit').textContent = S.unit === 'kmh' ? 'km/h' : 'mph';
 const dm = $('#d-mode'), mt = modeTag(); dm.className = 'd-mode m-' + mt.k; dm.textContent = mt.t;
 $('#dash').classList.toggle('moving', S.on && S.speed > .5);
 $('#d-modeHe').textContent = modeObj(S.mode).he + (S.activated ? '' : ' · מוגבל 15');
 const bars = Math.ceil(S.batt/25); $$('#d-batt i').forEach((b, i) => b.classList.toggle('on', i < bars));
 $('#d-batt').classList.toggle('low', S.batt <= 25); $('#d-pct').textContent = Math.round(S.batt) + '%';
 const L = S.blink === 'L' || S.blink === 'H', R = S.blink === 'R' || S.blink === 'H';
 const ic = (id, cls) => $(id).setAttribute('class', 'i' + (cls ? ' ' + cls : ''));
 ic('#d-l', L && 'lit amb blink'); ic('#d-r', R && 'lit amb blink'); ic('#d-light', S.light && 'lit');
 ic('#d-bt', S.paired ? 'lit blue' : S.on ? 'lit blue blink' : ''); ic('#d-walk', S.mode === 'ped' && 'lit'); ic('#d-warn', S.err && 'lit red blink');
 $('#pwr').classList.toggle('is-on', S.on); $('#pwrLbl').textContent = S.on ? 'דלוק' : 'כבוי';
 $('#bFold').setAttribute('aria-pressed', S.folded); $('#bFold').lastChild.textContent = S.folded ? 'פתיחה' : 'קיפול';
 $('#bPair').setAttribute('aria-pressed', S.paired);
 renderExplain(); emit('state');
}
function renderExplain(){
 const li = (k, t) => `<li><kbd>${k}</kbd><span>${t}</span></li>`; let h = '';
 if(!S.on){h = li('קצרה', 'הדלקת הקורקינט') + li('ארוכה', 'גם מדליקה (הכיבוי הוא בהחזקה כשהוא דלוק)'); $('#ex-title').textContent = 'הקורקינט כבוי'}
 else if(S.mode === 'ped'){h = li('קצרה', 'יציאה ממצב הולך רגל וחזרה ל' + modeObj(S.prevMode).he) + li('ארוכה', 'כיבוי'); $('#ex-title').textContent = 'מצב הולך רגל — עד 6 קמ״ש'}
 else{
  const o = ['eco', 'sport', 'custom'], nx = o[(o.indexOf(S.mode) + 1) % 3];
  h = li('קצרה ×1', S.activated ? 'מעבר למצב ' + modeObj(nx).he + ' (' + capOf(nx) + ' קמ״ש)' : 'לא זמין עד שתפעילו את הקורקינט (אפליקציה או 200 מ׳)')
   + li('כפולה ×2', S.light ? 'כיבוי פנס ה-Halo והפנס האחורי' : 'הדלקת פנס ה-Halo והפנס האחורי')
   + li('משולשת ×3', 'החלפת יחידות ל-' + (S.unit === 'kmh' ? 'mph' : 'km/h'))
   + li('חמש ×5', 'מצב הולך רגל, עד 6 קמ״ש')
   + li('ארוכה', 'כיבוי הקורקינט');
  $('#ex-title').textContent = 'דלוק · ' + modeObj(S.mode).he + ' · עד ' + cap() + ' קמ״ש';
 }
 h += li('איתות', 'לחיצה: איתות לכיוון. כפולה: אורות חירום');
 $('#ex-list').innerHTML = h;
}

/* ================= ACTIONS ================= */
function powerOn(){if(S.on) return; S.on = true; beep(1400, .07, 2); setLog('<b>הקורקינט דלוק.</b> סמל הבלוטות׳ מהבהב עד שתצמדו לאפליקציה.'); renderDash()}
function powerOff(){if(!S.on) return; if(S.live){toast('במצב חי הקורקינט נשלט מהכפתור האמיתי'); return} S.on = false; S.thr = false; S.light = false; S.blink = null; beep(700, .12); setLog('<b>כבוי.</b> החזקה ארוכה מכבה את הקורקינט.'); renderDash()}
function shortPresses(n){
 if(!S.on) return;
 if(S.mode === 'ped'){S.mode = S.prevMode; beep(); setLog('<b>יציאה ממצב הולך רגל.</b> חזרה ל' + modeObj(S.mode).he + '.'); return renderDash()}
 if(n === 1){
  if(!S.activated){beep(500, .15); toast('קורקינט שלא הופעל מוגבל ל-15 קמ״ש ולא מחליף מצבים'); setLog('<b>לחיצה קצרה:</b> מצב לא הוחלף — הקורקינט עוד לא הופעל.'); return}
  const o = ['eco', 'sport', 'custom']; S.mode = o[(o.indexOf(S.mode) + 1) % 3]; beep(); setLog('<b>לחיצה קצרה:</b> מצב ' + modeObj(S.mode).he + ' (' + modeObj(S.mode).en + '), עד ' + cap() + ' קמ״ש.');
 }else if(n === 2){S.light = !S.light; beep(1200, .06, 2); setLog('<b>לחיצה כפולה:</b> פנס ' + (S.light ? 'הודלק — טבעת ה-Halo זוהרת.' : 'כובה.'))}
 else if(n === 3){S.unit = S.unit === 'kmh' ? 'mph' : 'kmh'; beep(1200, .05, 3); setLog('<b>3 לחיצות:</b> יחידות המהירות עכשיו ' + (S.unit === 'kmh' ? 'קמ״ש' : 'מייל לשעה') + '.')}
 else if(n === 5){S.prevMode = S.mode; S.mode = 'ped'; beep(1000, .05, 5); setLog('<b>5 לחיצות:</b> מצב הולך רגל. המהירות מוגבלת ל-6 קמ״ש. לחיצה קצרה יוצאת.')}
 else setLog('<b>' + n + ' לחיצות:</b> אין פעולה לצירוף הזה. נסו 1, 2, 3 או 5.');
 renderDash();
}

/* --- press engine: touch + mouse + keyboard, no ghost clicks --- */
function pressable(el, {down, up}){
 let lastTouch = 0, active = false;
 const d = e => {if(e.type === 'mousedown'){if(Date.now() - lastTouch < 700 || e.button !== 0) return}else if(e.type === 'touchstart'){lastTouch = Date.now(); e.preventDefault()}
  if(active) return; active = true; el.classList.add('held'); down()};
 const u = e => {if(e.type && e.type.startsWith('mouse') && Date.now() - lastTouch < 700) return; if(!active) return; active = false; el.classList.remove('held'); up(e.type === 'touchcancel' || e.type === 'mouseleave')};
 el.addEventListener('touchstart', d, {passive:false}); el.addEventListener('touchend', u); el.addEventListener('touchcancel', u);
 el.addEventListener('mousedown', d); el.addEventListener('mouseup', u); el.addEventListener('mouseleave', u);
 el.addEventListener('keydown', e => {if((e.key === ' ' || e.key === 'Enter') && !e.repeat){e.preventDefault(); d(e)}});
 el.addEventListener('keyup', e => {if(e.key === ' ' || e.key === 'Enter'){e.preventDefault(); u(e)}});
 el.addEventListener('contextmenu', e => e.preventDefault());
}
{// power button: short ×1/×2/×3/×5 (450 ms window) and long press (1.5 s ring)
 const LONG = 1500, ring = $('#pwrRing'), C = 339.3; let t0 = 0, raf = 0, longT = 0, fired = false, count = 0, resT = 0;
 const anim = () => {const p = Math.min(1, (performance.now() - t0)/LONG); ring.style.strokeDashoffset = C*(1 - p); if(p < 1) raf = requestAnimationFrame(anim)};
 const dots = n => $('#dots').innerHTML = '<i></i>'.repeat(Math.min(n, 6));
 pressable($('#pwr'), {
  down(){t0 = performance.now(); fired = false; cancelAnimationFrame(raf); raf = requestAnimationFrame(anim);
   longT = setTimeout(() => {fired = true; clearTimeout(resT); count = 0; dots(0); if(S.on) powerOff(); else powerOn()}, LONG)},
  up(cancel){clearTimeout(longT); cancelAnimationFrame(raf); ring.style.transition = 'stroke-dashoffset .25s'; ring.style.strokeDashoffset = C; setTimeout(() => ring.style.transition = '', 260);
   if(fired || cancel) return;
   if(!S.on){powerOn(); return}
   count++; dots(count); clearTimeout(resT); resT = setTimeout(() => {const n = count; count = 0; dots(0); shortPresses(n)}, 450)}
 });
}
pressable($('#bThr'), {down(){S.thr = true; if(S.folded) toast('פתחו את הקורקינט לפני רכיבה'); else if(!S.on) toast('הדליקו את הקורקינט קודם'); else if(S.speed < 4 && !S.app.zero) toast('דחפו ברגל עד 4 קמ״ש — רק אז המנוע מתחיל לעבוד (או הפעילו ״התחלה מאפס״ בלשונית האפליקציה)')}, up(){S.thr = false}});
pressable($('#bBrake'), {down(){S.brake = true; setLog('<b>בלימה:</b> אור הבלם האחורי דולק. בלימה חדה מסוכנת — שמרו על מהירות מתונה.'); emit('state')}, up(){S.brake = false; emit('state')}});
$('#bKick').addEventListener('click', () => {if(S.folded) return toast('פתחו את הקורקינט קודם'); S.speed = Math.max(S.speed, 6); setLog('<b>דחיפה ברגל:</b> עכשיו אפשר לסובב את המצערת.')});
function blinkBtn(el, side){let n = 0, t = 0; el.addEventListener('click', () => {if(!S.on) return toast('האיתותים עובדים רק כשהקורקינט דלוק'); n++; clearTimeout(t); t = setTimeout(() => {
 if(n >= 2){S.blink = S.blink === 'H' ? null : 'H'; setLog('<b>לחיצה כפולה על איתות:</b> אורות חירום ' + (S.blink ? 'הודלקו.' : 'כובו.'))}
 else{S.blink = S.blink === side ? null : side; setLog(S.blink ? '<b>איתות ' + (side === 'L' ? 'שמאלה' : 'ימינה') + '.</b> לחיצה נוספת מכבה.' : '<b>איתות כובה.</b>')}
 n = 0; beep(900, .04); renderDash()}, 330)})}
blinkBtn($('#bL'), 'L'); blinkBtn($('#bR'), 'R');
$('#bFold').addEventListener('click', () => {if(S.speed > 1) return toast('עצרו לגמרי לפני קיפול'); S.folded = !S.folded;
 setLog(S.folded ? '<b>קיפול:</b> מרימים את תפס הבטיחות, פותחים את ידית הקיפול ומושכים את העמוד אחורה עד שהוו ננעל באבזם הכנף.' : '<b>פתיחה:</b> לוחצים על האבזם האחורי, מרימים את העמוד וסוגרים את ידית הקיפול.');
 emit('fold'); renderDash()});
$('#bPair').addEventListener('click', () => {if(!S.on) return toast('הדליקו את הקורקינט — סמל הבלוטות׳ יתחיל להבהב');
 S.paired = !S.paired; if(S.paired && !S.activated){S.activated = true; toast('מחובר לאפליקציה. מגבלת 15 קמ״ש הוסרה')}
 setLog(S.paired ? '<b>מצומד לאפליקציית NIU.</b> אפשר להדליק ולכבות גם מהאפליקציה.' : '<b>הצימוד נותק.</b>'); renderDash()});
$('#bClr').addEventListener('click', () => {S.err = null; setLog('<b>התקלה נוקתה מהצג.</b>'); renderDash()});

/* ================= PHYSICS ================= */
let lastT = performance.now(), dashT = 0;
function physics(now){
 const dt = Math.min(.05, (now - lastT)/1000); lastT = now; const v0 = S.speed;
 const blocked = S.err && (D.CODES.find(c => c.c === S.err) || {}).u === 'stop';
 if(S.thr && S.on && !S.folded && (S.speed >= 4 || S.app.zero) && !blocked && S.batt > 0){const c = cap(); S.speed = S.speed < c ? Math.min(c, S.speed + 6.5*dt*(1 - S.speed/(c*1.25)) + .6*dt) : Math.max(c, S.speed - 8*dt)}
 else if(S.brake){S.speed = Math.max(0, S.speed - 15*dt); if(S.on && S.speed > 2) S.batt = Math.min(100, S.batt + .002)}
 else S.speed = Math.max(0, S.speed - (S.app.regen === 'strong' ? 1.5 + S.speed*.05 : .6 + S.speed*.03)*dt);
 if(S.speed > 0){const dm = S.speed/3.6*dt; S.dist += dm;
  if(S.on && S.thr && !S.live) S.batt = Math.max(0, S.batt - (100/rangeOf(S.mode))*dm/1000*40); // ×40 so the drop is visible in the demo
  if(S.on && !S.activated && S.dist >= 200){S.activated = true; beep(1500, .08, 3); toast('רכבתם 200 מ׳ — מגבלת 15 קמ״ש הוסרה'); setLog('<b>הקורקינט הופעל.</b> עכשיו אפשר להחליף מצבים בלחיצה קצרה.')}}
 if(S.thr && S.on && S.speed >= 4 && blocked && now - S.hintKick > 3000){S.hintKick = now; toast('קוד ' + S.err + ': המנוע מושבת בהדגמה עד ניקוי התקלה')}
 if(Math.round(v0) !== Math.round(S.speed) || now - dashT > 1000){dashT = now; renderDash()}
}

/* ================= COMBO GUIDE ================= */
{const t = n => '<span class="taps">' + (n === 'L' ? '<i class="long"></i>' : '<i></i>'.repeat(n)) + '</span>';
 $('#combo').innerHTML = D.COMBOS.map(([n, x]) => `<div>${t(n)}<span>${x}</span></div>`).join('')}

/* ================= ERROR FINDER ================= */
{const chips = $('#chips');
 chips.innerHTML = D.CODES.map(e => `<button type="button" data-c="${e.c}" data-u="${e.u}" aria-label="קוד ${e.c}: ${esc(e.t)}">${e.c}</button>`).join('');
 const show = e => {$$('#chips button').forEach(b => b.classList.toggle('sel', !!e && b.dataset.c === e.c));
  if(!e){$('#ecard').innerHTML = '<div class="empty">לא מצאנו קוד כזה. בדקו את המספר על הצג — הקודים: 01–08, 10–13, 31–42.</div>'; return}
  const u = D.URG[e.u];
  $('#ecard').innerHTML = `<div class="ecard"><div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap"><span class="code">${e.c}</span><div><h3 style="font-size:20px">${esc(e.t)}</h3><span class="pill">רכיב: ${esc(e.g)}</span></div></div>
   <span class="urg ${e.u}"><svg class="i"><use href="#${u.ic}"/></svg>${u.he}</span>
   <ol>${e.s.map(x => '<li>' + esc(x) + '</li>').join('')}</ol>
   <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="button" id="demoErr"><svg class="i"><use href="#i-cube"/></svg>הדגם קוד זה על הצג</button></div></div>`;
  $('#demoErr').onclick = () => {S.err = e.c; if(!S.on) powerOn(); setLog('<b>הדגמת קוד ' + e.c + ':</b> ' + esc(e.t) + '. נורית האזהרה מהבהבת והקוד מוצג במקום המהירות.'); renderDash(); go('sim'); nav.setCam('dash')}};
 chips.addEventListener('click', ev => {const b = ev.target.closest('button'); if(!b) return; const e = D.CODES.find(x => x.c === b.dataset.c); $('#q').value = e.c; show(e)});
 $('#q').addEventListener('input', () => {const v = $('#q').value.trim(); if(!v){$('#ecard').innerHTML = ''; $$('#chips button').forEach(b => {b.hidden = false; b.classList.remove('sel')}); return}
  const n = v.replace(/\D/g, ''); const hits = D.CODES.filter(e => n ? (e.c === n.padStart(2, '0') || e.c.startsWith(n)) : (e.t.includes(v) || e.g.includes(v)));
  $$('#chips button').forEach(b => b.hidden = !hits.some(h => h.c === b.dataset.c));
  const exact = n && D.CODES.find(e => e.c === n.padStart(2, '0')); show(exact || hits[0] || null)});
}

/* ================= LISTS (quick start, care) ================= */
{const L = (id, a) => $(id).innerHTML = a.map(([p, s]) => `<li><p>${p}${s ? '<small>' + s + '</small>' : ''}</p></li>`).join('');
 const W = (id, a, ic = 'i-warn') => $(id).innerHTML = a.map(x => `<li><svg class="i"><use href="#${Array.isArray(x) ? x[0] : ic}"/></svg><span>${Array.isArray(x) ? x[1] : x}</span></li>`).join('');
 const W2 = (id, a) => $(id).innerHTML = a.map(([ic, x, k]) => `<li><svg class="i"><use href="#${ic}"/></svg><span>${x}${k ? ' ' + tg(k) : ''}</span></li>`).join('');
 W('#box', D.BOX); L('#st-asm', D.ST_ASM); L('#st-app', D.APP_STEPS); L('#st-ride', D.ST_RIDE); L('#st-fold', D.ST_FOLD); L('#st-unfold', D.ST_UNFOLD);
 W('#warns', D.WARNS); W('#chg', D.CHARGE_RULES); W('#water', D.WATER);
 W2('#rangeTips', D.RANGE_TIPS); W2('#careTips', D.CARE_TIPS)}

/* ================= CHECKLISTS (saved in localStorage) ================= */
{let st = store.get('kqi-checks', {});
 const pct = (arr, pg) => $(pg).style.width = (arr.filter(([k]) => st[k]).length/arr.length*100) + '%';
 const draw = (id, arr, pg) => {$(id).innerHTML = arr.map(([k, t]) => `<li><label><input type="checkbox" data-k="${k}" ${st[k] ? 'checked' : ''}><span>${t}</span></label></li>`).join(''); pct(arr, pg)};
 const all = () => {draw('#ck1', D.CHECK_RIDE, '#pg1'); draw('#ck2', D.CHECK_MAINT, '#pg2')}; all();
 document.addEventListener('change', e => {const k = e.target.dataset && e.target.dataset.k; if(!k) return; st[k] = e.target.checked; store.set('kqi-checks', st); pct(D.CHECK_RIDE, '#pg1'); pct(D.CHECK_MAINT, '#pg2')});
 $('#ckReset').onclick = () => {st = {}; store.set('kqi-checks', st); all(); toast('הסימונים נוקו')}}

/* ================= ABOUT ================= */
$('#heroStats').innerHTML = D.HERO.map(([n, u, l, t]) => `<div class="hs-stat"><b class="num">${n}<small>${u}</small></b><span>${l}</span>${tg(t)}</div>`).join('');
$('#feat').innerHTML = D.FEAT.map(x => `<article class="fcard" style="--c:${x.c}"><div class="fc-ic"><svg class="i"><use href="#${x.ic}"/></svg></div><h3>${x.t}</h3><p>${x.b}</p><div class="facts">${x.f.map(([a, b, t]) => `<span><small>${a}</small><b>${b}</b>${tg(t)}</span>`).join('')}</div></article>`).join('');
$('#modesGuide').innerHTML = D.MODE_GUIDE.map(([n, s, ic, t, k]) => `<div class="mg"><div class="mg-h"><svg class="i"><use href="#${ic}"/></svg><b>${n}</b><span class="num">${s}</span></div><p>${t}</p>${tg(k)}</div>`).join('');
$('#specs').innerHTML = D.SPECS.map(([a, b, c, t]) => `<div class="spec"><span>${a} ${tg(t)}</span><b>${b}</b>${c ? '<small>' + c + '</small>' : ''}</div>`).join('');
{const draw = q => {const h = D.FAQ.filter(([a, b]) => !q || a.includes(q) || b.includes(q));
  $('#faq').innerHTML = h.length ? h.map(([a, b]) => `<details class="faq"><summary>${a}</summary><p>${b}</p></details>`).join('') : '<div class="empty">אין שאלה שמתאימה לחיפוש. נסו מילה אחרת, למשל ״סוללה״.</div>'};
 draw(''); $('#fq').addEventListener('input', e => draw(e.target.value.trim()))}

/* ================= NIU APP (live simulated settings) ================= */
const saveApp = () => {store.set('kqi-app', S.app); renderDash(); emit('model')};
{const A = S.app;
 const CTL = {
  dyn:`<div class="slider"><label for="dynIn"><span>מהירות מרבית ב-Dynamic</span><span class="num" id="dynOut">${A.dynMax} קמ״ש</span></label><input type="range" id="dynIn" min="10" max="38" value="${A.dynMax}"></div>`,
  regen:`<div class="seg" role="group" aria-label="עוצמת בלימה רגנרטיבית" id="regenSeg"><button type="button" data-r="strong" aria-pressed="${A.regen === 'strong'}">חזקה</button><button type="button" data-r="weak" aria-pressed="${A.regen === 'weak'}">חלשה</button></div>`,
  zero:`<label class="tgl"><input type="checkbox" id="zeroIn" ${A.zero ? 'checked' : ''}><span>התחלה מאפס (בלי דחיפה)</span></label>`,
  lim:`<label class="tgl"><input type="checkbox" id="limIn" ${A.limit80 ? 'checked' : ''}><span>הגבלת טעינה ל-80%</span></label>`};
 $('#appGrid').innerHTML = D.APP_CARDS.map(x => `<article class="fcard" style="--c:${x.c}"><div class="fc-ic"><svg class="i"><use href="#${x.ic}"/></svg></div><h3>${x.t} ${tg(x.k)}</h3><p>${x.b}</p>${x.ctl ? '<div class="ctl">' + CTL[x.ctl] + '</div>' : ''}</article>`).join('')
  + '<p class="src" style="grid-column:1/-1">ההגדרות כאן משפיעות על הסימולטור בלבד. בקורקינט עצמו משנים אותן באפליקציית NIU.</p>';
 $('#dynIn').oninput = e => {A.dynMax = +e.target.value; $('#dynOut').textContent = A.dynMax + ' קמ״ש'; saveApp()};
 $$('#regenSeg button').forEach(b => b.onclick = () => {A.regen = b.dataset.r; $$('#regenSeg button').forEach(x => x.setAttribute('aria-pressed', x === b)); saveApp(); toast('בלימה רגנרטיבית: ' + (A.regen === 'strong' ? 'חזקה' : 'חלשה'))});
 $('#zeroIn').onchange = e => {A.zero = e.target.checked; saveApp(); toast(A.zero ? 'התחלה מאפס: המצערת עובדת גם מעמידה' : 'התחלה בדחיפה: דחפו ל-4 קמ״ש')};
 $('#limIn').onchange = e => {A.limit80 = e.target.checked; saveApp(); toast(A.limit80 ? 'הטעינה תיעצר ב-80%' : 'טעינה מלאה עד 100%')}}

/* ================= THEME / ROUTING / LABELS ================= */
function setTheme(t){document.documentElement.dataset.theme = t; store.set('kqi-theme2', t); $('#themeBtn use').setAttribute('href', t === 'dark' ? '#i-sun' : '#i-moon'); emit('theme', t)}
setTheme(store.get('kqi-theme2', 'dark'));
$('#themeBtn').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
const VIEWS = ['sim', 'about', 'app', 'codes', 'care', 'start'];
function go(v){if(!VIEWS.includes(v)) v = 'sim'; if(v === nav.curView) return; nav.curView = v;
 $$('.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
 $$('nav.bn button').forEach(b => b.dataset.v === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
 if(location.hash !== '#' + v) history.replaceState(null, '', '#' + v); window.scrollTo({top:0}); emit('view', v)}
nav.go = go;
$$('nav.bn button').forEach(b => b.addEventListener('click', () => go(b.dataset.v)));
document.addEventListener('click', e => {const g = e.target.closest('[data-go]'); if(g) go(g.dataset.go)});
addEventListener('hashchange', () => go(location.hash.slice(1)));
$('#lblTgl').addEventListener('click', e => {const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); $('#hsLayer').classList.toggle('nolabels', !on); store.set('kqi-labels', on)});
if(store.get('kqi-labels', true) === false){$('#lblTgl').setAttribute('aria-pressed', 'false'); $('#hsLayer').classList.add('nolabels')}

/* ================= BOOT ================= */
go((location.hash || '#sim').slice(1));
renderDash();
try{initCharts()}catch(e){console.warn('charts init failed', e)}
try{initBLE()}catch(e){console.warn('BLE init failed', e)}
let render3D = null;
const fail3D = e => {console.warn('3D init failed', e); $('#fallback3d').style.display = 'grid'; $('#loading3d').classList.add('done')};
import('./scooter-3d.js').then(m => {try{render3D = m.init3D()}catch(e){fail3D(e)}}).catch(fail3D);
const loop = now => {physics(now);
 if(render3D && nav.curView === 'sim' && !document.hidden){try{render3D(now)}catch(e){render3D = null; fail3D(e)}}
 requestAnimationFrame(loop)};
requestAnimationFrame(loop);
