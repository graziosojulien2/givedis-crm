/* =====================================================================
   GIVEDIS CRM — PORTEFEUILLE COMMERCIAL
   Vue détaillée du portefeuille d'un commercial, client par client :
   synthèse & atterrissage · tableau clients · ABC / Pareto · matrice
   CA × marge · remises · carte de chaleur · ventes croisées · habitudes
   d'achat · terrain × chiffre · devis · risques · comparatif · rapport PDF
   ===================================================================== */
(function(){
'use strict';
const e = U.esc;
const V = window.VIEWS;

/* =================== MOTEUR DE CALCUL =================== */
const shiftY = (iso, n) => (+iso.slice(0, 4) + n) + iso.slice(4);
M.pf = (com, from, to) => {
  const fromP = shiftY(from, -1), toP = shiftY(to, -1), today = C.dateRef(), lim24 = U.addD(today, -730);
  const visByCli = U.groupBy(S.d.visites.filter(v => v.commercial === com && v.date >= from && v.date <= to && v.client), v => v.client);
  const last12 = U.rangeM(U.addM(C.dernierMois(), -11), C.dernierMois());
  const rows = C.D.clients.filter(c => c.commercial === com).map(c => {
    const r = {c, ca:0, marge:0, caP:0, margeP:0, nb:0, brut:0, net:0, palierPond:0, fam:{}, devis:[], dates:new Set(), datesP:0};
    (C.D.byClient[c.code] || []).forEach(d => {
      if(d.type === 'FA' || d.type === 'AV'){
        if(d.date >= from && d.date <= to){
          r.ca += d.ht; r.marge += d.marge;
          if(d.type === 'FA'){ r.nb++; d.lignes.forEach(l => { const b = l.pub * l.qte; r.brut += b; r.net += l.pun * l.qte; r.palierPond += (c.remises[l.fam] || 0) * b; r.fam[l.fam] = (r.fam[l.fam] || 0) + l.mt; }); }
        }
        if(d.date >= fromP && d.date <= toP){ r.caP += d.ht; r.margeP += d.marge; }
        if(d.type === 'FA' && d.date >= lim24) r.dates.add(d.date);
      } else if(d.type === 'DE' && d.date >= from && d.date <= to) r.devis.push(d);
    });
    r.tx = r.ca ? r.marge / r.ca * 100 : null; r.txP = r.caP ? r.margeP / r.caP * 100 : null;
    r.dtx = r.tx != null && r.txP != null ? r.tx - r.txP : null;
    r.evol = U.varPct(r.ca, r.caP); r.ecart = r.ca - r.caP;
    r.panier = r.nb ? r.ca / r.nb : 0;
    r.remise = r.brut ? (r.brut - r.net) / r.brut * 100 : null;
    r.palier = r.brut ? r.palierPond / r.brut : null;
    r.ecartRem = r.remise != null ? r.remise - r.palier : null;
    r.remiseEur = r.brut - r.net;
    r.horsPalier = r.ecartRem > 0 ? r.ecartRem / 100 * r.brut : 0;
    /* Rythme d'achat sur 24 mois */
    const ds = [...r.dates].sort();
    r.last = C.D.derniereFacture[c.code] || null;
    r.jours = r.last ? U.daysBetween(r.last, today) : null;
    r.rythme = ds.length >= 3 ? U.daysBetween(ds[0], ds[ds.length - 1]) / (ds.length - 1) : null;
    r.parMois = ds.length ? ds.filter(x => x >= U.addD(today, -365)).length / 12 : 0;
    r.enRetard = r.rythme != null && r.jours != null && r.jours <= 365 && r.jours > Math.max(30, r.rythme * 2);
    /* Terrain */
    const vs = visByCli[c.code] || [];
    r.visites = vs.length; r.derniereVisite = (M.visitesClient(c.code)[0] || {}).date || null;
    r.caVisite = r.visites ? r.ca / r.visites : null; r.mgVisite = r.visites ? r.marge / r.visites : null;
    /* Devis */
    const t = M.transfo(r.devis), enc = r.devis.filter(d => d.statut === 'En cours');
    r.dv = {n:t.n, ok:t.ok, taux:t.taux, decides:t.decides, montant:t.montant, montantOk:t.montantOk, enCours:enc.length, montantEnCours:U.sum(enc, d => d.ht), refus:r.devis.filter(d => d.statut === 'Refusé').length};
    /* Finances */
    r.enc = C.encours(c.code);
    r.spark = last12.map(m => ((C.D.agg.cli[c.code] || {})[m] || {}).ca || 0);
    r.etat = M.etatClient(c);
    return r;
  });
  const total = U.sum(rows, r => Math.max(0, r.ca));
  rows.sort((a, b) => b.ca - a.ca);
  let cum = 0;
  rows.forEach((r, i) => {
    r.part = total ? Math.max(0, r.ca) / total * 100 : 0;
    cum += r.part; r.cumul = cum; r.rang = i + 1;
    r.abc = r.ca <= 0 ? '—' : cum - r.part < 80 ? 'A' : cum - r.part < 95 ? 'B' : 'C';
    /* Note de risque (0-100) */
    const f = [];
    if(r.part >= 10){ f.push(['Dépendance forte (' + U.pct(r.part) + ' du CA)', 20]); } else if(r.part >= 5) f.push(['Poids important (' + U.pct(r.part) + ')', 10]);
    if(r.enc.maxRetard > 60) f.push(['Retard de paiement de ' + r.enc.maxRetard + ' j', 25]); else if(r.enc.echu > 0) f.push(['Factures échues (' + U.eur(r.enc.echu) + ')', 15]);
    if(r.caP > 1000 && r.evol != null && r.evol <= -30) f.push(['CA en chute (' + U.pct(r.evol) + ')', 20]); else if(r.caP > 1000 && r.evol != null && r.evol <= -15) f.push(['CA en baisse (' + U.pct(r.evol) + ')', 10]);
    if(r.enRetard) f.push(['Pas de commande depuis ' + r.jours + ' j (rythme ' + Math.round(r.rythme) + ' j)', 15]);
    if(r.enc.total > r.c.plafondEncours) f.push(['Plafond d\'encours dépassé', 10]);
    if(A.marges() && r.dtx != null && r.dtx <= -4 && r.ca > 1000) f.push(['Taux de marge en baisse (' + U.num1(r.dtx) + ' pts)', 10]);
    r.risque = Math.min(100, U.sum(f, x => x[1])); r.facteurs = f;
    r.niveau = r.risque >= 50 ? {l:'Élevé', k:'red', c:U.COL.red} : r.risque >= 25 ? {l:'Moyen', k:'orange', c:U.COL.orange} : {l:'Faible', k:'green', c:U.COL.green};
  });
  const T = {ca:U.sum(rows, r => r.ca), marge:U.sum(rows, r => r.marge), caP:U.sum(rows, r => r.caP), margeP:U.sum(rows, r => r.margeP), nb:U.sum(rows, r => r.nb),
    brut:U.sum(rows, r => r.brut), net:U.sum(rows, r => r.net), actifs:rows.filter(r => r.ca > 0).length, actifsP:rows.filter(r => r.caP > 0).length, visites:U.sum(rows, r => r.visites),
    devis:M.transfo(rows.flatMap(r => r.devis)), echu:U.sum(rows, r => r.enc.echu), encours:U.sum(rows, r => r.enc.total), horsPalier:U.sum(rows, r => r.horsPalier)};
  T.tx = T.ca ? T.marge / T.ca * 100 : 0; T.txP = T.caP ? T.margeP / T.caP * 100 : 0; T.panier = T.nb ? T.ca / T.nb : 0;
  T.remise = T.brut ? (T.brut - T.net) / T.brut * 100 : 0;
  const pos = rows.filter(r => r.ca > 0);
  T.top1 = pos[0] ? pos[0].part : 0; T.top5 = U.sum(pos.slice(0, 5), r => r.part); T.top10 = U.sum(pos.slice(0, 10), r => r.part);
  T.hhi = U.sum(pos, r => Math.pow(r.part, 2));
  return {com, from, to, fromP, toP, rows, T};
};
/* Ventes croisées : familles achetées par les clients de même activité */
M.ventesCroisees = (pf) => {
  const months = U.rangeM(U.mk(pf.from), U.mk(pf.to));
  const base = C.D.clients.map(c => ({c, f:Object.fromEntries(C.D.familles.map(f => [f.code, C.sumAgg(C.D.agg.cliFam[c.code + '|' + f.code], months).ca]))})).filter(x => Object.values(x.f).some(v => v > 0));
  const byCat = U.groupBy(base, x => x.c.categorie), stat = {};
  Object.entries(byCat).forEach(([cat, l]) => {
    stat[cat] = {};
    C.D.familles.forEach(f => { const buy = l.map(x => x.f[f.code]).filter(v => v > 50).sort((a, b) => a - b); stat[cat][f.code] = {pen: l.length ? buy.length / l.length : 0, med: buy.length ? buy[Math.floor(buy.length / 2)] : 0, n:l.length}; });
  });
  return pf.rows.filter(r => r.ca > 0).map(r => {
    const s = stat[r.c.categorie] || {};
    const opp = C.D.familles.map(f => ({f, st:s[f.code] || {pen:0, med:0}, ca:r.fam[f.code] || 0})).filter(o => o.st.pen >= .4 && o.st.n >= 4 && o.ca <= 50 && o.st.med > 0)
      .map(o => Object.assign(o, {pot: o.st.med})).sort((a, b) => b.pot - a.pot);
    const sousExploit = C.D.familles.map(f => ({f, st:s[f.code] || {}, ca:r.fam[f.code] || 0})).filter(o => o.st.pen >= .4 && o.ca > 50 && o.st.med > 0 && o.ca < o.st.med * .35).map(o => Object.assign(o, {pot:o.st.med - o.ca}));
    return {r, opp, sousExploit, potentiel:U.sum(opp, o => o.pot) + U.sum(sousExploit, o => o.pot)};
  }).filter(x => x.opp.length || x.sousExploit.length).sort((a, b) => b.potentiel - a.potentiel);
};
/* Atterrissage de fin d'exercice */
M.atterrissage = (com) => {
  const y = U.curYear(), yp = String(+y - 1), today = C.dateRef(), j1 = yp + today.slice(4);
  const ytd = M.caPeriode([com], y + '-01-01', today), ytdP = M.caPeriode([com], yp + '-01-01', j1), fullP = M.caPeriode([com], yp + '-01-01', yp + '-12-31');
  const ratio = ytdP.ca > 0 ? ytd.ca / ytdP.ca : null;
  const restP = {ca:fullP.ca - ytdP.ca, marge:fullP.marge - ytdP.marge};
  let proj, methode;
  if(ratio != null && fullP.ca > 0){ proj = {ca: ytd.ca + restP.ca * ratio, marge: ytd.marge + restP.marge * (ytdP.marge ? ytd.marge / ytdP.marge : ratio)}; methode = 'rythme actuel appliqué à la saisonnalité de ' + yp; }
  else { const k = U.joursOuvres(y + '-01-01', y + '-12-31') / Math.max(1, U.joursOuvres(y + '-01-01', today)); proj = {ca: ytd.ca * k, marge: ytd.marge * k}; methode = 'prolongation linéaire du rythme actuel'; }
  const obj = M.objAn(com, y);
  /* Courbes cumulées */
  const months = U.monthsOfYear(y), cur = today.slice(0, 7);
  let cN = 0, cP = 0, cO = 0, cProj = 0;
  const real = [], prev = [], objc = [], projc = [];
  months.forEach((m, i) => {
    const m1 = U.addM(m, -12), p = M.caPeriode([com], m1 + '-01', U.endOfMonth(m1 + '-01')).ca;
    cP += p; prev.push(cP); cO += M.objMois(com, m).ca; objc.push(cO);
    if(m < cur){ cN += C.caCom(com, [m]).ca; real.push(cN); projc.push(null); }
    else if(m === cur){
      cN += C.caCom(com, [m]).ca; real.push(cN);
      const resteMois = p - M.caPeriode([com], m1 + '-01', j1).ca;
      cProj = cN + Math.max(0, resteMois) * (ratio || 1); projc.push(cProj);
      if(i > 0) projc[i - 1] = real[i - 1];
    }
    else { real.push(null); cProj += p * (ratio || 1); projc.push(cProj); }
  });
  return {y, ytd, ytdP, fullP, proj, methode, obj, ratio, months, real, prev, objc, projc};
};

/* =================== AFFICHAGE =================== */
const TABS = [
  {id:'synthese', l:'Synthèse & atterrissage', ic:'dashboard'}, {id:'clients', l:'Tableau clients', ic:'store'}, {id:'abc', l:'ABC / Pareto', ic:'layers'},
  {id:'matrice', l:'Matrice CA × marge', ic:'target', marge:true}, {id:'remises', l:'Remises', ic:'tag'}, {id:'chaleur', l:'Carte de chaleur', ic:'calendar'},
  {id:'croisees', l:'Ventes croisées', ic:'sparkle'}, {id:'habitudes', l:'Habitudes d\'achat', ic:'clock'}, {id:'terrain', l:'Terrain × chiffre', ic:'map', need:'visites'},
  {id:'devis', l:'Devis par client', ic:'file', need:'devis'}, {id:'risques', l:'Risques & encours', ic:'alert'}, {id:'comparatif', l:'Comparatif commerciaux', ic:'users', multi:true},
  {id:'rapport', l:'Rapport PDF', ic:'print'}
];
const tabsOk = () => TABS.filter(t => (!t.marge || A.marges()) && (!t.need || A.can(t.need)) && (!t.multi || M.coms().length > 1) && !(C.D.meta.sansLignes && ['remises','croisees'].includes(t.id)));
const tabsOff = () => TABS.filter(t => (C.D.meta.sansLignes && ['remises','croisees'].includes(t.id)) || (t.need && A.attente(t.need)));
let PF = null;
const mg = () => A.marges();
const lnkCli = r => `<a href="#/client/${r.c.code}" onclick="event.stopPropagation()"><b>${e(r.c.nom)}</b></a><div class="hint">${[r.c.categorie !== 'Non renseignée' ? r.c.categorie : '', r.c.ville || (r.c.codeCompta || '')].filter(Boolean).map(e).join(' · ')}</div>`;
const abc = r => r.abc === '—' ? '<span class="mute">—</span>' : `<span class="abc ${r.abc}">${r.abc}</span>`;
const risk = r => `<span class="risk" title="${e(r.facteurs.map(f => f[0]).join(' · ') || 'Aucun signal')}"><i><b style="width:${r.risque}%;background:${r.niveau.c}"></b></i>${r.niveau.l}</span>`;

V.portefeuille = {
  eyebrow: () => 'Pilotage · ' + (PF ? C.nomCom(PF.com) : ''), title: 'Portefeuille commercial',
  render(p){
    const coms = M.coms(); if(!coms.length) return U.empty('Aucun commercial dans votre périmètre.');
    const com = coms.some(c => c.code === UI.get('pf_com')) ? UI.get('pf_com') : (A.monCommercial() && coms.some(c => c.code === A.monCommercial()) ? A.monCommercial() : (M.terrain()[0] || coms[0]).code);
    const per = UI.periode('pf_per');
    PF = M.pf(com, per.from, per.to);
    const tabs = tabsOk(), tab = tabs.some(t => t.id === p[0]) ? p[0] : 'synthese';
    const head = `<div class="filters no-print">${coms.length > 1 ? `<select class="inline" onchange="UI.set('pf_com',this.value)">${coms.map(c => `<option value="${c.code}" ${c.code === com ? 'selected' : ''}>${e(c.nom)}</option>`).join('')}</select>` : ''}
      ${UI.selPeriode('pf_per')}<span class="spacer"></span><span class="hint">Du ${U.fdate(per.from)} au ${U.fdate(per.to)} · comparé au ${U.fdate(PF.fromP)} – ${U.fdate(PF.toP)}</span></div>
      <div class="subnav no-print">${tabs.map(t => `<a href="#/portefeuille/${t.id}" class="${t.id === tab ? 'on' : ''}">${U.icon(t.ic)}${t.l}</a>`).join('')}${tabsOff().map(t => `<a class="off" title="${UI.CODIAL_TXT}" onclick="U.toast('${t.l.replace(/'/g, "\\'")} : ${UI.CODIAL_TXT.toLowerCase()}.')">${U.icon(t.ic)}${t.l}${U.icon('lock').replace('<svg', '<svg class="lkc"')}</a>`).join('')}</div>`;
    if(tab === 'rapport') return head + rapport();
    return head + SEC[tab]();
  }
};

const SEC = {};
/* ---------------- Synthèse & atterrissage ---------------- */
SEC.synthese = () => {
  const {T, rows, com} = PF, at = M.atterrissage(com);
  const pos = rows.filter(r => r.ca > 0);
  const months = U.rangeM(U.mk(PF.from), U.mk(PF.to)).slice(-24);
  const caM = months.map(m => C.caCom(com, [m]).ca), mgM = months.map(m => C.caCom(com, [m]).marge), caMP = months.map(m => C.caCom(com, [U.addM(m, -12)]).ca);
  const top = pos.slice(0, 12);
  const pal = [U.COL.blue, U.COL.orange, U.COL.kraft, U.COL.green, U.COL.steel, U.COL.yellow, '#7a5aa6', '#3d8fa8'];
  const parts = pos.slice(0, 7).map((r, i) => ({label:r.c.nom, value:r.ca, color:pal[i]})).concat(pos.length > 7 ? [{label:(pos.length - 7) + ' autres clients', value:U.sum(pos.slice(7), r => r.ca), color:'#c5ccd3'}] : []);
  const ecartObj = at.obj.ca ? at.proj.ca - at.obj.ca : null;
  return `
  <div class="grid g5" style="margin-bottom:16px">
    ${UI.kpi('Chiffre d\'affaires', U.eur(T.ca), U.delta(T.ca, T.caP) + ' vs N-1 (' + U.eur(T.caP) + ')')}
    ${mg() ? UI.kpi('Marge', U.eur(T.marge), U.delta(T.marge, T.margeP) + ' vs N-1', 'kraft') : UI.kpi('Factures', U.num(T.nb), '', 'kraft')}
    ${mg() ? UI.kpi('Taux de marge', U.pct(T.tx), (T.tx - T.txP >= 0 ? '+' : '') + U.num1(T.tx - T.txP) + ' pts vs N-1', T.tx >= T.txP ? 'green' : 'orange') : UI.kpi('Remise moyenne', U.pct(T.remise), 'sur tarif brut', 'orange')}
    ${UI.kpi('Clients actifs', U.num(T.actifs) + ' / ' + U.num(rows.length), (T.actifs - T.actifsP >= 0 ? '+' : '') + (T.actifs - T.actifsP) + ' vs N-1', 'steel')}
    ${UI.kpi('Panier moyen', U.eur(T.panier), U.num(T.nb) + ' factures · remise moy. ' + U.pct(T.remise), 'blue')}
  </div>
  <div class="grid g21">
    <div class="card"><div class="card-h"><div><div class="eyebrow">Évolution mensuelle</div><h3>Chiffre d'affaires${mg() ? ' et marge' : ''}</h3></div></div>
      ${U.chart(months.map(U.monthShort), [{name:'CA', values:caM, color:U.COL.blue, type:'bar'}].concat(mg() ? [{name:'Marge', values:mgM, color:U.COL.green, type:'bar'}] : []).concat([{name:'CA N-1', values:caMP, color:U.COL.steel}]), {fmt:U.eur, h:250})}</div>
    <div class="card" style="border-top:5px solid ${ecartObj == null ? 'var(--blue)' : ecartObj >= 0 ? 'var(--green)' : 'var(--red)'}">
      <div class="eyebrow">Exercice ${at.y}</div><h3 style="margin-bottom:10px">Atterrissage fin d'année</h3>
      <div style="font-family:var(--f-title);font-size:34px;font-weight:700;line-height:1">${U.eur(at.proj.ca)}</div>
      <div class="hint" style="margin:4px 0 12px">CA projeté au 31/12 · ${e(at.methode)}</div>
      <dl class="dl-grid"><dt>Réalisé à date</dt><dd>${U.eur(at.ytd.ca)} <span class="hint">${U.delta(at.ytd.ca, at.ytdP.ca)}</span></dd>
        <dt>Objectif annuel</dt><dd>${at.obj.ca ? U.eur(at.obj.ca) : '<span class="mute">non saisi</span>'}</dd>
        ${ecartObj != null ? `<dt>Écart projeté</dt><dd class="${ecartObj >= 0 ? 'ok-t' : 'bad-t'}">${ecartObj >= 0 ? '+' : ''}${U.eur(ecartObj)} (${U.pct(at.proj.ca / at.obj.ca * 100)})</dd>` : ''}
        ${mg() ? `<dt>Marge projetée</dt><dd>${U.eur(at.proj.marge)}</dd>` : ''}
        <dt>CA ${+at.y - 1}</dt><dd>${U.eur(at.fullP.ca)}</dd>
        ${at.obj.ca && ecartObj < 0 ? `<dt>Reste à faire / mois</dt><dd>${U.eur((at.obj.ca - at.ytd.ca) / Math.max(1, 12 - +U.curMk().slice(5) + 1))}</dd>` : ''}</dl>
      ${U.chart(at.months.map(m => U.MOISC[+m.slice(5) - 1]), [{name:'Réalisé', values:at.real, color:U.COL.blue}, {name:'Projection', values:at.projc, color:U.COL.blue, type:'dash'}, {name:'Objectif', values:at.objc, color:U.COL.orange, type:'dash'}, {name:'N-1', values:at.prev, color:U.COL.steel, type:'dash'}], {fmt:U.eur, h:200, w:460})}</div>
  </div>
  <div class="grid g21">
    <div class="card"><div class="card-h"><div><div class="eyebrow">12 premiers clients</div><h3>CA${mg() ? ' et marge' : ''} par client</h3></div></div>
      ${U.chart(top.map(r => r.c.nom.length > 14 ? r.c.nom.slice(0, 13) + '…' : r.c.nom), [{name:'CA', values:top.map(r => r.ca), color:U.COL.blue, type:'bar'}].concat(mg() ? [{name:'Marge', values:top.map(r => r.marge), color:U.COL.green, type:'bar'}] : []).concat([{name:'CA N-1', values:top.map(r => r.caP), color:U.COL.steel, type:'bar'}]), {fmt:U.eur, h:270})}</div>
    <div class="card"><h3 style="margin-bottom:12px">Répartition du CA</h3>${U.donut(parts, 160)}
      <div class="note ${T.top5 > 50 ? 'orange' : 'blue'}" style="margin-top:12px">Les 5 premiers clients font <b>${U.pct(T.top5)}</b> du CA (le 1er : ${U.pct(T.top1)}).</div></div>
  </div>
  <div class="card flush"><div class="card-h"><h3>Tous les clients — CA, marge et total</h3><a href="#/portefeuille/clients" class="small">Tableau détaillé →</a></div>${tableClients(false)}</div>`;
};

/* ---------------- Tableau clients détaillé ---------------- */
function tableClients(full){
  const {rows, T} = PF;
  const cols = [
    {key:'rang', label:'#', num:true, get:r => r.rang},
    {key:'nom', label:'Client', w:'220px', fmt:lnkCli, get:r => r.c.nom},
    {key:'abc', label:'ABC', fmt:abc, get:r => r.abc},
    {key:'ca', label:'CA', num:true, fmt:r => `<b>${U.eur(r.ca)}</b>`, get:r => r.ca},
    {key:'caP', label:'CA N-1', num:true, fmt:r => U.eur(r.caP), get:r => r.caP},
    {key:'evol', label:'Évol.', num:true, fmt:r => r.caP ? U.delta(r.ca, r.caP) : (r.ca ? UI.tag('nouveau', 'yellow') : '—'), get:r => r.evol},
    {key:'ecart', label:'Écart €', num:true, show:full, fmt:r => `<span class="${r.ecart >= 0 ? 'ok-t' : 'bad-t'}">${r.ecart >= 0 ? '+' : ''}${U.eur(r.ecart)}</span>`, get:r => r.ecart},
    {key:'marge', label:'Marge', num:true, marge:true, fmt:r => U.eur(r.marge), get:r => r.marge},
    {key:'tx', label:'Taux', num:true, marge:true, fmt:r => r.tx == null ? '—' : U.pct(r.tx), get:r => r.tx},
    {key:'dtx', label:'Δ taux', num:true, marge:true, show:full, fmt:r => r.dtx == null ? '—' : `<span class="${r.dtx >= 0 ? 'ok-t' : 'bad-t'}">${r.dtx >= 0 ? '+' : ''}${U.num1(r.dtx)} pts</span>`, get:r => r.dtx},
    {key:'part', label:'Part CA', num:true, fmt:r => `<div style="min-width:70px">${U.pct(r.part)}${U.progress(r.part / (PF.T.top1 || 1) * 100)}</div>`, get:r => r.part},
    {key:'cumul', label:'Cumul', num:true, show:full, fmt:r => U.pct(r.cumul), get:r => r.cumul},
    {key:'nb', label:'Fact.', num:true, show:full, get:r => r.nb},
    {key:'panier', label:'Panier', num:true, show:full, fmt:r => r.nb ? U.eur(r.panier) : '—', get:r => r.panier},
    {key:'remise', label:'Remise moy.', num:true, show:full && !C.D.meta.sansLignes, fmt:r => r.remise == null ? '—' : U.pct(r.remise), get:r => r.remise},
    {key:'enc', label:'Encours', num:true, show:full && (A.can('reglements') || A.can('factures')), fmt:r => r.enc.total ? `${U.eur(r.enc.total)}${r.enc.echu ? `<div class="hint bad-t">${U.eur(r.enc.echu)} échus</div>` : ''}` : '—', get:r => r.enc.total},
    {key:'risque', label:'Risque', show:full, fmt:risk, get:r => r.risque},
    {key:'spark', label:'12 mois', nosort:true, fmt:r => U.spark(r.spark, r.evol != null && r.evol < -15 ? U.COL.red : U.COL.blue, 80, 24), csv:() => ''}
  ];
  return UI.table('pf_cli_' + (full ? 'f' : 's'), rows, cols, {sort:'ca', all:!full, per:40, onclick:r => `App.go('#/client/${r.c.code}')`, csv:'Portefeuille_' + C.nomCom(PF.com),
    foot:{nom:'Total · ' + rows.length + ' clients', ca:U.eur(T.ca), caP:U.eur(T.caP), evol:U.delta(T.ca, T.caP), ecart:U.eur(T.ca - T.caP), marge:U.eur(T.marge), tx:U.pct(T.tx), dtx:U.num1(T.tx - T.txP) + ' pts', part:'100 %', nb:U.num(T.nb), panier:U.eur(T.panier), remise:U.pct(T.remise), enc:U.eur(T.encours)}});
}
SEC.clients = () => {
  const {T} = PF;
  return `<div class="grid g5" style="margin-bottom:16px">
    ${UI.kpi('CA total', U.eur(T.ca), U.delta(T.ca, T.caP) + ' vs N-1')}
    ${mg() ? UI.kpi('Marge totale', U.eur(T.marge), 'taux ' + U.pct(T.tx), 'kraft') : UI.kpi('Factures', U.num(T.nb), '', 'kraft')}
    ${UI.kpi('Clients actifs', U.num(T.actifs), 'sur ' + PF.rows.length + ' en portefeuille', 'steel')}
    ${A.attente('reglements') ? UI.kpiOff('Encours') : ''}${A.can('reglements') ? UI.kpi('Encours', U.eur(T.encours), U.eur(T.echu) + ' échus', T.echu ? 'red' : 'green') : UI.kpi('Évolution', U.delta(T.ca, T.caP).replace(/<[^>]+>/g, ''), U.eur(T.ca - T.caP) + ' vs N-1', T.ca >= T.caP ? 'green' : 'red')}
    ${UI.kpi('Clients à risque', U.num(PF.rows.filter(r => r.risque >= 50).length), 'note de risque élevée', 'orange', `App.go('#/portefeuille/risques')`)}
  </div><div class="card flush">${tableClients(true)}</div>`;
};

/* ---------------- ABC / Pareto ---------------- */
SEC.abc = () => {
  const {rows, T} = PF, pos = rows.filter(r => r.ca > 0);
  const cls = ['A','B','C'].map(k => { const l = pos.filter(r => r.abc === k); return {k, n:l.length, ca:U.sum(l, r => r.ca), marge:U.sum(l, r => r.marge), pctN: pos.length ? l.length / pos.length * 100 : 0}; });
  const col = {A:U.COL.green, B:U.COL.blue, C:U.COL.steel};
  return `<div class="grid g3" style="margin-bottom:16px">${cls.map(x => `<div class="kpi ${x.k === 'A' ? 'green' : x.k === 'B' ? '' : 'steel'}"><div class="lab"><span class="abc ${x.k}">${x.k}</span> Clients ${x.k === 'A' ? '— 80 % du CA' : x.k === 'B' ? '— 15 % suivants' : '— 5 % restants'}</div>
    <div class="val">${x.n} clients <span style="font-size:18px;color:var(--ink3)">(${U.pct(x.pctN)})</span></div><div class="sub">${U.eur(x.ca)} · ${U.pct(T.ca ? x.ca / T.ca * 100 : 0)} du CA${mg() ? ' · marge ' + U.pct(x.ca ? x.marge / x.ca * 100 : 0) : ''}</div></div>`).join('')}</div>
  <div class="card"><div class="card-h"><div><div class="eyebrow">Loi de Pareto</div><h3>Concentration du chiffre d'affaires</h3></div><span class="hint">Barres : CA par client, du plus gros au plus petit · courbe : cumul en %</span></div>
    ${U.pareto(pos.map(r => ({label:r.c.nom, value:r.ca, color:col[r.abc]})), {h:280})}
    <div class="grid g4" style="margin-top:12px">
      <div><div class="hint">1er client</div><b style="font-size:20px">${U.pct(T.top1)}</b></div><div><div class="hint">5 premiers</div><b style="font-size:20px">${U.pct(T.top5)}</b></div>
      <div><div class="hint">10 premiers</div><b style="font-size:20px">${U.pct(T.top10)}</b></div>
      <div><div class="hint">Indice de concentration (HHI)</div><b style="font-size:20px">${U.num(T.hhi)}</b> <span class="tag ${T.hhi > 1500 ? 'red' : T.hhi > 800 ? 'orange' : 'green'}">${T.hhi > 1500 ? 'très concentré' : T.hhi > 800 ? 'concentré' : 'bien réparti'}</span></div></div></div>
  <div class="card flush"><div class="card-h"><h3>Classement</h3></div>
    ${UI.table('pf_abc', pos, [
      {key:'rang', label:'Rang', num:true, get:r => r.rang}, {key:'abc', label:'Classe', fmt:abc, get:r => r.abc},
      {key:'nom', label:'Client', w:'220px', fmt:lnkCli, get:r => r.c.nom}, {key:'ca', label:'CA', num:true, fmt:r => `<b>${U.eur(r.ca)}</b>`, get:r => r.ca},
      {key:'part', label:'Part', num:true, fmt:r => U.pct(r.part), get:r => r.part}, {key:'cumul', label:'Cumul', num:true, fmt:r => U.pct(r.cumul), get:r => r.cumul},
      {key:'tx', label:'Taux marge', num:true, marge:true, fmt:r => U.pct(r.tx), get:r => r.tx}, {key:'evol', label:'Évol. N-1', num:true, fmt:r => r.caP ? U.delta(r.ca, r.caP) : '—', get:r => r.evol}
    ], {sort:'rang', dir:1, per:40, onclick:r => `App.go('#/client/${r.c.code}')`, csv:'ABC_' + C.nomCom(PF.com)})}</div>`;
};

/* ---------------- Matrice CA × taux de marge ---------------- */
SEC.matrice = () => {
  const pos = PF.rows.filter(r => r.ca > 0 && r.tx != null);
  const caS = pos.map(r => r.ca).sort((a, b) => a - b), med = caS[Math.floor(caS.length / 2)] || 0, txM = PF.T.tx;
  const q = r => r.ca >= med ? (r.tx >= txM ? 'stars' : 'reval') : (r.tx >= txM ? 'petits' : 'surv');
  const Q = {stars:{t:'Clients stars', d:'Gros CA et bonne marge : à fidéliser en priorité.', c:U.COL.green, k:'green'},
             reval:{t:'Gros clients à revaloriser', d:'Beaucoup de chiffre mais marge faible : revoir remises et mix produit.', c:U.COL.orange, k:'orange'},
             petits:{t:'Petits clients rentables', d:'Bonne marge, faible CA : potentiel de développement.', c:U.COL.blue, k:'blue'},
             surv:{t:'À surveiller', d:'Peu de CA et peu de marge : rationaliser le temps passé.', c:U.COL.red, k:'red'}};
  const groups = U.groupBy(pos, q);
  return `<div class="card"><div class="card-h"><div><div class="eyebrow">Chaque point est un client · taille = marge dégagée</div><h3>Matrice chiffre d'affaires × taux de marge</h3></div>
    <span class="hint">Repères : CA médian ${U.eur(med)} · taux moyen ${U.pct(txM)}</span></div>
    ${U.scatter(pos.map(r => ({x:r.ca, y:r.tx, r:4 + Math.min(10, Math.sqrt(Math.max(0, r.marge)) / 12), color:Q[q(r)].c, label:`${r.c.nom} — CA ${U.eur(r.ca)} · marge ${U.pct(r.tx)}`, onclick:`App.go('#/client/${r.c.code}')`})),
      {vx:med, vy:txM, h:400, xlabel:'Chiffre d\'affaires de la période', quad:[{x:'r', y:'t', t:'STARS', c:U.COL.green}, {x:'r', y:'b', t:'À REVALORISER', c:U.COL.orange}, {x:'l', y:'t', t:'PETITS RENTABLES', c:U.COL.blue}, {x:'l', y:'b', t:'À SURVEILLER', c:U.COL.red}]})}</div>
  <div class="grid g2">${['stars','reval','petits','surv'].map(k => { const l = (groups[k] || []).sort((a, b) => b.ca - a.ca); return `<div class="card" style="border-top:4px solid ${Q[k].c}">
    <div class="row between"><h3>${Q[k].t}</h3>${UI.tag(l.length + ' clients', Q[k].k)}</div><p class="hint" style="margin:4px 0 10px">${Q[k].d} · ${U.eur(U.sum(l, r => r.ca))} de CA</p>
    <table class="t"><tbody>${l.slice(0, 8).map(r => `<tr><td><a href="#/client/${r.c.code}">${e(r.c.nom)}</a></td><td class="num">${U.eur(r.ca)}</td><td class="num">${U.pct(r.tx)}</td></tr>`).join('') || '<tr><td class="mute">Aucun client.</td></tr>'}${l.length > 8 ? `<tr><td colspan="3" class="hint">+ ${l.length - 8} autres</td></tr>` : ''}</tbody></table></div>`; }).join('')}</div>`;
};

/* ---------------- Remises ---------------- */
SEC.remises = () => {
  const rows = PF.rows.filter(r => r.brut > 0), T = PF.T;
  const fams = {}; rows.forEach(r => (C.D.byClient[r.c.code] || []).forEach(d => { if(d.type !== 'FA' || d.date < PF.from || d.date > PF.to) return; d.lignes.forEach(l => { const f = (fams[l.fam] = fams[l.fam] || {brut:0, net:0, pal:0}); f.brut += l.pub * l.qte; f.net += l.pun * l.qte; f.pal += (r.c.remises[l.fam] || 0) * l.pub * l.qte; }); }));
  const famRows = Object.entries(fams).map(([k, f]) => ({k, rem:(f.brut - f.net) / f.brut * 100, pal:f.pal / f.brut, eur:f.brut - f.net, brut:f.brut})).sort((a, b) => b.eur - a.eur);
  return `<div class="grid g4" style="margin-bottom:16px">
    ${UI.kpi('Remise moyenne accordée', U.pct(T.remise), 'sur ' + U.eur(T.brut) + ' de tarif brut')}
    ${UI.kpi('Montant des remises', U.eur(T.brut - T.net), 'écart tarif brut → prix net', 'orange')}
    ${UI.kpi('Au-delà des conditions', U.eur(T.horsPalier), 'remises supérieures aux paliers client', T.horsPalier > 0 ? 'red' : 'green')}
    ${UI.kpi('Clients hors conditions', U.num(rows.filter(r => r.ecartRem > 1).length), 'remise réelle > palier + 1 pt', 'kraft')}
  </div>
  <div class="note blue" style="margin-bottom:16px">Le <b>palier</b> est la remise prévue dans la fiche CODIAL du client, pondérée par ce qu'il achète. Un écart positif signifie que des remises supplémentaires ont été accordées (négociations sur devis, gestes commerciaux) : c'est de la marge cédée.</div>
  <div class="stack">
    <div class="card flush"><div class="card-h"><h3>Remises par client</h3></div>
      ${UI.table('pf_rem', rows, [
        {key:'nom', label:'Client', w:'200px', fmt:lnkCli, get:r => r.c.nom},
        {key:'brut', label:'Tarif brut', num:true, fmt:r => U.eur(r.brut), get:r => r.brut},
        {key:'net', label:'Facturé net', num:true, fmt:r => U.eur(r.net), get:r => r.net},
        {key:'remise', label:'Remise réelle', num:true, fmt:r => `<b>${U.pct(r.remise)}</b>`, get:r => r.remise},
        {key:'palier', label:'Palier', num:true, fmt:r => U.pct(r.palier), get:r => r.palier},
        {key:'ecartRem', label:'Écart', num:true, fmt:r => `<span class="${r.ecartRem > 1 ? 'bad-t' : r.ecartRem < -1 ? 'ok-t' : ''}">${r.ecartRem >= 0 ? '+' : ''}${U.num1(r.ecartRem)} pt</span>`, get:r => r.ecartRem},
        {key:'horsPalier', label:'Marge cédée', num:true, fmt:r => r.horsPalier ? `<b class="bad-t">${U.eur(r.horsPalier)}</b>` : '—', get:r => r.horsPalier},
        {key:'tx', label:'Taux marge', num:true, marge:true, fmt:r => U.pct(r.tx), get:r => r.tx}
      ], {sort:'horsPalier', per:30, onclick:r => `App.go('#/client/${r.c.code}/prix')`, csv:'Remises_' + C.nomCom(PF.com)})}</div>
    <div class="card"><h3 style="margin-bottom:10px">Remise réelle par famille</h3><p class="hint" style="margin-top:-4px">En orange : familles où la remise dépasse les conditions prévues.</p>${U.hbars(famRows.map(f => ({label:C.libFam(f.k), sub:'palier ' + U.pct(f.pal) + ' · ' + U.eur(f.eur), value:f.rem, color:f.rem > f.pal + 1 ? U.COL.orange : U.COL.blue})), {fmt:U.pct})}</div>
  </div>`;
};

/* ---------------- Carte de chaleur ---------------- */
SEC.chaleur = () => {
  const months = U.rangeM(U.addM(U.mk(PF.to), -11), U.mk(PF.to));
  const rows = PF.rows.filter(r => r.ca > 0 || r.caP > 0).slice(0, 60);
  const val = (r, m) => ((C.D.agg.cli[r.c.code] || {})[m] || {}).ca || 0;
  const cell = (r, m, i, vals, max) => {
    const v = vals[i];
    const avant = vals.slice(0, i).some(x => x > 0), apres = vals.slice(i + 1).some(x => x > 0);
    const trou = v <= 0 && avant && apres && r.parMois >= .6;
    return `<td class="${trou ? 'trou' : ''}" style="${U.heat(v, max)}" title="${e(r.c.nom)} · ${U.monthLabel(m)} : ${U.eur(v)}">${v > 0 ? (v >= 1000 ? U.num1(v / 1000) + 'k' : U.num(v)) : trou ? '!' : ''}</td>`;
  };
  return `<div class="card"><div class="card-h"><div><div class="eyebrow">12 mois · intensité relative au meilleur mois de chaque client</div><h3>Carte de chaleur client × mois</h3></div>
    <span class="row small"><span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:rgba(31,90,150,.85)"></span> mois fort <span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:repeating-linear-gradient(-45deg,#fde3d0 0 4px,#fff 4px 8px);margin-left:10px"></span> trou de commande chez un client régulier</span></div>
    <div class="tbl-wrap"><table class="heat"><thead><tr><th class="cl">Client</th>${months.map(m => `<th>${U.MOISC[+m.slice(5) - 1]}<br>${m.slice(2, 4)}</th>`).join('')}<th>Total</th></tr></thead><tbody>
    ${rows.map(r => { const vals = months.map(m => val(r, m)), max = Math.max(...vals); return `<tr><td class="cl"><a href="#/client/${r.c.code}">${e(r.c.nom)}</a></td>${months.map((m, i) => cell(r, m, i, vals, max)).join('')}<td style="background:none;font-weight:700;text-align:right">${U.keur(U.sum(vals))}</td></tr>`; }).join('')}
    <tr><td class="cl">Total portefeuille</td>${months.map(m => { const t = U.sum(PF.rows, r => val(r, m)); return `<td style="background:var(--steel-900);color:#fff;font-weight:700">${U.num1(t / 1000)}k</td>`; }).join('')}<td style="background:none;font-weight:700;text-align:right">${U.keur(U.sum(months, m => U.sum(PF.rows, r => val(r, m))))}</td></tr>
    </tbody></table></div>${PF.rows.filter(r => r.ca > 0 || r.caP > 0).length > 60 ? '<p class="hint">Les 60 premiers clients sont affichés.</p>' : ''}</div>`;
};

/* ---------------- Ventes croisées ---------------- */
SEC.croisees = () => {
  const vc = M.ventesCroisees(PF);
  const tot = U.sum(vc, x => x.potentiel);
  const parFam = {}; vc.forEach(x => x.opp.forEach(o => { const f = (parFam[o.f.code] = parFam[o.f.code] || {n:0, pot:0}); f.n++; f.pot += o.pot; }));
  return `<div class="grid g3" style="margin-bottom:16px">
    ${UI.kpi('Potentiel identifié', U.eur(tot), 'estimation annuelle, à prix médian', 'green')}
    ${UI.kpi('Clients concernés', U.num(vc.length), 'au moins une famille à développer', 'blue')}
    ${UI.kpi('Opportunités', U.num(U.sum(vc, x => x.opp.length + x.sousExploit.length)), 'familles absentes ou sous-exploitées', 'orange')}
  </div>
  <div class="note blue" style="margin-bottom:16px">Pour chaque client, on regarde ce qu'achètent les clients de <b>même activité</b>. Une famille achetée par au moins 40 % d'entre eux mais pas par ce client est une <b>opportunité</b> ; le potentiel est le montant médian dépensé par ceux qui l'achètent. Une famille achetée bien en dessous de cette médiane est <b>sous-exploitée</b>.</div>
  <div class="grid g21">
    <div class="card flush"><div class="card-h"><h3>Opportunités par client</h3></div>
      ${UI.table('pf_vc', vc, [
        {key:'nom', label:'Client', w:'200px', fmt:x => lnkCli(x.r), get:x => x.r.c.nom},
        {key:'ca', label:'CA actuel', num:true, fmt:x => U.eur(x.r.ca), get:x => x.r.ca},
        {key:'opp', label:'Familles à proposer', fmt:x => x.opp.map(o => `<span class="tag green" title="${Math.round(o.st.pen * 100)} % des clients « ${e(x.r.c.categorie)} » l'achètent">${e(C.libFam(o.f.code))} · ${U.keur(o.pot)}</span>`).join(' ') || '<span class="mute">—</span>', get:x => x.opp.length},
        {key:'sous', label:'Sous-exploitées', fmt:x => x.sousExploit.map(o => `<span class="tag orange">${e(C.libFam(o.f.code))} · +${U.keur(o.pot)}</span>`).join(' ') || '<span class="mute">—</span>', get:x => x.sousExploit.length},
        {key:'pot', label:'Potentiel', num:true, fmt:x => `<b class="ok-t">${U.eur(x.potentiel)}</b>`, get:x => x.potentiel}
      ], {sort:'pot', per:25, onclick:x => `App.go('#/client/${x.r.c.code}')`, csv:'Ventes_croisees_' + C.nomCom(PF.com)})}</div>
    <div class="card"><h3 style="margin-bottom:10px">Familles à pousser</h3>${U.hbars(Object.entries(parFam).sort((a, b) => b[1].pot - a[1].pot).map(([k, f]) => ({label:C.libFam(k), sub:f.n + ' clients', value:f.pot, color:U.COL.green})), {fmt:U.eur})}</div>
  </div>`;
};

/* ---------------- Habitudes d'achat ---------------- */
SEC.habitudes = () => {
  const rows = PF.rows.filter(r => r.last);
  const retard = rows.filter(r => r.enRetard);
  return `<div class="grid g4" style="margin-bottom:16px">
    ${UI.kpi('Panier moyen', U.eur(PF.T.panier), U.num(PF.T.nb) + ' factures sur la période')}
    ${UI.kpi('Fréquence moyenne', U.num1(U.sum(rows, r => r.parMois) / Math.max(1, rows.filter(r => r.parMois > 0).length)) + ' / mois', 'factures par client actif (12 mois)', 'kraft')}
    ${UI.kpi('En retard sur leur rythme', U.num(retard.length), U.eur(U.sum(retard, r => r.caP)) + ' de CA N-1', retard.length ? 'orange' : 'green')}
    ${UI.kpi('Commande cette semaine', U.num(rows.filter(r => r.jours != null && r.jours <= 7).length), 'clients ayant facturé depuis 7 j', 'green')}
  </div>
  ${retard.length ? `<div class="note orange" style="margin-bottom:16px">${U.icon('alert')} <b>${retard.length} clients</b> n'ont pas commandé depuis plus de deux fois leur délai habituel : ${retard.slice(0, 6).map(r => `<a href="#/client/${r.c.code}">${e(r.c.nom)}</a> (${r.jours} j au lieu de ~${Math.round(r.rythme)} j)`).join(', ')}${retard.length > 6 ? '…' : ''}</div>` : ''}
  <div class="card flush">${UI.table('pf_hab', rows, [
    {key:'nom', label:'Client', w:'210px', fmt:lnkCli, get:r => r.c.nom},
    {key:'nb', label:'Factures', num:true, get:r => r.nb},
    {key:'parMois', label:'Par mois', num:true, fmt:r => U.num1(r.parMois), get:r => r.parMois},
    {key:'rythme', label:'Rythme habituel', num:true, fmt:r => r.rythme ? 'tous les ' + Math.round(r.rythme) + ' j' : '—', get:r => r.rythme},
    {key:'panier', label:'Panier moyen', num:true, fmt:r => r.nb ? U.eur(r.panier) : '—', get:r => r.panier},
    {key:'last', label:'Dernière facture', fmt:r => U.fdate(r.last), get:r => r.last},
    {key:'jours', label:'Depuis', num:true, fmt:r => `<span class="${r.enRetard ? 'bad-t' : ''}"><b>${r.jours} j</b></span>`, get:r => r.jours},
    {key:'statut', label:'Situation', fmt:r => r.enRetard ? UI.tag('en retard sur son rythme', 'orange') : r.jours > 365 ? UI.tag('perdu', 'red') : r.jours > (+S.d.settings.joursDormant || 90) ? UI.tag('dormant', 'orange') : UI.tag('normal', 'green'), get:r => r.enRetard ? 2 : r.jours > 90 ? 1 : 0},
    {key:'ca', label:'CA', num:true, fmt:r => U.eur(r.ca), get:r => r.ca}
  ], {sort:'statut', per:40, onclick:r => `App.go('#/client/${r.c.code}')`, csv:'Habitudes_' + C.nomCom(PF.com)})}</div>`;
};

/* ---------------- Terrain × chiffre ---------------- */
SEC.terrain = () => {
  const rows = PF.rows.filter(r => r.ca > 0 || r.visites > 0), T = PF.T;
  const caS = rows.map(r => r.ca).sort((a, b) => a - b), med = caS[Math.floor(caS.length * .66)] || 0;
  const oublies = rows.filter(r => r.ca >= med && r.visites === 0);
  const chrono = rows.filter(r => r.visites >= 4 && r.caVisite != null && r.caVisite < 500).sort((a, b) => a.caVisite - b.caVisite);
  return `<div class="grid g4" style="margin-bottom:16px">
    ${UI.kpi('Visites', U.num(T.visites), U.num(rows.filter(r => r.visites).length) + ' clients visités sur la période')}
    ${UI.kpi('CA par visite', T.visites ? U.eur(T.ca / T.visites) : '—', mg() && T.visites ? 'marge ' + U.eur(T.marge / T.visites) + ' par visite' : '', 'kraft')}
    ${UI.kpi('Gros clients non visités', U.num(oublies.length), U.eur(U.sum(oublies, r => r.ca)) + ' de CA sans visite', oublies.length ? 'orange' : 'green')}
    ${UI.kpi('Visites peu rentables', U.num(chrono.length), 'clients ≥ 4 visites et < 500 € par visite', chrono.length ? 'red' : 'green')}
  </div>
  <div class="card"><div class="card-h"><div><div class="eyebrow">Chaque point est un client</div><h3>Visites × chiffre d'affaires</h3></div></div>
    ${scatterVis(rows)}</div>
  <div class="grid g2">
    <div class="card"><h3 style="margin-bottom:10px">${U.icon('alert')} Gros clients peu ou pas visités</h3><table class="t"><thead><tr><th>Client</th><th class="num">CA</th><th>Dernière visite</th></tr></thead><tbody>${rows.filter(r => r.ca >= med && r.visites <= 1).sort((a, b) => b.ca - a.ca).slice(0, 10).map(r => `<tr><td><a href="#/client/${r.c.code}">${e(r.c.nom)}</a></td><td class="num">${U.eur(r.ca)}</td><td>${r.derniereVisite ? U.fdate(r.derniereVisite) : '<span class="bad-t">jamais</span>'}</td></tr>`).join('') || '<tr><td class="mute">Aucun.</td></tr>'}</tbody></table></div>
    <div class="card"><h3 style="margin-bottom:10px">Beaucoup de visites, peu de chiffre</h3><table class="t"><thead><tr><th>Client</th><th class="num">Visites</th><th class="num">CA / visite</th></tr></thead><tbody>${chrono.slice(0, 10).map(r => `<tr><td><a href="#/client/${r.c.code}">${e(r.c.nom)}</a></td><td class="num">${r.visites}</td><td class="num bad-t">${U.eur(r.caVisite)}</td></tr>`).join('') || '<tr><td class="mute">Aucun.</td></tr>'}</tbody></table></div>
  </div>
  <div class="card flush">${UI.table('pf_ter', rows, [
    {key:'nom', label:'Client', w:'210px', fmt:lnkCli, get:r => r.c.nom},
    {key:'visites', label:'Visites', num:true, get:r => r.visites},
    {key:'dv', label:'Dernière visite', fmt:r => r.derniereVisite ? U.fdate(r.derniereVisite) : '<span class="mute">—</span>', get:r => r.derniereVisite || ''},
    {key:'ca', label:'CA', num:true, fmt:r => `<b>${U.eur(r.ca)}</b>`, get:r => r.ca},
    {key:'caVisite', label:'CA / visite', num:true, fmt:r => r.caVisite == null ? '—' : U.eur(r.caVisite), get:r => r.caVisite},
    {key:'mgVisite', label:'Marge / visite', num:true, marge:true, fmt:r => r.mgVisite == null ? '—' : U.eur(r.mgVisite), get:r => r.mgVisite},
    {key:'evol', label:'Évol. N-1', num:true, fmt:r => r.caP ? U.delta(r.ca, r.caP) : '—', get:r => r.evol}
  ], {sort:'ca', per:30, onclick:r => `App.go('#/client/${r.c.code}/visites')`, csv:'Terrain_' + C.nomCom(PF.com)})}</div>`;
};
function scatterVis(rows){
  const W = 760, H = 320, L = 58, R = 16, T = 16, B = 40, iw = W - L - R, ih = H - T - B;
  const xmax = Math.max(4, ...rows.map(r => r.visites)) + 1, ymax = Math.max(1, ...rows.map(r => r.ca)) * 1.05;
  const x = v => L + v / xmax * iw, y = v => T + ih - Math.max(0, v) / ymax * ih;
  let g = '';
  for(let k = 0; k <= 4; k++){ g += `<line x1="${L}" x2="${W-R}" y1="${y(ymax*k/4)}" y2="${y(ymax*k/4)}" stroke="${U.COL.grid}"/><text x="${L-8}" y="${y(ymax*k/4)+4}" text-anchor="end" class="ax">${U.keur(ymax*k/4)}</text>`; }
  for(let v = 0; v <= xmax; v += Math.ceil(xmax / 10)) g += `<text x="${x(v)}" y="${H-22}" text-anchor="middle" class="ax">${v}</text>`;
  rows.forEach(r => g += `<circle cx="${x(r.visites + (r.c.code.charCodeAt(4) % 5 - 2) * .06)}" cy="${y(r.ca)}" r="5.5" fill="${r.visites === 0 && r.ca > 0 ? U.COL.orange : r.caVisite != null && r.caVisite < 500 ? U.COL.red : U.COL.blue}" fill-opacity=".7" stroke="#fff" style="cursor:pointer" onclick="App.go('#/client/${r.c.code}')"><title>${e(r.c.nom)} — ${r.visites} visites · ${U.eur(r.ca)}</title></circle>`);
  g += `<text x="${L + iw/2}" y="${H-4}" text-anchor="middle" class="ax" style="font-weight:600">Nombre de visites sur la période</text>`;
  return `<div class="chart"><div class="legend"><span class="lg"><i style="background:${U.COL.orange}"></i>Jamais visité</span><span class="lg"><i style="background:${U.COL.red}"></i>Moins de 500 € par visite</span><span class="lg"><i style="background:${U.COL.blue}"></i>Autres</span></div><svg viewBox="0 0 ${W} ${H}">${g}</svg></div>`;
}

/* ---------------- Devis par client ---------------- */
SEC.devis = () => {
  const rows = PF.rows.filter(r => r.dv.n), T = PF.T.devis;
  const motifs = U.groupBy(PF.rows.flatMap(r => r.devis).filter(d => d.statut === 'Refusé' && d.motif), d => d.motif);
  return `<div class="grid g5" style="margin-bottom:16px">
    ${UI.kpi('Devis émis', U.num(T.n), U.eur(T.montant))}
    ${UI.kpi('Acceptés', U.num(T.ok), U.eur(T.montantOk), 'green')}
    ${UI.kpi('Transformation', U.pct(T.taux), U.pct(T.montant ? T.montantOk / T.montant * 100 : 0) + ' en valeur', 'blue')}
    ${UI.kpi('En cours', U.num(U.sum(rows, r => r.dv.enCours)), U.eur(U.sum(rows, r => r.dv.montantEnCours)) + ' en jeu', 'orange')}
    ${UI.kpi('Refusés', U.num(U.sum(rows, r => r.dv.refus)), Object.keys(motifs).length ? 'motif n°1 : ' + Object.entries(motifs).sort((a, b) => b[1].length - a[1].length)[0][0] : '', 'red')}
  </div>
  <div class="grid g21">
    <div class="card flush">${UI.table('pf_dv', rows, [
      {key:'nom', label:'Client', w:'200px', fmt:lnkCli, get:r => r.c.nom},
      {key:'n', label:'Devis', num:true, get:r => r.dv.n},
      {key:'mt', label:'Montant', num:true, fmt:r => U.eur(r.dv.montant), get:r => r.dv.montant},
      {key:'ok', label:'Acceptés', num:true, get:r => r.dv.ok},
      {key:'taux', label:'Transfo.', num:true, fmt:r => r.dv.decides ? `<div style="min-width:80px">${U.pct(r.dv.taux)}${U.progress(r.dv.taux, r.dv.taux >= 60 ? 'ok' : r.dv.taux >= 40 ? 'warn' : 'bad')}</div>` : '—', get:r => r.dv.taux},
      {key:'enc', label:'En cours', num:true, fmt:r => r.dv.enCours ? `${r.dv.enCours} · <b>${U.eur(r.dv.montantEnCours)}</b>` : '—', get:r => r.dv.montantEnCours},
      {key:'refus', label:'Refusés', num:true, get:r => r.dv.refus}
    ], {sort:'mt', per:30, onclick:r => `App.go('#/client/${r.c.code}/devis')`, csv:'Devis_clients_' + C.nomCom(PF.com)})}</div>
    <div class="card"><h3 style="margin-bottom:10px">Motifs de refus</h3>${Object.keys(motifs).length ? U.hbars(Object.entries(motifs).sort((a, b) => b[1].length - a[1].length).map(([m, l]) => ({label:m, sub:U.eur(U.sum(l, d => d.ht)), value:l.length, color:U.COL.red}))) : U.empty('Aucun refus motivé.')}</div>
  </div>`;
};

/* ---------------- Risques & encours ---------------- */
SEC.risques = () => {
  const rows = PF.rows.filter(r => r.risque > 0).sort((a, b) => b.risque - a.risque), T = PF.T;
  const n = k => PF.rows.filter(r => r.niveau.l === k && r.risque > 0).length;
  return `<div class="grid g5" style="margin-bottom:16px">
    ${UI.kpi('Risque élevé', U.num(n('Élevé')), 'clients', 'red')}
    ${UI.kpi('Risque moyen', U.num(n('Moyen')), 'clients', 'orange')}
    ${UI.kpi('Dépendance', U.pct(T.top5), 'du CA sur les 5 premiers clients', T.top5 > 50 ? 'orange' : 'green')}
    ${UI.kpi('Encours', U.eur(T.encours), U.eur(T.echu) + ' échus', T.echu ? 'red' : 'green')}
    ${UI.kpi('CA des clients à risque', U.eur(U.sum(PF.rows.filter(r => r.risque >= 50), r => r.ca)), U.pct(T.ca ? U.sum(PF.rows.filter(r => r.risque >= 50), r => r.ca) / T.ca * 100 : 0) + ' du portefeuille', 'kraft')}
  </div>
  <div class="note blue" style="margin-bottom:16px">La note de risque (0 à 100) additionne : dépendance au client, retards de paiement, baisse du CA, absence de commande par rapport à son rythme, dépassement de plafond d'encours${mg() ? ', baisse du taux de marge' : ''}. Survolez la jauge pour voir le détail.</div>
  <div class="card flush">${UI.table('pf_risk', rows, [
    {key:'nom', label:'Client', w:'210px', fmt:lnkCli, get:r => r.c.nom},
    {key:'risque', label:'Risque', fmt:risk, get:r => r.risque},
    {key:'f', label:'Signaux', fmt:r => r.facteurs.map(f => `<div class="small">• ${e(f[0])}</div>`).join(''), get:r => r.facteurs.length},
    {key:'ca', label:'CA', num:true, fmt:r => U.eur(r.ca), get:r => r.ca},
    {key:'part', label:'Part', num:true, fmt:r => U.pct(r.part), get:r => r.part},
    {key:'enc', label:'Encours', num:true, fmt:r => r.enc.total ? `${U.eur(r.enc.total)}<div class="hint">plafond ${U.eur(r.c.plafondEncours)}</div>` : '—', get:r => r.enc.total},
    {key:'echu', label:'Échu', num:true, fmt:r => r.enc.echu ? `<b class="bad-t">${U.eur(r.enc.echu)}</b><div class="hint">${r.enc.maxRetard} j</div>` : '—', get:r => r.enc.echu},
    {key:'dso', label:'Paie en', num:true, fmt:r => r.enc.delaiMoyen != null ? Math.round(r.enc.delaiMoyen) + ' j' : '—', get:r => r.enc.delaiMoyen}
  ], {sort:'risque', per:30, onclick:r => `App.go('#/client/${r.c.code}')`, csv:'Risques_' + C.nomCom(PF.com), empty:'Aucun signal de risque.'})}</div>`;
};

/* ---------------- Comparatif entre commerciaux ---------------- */
SEC.comparatif = () => {
  const all = M.coms().map(c => { const p = M.pf(c.code, PF.from, PF.to), at = M.atterrissage(c.code); return {c, p, T:p.T, at}; });
  const best = (k, inv) => { const v = all.map(x => k(x)).filter(v => v != null && isFinite(v)); return inv ? Math.min(...v) : Math.max(...v); };
  const lines = [
    ['Chiffre d\'affaires', x => x.T.ca, U.eur], ['CA N-1', x => x.T.caP, U.eur], ['Évolution', x => U.varPct(x.T.ca, x.T.caP), v => v == null ? '—' : (v >= 0 ? '+' : '') + U.pct(v)],
    mg() ? ['Marge', x => x.T.marge, U.eur] : null, mg() ? ['Taux de marge', x => x.T.tx, U.pct] : null,
    ['Clients actifs', x => x.T.actifs, U.num], ['Panier moyen', x => x.T.panier, U.eur], ['Factures', x => x.T.nb, U.num], ['Remise moyenne', x => x.T.remise, U.pct, true],
    ['Devis émis', x => x.T.devis.n, U.num], ['Transformation devis', x => x.T.devis.taux, U.pct],
    A.can('visites') ? ['Visites', x => x.T.visites, U.num] : null, A.can('visites') ? ['CA par visite', x => x.T.visites ? x.T.ca / x.T.visites : null, v => v == null ? '—' : U.eur(v)] : null,
    ['Part des 5 premiers clients', x => x.T.top5, U.pct, true], ['Échu non réglé', x => x.T.echu, U.eur, true],
    ['Atterrissage ' + U.curYear(), x => x.at.proj.ca, U.eur], ['% objectif projeté', x => x.at.obj.ca ? x.at.proj.ca / x.at.obj.ca * 100 : null, v => v == null ? '—' : U.pct(v)]
  ].filter(Boolean);
  return `<div class="card flush"><div class="card-h"><div><div class="eyebrow">Même période pour tous</div><h3>Comparatif des commerciaux</h3></div><span class="hint">En vert : la meilleure valeur de la ligne</span></div>
    <div class="tbl-wrap"><table class="t"><thead><tr><th>Indicateur</th>${all.map(x => `<th class="num">${e(x.c.nom)}</th>`).join('')}</tr></thead><tbody>
    ${lines.map(([l, f, fmt, inv]) => { const b = best(f, inv); return `<tr><td><b>${l}</b></td>${all.map(x => { const v = f(x); return `<td class="num ${v === b && all.length > 1 ? 'ok-t' : ''}" style="${v === b && all.length > 1 ? 'font-weight:700' : ''}">${fmt(v)}</td>`; }).join('')}</tr>`; }).join('')}
    </tbody></table></div></div>
  <div class="grid g2">
    <div class="card"><h3 style="margin-bottom:10px">Chiffre d'affaires</h3>${U.hbars(all.map(x => ({label:x.c.nom, sub:U.delta(x.T.ca, x.T.caP).replace(/<[^>]+>/g, '') + ' vs N-1', value:x.T.ca, color:U.COL.blue})), {fmt:U.eur})}</div>
    <div class="card"><h3 style="margin-bottom:10px">${mg() ? 'Marge' : 'Clients actifs'}</h3>${U.hbars(all.map(x => ({label:x.c.nom, sub:mg() ? 'taux ' + U.pct(x.T.tx) : '', value:mg() ? x.T.marge : x.T.actifs, color:U.COL.kraft})), {fmt:mg() ? U.eur : U.num})}</div>
  </div>`;
};

/* ---------------- Rapport PDF ---------------- */
function rapport(){
  const keep = ['synthese','clients','abc','matrice','remises','croisees','habitudes','terrain','devis','risques'].filter(k => tabsOk().some(t => t.id === k));
  const titres = Object.fromEntries(TABS.map(t => [t.id, t.l]));
  return `<div class="row no-print" style="margin-bottom:14px"><button class="btn" onclick="window.print()">${U.icon('print')} Imprimer / enregistrer en PDF</button><span class="hint">Choisissez « Enregistrer au format PDF » comme imprimante. Orientation paysage conseillée.</span></div>
  <div class="pf-print">
    <div class="card" style="border-top:5px solid var(--blue)"><div class="row between"><div><div class="eyebrow">Rapport de portefeuille</div><h2>${e(C.nomCom(PF.com))}</h2>
      <div class="hint">Période du ${U.fdate(PF.from)} au ${U.fdate(PF.to)} · comparée à la même période N-1 · édité le ${U.fdateL(U.todayIso())} par ${e(A.current.nom)}</div></div>
      <img src="assets/logo-givedis.png" alt="GIVEDIS" style="height:34px"></div></div>
    ${keep.map(k => `<section class="pf-sec"><h2 style="margin:18px 0 12px">${titres[k]}</h2>${SEC[k]()}</section>`).join('')}
  </div>`;
}
})();
