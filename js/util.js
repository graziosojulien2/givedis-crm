/* =====================================================================
   GIVEDIS CRM — Outils communs : formats, dates, fenêtres, icônes, graphiques
   ===================================================================== */
(function(){
'use strict';
const U = window.U = {};

/* ---------------- Formats ---------------- */
const nfE  = new Intl.NumberFormat('fr-FR', {style:'currency', currency:'EUR', maximumFractionDigits:0});
const nfE2 = new Intl.NumberFormat('fr-FR', {style:'currency', currency:'EUR', minimumFractionDigits:2, maximumFractionDigits:2});
const nfN  = new Intl.NumberFormat('fr-FR', {maximumFractionDigits:0});
const nfN1 = new Intl.NumberFormat('fr-FR', {maximumFractionDigits:1});
U.eur  = v => (v == null || isNaN(v)) ? '—' : nfE.format(v);
U.eur2 = v => (v == null || isNaN(v)) ? '—' : nfE2.format(v);
U.num  = v => (v == null || isNaN(v)) ? '—' : nfN.format(v);
U.num1 = v => (v == null || isNaN(v)) ? '—' : nfN1.format(v);
U.pct  = v => (v == null || isNaN(v) || !isFinite(v)) ? '—' : nfN1.format(v) + ' %';
U.keur = v => (v == null || isNaN(v)) ? '—' : (Math.abs(v) >= 1000 ? nfN1.format(v/1000) + ' k€' : nfN.format(v) + ' €');
U.varPct = (a, b) => b ? (a - b) / Math.abs(b) * 100 : null;
U.delta = (a, b, opts={}) => {
  const v = U.varPct(a, b);
  if(v == null) return `<span class="delta mute">—</span>`;
  const good = opts.inverse ? v < 0 : v >= 0;
  return `<span class="delta ${good ? 'up' : 'down'}">${v >= 0 ? '▲' : '▼'} ${nfN1.format(Math.abs(v))} %</span>`;
};
U.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
U.attr = U.esc;
U.norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
U.uid  = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
U.sum  = (a, f) => a.reduce((s, x) => s + (+(f ? f(x) : x) || 0), 0);
U.groupBy = (a, f) => a.reduce((m, x) => { const k = f(x); (m[k] = m[k] || []).push(x); return m; }, {});
U.clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------------- Dates ---------------- */
const MOIS  = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const MOISC = ['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
U.MOIS = MOIS; U.MOISC = MOISC;
U.today = () => { const d = new Date(); d.setHours(0,0,0,0); return d; };
U.iso = d => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth()+1).padStart(2,'0') + '-' + String(x.getDate()).padStart(2,'0'); };
U.todayIso = () => U.iso(U.today());
U.mk = d => String(typeof d === 'string' ? d : U.iso(d)).slice(0, 7);
U.curMk = () => U.mk(U.today());
U.curYear = () => String(U.today().getFullYear());
U.fdate = s => { if(!s) return '—'; const [y,m,d] = String(s).slice(0,10).split('-'); return d ? `${d}/${m}/${y}` : s; };
U.fdateL = s => { if(!s) return '—'; const d = new Date(s); return d.getDate() + ' ' + MOIS[d.getMonth()] + ' ' + d.getFullYear(); };
U.monthLabel = mk => { const [y,m] = mk.split('-'); return MOIS[+m-1].replace(/^./, c=>c.toUpperCase()) + ' ' + y; };
U.monthShort = mk => { const [y,m] = mk.split('-'); return MOISC[+m-1] + ' ' + y.slice(2); };
U.addM = (mk, n) => { let [y,m] = mk.split('-').map(Number); m += n; while(m < 1){ m += 12; y--; } while(m > 12){ m -= 12; y++; } return y + '-' + String(m).padStart(2,'0'); };
U.addD = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return U.iso(d); };
U.daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
U.monthsOfYear = y => Array.from({length:12}, (_, i) => y + '-' + String(i+1).padStart(2,'0'));
U.rangeM = (from, to) => { const r = []; let m = from; while(m <= to){ r.push(m); m = U.addM(m, 1); } return r; };
U.joursOuvres = (from, to) => { let n = 0; for(let d = from; d <= to; d = U.addD(d, 1)){ const w = new Date(d + 'T12:00:00').getDay(); if(w && w < 6) n++; } return n; };
U.isoWeek = iso => { const d = new Date(iso + 'T12:00:00'); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return t.getUTCFullYear() + '-W' + String(Math.ceil(((t - y0) / 86400000 + 1) / 7)).padStart(2, '0'); };
U.weekMonday = wk => { const [y, w] = wk.split('-W').map(Number); const s = new Date(Date.UTC(y, 0, 4)); const d = s.getUTCDay() || 7; s.setUTCDate(s.getUTCDate() - d + 1 + (w - 1) * 7); return s.toISOString().slice(0, 10); };
U.addW = (wk, n) => U.isoWeek(U.addD(U.weekMonday(wk), 7 * n));
U.endOfMonth = iso => { const d = new Date(iso + 'T12:00:00'); return U.iso(new Date(d.getFullYear(), d.getMonth()+1, 0)); };

/* ---------------- Aléatoire reproductible ---------------- */
U.rng = seed => { let s = seed >>> 0; return () => { s += 0x6D2B79F5; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

/* ---------------- Hachage (mots de passe en mode démo) ---------------- */
U.sha256 = async s => {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2,'0')).join('');
};

/* ---------------- Fenêtres, notifications ---------------- */
U.toast = (msg, kind='') => {
  const box = document.getElementById('toasts'); if(!box) return;
  const t = document.createElement('div'); t.className = 'toast ' + kind; t.innerHTML = msg;
  box.appendChild(t); setTimeout(() => t.classList.add('out'), 3200); setTimeout(() => t.remove(), 3700);
};
U.modal = (html, opts={}) => {
  const m = document.getElementById('modal');
  m.querySelector('.modal-in').className = 'modal-in' + (opts.wide ? ' wide' : '') + (opts.xwide ? ' xwide' : '');
  m.querySelector('.modal-in').innerHTML = `<button class="modal-x" onclick="U.closeModal()" aria-label="Fermer">${U.icon('x')}</button>` + html;
  m.classList.add('on'); document.body.classList.add('noscroll');
  const f = m.querySelector('input:not([type=hidden]),select,textarea'); if(f && !opts.nofocus) setTimeout(() => f.focus(), 30);
};
U.closeModal = () => { const m = document.getElementById('modal'); m.classList.remove('on'); document.body.classList.remove('noscroll'); const i = m.querySelector('.modal-in'); if(i) i.innerHTML = ''; };
U.confirm = (msg, onYes, label='Confirmer') => {
  U.modal(`<h3>Confirmation</h3><p style="margin:10px 0 18px">${msg}</p>
    <div class="row end"><button class="btn ghost" onclick="U.closeModal()">Annuler</button>
    <button class="btn danger" id="cfYes">${label}</button></div>`, {nofocus:true});
  document.getElementById('cfYes').onclick = () => { U.closeModal(); onYes(); };
};
U.download = (name, content, type='text/plain') => {
  const blob = content instanceof Blob ? content : new Blob([content], {type});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
};
U.csv = (rows, cols) => {
  const q = v => { const s = v == null ? '' : String(v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g,'""') + '"' : s; };
  const head = cols.map(c => q(c.label)).join(';');
  const body = rows.map(r => cols.map(c => {
    const v = c.csv ? c.csv(r) : (typeof c.get === 'function' ? c.get(r) : r[c.key]);
    return q(typeof v === 'number' ? String(Math.round(v*100)/100).replace('.', ',') : v);
  }).join(';')).join('\n');
  return '﻿' + head + '\n' + body;
};

/* ---------------- Icônes (traits, 24×24) ---------------- */
const P = {
  dashboard: 'M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z',
  users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  store: 'M3 9l1.5-5h15L21 9M3 9v11h18V9M3 9h18M9 20v-6h6v6',
  map: 'M1 6v16l7-4 8 4 7-4V2l-7 4-8-4-7 4zM8 2v16M16 6v16',
  bell: 'M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0',
  target: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  chart: 'M3 3v18h18M7 15l4-4 3 3 6-6',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5',
  clipboard: 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 2h6v4H9zM8 12h8M8 16h5',
  cart: 'M9 22a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM20 22a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6',
  truck: 'M1 3h15v13H1zM16 8h4l3 3v5h-7zM5.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM18.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  invoice: 'M4 2v20l3-2 3 2 3-2 3 2 3-2 1 .7V2l-1 .7-3-2-3 2-3-2-3 2-3-2zM8 8h8M8 12h8M8 16h4',
  euro: 'M18 5.5A8 8 0 1 0 18 18.5M3 10h11M3 14h11',
  box: 'M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16zM3.27 6.96L12 12.01l8.73-5.05M12 22.08V12',
  tag: 'M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82zM7 7h.01',
  factory: 'M2 20h20V9l-6 4V9l-6 4V4H2zM6 16h2M11 16h2M16 16h2',
  award: 'M12 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM8.21 13.89L7 23l5-3 5 3-1.21-9.12',
  sliders: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
  wrench: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z',
  coins: 'M9 14a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM18.09 10.37A6 6 0 1 1 10.34 18M7 6h2v4M16.71 13.88l.7.71-2.82 2.82',
  sparkle: 'M12 2l2.4 7.4L22 12l-7.6 2.6L12 22l-2.4-7.4L2 12l7.6-2.6z',
  report: 'M9 17v-6M13 17V7M17 17v-3M5 21h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2z',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  plug: 'M12 22v-5M9 8V2M15 8V2M18 8v5a6 6 0 0 1-12 0V8z',
  save: 'M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2zM17 21v-8H7v8M7 3v5h8',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.35-4.35',
  x: 'M18 6L6 18M6 6l12 12',
  plus: 'M12 5v14M5 12h14',
  check: 'M20 6L9 17l-5-5',
  edit: 'M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z',
  trash: 'M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
  upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
  print: 'M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z',
  phone: 'M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z',
  mail: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6',
  pin: 'M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  calendar: 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM16 2v4M8 2v4M3 10h18',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
  arrowL: 'M19 12H5M12 19l-7-7 7-7',
  arrowR: 'M5 12h14M12 5l7 7-7 7',
  menu: 'M3 12h18M3 6h18M3 18h18',
  lock: 'M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM7 11V7a5 5 0 0 1 10 0v4',
  eye: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  alert: 'M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4M12 17h.01',
  trendUp: 'M23 6l-9.5 9.5-5-5L1 18M17 6h6v6',
  trendDown: 'M23 18l-9.5-9.5-5 5L1 6M17 18h6v-6',
  note: 'M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z',
  history: 'M3 3v5h5M3.05 13A9 9 0 1 0 6 5.3L3 8M12 7v5l4 2',
  layers: 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
  refresh: 'M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15',
  screw: 'M12 2a3 3 0 0 1 3 3v1H9V5a3 3 0 0 1 3-3zM9 6h6l-1 3h-4zM10 9h4M10.5 12h3M11 15h2M12 9v13'
};
U.icon = (n, cls='') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n] || P.file}"/></svg>`;

/* ---------------- Graphiques SVG (aucune dépendance) ---------------- */
const COL = {blue:'#1f5a96', blueL:'#8fb3dc', orange:'#e08a1e', steel:'#a9b6c6', green:'#1e9455', red:'#c7364a', yellow:'#e0aa12', kraft:'#2a8bc4', grid:'#e2e9f1', ink:'#3b5170'};
U.COL = COL;
const niceMax = v => { if(v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; };
const fmtAxis = v => Math.abs(v) >= 1e6 ? nfN1.format(v/1e6) + ' M' : Math.abs(v) >= 1000 ? nfN1.format(v/1000) + ' k' : nfN1.format(v);

/* Courbes / barres sur axe de catégories.
   series: [{name, values:[], color, type:'line'|'bar'|'dash'}] */
U.chart = (labels, series, opts={}) => {
  const W = opts.w || 760, H = opts.h || 260, L = 52, R = 14, T = 16, B = 30;
  const iw = W - L - R, ih = H - T - B;
  const all = series.flatMap(s => s.values.filter(v => v != null));
  const rawMin = Math.min(0, ...all), max = niceMax(Math.max(0, ...all) * 1.05), min = rawMin < 0 ? -niceMax(-rawMin * 1.05) : 0;
  const y = v => T + ih - (v - min) / (max - min) * ih;
  const n = labels.length, step = iw / n;
  const x = i => L + step * i + step / 2;
  const bars = series.filter(s => s.type === 'bar'), bw = Math.min(26, step * 0.7 / Math.max(1, bars.length));
  let g = '';
  for(let k = 0; k <= 4; k++){ const v = min + (max - min) * k / 4; g += `<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="${COL.grid}"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end" class="ax">${fmtAxis(v)}</text>`; }
  labels.forEach((lb, i) => { if(n <= 14 || i % Math.ceil(n/12) === 0) g += `<text x="${x(i)}" y="${H-10}" text-anchor="middle" class="ax">${U.esc(lb)}</text>`; });
  bars.forEach((s, bi) => s.values.forEach((v, i) => {
    if(v == null) return; const xx = x(i) - bars.length * bw / 2 + bi * bw;
    g += `<rect x="${xx+1}" y="${Math.min(y(v), y(0))}" width="${bw-2}" height="${Math.max(1, Math.abs(y(0)-y(v)))}" rx="2" fill="${s.color}"><title>${U.esc(s.name)} · ${U.esc(labels[i])} : ${opts.fmt ? opts.fmt(v) : U.num(v)}</title></rect>`;
  }));
  series.filter(s => s.type !== 'bar').forEach(s => {
    const pts = s.values.map((v, i) => v == null ? null : [x(i), y(v)]);
    let d = '', on = false; pts.forEach(p => { if(!p){ if(!opts.connect) on = false; return; } d += (on ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1); on = true; });
    g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.type==='dash'?1.8:2.4}" ${s.type==='dash'?'stroke-dasharray="5 4"':''} stroke-linejoin="round"/>`;
    if(s.type !== 'dash') pts.forEach((p, i) => { if(p) g += `<circle cx="${p[0]}" cy="${p[1]}" r="3.2" fill="#fff" stroke="${s.color}" stroke-width="2"><title>${U.esc(s.name)} · ${U.esc(labels[i])} : ${opts.fmt ? opts.fmt(s.values[i]) : U.num(s.values[i])}</title></circle>`; });
  });
  const leg = series.map(s => `<span class="lg"><i style="background:${s.color};${s.type==='dash'?'height:2px;border-radius:0':''}"></i>${U.esc(s.name)}</span>`).join('');
  return `<div class="chart">${opts.legend === false ? '' : `<div class="legend">${leg}</div>`}<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${g}</svg></div>`;
};
/* Barres horizontales (classements) : items [{label, value, sub, color}] */
U.hbars = (items, opts={}) => {
  const max = Math.max(1, ...items.map(i => Math.abs(i.value)));
  return `<div class="hbars">${items.map(i => `
    <div class="hb" ${i.onclick ? `onclick="${i.onclick}" style="cursor:pointer"` : ''}>
      <div class="hb-l">${U.esc(i.label)}${i.sub ? `<small>${i.sub}</small>` : ''}</div>
      <div class="hb-b"><i style="width:${Math.abs(i.value)/max*100}%;background:${i.color || COL.blue}"></i></div>
      <div class="hb-v">${opts.fmt ? opts.fmt(i.value) : U.num(i.value)}</div>
    </div>`).join('')}</div>`;
};
U.spark = (vals, color=COL.blue, w=90, h=26) => {
  const v = vals.map(x => +x || 0), max = Math.max(...v, 1), min = Math.min(...v, 0);
  const pts = v.map((a, i) => `${(i/(v.length-1||1)*(w-4)+2).toFixed(1)},${(h-2-(a-min)/(max-min||1)*(h-4)).toFixed(1)}`).join(' ');
  return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
};
U.donut = (parts, size=150) => {
  const tot = U.sum(parts, p => p.value) || 1, r = size/2 - 12, c = 2 * Math.PI * r; let off = 0;
  const arcs = parts.map(p => { const l = p.value / tot * c; const s = `<circle r="${r}" cx="${size/2}" cy="${size/2}" fill="none" stroke="${p.color}" stroke-width="20" stroke-dasharray="${l} ${c-l}" stroke-dashoffset="${-off}" transform="rotate(-90 ${size/2} ${size/2})"><title>${U.esc(p.label)} : ${U.pct(p.value/tot*100)}</title></circle>`; off += l; return s; }).join('');
  return `<div class="donut"><svg width="${size}" height="${size}">${arcs}</svg><div class="dl">${parts.map(p => `<div><i style="background:${p.color}"></i>${U.esc(p.label)} <b>${U.pct(p.value/tot*100)}</b></div>`).join('')}</div></div>`;
};

/* Nuage de points : pts [{x, y, r, label, color, onclick}] ; lignes de repère vx / vy (quadrants) */
U.scatter = (pts, opts={}) => {
  const W = opts.w || 760, H = opts.h || 380, L = 58, R = 16, T = 16, B = 40, iw = W - L - R, ih = H - T - B;
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const xmax = niceMax(Math.max(1, ...xs) * 1.05), ymin = Math.min(0, Math.floor(Math.min(...ys, 0) / 10) * 10), ymax = Math.max(10, Math.ceil(Math.max(...ys) / 10) * 10);
  const x = v => L + v / xmax * iw, y = v => T + ih - (v - ymin) / (ymax - ymin) * ih;
  let g = '';
  for(let k = 0; k <= 4; k++){ const v = xmax * k / 4; g += `<line x1="${x(v)}" x2="${x(v)}" y1="${T}" y2="${T+ih}" stroke="${COL.grid}"/><text x="${x(v)}" y="${H-22}" text-anchor="middle" class="ax">${fmtAxis(v)}</text>`; }
  for(let v = ymin; v <= ymax; v += 10){ g += `<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="${COL.grid}"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end" class="ax">${v} %</text>`; }
  if(opts.vx != null) g += `<line x1="${x(opts.vx)}" x2="${x(opts.vx)}" y1="${T}" y2="${T+ih}" stroke="${COL.orange}" stroke-dasharray="5 4" stroke-width="1.5"/>`;
  if(opts.vy != null) g += `<line x1="${L}" x2="${W-R}" y1="${y(opts.vy)}" y2="${y(opts.vy)}" stroke="${COL.orange}" stroke-dasharray="5 4" stroke-width="1.5"/>`;
  (opts.quad || []).forEach(q => g += `<text x="${q.x === 'r' ? W-R-6 : L+6}" y="${q.y === 't' ? T+14 : T+ih-6}" text-anchor="${q.x === 'r' ? 'end' : 'start'}" class="ax" style="font-weight:700;fill:${q.c}">${U.esc(q.t)}</text>`);
  pts.forEach(p => g += `<circle cx="${x(p.x).toFixed(1)}" cy="${y(p.y).toFixed(1)}" r="${p.r || 5}" fill="${p.color || COL.blue}" fill-opacity=".72" stroke="#fff" stroke-width="1" ${p.onclick ? `style="cursor:pointer" onclick="${p.onclick}"` : ''}><title>${U.esc(p.label)}</title></circle>`);
  g += `<text x="${L + iw/2}" y="${H-4}" text-anchor="middle" class="ax" style="font-weight:600">${U.esc(opts.xlabel || '')}</text>`;
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}">${g}</svg></div>`;
};
/* Pareto : barres décroissantes + courbe du cumul (% sur axe de droite) */
U.pareto = (items, opts={}) => {
  const W = opts.w || 760, H = opts.h || 280, L = 52, R = 44, T = 16, B = 26, iw = W - L - R, ih = H - T - B;
  const tot = items.reduce((s, i) => s + Math.max(0, i.value), 0) || 1, max = niceMax(Math.max(1, ...items.map(i => i.value)));
  const n = items.length, step = iw / Math.max(1, n), bw = Math.max(1, step * .8);
  const y = v => T + ih - v / max * ih, yp = p => T + ih - p / 100 * ih;
  let g = '', cum = 0, d = '';
  for(let k = 0; k <= 4; k++){ g += `<line x1="${L}" x2="${W-R}" y1="${y(max*k/4)}" y2="${y(max*k/4)}" stroke="${COL.grid}"/><text x="${L-8}" y="${y(max*k/4)+4}" text-anchor="end" class="ax">${fmtAxis(max*k/4)}</text><text x="${W-R+6}" y="${yp(k*25)+4}" class="ax">${k*25} %</text>`; }
  [80, 95].forEach(p => g += `<line x1="${L}" x2="${W-R}" y1="${yp(p)}" y2="${yp(p)}" stroke="${COL.orange}" stroke-dasharray="4 4"/>`);
  items.forEach((it, i) => { cum += Math.max(0, it.value); const cx = L + step * i + step / 2; g += `<rect x="${cx - bw/2}" y="${y(Math.max(0, it.value))}" width="${bw}" height="${Math.max(0, T + ih - y(Math.max(0, it.value)))}" fill="${it.color || COL.blue}"><title>${U.esc(it.label)} : ${U.eur(it.value)} (cumul ${U.pct(cum/tot*100)})</title></rect>`; d += (i ? 'L' : 'M') + cx.toFixed(1) + ',' + yp(cum/tot*100).toFixed(1); });
  g += `<path d="${d}" fill="none" stroke="${COL.orange}" stroke-width="2.4"/>`;
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}">${g}</svg></div>`;
};
U.heat = (v, max, rgb='31,90,150') => { if(!v || v <= 0) return ''; const a = .08 + .82 * Math.min(1, v / (max || 1)); return `background:rgba(${rgb === '37,99,168' ? '31,90,150' : rgb},${a.toFixed(2)});color:${a > .5 ? '#fff' : 'inherit'}`; };
U.progress = (v, cls='') => `<div class="prog ${cls}"><i style="width:${U.clamp(v||0,0,100)}%"></i></div>`;
U.empty = (txt, ic='box') => `<div class="empty">${U.icon(ic)}<p>${txt}</p></div>`;
})();
