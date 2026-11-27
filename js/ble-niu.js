/* NIU KQi 300X — live Bluetooth (Web Bluetooth API).
   READ-ONLY by design: we read characteristics and subscribe to notifications. We never write to the
   controller — NIU's control commands (lock, lights, modes, speed limit…) are a proprietary, authenticated
   protocol and sending guessed bytes could disturb the scooter.
   Standardised data we can decode today: battery % (0x2A19) and device information (0x180A).
   Everything else is shown raw (HEX + ASCII) in the GATT diagnostics drawer so a dedicated parser can be written. */
import {$, esc, toast, emit, S} from './core.js';

const NUS = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
const OPTIONAL_SERVICES = ['battery_service', 'device_information', 'generic_access', NUS, 0xffe0, 0xfff0, 0xff00, 0xffb0, 0xfe95];
const NAME_FILTERS = [{namePrefix:'NIU'}, {namePrefix:'Niu'}, {namePrefix:'niu'}, {namePrefix:'KQi'}, {namePrefix:'KQI'}];
const KNOWN = {
 '0000180f':'Battery Service', '0000180a':'Device Information', '00001800':'Generic Access', '6e400001':'Nordic UART (NUS)',
 '0000ffe0':'NIU / vendor 0xFFE0', '0000fff0':'NIU / vendor 0xFFF0', '0000ff00':'NIU / vendor 0xFF00', '0000ffb0':'NIU / vendor 0xFFB0', '0000fe95':'vendor 0xFE95',
 '00002a19':'Battery Level', '00002a29':'Manufacturer Name', '00002a24':'Model Number', '00002a25':'Serial Number', '00002a26':'Firmware Revision',
 '00002a27':'Hardware Revision', '00002a28':'Software Revision', '00002a00':'Device Name', '00002a01':'Appearance',
 '6e400002':'NUS RX (write)', '6e400003':'NUS TX (notify)'};
const short = u => u.slice(0, 8);
const label = u => KNOWN[short(u)] || '';
const hex = dv => [...new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength)].map(b => b.toString(16).padStart(2, '0')).join(' ');
const ascii = dv => [...new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength)].map(b => b >= 32 && b < 127 ? String.fromCharCode(b) : '·').join('');
const props = p => ['read', 'write', 'writeWithoutResponse', 'notify', 'indicate'].filter(k => p[k]).map(k => ({read:'Read', write:'Write', writeWithoutResponse:'WriteNR', notify:'Notify', indicate:'Indicate'}[k]));

const B = {state:'off', device:null, server:null, services:[], log:[], battery:null, info:{}, liveSince:0};

function supported(){
 if(!window.isSecureContext) return 'Bluetooth עובד רק באתר מאובטח (HTTPS). פתחו את המדריך דרך GitHub Pages.';
 if(!navigator.bluetooth) return /iPhone|iPad|iPod/.test(navigator.userAgent)
  ? 'Safari באייפון לא תומך ב-Bluetooth מהדפדפן. פתחו את האתר באפליקציית Bluefy (חינמית ב-App Store).'
  : 'הדפדפן הזה לא תומך ב-Web Bluetooth. פתחו את האתר ב-Chrome או Edge (מחשב או אנדרואיד).';
 return '';
}

/* ---------- UI ---------- */
function setState(st, msg){
 B.state = st;
 const pill = $('#bleState'), txt = {off:'מנותק · סימולציה', connecting:'מתחבר…', live:'מחובר חי · ' + (B.device && B.device.name || 'KQi 300X'), unsupported:'לא נתמך בדפדפן הזה'}[st];
 pill.textContent = txt; pill.className = 'ble-pill ' + st;
 $('#bleConnect').hidden = st === 'live' || st === 'unsupported'; $('#bleScanAll').hidden = st === 'live' || st === 'unsupported';
 $('#bleConnect').disabled = $('#bleScanAll').disabled = st === 'connecting';
 $('#bleDisconnect').hidden = st !== 'live';
 $('#bleDiag').hidden = !B.services.length;
 if(msg !== undefined) $('#bleMsg').textContent = msg;
 $('#dash').classList.toggle('live', st === 'live');
}
function renderGatt(){
 $('#bleDevice').textContent = (B.device && B.device.name || 'ללא שם') + (B.info.model ? ' · ' + B.info.model : '') + (B.info.fw ? ' · FW ' + B.info.fw : '');
 $('#bleGatt').innerHTML = B.services.map(s => `<div class="gatt-s"><b>${esc(label(s.uuid) || 'Service')}</b> <code>${s.uuid}</code>${s.err ? `<div class="src">${esc(s.err)}</div>` : ''}
  <ul>${s.chars.map(c => `<li><code>${c.uuid}</code> ${label(c.uuid) ? '<span>' + esc(label(c.uuid)) + '</span>' : ''} <em>${c.props.join(' · ')}</em>${c.last ? `<div class="raw"><code>${c.last.hex}</code><code>${esc(c.last.ascii)}</code></div>` : ''}</li>`).join('')}</ul></div>`).join('');
}
let logT = 0;
function pushLog(dir, uuid, dv){
 B.log.push({t:new Date().toISOString().slice(11, 23), dir, uuid, hex:hex(dv), ascii:ascii(dv)}); if(B.log.length > 300) B.log.shift();
 clearTimeout(logT); logT = setTimeout(() => {$('#bleLog').textContent = B.log.slice(-40).reverse().map(l => `${l.t} ${l.dir} ${short(l.uuid)}  ${l.hex}  |${l.ascii}|`).join('\n')}, 120);
}

/* ---------- live data → app ---------- */
function applyBattery(pct){
 B.battery = pct; S.batt = pct; $('#d-pct').textContent = pct + '%';
 const bi = $('#battIn'); if(bi){bi.value = pct; bi.dispatchEvent(new Event('input'))}   // D3 charge chart follows the real battery
 emit('state');
}
function goLive(){
 S.live = true; S.on = true; S.paired = true; S.activated = true; B.liveSince = Date.now();
 setState('live', 'נתוני סוללה ומידע המכשיר מתקבלים מהקורקינט. מהירות ומצב רכיבה עוברים בפרוטוקול פנימי של NIU — ראו ״אבחון Bluetooth״ למטה.');
 emit('state'); emit('live', true);
}
function goSim(msg){
 S.live = false; B.server = null;
 setState(supported() ? 'unsupported' : 'off', msg || 'חזרה למצב סימולציה.');
 emit('state'); emit('live', false);
}

/* ---------- GATT discovery (read + notify only, never write) ---------- */
async function discover(server){
 B.services = [];
 let svcs = [];
 try{svcs = await server.getPrimaryServices()}catch(e){/* none of the allowed services exist */}
 for(const svc of svcs){
  const s = {uuid:svc.uuid, chars:[]}; B.services.push(s);
  let chars = [];
  try{chars = await svc.getCharacteristics()}catch(e){s.err = 'לא ניתן לקרוא את ה-Characteristics: ' + e.message; continue}
  for(const ch of chars){
   const c = {uuid:ch.uuid, props:props(ch.properties), last:null}; s.chars.push(c);
   const onVal = dv => {c.last = {hex:hex(dv), ascii:ascii(dv)}; pushLog('←', ch.uuid, dv); handle(ch.uuid, dv); renderGatt()};
   if(ch.properties.read){try{onVal(await ch.readValue())}catch(e){c.last = {hex:'(קריאה נחסמה: ' + e.name + ')', ascii:''}}}
   if(ch.properties.notify || ch.properties.indicate){
    try{await ch.startNotifications(); ch.addEventListener('characteristicvaluechanged', e => onVal(e.target.value))}catch(e){}
   }
  }
 }
 renderGatt(); setState(B.state);
}
function handle(uuid, dv){
 const k = short(uuid), str = () => new TextDecoder().decode(dv).replace(/\0+$/, '').trim();
 if(k === '00002a19' && dv.byteLength) applyBattery(dv.getUint8(0));
 else if(k === '00002a24') B.info.model = str();
 else if(k === '00002a26') B.info.fw = str();
 else if(k === '00002a29') B.info.maker = str();
 else if(k === '00002a28') B.info.sw = str();
 else if(k === '00002a27') B.info.hw = str();
 // Hook for a future NIU parser: once a GATT report shows which characteristic carries speed/mode/lights,
 // decode it here and set S.speed / S.mode / S.light, then emit('state').
}

async function connect(all){
 const why = supported(); if(why){setState('unsupported', why); return}
 let device;
 try{
  device = await navigator.bluetooth.requestDevice(all ? {acceptAllDevices:true, optionalServices:OPTIONAL_SERVICES} : {filters:NAME_FILTERS, optionalServices:OPTIONAL_SERVICES});
 }catch(e){if(e.name !== 'NotFoundError') toast('Bluetooth: ' + e.message); return}   // NotFoundError = user closed the chooser
 B.device = device; setState('connecting', 'מתחבר ל-' + (device.name || 'התקן') + '…');
 device.addEventListener('gattserverdisconnected', () => {if(S.live || B.state === 'connecting'){toast('החיבור לקורקינט נותק'); goSim('החיבור נותק — חזרה למצב סימולציה.')}});
 try{
  B.server = await device.gatt.connect();
  goLive(); await discover(B.server);
  if(B.battery == null) $('#bleMsg').textContent = 'מחובר. הקורקינט לא חושף אחוז סוללה סטנדרטי (0x2A19) — הנתונים שלו מופיעים גולמיים באבחון.';
 }catch(e){
  console.warn('BLE', e); goSim('החיבור נכשל: ' + e.message + '. ודאו שהקורקינט דלוק, קרוב, ושאפליקציית NIU בטלפון סגורה (הקורקינט מקבל חיבור אחד בכל פעם).');
 }
}
function disconnect(){if(B.device && B.device.gatt.connected) B.device.gatt.disconnect(); goSim('נותק. חזרה למצב סימולציה.')}

function report(){
 const lines = ['NIU KQi 300X — GATT report', 'Generated: ' + new Date().toISOString(), 'User agent: ' + navigator.userAgent,
  'Device: ' + (B.device && B.device.name || '(no name)'), 'Model: ' + (B.info.model || '-'), 'Firmware: ' + (B.info.fw || '-'), 'Software: ' + (B.info.sw || '-'), 'Hardware: ' + (B.info.hw || '-'),
  'Battery (0x2A19): ' + (B.battery == null ? 'not exposed' : B.battery + '%'), '', 'SERVICES'];
 for(const s of B.services){lines.push(`- ${s.uuid} ${label(s.uuid)}${s.err ? ' ERROR: ' + s.err : ''}`);
  for(const c of s.chars){const serial = short(c.uuid) === '00002a25';
   lines.push(`    ${c.uuid} ${label(c.uuid)} [${c.props.join(',')}] ${c.last ? (serial ? '(serial hidden)' : c.last.hex + '  |' + c.last.ascii + '|') : ''}`)}}
 lines.push('', 'NOTIFICATION LOG (latest 300)');
 B.log.forEach(l => {if(short(l.uuid) !== '00002a25') lines.push(`${l.t} ${l.dir} ${l.uuid} ${l.hex} |${l.ascii}|`)});
 return lines.join('\n');
}
async function copyReport(){
 const txt = report();
 try{await navigator.clipboard.writeText(txt); toast('דוח ה-GATT הועתק')}
 catch(e){const ta = $('#bleReport'); ta.hidden = false; ta.value = txt; ta.select(); toast('סמנו והעתיקו את הדוח מהתיבה')}
}

export function initBLE(){
 $('#bleConnect').addEventListener('click', () => connect(false));
 $('#bleScanAll').addEventListener('click', () => connect(true));
 $('#bleDisconnect').addEventListener('click', disconnect);
 $('#bleCopy').addEventListener('click', copyReport);
 const why = supported();
 setState(why ? 'unsupported' : 'off', why || 'כרגע: סימולציה. חברו את הקורקינט כדי לראות נתונים חיים.');
}
