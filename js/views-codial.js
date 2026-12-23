/* =====================================================================
   GIVEDIS CRM — CONSULTATION CODIAL (lecture seule)
   Devis · Commandes · BL · Factures & avoirs · Règlements & encours
   · Articles & stock · Historique des prix · Achats fournisseurs
   ===================================================================== */
(function(){
'use strict';
const e = U.esc;
const V = window.VIEWS;
const lecture = `<span class="tag steel">${U.icon('lock')} lecture seule CODIAL</span>`;

/* ---------------- Devis ---------------- */
V.devis = {eyebrow:'CODIAL · ventes', title:'Devis', render(){
  const r = UI.docList('DE'), t = M.transfo(r.rows), enc = r.rows.filter(d => d.statut === 'En cours');
  return `<div class="grid g4" style="margin-bottom:16px">
    ${UI.kpi('Devis sur la période', U.num(t.n), U.eur(t.montant))}
    ${UI.kpi('En cours', U.num(enc.length), U.eur(U.sum(enc, d => d.ht)) + ' en attente', 'orange')}
    ${UI.kpi('Acceptés', U.num(t.ok), U.eur(t.montantOk), 'green')}
    ${UI.kpi('Taux de transformation', U.pct(t.taux), 'sur ' + t.decides + ' devis tranchés · ' + U.pct(t.montant ? t.montantOk / t.montant * 100 : 0) + ' en valeur', 'blue')}
  </div>` + r.html;
}};
/* ---------------- Commandes ---------------- */
V.commandes = {eyebrow:'CODIAL · ventes', title:'Commandes', render(){
  const r = UI.docList('CC'), enc = r.rows.filter(d => d.statut === 'En cours'), liv = r.rows.filter(d => d.statut === 'Livrée');
  return `<div class="grid g4" style="margin-bottom:16px">
    ${UI.kpi('Commandes', U.num(r.rows.length), U.eur(U.sum(r.rows, d => d.ht)))}
    ${UI.kpi('À livrer', U.num(enc.length), U.eur(U.sum(enc, d => d.ht)), 'orange')}
    ${UI.kpi('Livrées non facturées', U.num(liv.length), U.eur(U.sum(liv, d => d.ht)), 'yellow')}
    ${UI.kpi('Panier moyen', U.eur(r.rows.length ? U.sum(r.rows, d => d.ht) / r.rows.length : 0), U.num1(r.rows.length ? U.sum(r.rows, d => d.lignes.length) / r.rows.length : 0) + ' lignes en moyenne', 'kraft')}
  </div>` + r.html;
}};
/* ---------------- Livraisons ---------------- */
V.livraisons = {eyebrow:'CODIAL · ventes', title:'Bons de livraison', render(){
  const r = UI.docList('BL'), af = r.rows.filter(d => d.statut === 'À facturer');
  return `<div class="grid g3" style="margin-bottom:16px">
    ${UI.kpi('Bons de livraison', U.num(r.rows.length), U.eur(U.sum(r.rows, d => d.ht)))}
    ${UI.kpi('À facturer', U.num(af.length), U.eur(U.sum(af, d => d.ht)), 'orange')}
    ${UI.kpi('Lignes livrées', U.num(U.sum(r.rows, d => d.lignes.length)), '', 'kraft')}
  </div>` + r.html;
}};
/* ---------------- Factures ---------------- */
V.factures = {eyebrow:'CODIAL · ventes', title:'Factures & avoirs', render(){
  const r = UI.docList('FA'), fa = r.rows.filter(d => d.type === 'FA'), av = r.rows.filter(d => d.type === 'AV');
  const ca = U.sum(r.rows, d => d.ht), mg = U.sum(r.rows, d => d.marge);
  let reste = 0, echu = 0; fa.forEach(f => { const s = C.solde(f); reste += s.reste; if(s.retard) echu += s.reste; });
  return `<div class="grid g5" style="margin-bottom:16px">
    ${UI.kpi('CA facturé net', U.eur(ca), fa.length + ' factures − ' + av.length + ' avoirs')}
    ${A.marges() ? UI.kpi('Marge', U.eur(mg), 'taux ' + U.pct(ca ? mg / ca * 100 : 0), 'kraft') : UI.kpi('Factures', U.num(fa.length), '', 'kraft')}
    ${UI.kpi('Avoirs', U.eur(U.sum(av, d => d.ht)), av.length + ' avoir' + (av.length > 1 ? 's' : ''), 'red')}
    ${UI.kpi('Reste à encaisser', U.eur(reste), 'TTC, sur ces factures', 'orange')}
    ${UI.kpi('Dont échu', U.eur(echu), '', echu ? 'red' : 'green')}
  </div>` + r.html;
}};

/* ---------------- Règlements & encours ---------------- */
V.reglements = {eyebrow:'CODIAL · finances', title:'Règlements & encours', render(){
  const coms = UI.comFilter('rg_com'), today = U.todayIso();
  const ouv = C.D.byType.FA.filter(f => coms.includes(f.commercial)).map(f => ({f, s:C.solde(f)})).filter(x => x.s.reste > 0.5);
  const tot = U.sum(ouv, x => x.s.reste), echu = U.sum(ouv.filter(x => x.s.retard), x => x.s.reste);
  const byCli = Object.values(U.groupBy(ouv, x => x.f.client)).map(l => {
    const c = C.D.cli[l[0].f.client], t = k => U.sum(l.filter(k), x => x.s.reste);
    return {c, n:l.length, total:t(() => true), nonEchu:t(x => !x.s.retard), t30:t(x => x.s.retard > 0 && x.s.retard <= 30), t60:t(x => x.s.retard > 30 && x.s.retard <= 60), t90:t(x => x.s.retard > 60), maxR:Math.max(...l.map(x => x.s.retard))};
  });
  const k = 'rg_per', per = UI.periode(k);
  const regs = C.D.reglements.filter(r => r.date >= per.from && r.date <= per.to && C.D.cli[r.client] && coms.includes(C.D.cli[r.client].commercial));
  const modes = U.groupBy(regs, r => r.mode);
  const aVenir = ouv.filter(x => !x.s.retard && x.f.echeance <= U.addD(today, 30));
  return `<div class="filters">${UI.selCom('rg_com')}<span class="spacer"></span>${lecture}</div>
  <div class="grid g5" style="margin-bottom:16px">
    ${UI.kpi('Encours clients', U.eur(tot), ouv.length + ' factures ouvertes · ' + byCli.length + ' clients')}
    ${UI.kpi('Échu', U.eur(echu), U.pct(tot ? echu / tot * 100 : 0) + ' de l\'encours', echu ? 'red' : 'green')}
    ${UI.kpi('Plus de 60 j de retard', U.eur(U.sum(byCli, x => x.t90)), byCli.filter(x => x.t90).length + ' clients', 'red')}
    ${UI.kpi('À encaisser sous 30 j', U.eur(U.sum(aVenir, x => x.s.reste)), aVenir.length + ' échéances', 'blue')}
    ${UI.kpi('Encaissé sur la période', U.eur(U.sum(regs, r => r.montant)), regs.length + ' règlements', 'green')}
  </div>
  <div class="card flush"><div class="card-h"><div><div class="eyebrow">Balance âgée</div><h3>Encours par client</h3></div></div>
    ${UI.table('rg_bal', byCli, [
      {key:'nom', label:'Client', fmt:x => UI.cli(x.c.code) + `<div class="hint">${e(x.c.modeReglement)}${M.coms().length > 1 ? ' · ' + e(C.nomCom(x.c.commercial)) : ''}</div>`, get:x => x.c.nom},
      {key:'n', label:'Factures', num:true, get:x => x.n},
      {key:'nonEchu', label:'Non échu', num:true, fmt:x => U.eur(x.nonEchu), get:x => x.nonEchu},
      {key:'t30', label:'1 – 30 j', num:true, fmt:x => x.t30 ? `<span class="warn-t">${U.eur(x.t30)}</span>` : '—', get:x => x.t30},
      {key:'t60', label:'31 – 60 j', num:true, fmt:x => x.t60 ? `<span class="warn-t">${U.eur(x.t60)}</span>` : '—', get:x => x.t60},
      {key:'t90', label:'+ 60 j', num:true, fmt:x => x.t90 ? `<b class="bad-t">${U.eur(x.t90)}</b>` : '—', get:x => x.t90},
      {key:'total', label:'Total dû', num:true, fmt:x => `<b>${U.eur(x.total)}</b>${x.total > x.c.plafondEncours ? '<div class="hint warn-t">plafond dépassé</div>' : ''}`, get:x => x.total},
      {key:'maxR', label:'Retard maxi', num:true, fmt:x => x.maxR ? x.maxR + ' j' : '—', get:x => x.maxR}
    ], {sort:'total', onclick:x => `App.go('#/client/${x.c.code}/reglements')`, csv:'Balance_agee',
      foot:{nom:'Total', nonEchu:U.eur(U.sum(byCli, x => x.nonEchu)), t30:U.eur(U.sum(byCli, x => x.t30)), t60:U.eur(U.sum(byCli, x => x.t60)), t90:U.eur(U.sum(byCli, x => x.t90)), total:U.eur(tot)}})}</div>
  <div class="grid g21">
    <div class="card flush"><div class="card-h"><h3>Règlements reçus</h3>${UI.selPeriode(k)}</div>
      ${UI.table('rg_list', regs, [
        {key:'date', label:'Date', fmt:r => U.fdate(r.date), get:r => r.date},
        {key:'num', label:'N°', fmt:r => `<span class="mono">${e(r.num)}</span>`, get:r => r.num},
        {key:'cli', label:'Client', fmt:r => UI.cli(r.client), get:r => C.nomClient(r.client)},
        {key:'fa', label:'Facture', fmt:r => UI.docLink(r.facture), get:r => r.facture},
        {key:'mode', label:'Mode', get:r => r.mode},
        {key:'mt', label:'Montant', num:true, fmt:r => `<b>${U.eur2(r.montant)}</b>`, get:r => r.montant}
      ], {sort:'date', per:25, csv:'Reglements'})}</div>
    <div class="card"><h3 style="margin-bottom:10px">Par mode de règlement</h3>${U.donut(Object.entries(modes).map(([m, l], i) => ({label:m, value:U.sum(l, r => r.montant), color:[U.COL.blue, U.COL.orange, U.COL.kraft, U.COL.green, U.COL.steel][i % 5]})), 150)}</div>
  </div>`;
}};

/* ---------------- Articles & stock ---------------- */
V.articles = {
  eyebrow: p => p[0] ? 'Article' : 'CODIAL · catalogue', title: p => p[0] ? ((C.D.art[p[0]] || {}).designation || 'Article') : 'Articles & stock',
  render(p){ if(p[0]) return ficheArticle(p[0]);
    const q = U.norm(UI.get('art_q', '')), fam = UI.get('art_fam', ''), al = UI.get('art_alerte', false), four = UI.get('art_four', '');
    const N = U.rangeM(U.addM(U.curMk(), -11), U.curMk());
    let rows = C.D.articles.map(a => ({a, t:C.tarifActuel(a), v:C.sumAgg(C.D.agg.art[a.ref], N)}));
    if(fam) rows = rows.filter(r => r.a.famille === fam);
    if(four) rows = rows.filter(r => r.a.fournisseur === four);
    if(al) rows = rows.filter(r => r.a.stock <= r.a.stockMini);
    if(q) rows = rows.filter(r => U.norm(r.a.ref + ' ' + r.a.designation + ' ' + r.a.marque).includes(q));
    const all = C.D.articles, rupt = all.filter(a => a.stock <= a.stockMini), zero = all.filter(a => a.stock === 0);
    const valo = U.sum(all, a => a.stock * a.cmup);
    return `<div class="filters">${UI.search('art_q', 'Référence, désignation, marque…')}
      <select class="inline" onchange="UI.set('art_fam',this.value)"><option value="">Toutes les familles</option>${C.D.familles.map(f => `<option value="${f.code}" ${f.code === fam ? 'selected' : ''}>${e(f.libelle)}</option>`).join('')}</select>
      <select class="inline" onchange="UI.set('art_four',this.value)"><option value="">Tous les fournisseurs</option>${C.D.fournisseurs.map(f => `<option value="${f.code}" ${f.code === four ? 'selected' : ''}>${e(f.nom)}</option>`).join('')}</select>
      <label class="row small" style="gap:6px;min-width:0"><input type="checkbox" ${al ? 'checked' : ''} onchange="UI.set('art_alerte',this.checked)"> Sous le stock minimum</label><span class="spacer"></span>${lecture}</div>
    <div class="grid g4" style="margin-bottom:16px">
      ${UI.kpi('Articles', U.num(all.length), C.D.familles.length + ' familles')}
      ${A.marges() ? UI.kpi('Valeur du stock', U.eur(valo), 'au coût moyen pondéré', 'kraft') : UI.kpi('Fournisseurs', U.num(C.D.fournisseurs.length), '', 'kraft')}
      ${UI.kpi('Sous le minimum', U.num(rupt.length), 'à réapprovisionner', rupt.length ? 'orange' : 'green', `UI.set('art_alerte',true)`)}
      ${UI.kpi('En rupture', U.num(zero.length), 'stock à zéro', zero.length ? 'red' : 'green')}
    </div>
    <div class="card flush">${UI.table('articles', rows, [
      {key:'ref', label:'Réf.', fmt:r => UI.ref(r.a.ref), get:r => r.a.ref},
      {key:'des', label:'Désignation', fmt:r => `<b>${e(r.a.designation)}</b><div class="hint">${e(C.libFam(r.a.famille))} · ${e(r.a.marque)} · ${e(r.a.unite)}</div>`, get:r => r.a.designation},
      {key:'pv', label:'Tarif HT', num:true, fmt:r => U.eur2(r.t.pv), get:r => r.t.pv},
      {key:'pa', label:'PA', num:true, marge:true, fmt:r => U.eur2(r.t.pa), get:r => r.t.pa},
      {key:'coef', label:'Coef.', num:true, marge:true, fmt:r => U.num1(r.t.pv / r.t.pa).replace(/(\d)$/, '$1'), get:r => r.t.pv / r.t.pa},
      {key:'stock', label:'Stock', num:true, fmt:r => `<b class="${r.a.stock === 0 ? 'bad-t' : r.a.stock <= r.a.stockMini ? 'warn-t' : ''}">${U.num(r.a.stock)}</b><div class="hint">mini ${r.a.stockMini} · ${e(r.a.emplacement)}</div>`, get:r => r.a.stock},
      {key:'qv', label:'Vendu 12 mois', num:true, fmt:r => U.num(r.v.nb), get:r => r.v.nb},
      {key:'ca', label:'CA 12 mois', num:true, fmt:r => `<b>${U.eur(r.v.ca)}</b>`, get:r => r.v.ca},
      {key:'tx', label:'Marge', num:true, marge:true, fmt:r => U.pct(r.v.tx), get:r => r.v.tx}
    ], {sort:'ca', onclick:r => `App.go('#/articles/${r.a.ref}')`, csv:'Articles'})}</div>`;
  }
};
function ficheArticle(ref){
  const a = C.D.art[ref]; if(!a) return U.empty('Article introuvable.');
  const t = C.tarifActuel(a), cur = U.curMk(), months = U.rangeM(U.addM(cur, -23), cur);
  const ag = C.D.agg.art[ref] || {};
  const lignes = []; C.D.byType.FA.forEach(d => d.lignes.forEach(l => { if(l.ref === ref) lignes.push({d, l}); }));
  const parCli = Object.values(U.groupBy(lignes.filter(x => x.d.date >= months[12] + '-01'), x => x.d.client)).map(l => ({c:C.D.cli[l[0].d.client], q:U.sum(l, x => x.l.qte), ca:U.sum(l, x => x.l.mt), px:l[l.length - 1].l.pun, rem:l[l.length - 1].l.rem})).sort((a, b) => b.ca - a.ca);
  const four = C.D.four[a.fournisseur] || {};
  return `<div class="row" style="margin-bottom:12px"><a href="#/articles" class="btn ghost sm">${U.icon('arrowL')} Catalogue</a>${A.can('prix') ? `<a href="#/prix/${ref}" class="btn ghost sm">${U.icon('tag')} Historique des prix</a>` : ''}</div>
  <div class="grid g4" style="margin-bottom:16px">
    ${UI.kpi('Tarif HT', U.eur2(t.pv), 'depuis le ' + U.fdate(t.depuis))}
    ${A.marges() ? UI.kpi('Prix d\'achat', U.eur2(t.pa), 'coef. ' + U.num1(t.pv / t.pa) + ' · CMUP ' + U.eur2(a.cmup), 'kraft') : UI.kpi('Unité', e(a.unite), '', 'kraft')}
    ${UI.kpi('Stock', U.num(a.stock), 'mini ' + a.stockMini + ' · emplacement ' + e(a.emplacement), a.stock === 0 ? 'red' : a.stock <= a.stockMini ? 'orange' : 'green')}
    ${UI.kpi('Vendu sur 12 mois', U.num(C.sumAgg(ag, months.slice(12)).nb), U.eur(C.sumAgg(ag, months.slice(12)).ca), 'blue')}
  </div>
  <div class="grid g21">
    <div class="card"><div class="card-h"><div><div class="eyebrow">${e(a.ref)} · ${e(C.libFam(a.famille))}</div><h3>Ventes mensuelles (quantités)</h3></div></div>
      ${U.chart(months.slice(12).map(U.monthShort), [{name:'12 derniers mois', values:months.slice(12).map(m => (ag[m] || {}).nb || 0), color:U.COL.blue, type:'bar'}, {name:'Année précédente', values:months.slice(0, 12).map(m => (ag[m] || {}).nb || 0), color:U.COL.steel}], {h:220})}</div>
    <div class="card"><h3 style="margin-bottom:10px">Fiche</h3><dl class="dl-grid"><dt>Marque</dt><dd>${e(a.marque)}</dd><dt>Fournisseur</dt><dd>${e(four.nom || '—')}</dd><dt>Délai</dt><dd>${e(four.delai || '—')}</dd><dt>Franco</dt><dd>${four.franco ? U.eur(four.franco) : '—'}</dd><dt>Unité</dt><dd>${e(a.unite)}</dd></dl>
      <div class="chk-g">Historique du tarif</div><table class="t"><tbody>${a.tarifs.slice().reverse().map(x => `<tr><td>${U.fdate(x.depuis)}</td><td class="num"><b>${U.eur2(x.pv)}</b></td>${A.marges() ? `<td class="num mute">PA ${U.eur2(x.pa)}</td>` : ''}</tr>`).join('')}</tbody></table></div>
  </div>
  <div class="card flush"><div class="card-h"><h3>Clients acheteurs (12 mois)</h3></div>
    ${UI.table('art_cli' + ref, parCli, [
      {key:'nom', label:'Client', fmt:x => UI.cli(x.c.code), get:x => x.c.nom},
      {key:'q', label:'Quantité', num:true, get:x => x.q},
      {key:'ca', label:'CA HT', num:true, fmt:x => `<b>${U.eur(x.ca)}</b>`, get:x => x.ca},
      {key:'px', label:'Dernier prix net', num:true, fmt:x => U.eur2(x.px), get:x => x.px},
      {key:'rem', label:'Remise', num:true, fmt:x => x.rem + ' %', get:x => x.rem}
    ], {sort:'ca', per:20, onclick:x => `UI.set('cp_ref','${ref}',1);App.go('#/client/${x.c.code}/prix')`})}</div>`;
}

/* ---------------- Historique des prix (tous clients) ---------------- */
V.prix = {eyebrow:'CODIAL · tarifs', title:'Historique des prix', render(p){
  const q = U.norm(UI.get('px_q', ''));
  const N = U.rangeM(U.addM(U.curMk(), -11), U.curMk());
  const arts = C.D.articles.map(a => ({a, v:C.sumAgg(C.D.agg.art[a.ref], N)})).filter(x => x.v.ca > 0).sort((a, b) => b.v.ca - a.v.ca);
  const ref = p[0] && C.D.art[p[0]] ? p[0] : (arts.some(x => x.a.ref === UI.get('px_ref')) ? UI.get('px_ref') : (arts[0] || {a:{}}).a.ref);
  if(!ref) return U.empty('Aucune vente.');
  const a = C.D.art[ref], debut = C.D.meta.debut || '2024-01-01';
  const months = U.rangeM(U.mk(debut), U.curMk());
  const lignes = []; C.D.byType.FA.forEach(d => d.lignes.forEach(l => { if(l.ref === ref) lignes.push({date:d.date, client:d.client, pun:l.pun, rem:l.rem, qte:l.qte, pa:l.pa, num:d.num}); }));
  const byM = U.groupBy(lignes, x => x.date.slice(0, 7));
  const moy = m => { const l = byM[m]; return l ? U.sum(l, x => x.pun * x.qte) / U.sum(l, x => x.qte) : null; };
  const series = [{name:'Tarif brut', values:months.map(m => C.tarifAt(a, m + '-15').pv), color:U.COL.steel, type:'dash'}, {name:'Prix net moyen pratiqué', values:months.map(moy), color:U.COL.blue},
    {name:'Prix net le plus bas', values:months.map(m => byM[m] ? Math.min(...byM[m].map(x => x.pun)) : null), color:U.COL.orange, type:'dash'}];
  if(A.marges()) series.push({name:'Prix d\'achat', values:months.map(m => C.tarifAt(a, m + '-15').pa), color:U.COL.red, type:'dash'});
  /* Hausses de tarif de l'année : répercussion */
  const hausses = C.D.articles.map(x => { const tt = x.tarifs; if(tt.length < 2) return null; const t1 = tt[tt.length - 1], t0 = tt[tt.length - 2]; return {a:x, t0, t1, v:U.varPct(t1.pv, t0.pv), va:U.varPct(t1.pa, t0.pa)}; }).filter(Boolean).filter(x => x.t1.depuis >= U.curYear() + '-01-01');
  const parCli = Object.values(U.groupBy(lignes.filter(x => x.date >= N[0] + '-01'), x => x.client)).map(l => ({c:C.D.cli[l[0].client], n:l.length, q:U.sum(l, x => x.qte), last:l[l.length - 1], first:l[0]})).sort((x, y) => x.last.pun - y.last.pun);
  return `<div class="filters">${UI.search('px_q', 'Filtrer la liste des articles…')}
    <select class="inline" style="min-width:360px" onchange="UI.set('px_ref',this.value,1);App.go('#/prix/'+this.value)">${arts.filter(x => !q || U.norm(x.a.ref + ' ' + x.a.designation).includes(q)).map(x => `<option value="${x.a.ref}" ${x.a.ref === ref ? 'selected' : ''}>${e(x.a.ref)} — ${e(x.a.designation)}</option>`).join('')}</select><span class="spacer"></span>${lecture}</div>
  <div class="card"><div class="card-h"><div><div class="eyebrow">${e(a.ref)} · ${e(C.libFam(a.famille))} · ${e(a.marque)}</div><h3>${e(a.designation)}</h3></div><a href="#/articles/${ref}" class="small">Fiche article →</a></div>
    ${U.chart(months.map(U.monthShort), series, {fmt:U.eur2, h:260, connect:true})}</div>
  <div class="card flush"><div class="card-h"><div><div class="eyebrow">12 derniers mois</div><h3>Prix pratiqués par client</h3></div><span class="hint">du plus bas au plus haut</span></div>
    ${UI.table('px_cli' + ref, parCli, [
      {key:'nom', label:'Client', fmt:x => UI.cli(x.c.code) + `<div class="hint">${e(x.c.tarif)}</div>`, get:x => x.c.nom},
      {key:'q', label:'Qté', num:true, get:x => x.q},
      {key:'f', label:'1er prix', num:true, fmt:x => `${U.eur2(x.first.pun)}<div class="hint">${U.fdate(x.first.date)}</div>`, get:x => x.first.pun},
      {key:'l', label:'Dernier prix net', num:true, fmt:x => `<b>${U.eur2(x.last.pun)}</b><div class="hint">${U.fdate(x.last.date)}</div>`, get:x => x.last.pun},
      {key:'rem', label:'Remise', num:true, fmt:x => x.last.rem + ' %', get:x => x.last.rem},
      {key:'tx', label:'Marge', num:true, marge:true, fmt:x => U.pct((x.last.pun - x.last.pa) / x.last.pun * 100), get:x => (x.last.pun - x.last.pa) / x.last.pun}
    ], {sort:'l', dir:1, per:20, onclick:x => `UI.set('cp_ref','${ref}',1);App.go('#/client/${x.c.code}/prix')`, csv:'Prix_' + ref})}</div>
  <div class="card flush"><div class="card-h"><div><div class="eyebrow">Mises à jour tarifaires ${U.curYear()}</div><h3>Hausses de tarif fournisseurs</h3></div></div>
    ${UI.table('px_hausse', hausses, [
      {key:'des', label:'Article', fmt:x => `${UI.ref(x.a.ref)} <b>${e(x.a.designation)}</b>`, get:x => x.a.designation},
      {key:'d', label:'Date', fmt:x => U.fdate(x.t1.depuis), get:x => x.t1.depuis},
      {key:'t0', label:'Ancien tarif', num:true, fmt:x => U.eur2(x.t0.pv), get:x => x.t0.pv},
      {key:'t1', label:'Nouveau tarif', num:true, fmt:x => `<b>${U.eur2(x.t1.pv)}</b>`, get:x => x.t1.pv},
      {key:'v', label:'Hausse vente', num:true, fmt:x => U.pct(x.v), get:x => x.v},
      {key:'va', label:'Hausse achat', num:true, marge:true, fmt:x => `<span class="${x.va > x.v ? 'bad-t' : ''}">${U.pct(x.va)}</span>`, get:x => x.va}
    ], {sort:'v', per:15, onclick:x => `App.go('#/prix/${x.a.ref}')`, csv:'Hausses_tarif'})}</div>`;
}};

/* ---------------- Achats fournisseurs ---------------- */
V.achats = {eyebrow:'CODIAL · achats', title:'Achats fournisseurs', render(){
  const k = 'ac_per', per = UI.periode(k), ty = UI.get('ac_type', 'CF'), four = UI.get('ac_four', ''), q = U.norm(UI.get('ac_q', ''));
  let rows = C.D.achats.filter(d => d.type === ty && d.date >= per.from && d.date <= per.to);
  if(four) rows = rows.filter(d => d.fournisseur === four);
  if(q) rows = rows.filter(d => U.norm(d.num + ' ' + C.nomFour(d.fournisseur)).includes(q) || d.lignes.some(l => U.norm(l.ref + ' ' + l.des).includes(q)));
  const ff = C.D.achats.filter(d => d.type === 'FF' && d.date >= per.from && d.date <= per.to);
  const attente = C.D.achats.filter(d => d.type === 'CF' && d.statut === 'En attente de livraison');
  const aRegler = C.D.achats.filter(d => d.type === 'FF' && d.statut === 'À régler');
  const parFour = Object.entries(U.groupBy(ff, d => d.fournisseur)).map(([f, l]) => ({f, v:U.sum(l, d => d.ht)})).sort((a, b) => b.v - a.v);
  return `<div class="filters">${UI.search('ac_q', 'N°, fournisseur, article…')}
    <div class="seg">${['CF','BR','FF'].map(t => `<button class="${t === ty ? 'on' : ''}" onclick="UI.set('ac_type','${t}')">${C.TYPES[t].plural}</button>`).join('')}</div>
    <select class="inline" onchange="UI.set('ac_four',this.value)"><option value="">Tous les fournisseurs</option>${C.D.fournisseurs.map(f => `<option value="${f.code}" ${f.code === four ? 'selected' : ''}>${e(f.nom)}</option>`).join('')}</select>
    ${UI.selPeriode(k)}<span class="spacer"></span>${lecture}</div>
  <div class="grid g4" style="margin-bottom:16px">
    ${UI.kpi('Achats facturés', U.eur(U.sum(ff, d => d.ht)), ff.length + ' factures fournisseurs')}
    ${UI.kpi('Commandes en attente', U.num(attente.length), U.eur(U.sum(attente, d => d.ht)), 'orange')}
    ${UI.kpi('Factures à régler', U.num(aRegler.length), U.eur(U.sum(aRegler, d => d.ht)) + ' HT', 'red')}
    ${UI.kpi('Fournisseurs actifs', U.num(parFour.length), 'sur la période', 'kraft')}
  </div>
  <div class="grid g21">
    <div class="card flush">${UI.table('achats' + ty, rows, [
      {key:'num', label:'N°', fmt:d => `<span class="mono">${e(d.num)}</span>`, get:d => d.num},
      {key:'date', label:'Date', fmt:d => U.fdate(d.date), get:d => d.date},
      {key:'four', label:'Fournisseur', fmt:d => `<b>${e(C.nomFour(d.fournisseur))}</b>`, get:d => C.nomFour(d.fournisseur)},
      {key:'nl', label:'Lignes', num:true, get:d => d.lignes.length},
      {key:'ht', label:'Montant HT', num:true, fmt:d => `<b>${U.eur2(d.ht)}</b>`, get:d => d.ht},
      {key:'st', label:'Statut', fmt:d => UI.statut(d), get:d => d.statut}
    ], {sort:'date', onclick:d => `UI.openDoc('${d.num}')`, csv:C.TYPES[ty].plural.replace(/ /g, '_'), foot:{num:rows.length + ' doc.', ht:U.eur2(U.sum(rows, d => d.ht))}})}</div>
    <div class="card"><h3 style="margin-bottom:10px">Achats par fournisseur</h3>${U.hbars(parFour.slice(0, 12).map(x => ({label:C.nomFour(x.f), value:x.v, color:U.COL.kraft})), {fmt:U.eur})}</div>
  </div>`;
}};
})();
