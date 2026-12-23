/* =====================================================================
   GIVEDIS CRM — Composants d'écran partagés
   Tableaux triables/paginés, filtres de période, fenêtres document,
   sélecteurs. Tout respecte les droits (rubriques, périmètre, marges).
   ===================================================================== */
(function(){
'use strict';
const UI = window.UI = {};
window.VIEWS = window.VIEWS || {};
const e = U.esc;

/* ---------------- État d'écran mémorisé ---------------- */
UI.st = {};
try { UI.st = JSON.parse(localStorage.getItem('gcrm_ui') || '{}'); } catch(x){ UI.st = {}; }
UI.get = (k, d) => UI.st[k] === undefined ? d : UI.st[k];
UI.set = (k, v, norender) => { UI.st[k] = v; try { localStorage.setItem('gcrm_ui', JSON.stringify(UI.st)); } catch(x){} if(!norender) App.render(); };
UI.setDeb = (() => { let t; return (k, v) => { UI.st[k] = v; clearTimeout(t); t = setTimeout(() => { UI.set(k, v); const el = document.querySelector(`[data-k="${k}"]`); if(el){ el.focus(); const n = el.value.length; try { el.setSelectionRange(n, n); } catch(x){} } }, 220); }; })();

/* ---------------- Tableaux ---------------- */
const TB = {};
UI.table = (id, rows, cols, opts={}) => {
  cols = cols.filter(c => !c.marge || A.marges()).filter(c => c.show !== false);
  const s = TB[id] = TB[id] || {sort: opts.sort || null, dir: opts.dir || -1, page:0};
  if(s.sort){
    const col = cols.find(c => c.key === s.sort);
    if(col){
      const g = col.sortv || col.get || (r => r[col.key]);
      rows = rows.slice().sort((a, b) => { const x = g(a), y = g(b); return (x == null ? -Infinity : x) > (y == null ? -Infinity : y) ? s.dir : (x == null ? -Infinity : x) < (y == null ? -Infinity : y) ? -s.dir : 0; });
    }
  }
  const per = opts.per || 50, pages = Math.max(1, Math.ceil(rows.length / per));
  if(s.page >= pages) s.page = pages - 1;
  const view = opts.all ? rows : rows.slice(s.page * per, (s.page + 1) * per);
  const cell = (c, r) => { const v = c.fmt ? c.fmt(r) : e((c.get ? c.get(r) : r[c.key]) ?? '—'); return `<td class="${c.num ? 'num ' : ''}${c.cls || ''}">${v}</td>`; };
  const head = cols.map(c => `<th class="${c.num ? 'num ' : ''}${c.nosort ? '' : 'sortable'}" ${c.nosort ? '' : `onclick="UI.sortT('${id}','${c.key}')"`} ${c.w ? `style="min-width:${c.w}"` : ''}>${c.label}${s.sort === c.key ? `<span class="arr">${s.dir > 0 ? '▲' : '▼'}</span>` : ''}</th>`).join('');
  const body = view.map(r => `<tr class="${opts.onclick ? 'click' : ''}" ${opts.onclick ? `onclick="${opts.onclick(r)}"` : ''}>${cols.map(c => cell(c, r)).join('')}</tr>`).join('');
  const foot = opts.foot ? `<tfoot><tr>${cols.map(c => `<td class="${c.num ? 'num' : ''}">${opts.foot[c.key] != null ? opts.foot[c.key] : ''}</td>`).join('')}</tr></tfoot>` : '';
  const csvBtn = opts.csv ? `<button class="btn ghost sm" onclick="UI.csvT('${id}')">${U.icon('download')} Export Excel (CSV)</button>` : '';
  UI._csv = UI._csv || {}; if(opts.csv) UI._csv[id] = {rows, cols, name: opts.csv};
  return `<div class="tbl-wrap"><table class="t">${opts.nohead ? '' : `<thead><tr>${head}</tr></thead>`}<tbody>${body || `<tr><td colspan="${cols.length}">${U.empty(opts.empty || 'Aucun élément.', 'search')}</td></tr>`}</tbody>${foot}</table></div>
  ${(rows.length > per && !opts.all) || csvBtn ? `<div class="tbl-foot"><span>${U.num(rows.length)} ligne${rows.length > 1 ? 's' : ''}${rows.length > per && !opts.all ? ` · page ${s.page + 1} / ${pages}` : ''}</span>
    <span class="row">${csvBtn}${rows.length > per && !opts.all ? `<span class="pager"><button class="btn ghost sm" ${s.page ? '' : 'disabled'} onclick="UI.pageT('${id}',-1)">${U.icon('arrowL')}</button><button class="btn ghost sm" ${s.page < pages - 1 ? '' : 'disabled'} onclick="UI.pageT('${id}',1)">${U.icon('arrowR')}</button></span>` : ''}</span></div>` : ''}`;
};
UI.sortT = (id, k) => { const s = TB[id]; if(s.sort === k) s.dir = -s.dir; else { s.sort = k; s.dir = -1; } App.render(); };
UI.pageT = (id, d) => { TB[id].page += d; App.render(); window.scrollTo({top:0}); };
UI.resetPage = id => { if(TB[id]) TB[id].page = 0; };
UI.csvT = id => {
  const x = UI._csv[id]; if(!x) return;
  const cols = x.cols.map(c => ({label: c.label.replace(/<[^>]+>/g, ''), get: r => c.csv ? c.csv(r) : (c.get ? c.get(r) : r[c.key])}));
  U.download(x.name + '_' + U.todayIso() + '.csv', U.csv(x.rows, cols), 'text/csv;charset=utf-8');
};

/* ---------------- Petits éléments ---------------- */
UI.kpi = (label, val, sub='', cls='', click='') => `<div class="kpi ${cls} ${click ? 'click' : ''}" ${click ? `onclick="${click}"` : ''}><div class="lab">${label}</div><div class="val">${val}</div>${sub ? `<div class="sub">${sub}</div>` : ''}</div>`;
/* Avatar(s) d'un compte : photo du commercial, de l'équipe du magasin ou de la direction, sinon initiales */
UI.avatar = (u, taille=34) => {
  const A_ = CONFIG.AVATARS || {}, perso = u.personne && (CONFIG.PERSONNES || []).find(p => p[0] === u.personne);
  const l = perso ? [[perso[0], perso[1]]] : (u.commercial && A_[u.commercial]) || A_[u.preset] || null;
  if(!l){ const ini = (u.nom || u.login || '?').split(/[\s@.]+/).filter(Boolean).map(x => x[0]).join('').slice(0, 2).toUpperCase(); return `<div class="avatar" style="width:${taille}px;height:${taille}px">${e(ini)}</div>`; }
  return `<div class="avatars" style="--t:${taille}px" title="${e(l.map(x => x[1]).join(', '))}">${l.map(x => `<img src="assets/avatars/${x[0]}.jpg" alt="${e(x[1])}" loading="lazy">`).join('')}</div>`;
};
/* Éléments grisés en attente du branchement CODIAL */
UI.CODIAL_TXT = 'Disponible au branchement CODIAL';
UI.kpiOff = (label, sub) => `<div class="kpi off" title="${UI.CODIAL_TXT}"><div class="lab">${label}</div><div class="val">${U.icon('lock')}</div><div class="sub">${sub || UI.CODIAL_TXT}</div></div>`;
UI.cardOff = (titre, desc) => `<div class="card off"><div class="card-h"><div><div class="eyebrow">${U.icon('lock')} ${UI.CODIAL_TXT}</div><h3>${titre}</h3></div></div>${desc ? `<p class="small" style="margin:0">${desc}</p>` : ''}</div>`;
UI.tag = (txt, k='') => `<span class="tag ${k}">${e(txt)}</span>`;
UI.ref = t => `<span class="ref">${e(t)}</span>`;
UI.cli = code => C.D.cli[code] ? `<a href="#/client/${encodeURIComponent(code)}" onclick="event.stopPropagation()">${e(C.nomClient(code))}</a>` : e(C.nomClient(code) || '—');
UI.docLink = num => `<button class="lnk mono" onclick="event.stopPropagation();UI.openDoc('${e(num)}')">${e(num)}</button>`;
UI.statut = d => { const s = C.statut(d); return UI.tag(s.label, s.k); };
UI.marge = (v, ca) => A.marges() ? v : null;
UI.lock = () => `<span class="lock">${U.icon('lock')} réservé</span>`;
UI.selCom = (k, all=true, extra='') => {
  const coms = M.coms(); const v = UI.get(k, '');
  if(coms.length <= 1) return '';
  return `<select class="inline" ${extra} onchange="UI.set('${k}',this.value)">${all && coms.length > 1 ? `<option value="">Tous les commerciaux</option>` : ''}${coms.map(c => `<option value="${c.code}" ${v === c.code ? 'selected' : ''}>${e(c.nom)}</option>`).join('')}</select>`;
};
UI.comFilter = k => { const v = UI.get(k, ''); const coms = M.comCodes(); return v && coms.includes(v) ? [v] : coms; };
UI.years = () => { const y0 = +(C.D.meta.debut || '2024').slice(0, 4), y1 = +U.curYear(); const a = []; for(let y = y1; y >= y0; y--) a.push(String(y)); return a; };
UI.selYear = (k='year') => `<select class="inline" onchange="UI.set('${k}',this.value)">${UI.years().map(y => `<option ${UI.get(k, U.curYear()) === y ? 'selected' : ''}>${y}</option>`).join('')}</select>`;
UI.selMonth = (k='mois', def) => {
  const cur = U.curMk(); def = def || cur; const list = UI.years().flatMap(y => U.monthsOfYear(y).reverse()).filter(m => m <= cur);
  return `<select class="inline" onchange="UI.set('${k}',this.value)">${list.map(m => `<option value="${m}" ${UI.get(k, def) === m ? 'selected' : ''}>${U.monthLabel(m)}</option>`).join('')}</select>`;
};
/* Période libre : 12 mois glissants / année / mois / personnalisée */
UI.PERIODES = [['12m','12 derniers mois'],['annee','Année en cours'],['an1','Année précédente'],['3m','3 derniers mois'],['mois','Mois en cours'],['tout','Tout l\'historique'],['perso','Personnalisée…']];
UI.TERRAIN = ['vi_per'];
UI.periode = k => {
  /* Référence : aujourd'hui, ou la fin du dernier mois chiffré si les données s'arrêtent avant (mode test) */
  /* Activité terrain (visites) : toujours jusqu'à aujourd'hui, même si les chiffres s'arrêtent avant */
  const terrain = UI.TERRAIN.includes(k);
  const p = UI.get(k, '12m'), t = terrain || !(window.C && C.D) ? U.todayIso() : C.dateRef(), cm = t.slice(0, 7), y = t.slice(0, 4);
  if(p === 'annee') return {from: y + '-01-01', to: t};
  if(p === 'an1') return {from: (+y - 1) + '-01-01', to: (+y - 1) + '-12-31'};
  if(p === '3m') return {from: U.addM(cm, -2) + '-01', to: t};
  if(p === 'mois') return {from: cm + '-01', to: t};
  if(p === 'tout') return {from: '2000-01-01', to: t};
  if(p === 'perso') return {from: UI.get(k + '_from', y + '-01-01'), to: UI.get(k + '_to', t)};
  return {from: U.addM(cm, -11) + '-01', to: t};
};
UI.selPeriode = k => {
  const p = UI.get(k, '12m');
  return `<select class="inline" onchange="UI.set('${k}',this.value)">${UI.PERIODES.map(([v, l]) => `<option value="${v}" ${p === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
  ${p === 'perso' ? `<input type="date" class="inline" value="${UI.periode(k).from}" onchange="UI.set('${k}_from',this.value)"> <span class="mute">→</span> <input type="date" class="inline" value="${UI.periode(k).to}" onchange="UI.set('${k}_to',this.value)">` : ''}`;
};
UI.search = (k, ph) => `<input type="search" data-k="${k}" placeholder="${ph}" value="${e(UI.get(k, ''))}" oninput="UI.setDeb('${k}',this.value)">`;

/* ---------------- Fenêtre « document CODIAL » ---------------- */
UI.openDoc = num => {
  const d = C.D.doc[num] || (C.D.ach || {})[num];
  if(!d){ U.toast('Document hors de votre périmètre.', 'bad'); return; }
  const isAchat = ['CF','BR','FF'].includes(d.type), T = C.TYPES[d.type];
  const rub = {DE:'devis', CC:'commandes', BL:'livraisons', FA:'factures', AV:'factures', CF:'achats', BR:'achats', FF:'achats'}[d.type];
  if(!A.can(rub)){ U.toast('Vous n\'avez pas accès à ce type de document.', 'bad'); return; }
  const chaine = C.chaine(d);
  const mg = A.marges() && !isAchat;
  const lignes = d.lignes.map(l => isAchat
    ? `<tr><td>${UI.ref(l.ref)}</td><td>${e(l.des)}</td><td class="num">${U.num(l.qte)}</td><td class="num">${U.eur2(l.pu)}</td><td class="num">${U.eur2(l.mt)}</td></tr>`
    : `<tr><td>${UI.ref(l.ref)}</td><td>${e(l.des)}<div class="hint">${e(C.libFam(l.fam))}</div></td><td class="num">${U.num(l.qte)}</td><td class="num">${U.eur2(l.pub)}</td><td class="num">${l.rem ? l.rem + ' %' : '—'}</td><td class="num"><b>${U.eur2(l.pun)}</b></td><td class="num">${U.eur2(l.mt)}</td>${mg ? `<td class="num">${U.eur2(l.pa)}</td><td class="num">${U.pct(l.pun ? (l.pun - l.pa) / l.pun * 100 : 0)}</td>` : ''}</tr>`).join('');
  let regl = '';
  if(d.type === 'FA'){
    const s = C.solde(d);
    regl = `<div class="card" style="margin:14px 0 0;background:var(--paper2)"><div class="row between"><h4>Règlement</h4>${UI.tag(s.statut, s.k)}</div>
      <div class="dl-grid" style="margin-top:8px"><dt>Mode</dt><dd>${e(d.modeReglement || '—')}</dd><dt>Échéance</dt><dd>${U.fdate(d.echeance)}${s.retard ? ` <span class="tag red">${s.retard} j de retard</span>` : ''}</dd>
      <dt>Montant dû TTC</dt><dd>${U.eur2(s.du)}</dd><dt>Réglé</dt><dd>${U.eur2(s.regle)}</dd><dt>Reste à payer</dt><dd class="${s.reste > 0 ? 'bad-t' : 'ok-t'}">${U.eur2(s.reste)}</dd></div>
      ${s.regs.length ? `<table class="t" style="margin-top:10px"><thead><tr><th>Règlement</th><th>Date</th><th>Mode</th><th class="num">Montant</th></tr></thead><tbody>${s.regs.map(r => `<tr><td class="mono">${e(r.num)}</td><td>${U.fdate(r.date)}</td><td>${e(r.mode)}</td><td class="num">${U.eur2(r.montant)}</td></tr>`).join('')}</tbody></table>` : ''}</div>`;
  }
  U.modal(`
    <div class="eyebrow">${e(T.label)} · ${U.fdateL(d.date)}</div>
    <h3 style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">${U.icon(T.icon)} <span class="mono">${e(d.num)}</span> ${UI.statut(d)}</h3>
    <div class="grid g3" style="margin-bottom:14px">
      <div><div class="hint">${isAchat ? 'Fournisseur' : 'Client'}</div><b>${isAchat ? e(C.nomFour(d.fournisseur)) : UI.cli(d.client)}</b>${isAchat ? '' : `<div class="hint">${e(C.nomCom(d.commercial))}</div>`}</div>
      <div><div class="hint">Référence / chantier</div><b>${e(d.ref || '—')}</b>${d.motif ? `<div class="hint">Motif : ${e(d.motif)}</div>` : ''}</div>
      <div><div class="hint">${d.type === 'DE' ? 'Validité' : d.type === 'CC' ? 'Livraison prévue' : d.type === 'FA' || d.type === 'FF' ? 'Échéance' : d.type === 'CF' && d.livraisonPrevue ? 'Livraison prévue' : 'Date'}</div><b>${U.fdate(d.validite || d.livraison || d.echeance || d.livraisonPrevue || d.date)}</b></div>
    </div>
    ${chaine.length > 1 ? `<div class="row" style="margin-bottom:14px;gap:6px">${chaine.map((x, i) => `${i ? `<span class="mute">→</span>` : ''}<button class="btn ${x.num === d.num ? '' : 'ghost'} sm" onclick="UI.openDoc('${e(x.num)}')">${C.TYPES[x.type].label} <span class="mono">${e(x.num)}</span></button>`).join('')}</div>` : ''}
    <div class="tbl-wrap" style="border:1px solid var(--line);border-radius:6px"><table class="t">
      <thead><tr>${isAchat ? '<th>Réf.</th><th>Désignation</th><th class="num">Qté</th><th class="num">PU achat</th><th class="num">Montant HT</th>'
        : `<th>Réf.</th><th>Désignation</th><th class="num">Qté</th><th class="num">PU brut</th><th class="num">Remise</th><th class="num">PU net</th><th class="num">Montant HT</th>${mg ? '<th class="num">PA</th><th class="num">Marge</th>' : ''}`}</tr></thead>
      <tbody>${lignes}</tbody></table></div>
    <div class="row end" style="margin-top:12px;gap:22px">
      ${mg ? `<div class="num"><div class="hint">Marge</div><b>${U.eur2(d.marge)}</b> <span class="mute">(${U.pct(d.ht ? d.marge / d.ht * 100 : 0)})</span></div>` : ''}
      <div class="num"><div class="hint">Total HT</div><b>${U.eur2(d.ht)}</b></div>
      ${d.ttc != null ? `<div class="num"><div class="hint">TVA</div>${U.eur2(d.tva)}</div><div class="num"><div class="hint">Total TTC</div><b style="font-size:18px">${U.eur2(d.ttc)}</b></div>` : ''}
    </div>${regl}`, {xwide:true, nofocus:true});
};

/* ---------------- Liste générique de documents de vente ---------------- */
UI.docList = (type, opts={}) => {
  const id = 'dl_' + type, D = C.D;
  const per = UI.periode(id + '_per'), q = U.norm(UI.get(id + '_q', '')), com = UI.get(id + '_com', ''), stf = UI.get(id + '_st', '');
  let base = type === 'FA' ? D.byType.FA.concat(D.byType.AV) : D.byType[type];
  if(opts.client) base = (D.byClient[opts.client] || []).filter(d => type === 'FA' ? (d.type === 'FA' || d.type === 'AV') : d.type === type);
  let rows = base.filter(d => d.date >= per.from && d.date <= per.to);
  if(com && !opts.client) rows = rows.filter(d => d.commercial === com);
  if(q) rows = rows.filter(d => U.norm(d.num + ' ' + C.nomClient(d.client) + ' ' + (d.ref || '') + ' ' + d.client).includes(q) || d.lignes.some(l => U.norm(l.ref + ' ' + l.des).includes(q)));
  const statuts = [...new Set(rows.map(d => C.statut(d).label))].sort();
  if(stf) rows = rows.filter(d => C.statut(d).label === stf);
  const cols = [
    {key:'num', label:'N°', fmt:d => `<span class="mono">${e(d.num)}</span>${d.type === 'AV' ? ' ' + UI.tag('Avoir', 'red') : ''}`, get:d => d.num},
    {key:'date', label:'Date', fmt:d => U.fdate(d.date), get:d => d.date},
    {key:'client', label:'Client', fmt:d => `${UI.cli(d.client)}<div class="hint">${e(d.ref || '')}</div>`, get:d => C.nomClient(d.client), show:!opts.client},
    {key:'ref', label:'Référence', get:d => d.ref || '', show:!!opts.client},
    {key:'commercial', label:'Commercial', get:d => C.nomCom(d.commercial), show:!opts.client && M.coms().length > 1},
    {key:'nbl', label:'Lignes', num:true, get:d => d.lignes.length},
    {key:'ht', label:'Montant HT', num:true, fmt:d => `<b>${U.eur2(d.ht)}</b>`, get:d => d.ht},
    {key:'marge', label:'Marge', num:true, marge:true, fmt:d => `${U.eur(d.marge)} <span class="hint">${U.pct(d.ht ? d.marge / d.ht * 100 : 0)}</span>`, get:d => d.marge},
    type === 'FA' ? {key:'ech', label:'Échéance', fmt:d => d.type === 'FA' ? U.fdate(d.echeance) : '—', get:d => d.echeance || ''} : null,
    type === 'FA' ? {key:'reste', label:'Reste dû', num:true, fmt:d => { if(d.type !== 'FA') return '—'; const s = C.solde(d); return s.reste > 0 ? `<b class="${s.retard ? 'bad-t' : ''}">${U.eur2(s.reste)}</b>` : '<span class="ok-t">0</span>'; }, get:d => d.type === 'FA' ? C.solde(d).reste : 0} : null,
    type === 'DE' ? {key:'val', label:'Validité', fmt:d => U.fdate(d.validite), get:d => d.validite} : null,
    {key:'statut', label:'Statut', fmt:d => UI.statut(d), get:d => C.statut(d).label}
  ].filter(Boolean);
  const totHT = U.sum(rows, d => d.ht), totMg = U.sum(rows, d => d.marge);
  const filters = `<div class="filters no-print">${UI.search(id + '_q', 'N°, client, chantier, article…')}${opts.client ? '' : UI.selCom(id + '_com')}
    <select class="inline" onchange="UI.set('${id}_st',this.value)"><option value="">Tous les statuts</option>${statuts.map(s => `<option ${s === stf ? 'selected' : ''}>${e(s)}</option>`).join('')}</select>${UI.selPeriode(id + '_per')}</div>`;
  return {rows, html: filters + `<div class="card flush">${UI.table(id + (opts.client || ''), rows, cols, {sort:'date', onclick:d => `UI.openDoc('${d.num}')`, csv: C.TYPES[type].plural.replace(/ /g, '_'),
    foot:{num: rows.length + ' doc.', ht: U.eur2(totHT), marge: A.marges() ? U.eur(totMg) + ' · ' + U.pct(totHT ? totMg / totHT * 100 : 0) : ''}, empty:'Aucun document sur cette période.'})}</div>`};
};

/* ---------------- Sélecteur de client (saisies) ---------------- */
UI.clientOptions = (sel) => {
  const cls = C.D.clients.slice().sort((a, b) => a.nom.localeCompare(b.nom));
  return `<option value="">— Choisir un client —</option>` + cls.map(c => `<option value="${c.code}" ${sel === c.code ? 'selected' : ''}>${e(c.nom)}${c.ville ? ' · ' + e(c.ville) : ''}</option>`).join('');
};
UI.comOptions = (sel, terrainOnly) => (terrainOnly ? M.terrain() : M.coms()).map(c => `<option value="${c.code}" ${sel === c.code ? 'selected' : ''}>${e(c.nom)}</option>`).join('');
})();
