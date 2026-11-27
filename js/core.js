// Shared state, hooks and helpers used by every module.
import {M300, TEST, MODES} from './data-kqi300x.js';

export const $ = s => document.querySelector(s);
export const $$ = s => [...document.querySelectorAll(s)];
export const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// localStorage can throw (private mode, blocked storage) — always go through this.
export const store = {
 get(k, d){try{const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v)}catch(e){return d}},
 set(k, v){try{localStorage.setItem(k, JSON.stringify(v))}catch(e){}}
};

let toastT;
export function toast(m){const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600)}

let actx;
export function beep(f = 1200, d = .08, n = 1){
 try{actx = actx || new (window.AudioContext || window.webkitAudioContext)();
  for(let i = 0; i < n; i++){const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = f; o.type = 'square'; g.gain.value = .04; o.connect(g).connect(actx.destination);
   const t0 = actx.currentTime + i * (d + .06); o.start(t0); o.stop(t0 + d)}}catch(e){}
}

// tiny event bus: state (any sim change), model (settings changed), theme, view, fold
export const hooks = {state:[], model:[], theme:[], view:[], fold:[], live:[]};
export const emit = (k, ...a) => hooks[k].forEach(f => {try{f(...a)}catch(e){console.warn(e)}});

// navigation bridge — filled in by app.js (go) and scooter-3d.js (setCam)
export const nav = {go: () => {}, setCam: () => {}, curView: ''};

/* ---------- simulator state ---------- */
export const S = {on:false, mode:'eco', prevMode:'eco', unit:'kmh', light:false, speed:0, batt:78, paired:false, activated:false, dist:0,
 thr:false, brake:false, blink:null, folded:false, err:null, hintKick:0, live:false,
 app: store.get('kqi-app', {dynMax:38, regen:'strong', zero:false, limit80:false})};

export const M = () => M300;
export const modeObj = k => MODES.find(m => m.k === k);
export const capOf = k => k === 'ped' ? 6 : k === 'eco' ? 15 : k === 'sport' ? M300.vmax : (S.app.dynMax || M300.custom);
export const rangeOf = k => TEST[k === 'ped' ? 'eco' : k];
export function cap(){let c = capOf(S.mode); if(!S.activated) c = Math.min(c, 15); return c}
export function modeTag(){
 return S.mode === 'sport' ? {t:'SPORT', c:'#ff5a68', k:'sport'} : S.mode === 'custom' ? {t:'CUSTOM', c:'#ffb340', k:'custom'}
  : S.mode === 'ped' ? {t:'WALK', c:'#6cc0ff', k:'ped'} : {t:'E-SAVE', c:'#3ddc84', k:'eco'};
}

const TAG = {v:'300X', s:'מדריך', t:'מבחן'};
export const tg = k => k ? `<em class="tag ${k}">${TAG[k]}</em>` : '';
