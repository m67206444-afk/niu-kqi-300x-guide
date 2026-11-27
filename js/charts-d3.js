// D3 charts and gauges for the Care tab. D3 7.9.0 is loaded as a classic script (global `d3`).
import {$, $$, S, M, capOf, hooks} from './core.js';
import {MODES, STYLES} from './data-kqi300x.js';

export function initCharts(){
 const d3 = window.d3;
 if(!d3){$$('#v-care .fig').forEach(f => f.innerHTML = '<div class="empty">לא הצלחנו לטעון את ספריית הגרפים. בדקו חיבור לאינטרנט ורעננו.</div>'); return}
 const tip = $('#tip'); let tipT = 0;
 const hideTip = () => tip.style.opacity = 0;
 const showTip = (e, html) => {tip.innerHTML = html; tip.style.opacity = 1; const pt = e.touches ? e.touches[0] : e, x = pt.clientX, y = pt.clientY;
  const r = tip.getBoundingClientRect(); tip.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x - r.width/2)) + 'px'; tip.style.top = Math.max(8, y - r.height - 14) + 'px';
  clearTimeout(tipT); if(e.pointerType === 'touch' || e.type === 'click') tipT = setTimeout(hideTip, 2600)};
 const fmtH = h => {const m = Math.round(h*60); return Math.floor(m/60) + ':' + String(m % 60).padStart(2, '0')};
 const seen = new Set();
 // redraw on width change only (the tab may be hidden → width 0)
 const observe = (sel, draw) => {const f = $(sel); let w0 = 0; new ResizeObserver(() => {const w = f.clientWidth; if(!w){w0 = 0; return} if(w !== w0){w0 = w; draw()}}).observe(f); return () => {if(f.clientWidth) draw()}};

 /* ---------- 1. ride modes comparison (single series → no legend; title names it) ---------- */
 let metric = 'speed';
 const metricInfo = {
  speed:{u:'קמ״ש', note:'מהירות מרבית בכל מצב לפי NIU. הולך רגל ו-E-Save מהמדריך; ספורט — 32 קמ״ש בכביש; Dynamic — עד 38 קמ״ש בשטח פרטי, מוגדר באפליקציה. בגרסה האירופית: 25 קמ״ש.', f:d3.format('.0f')},
  range:{u:'ק״מ', note:'טווח בפועל של ה-300X בשלושה סגנונות רכיבה (ERideHero, רוכב 80 ק״ג). הקו המקווקו: 60 ק״מ שמצהירה NIU בתנאים אידיאליים.', f:d3.format('.1f')},
  use:{u:'% לק״מ', note:'כמה אחוזי סוללה יורדים בכל קילומטר בכל סגנון, לפי אותם מבחנים. פחות = חסכוני יותר.', f:d3.format('.1f')}};
 const modeData = () => metric === 'speed' ? MODES.map(o => ({...o, v:capOf(o.k)})) : STYLES.map(o => ({...o, v:metric === 'range' ? o.v : 100/o.v}));
 const drawModes = observe('#fModes', () => {
  const fig = $('#fModes'), svg = d3.select('#fModes svg'), W = fig.clientWidth, H = fig.clientHeight, lab = W < 420 ? 78 : 104, pad = {t:12, r:lab, b:28, l:44};
  const data = modeData(), mi = metricInfo[metric], m = M();
  const max = metric === 'range' ? Math.max(m.rangeMfr, d3.max(data, d => d.v)) : d3.max(data, d => d.v);
  const x = d3.scaleLinear().domain([0, max*1.08]).nice().range([W - pad.r, pad.l]);   // RTL: bars grow from the right
  const y = d3.scaleBand().domain(data.map(d => d.k)).range([pad.t, H - pad.b]).padding(.32);
  const first = !seen.has('modes'); seen.add('modes');
  svg.attr('viewBox', `0 0 ${W} ${H}`);
  svg.selectAll('g.grid').data([0]).join('g').attr('class', 'grid').attr('transform', `translate(0,${H - pad.b})`)
   .call(d3.axisBottom(x).ticks(W < 420 ? 3 : 5).tickSize(-(H - pad.t - pad.b)).tickFormat('')).call(g => g.select('.domain').remove());
  svg.selectAll('g.ax').data([0]).join('g').attr('class', 'ax').attr('transform', `translate(0,${H - pad.b})`)
   .call(d3.axisBottom(x).ticks(W < 420 ? 3 : 5).tickSizeOuter(0)).call(g => g.select('.domain').remove());
  const t = svg.transition().duration(first ? 800 : 500).ease(d3.easeCubicOut);
  svg.selectAll('rect.bar').data(data, d => d.k).join(en => en.append('rect').attr('class', 'bar').attr('x', x(0)).attr('width', 0).attr('rx', 4), u => u, ex => ex.transition(t).attr('width', 0).attr('x', x(0)).remove())
   .classed('cur', d => metric === 'speed' ? d.k === S.mode : d.k === 'custom').attr('y', d => y(d.k)).attr('height', y.bandwidth())
   .on('pointermove click', (e, d) => showTip(e, `<b>${d.he} — ${d.en}</b>${mi.f(d.v)} ${mi.u}${d.k === 'custom' && metric === 'speed' ? '<br>עד 38, בשטח פרטי; נקבע באפליקציה' : ''}${metric === 'speed' && d.k === S.mode ? '<br>המצב הפעיל בסימולטור' : ''}`))
   .on('pointerleave', e => {if(e.pointerType !== 'touch') hideTip()})
   .transition(t).attr('x', d => x(d.v)).attr('width', d => x(0) - x(d.v));
  svg.selectAll('text.cat').data(data, d => d.k).join('text').attr('class', 'bar-l cat').attr('text-anchor', 'start').attr('dominant-baseline', 'middle')
   .attr('x', W - pad.r + 10).attr('y', d => y(d.k) + y.bandwidth()/2).text(d => metric === 'speed' && d.k === 'custom' ? 'Dynamic' : d.he);
  svg.selectAll('text.val').data(data, d => d.k).join(en => en.append('text').attr('class', 'bar-l val').attr('x', x(0)))
   .attr('text-anchor', 'end').attr('dominant-baseline', 'middle').attr('y', d => y(d.k) + y.bandwidth()/2)
   .text(d => mi.f(d.v) + (W < 420 ? '' : ' ' + mi.u)).transition(t).attr('x', d => x(d.v) - 8);
  const ref = metric === 'range' ? [m.rangeMfr] : [];
  svg.selectAll('line.ref').data(ref).join('line').attr('class', 'ref').attr('y1', pad.t - 4).attr('y2', H - pad.b).transition(t).attr('x1', d => x(d)).attr('x2', d => x(d));
  svg.selectAll('text.ref-l').data(ref).join('text').attr('class', 'ref-l').attr('text-anchor', 'start').attr('y', pad.t + 2).text(d => 'יצרן: ' + d + ' ק״מ').transition(t).attr('x', d => x(d) + 6);
  $('#metricNote').textContent = mi.note;
 });
 $$('#metricSeg button').forEach(b => b.addEventListener('click', () => {metric = b.dataset.m; $$('#metricSeg button').forEach(x => x.setAttribute('aria-pressed', x === b)); drawModes()}));
 let lastMode = S.mode; hooks.state.push(() => {if(S.mode !== lastMode){lastMode = S.mode; if(metric === 'speed') d3.selectAll('#fModes rect.bar').classed('cur', d => d.k === S.mode)}});

 /* ---------- 2. charging curve (modelled shape: fast to 80%, slow to 100%) ---------- */
 const K = 3, A = .62;
 const pctAt = (t, T) => {const a = A*T; if(t <= a) return 80*t/a; const u = Math.min(1, (t - a)/(T - a)); return 80 + 20*(1 - Math.exp(-K*u))/(1 - Math.exp(-K))};
 const tAt = (p, T) => {const a = A*T; if(p <= 80) return p/80*a; const q = Math.min(.9999, (p - 80)/20*(1 - Math.exp(-K))); return a + (T - a)*(-Math.log(1 - q)/K)};
 const drawCharge = observe('#fCharge', () => {
  const fig = $('#fCharge'), svg = d3.select('#fCharge svg'), W = fig.clientWidth, H = fig.clientHeight, pad = {t:16, r:16, b:34, l:44}, m = M(), T = m.chargeH, p = +$('#battIn').value;
  const x = d3.scaleLinear().domain([0, 7]).range([pad.l, W - pad.r]), y = d3.scaleLinear().domain([0, 100]).range([H - pad.b, pad.t]);
  const pts = d3.range(0, T + 1e-9, T/120).map(t => [t, pctAt(t, T)]), tc = tAt(p, T);
  const first = !seen.has('chg'); seen.add('chg'); svg.attr('viewBox', `0 0 ${W} ${H}`);
  svg.selectAll('g.grid').data([0]).join('g').attr('class', 'grid').attr('transform', `translate(${pad.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - pad.l - pad.r)).tickFormat('')).call(g => g.select('.domain').remove());
  svg.selectAll('g.ax.x').data([0]).join('g').attr('class', 'ax x').attr('transform', `translate(0,${H - pad.b})`).call(d3.axisBottom(x).ticks(W < 420 ? 4 : 7).tickFormat(d => d + ' ש׳').tickSizeOuter(0));
  svg.selectAll('g.ax.y').data([0]).join('g').attr('class', 'ax y').attr('transform', `translate(${pad.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d => d + '%')).call(g => g.select('.domain').remove());
  svg.selectAll('line.ref').data([80]).join('line').attr('class', 'ref').attr('x1', pad.l).attr('x2', W - pad.r).attr('y1', d => y(d)).attr('y2', d => y(d));
  svg.selectAll('text.ref-l').data([80]).join('text').attr('class', 'ref-l').attr('x', pad.l + 6).attr('y', d => y(d) - 6).text(W < 420 ? '' : 'הגבלת טעינה 80% (באפליקציה)');
  const mk = [[T, 'NIU: ' + T + ' ש׳'], [m.chargeMeas, 'נמדד: ' + m.chargeMeas]];
  svg.selectAll('line.mk').data(mk).join('line').attr('class', 'ref mk').attr('y1', pad.t + 30).attr('y2', H - pad.b).attr('x1', d => x(d[0])).attr('x2', d => x(d[0]));
  svg.selectAll('text.mk-l').data(mk).join('text').attr('class', 'ref-l mk-l').attr('text-anchor', (d, i) => i ? 'start' : 'end').attr('x', (d, i) => x(d[0]) + (i ? 4 : -4)).attr('y', (d, i) => pad.t + 10 + (W < 520 ? i*15 : 0)).text(d => W < 420 ? d[1].split(':')[0] : d[1]);
  const rest = pts.filter(d => d[0] >= tc); rest.unshift([tc, p]);
  svg.selectAll('path.carea').data([rest]).join('path').attr('class', 'carea').attr('d', d3.area().x(d => x(d[0])).y0(H - pad.b).y1(d => y(d[1])));
  svg.selectAll('path.cdone').data([pts.filter(d => d[0] <= tc)]).join('path').attr('class', 'cdone').attr('d', d3.line().x(d => x(d[0])).y(d => y(d[1])));
  const ln = svg.selectAll('path.cline').data([rest]).join('path').attr('class', 'cline').attr('d', d3.line().x(d => x(d[0])).y(d => y(d[1])).curve(d3.curveMonotoneX));
  if(first){const L = ln.node().getTotalLength(); ln.attr('stroke-dasharray', L).attr('stroke-dashoffset', L).transition().duration(1100).ease(d3.easeCubicOut).attr('stroke-dashoffset', 0).on('end', () => ln.attr('stroke-dasharray', null))}
  svg.selectAll('circle.dot').data([0]).join('circle').attr('class', 'dot').attr('r', 8).attr('cx', x(tc)).attr('cy', y(p));
  const xh = svg.selectAll('line.xh').data([0]).join('line').attr('class', 'xh').attr('y1', pad.t).attr('y2', H - pad.b).style('opacity', 0);
  const hd = svg.selectAll('circle.hd').data([0]).join('circle').attr('class', 'hd').attr('r', 5).attr('fill', 'var(--ink)').style('opacity', 0);
  svg.selectAll('rect.hit').data([0]).join('rect').attr('class', 'hit').attr('fill', 'transparent').attr('x', pad.l).attr('y', pad.t).attr('width', W - pad.l - pad.r).attr('height', H - pad.t - pad.b)
   .on('pointermove click', e => {const [mx] = d3.pointer(e), t = Math.max(0, Math.min(T, x.invert(mx))), v = pctAt(t, T); xh.attr('x1', x(t)).attr('x2', x(t)).style('opacity', 1); hd.attr('cx', x(t)).attr('cy', y(v)).style('opacity', 1);
    showTip(e, `<b>${Math.round(v)}% סוללה</b>אחרי ${fmtH(t)} שעות טעינה מריקה${t > tc ? `<br>מעכשיו: עוד ${fmtH(t - tc)}` : ''}`)})
   .on('pointerleave', e => {xh.style('opacity', 0); hd.style('opacity', 0); if(e.pointerType !== 'touch') hideTip()});
  const rem = T - tc, to80 = p < 80 ? tAt(80, T) - tc : 0;
  $('#battK').innerHTML = [S.app.limit80 ? [p < 80 ? fmtH(to80) : '—', 'עד 80% (הגבלה פעילה)'] : [fmtH(rem), 'שעות עד 100%'], S.app.limit80 ? [fmtH(rem), 'עד 100% בלי הגבלה'] : [p < 80 ? fmtH(to80) : '—', 'שעות עד 80%'], [Math.round(p/100*48.9) + ' ק״מ', 'נותרו ברכיבה חסכונית'], [Math.round(p/100*35.9) + ' ק״מ', 'נותרו ברכיבה מהירה']]
   .map(([a, b]) => `<div class="kpi"><b>${a}</b><span>${b}</span></div>`).join('');
 });
 $('#battIn').addEventListener('input', e => {$('#battOut').textContent = e.target.value + '%'; drawCharge()});

 /* ---------- 3. gauges (status = colour + icon + text) ---------- */
 const A0 = -Math.PI*.75, A1 = Math.PI*.75;
 function gauge(sel, cfg){const prev = {v:cfg.min}; return observe(sel, () => {
  const fig = $(sel), svg = d3.select(sel + ' svg'), W = fig.clientWidth, H = fig.clientHeight, R = Math.min(W/2, H*.62) - 6, cx = W/2, cy = R + 8;
  const v = cfg.value(), a = d3.scaleLinear().domain([cfg.min, cfg.max]).range([A0, A1]).clamp(true);
  svg.attr('viewBox', `0 0 ${W} ${H}`);
  const g = svg.selectAll('g.g').data([0]).join('g').attr('class', 'g').attr('transform', `translate(${cx},${cy})`);
  const arc = d3.arc().innerRadius(R*.78).outerRadius(R).cornerRadius(4);
  g.selectAll('path.trk').data([0]).join('path').attr('class', 'trk g-track').attr('d', arc({startAngle:A0, endAngle:A1}));
  g.selectAll('path.band').data(cfg.bands()).join('path').attr('class', d => 'band ' + d[2]).attr('d', d => arc({startAngle:a(d[0]), endAngle:a(d[1])}))
   .on('pointermove click', (e, d) => showTip(e, d[3])).on('pointerleave', e => {if(e.pointerType !== 'touch') hideTip()});
  const nd = g.selectAll('line.g-needle').data([0]).join('line').attr('class', 'g-needle').attr('x1', 0).attr('y1', 0);
  g.selectAll('circle.g-hub').data([0]).join('circle').attr('class', 'g-hub').attr('r', 6);
  g.selectAll('text.g-val').data([0]).join('text').attr('class', 'g-val').attr('text-anchor', 'middle').attr('y', R*.5).text(cfg.fmt(v));
  g.selectAll('text.g-unit').data([0]).join('text').attr('class', 'g-unit').attr('text-anchor', 'middle').attr('y', R*.5 + 20).text(cfg.unit);
  const pos = val => {const t = a(val); return [Math.sin(t)*R*.86, -Math.cos(t)*R*.86]};
  nd.transition().duration(prev.v === cfg.min ? 900 : 350).ease(d3.easeCubicOut).attrTween('x2', () => {const i = d3.interpolate(prev.v, v); return t => pos(i(t))[0]}).attrTween('y2', () => {const i = d3.interpolate(prev.v, v); return t => pos(i(t))[1]}).on('end', () => prev.v = v);
  const st = cfg.status(v), s = $(cfg.st); s.className = 'g-status ' + st[0]; s.innerHTML = `<svg class="i"><use href="#${st[0] === 'ok' ? 'i-check' : 'i-warn'}"/></svg>${st[1]}`;
 })}
 const psi = gauge('#gPsi', {min:20, max:70, unit:'PSI · לחץ אוויר', value:() => +$('#psiIn').value, fmt:d => d, st:'#sPsi',
  bands:() => [[20, 45, 'g-low', '<b>נמוך מדי</b>מתחת ל-45 PSI'], [45, 50, 'g-ok', '<b>טווח מומלץ</b>45–50 PSI'], [50, 70, 'g-bad', '<b>גבוה מדי</b>מעל 50 PSI']],
  status:v => v < 45 ? ['low', 'חסר אוויר — נפחו עם המתאם המאריך'] : v > 50 ? ['bad', 'לחץ גבוה מדי — שחררו מעט'] : ['ok', 'בטווח המומלץ']});
 const kg = gauge('#gKg', {min:30, max:150, unit:'ק״ג · משקל רוכב', value:() => +$('#kgIn').value, fmt:d => d, st:'#sKg',
  bands:() => [[30, 120, 'g-ok', '<b>מותר</b>עד 120 ק״ג כולל ציוד'], [120, 150, 'g-bad', '<b>מעל המותר</b>יותר מ-120 ק״ג']],
  status:v => v > 120 ? ['bad', 'מעל המשקל המותר (120 ק״ג)'] : ['ok', 'במסגרת המותר']});
 const sl = gauge('#gSl', {min:0, max:35, unit:'% · שיפוע עלייה', value:() => +$('#slIn').value, fmt:d => d + '%', st:'#sSl',
  bands:() => [[0, M().slope, 'g-ok', '<b>בתחום</b>עד ' + M().slope + '% ל-' + M().name], [M().slope, 35, 'g-bad', '<b>תלול מדי</b>מעל ' + M().slope + '%']],
  status:v => v > M().slope ? ['bad', 'תלול מדי ל-' + M().name + ' — רדו ודחפו'] : ['ok', 'בתחום של ' + M().name]});
 $('#psiIn').addEventListener('input', e => {$('#psiOut').textContent = e.target.value + ' PSI'; psi()});
 $('#kgIn').addEventListener('input', e => {$('#kgOut').textContent = e.target.value + ' ק״ג'; kg()});
 $('#slIn').addEventListener('input', e => {$('#slOut').textContent = e.target.value + '%'; sl()});
 hooks.model.push(() => {drawModes(); drawCharge(); sl()});
 addEventListener('scroll', hideTip, {passive:true});
}
