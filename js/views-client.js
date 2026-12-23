/* =====================================================================
   GIVEDIS CRM — FICHE CLIENT
   Tout CODIAL + toutes les saisies, sur un seul client.
   Onglets affichés selon les droits du compte.
   ===================================================================== */
(function(){
'use strict';
const e = U.esc;
const V = window.VIEWS, ACT = window.ACT;

const TABS = [
  {id:'synthese',  label:'Synthèse',          icon:'dashboard', can:() => true},
  {id:'devis',     label:'Devis',             icon:'file',      can:() => A.can('devis'), off:() => A.attente('devis'),      type:'DE'},
  {id:'commandes', label:'Commandes',         icon:'cart',      can:() => A.can('commandes'), off:() => A.attente('commandes'),  type:'CC'},
  {id:'livraisons',label:'Livraisons',        icon:'truck',     can:() => A.can('livraisons'), off:() => A.attente('livraisons'), type:'BL'},
  {id:'factures',  label:'Factures & avoirs', icon:'invoice',   can:() => A.can('factures'), off:() => A.attente('factures'),   type:'FA'},
  {id:'reglements',label:'Règlements',        icon:'euro',      can:() => A.can('reglements'), off:() => A.attente('reglements')},
  {id:'articles',  label:'Articles achetés',  icon:'box',       can:() => A.can('factures') || A.can('articles'), off:() => A.attente('factures') || A.attente('articles')},
  {id:'prix',      label:'Historique des prix', icon:'tag',     can:() => A.can('prix'), off:() => A.attente('prix')},
  {id:'visites',   label:'Visites & relances', icon:'map',      can:() => A.can('visites') || A.can('relances')},
  {id:'notes',     label:'Notes',             icon:'note',      can:() => true}
];

V.client = {
  eyebrow: p => { const c = C.D.cli[p[0]]; return c ? 'Fiche client · ' + c.code : 'Fiche client'; },
  title: p => (C.D.cli[p[0]] || {}).nom || 'Client introuvable',
  render(p){
    const c = C.D.cli[p[0]];
    if(!c) return `<div class="card">${U.empty('Ce client n\'existe pas ou n\'est pas dans votre périmètre.', 'lock')}</div>`;
    const tabs = TABS.filter(t => t.can());
    const offT = TABS.filter(t => !t.can() && t.off && t.off());
    const tab = tabs.some(t => t.id === p[1]) ? p[1] : 'synthese';
    const docs = C.D.byClient[c.code] || [];
    const cnt = t => t.type === 'FA' ? docs.filter(d => d.type === 'FA' || d.type === 'AV').length : t.type ? docs.filter(d => d.type === t.type).length
      : t.id === 'visites' ? M.visitesClient(c.code).length : t.id === 'notes' ? M.notes(c.code).length : null;
    return header(c) + `<div class="tabs no-print">${tabs.map(t => { const n = cnt(t); return `<a href="#/client/${c.code}/${t.id}" class="${t.id === tab ? 'on' : ''}">${U.icon(t.icon)}${t.label}${n != null ? `<span class="n">${n}</span>` : ''}</a>`; }).join('')}${offT.map(t => `<a class="off" title="${UI.CODIAL_TXT}" onclick="U.toast('${t.label} : ${UI.CODIAL_TXT.toLowerCase()}.')">${U.icon(t.icon)}${t.label}${U.icon('lock').replace('<svg', '<svg class="lkc"')}</a>`).join('')}</div>` + (PANES[tab] || PANES.synthese)(c, p);
  }
};

function header(c){
  const ev = M.evolClient(c), et = M.etatClient(c), y = U.curYear(), mY = U.rangeM(y + '-01', U.curMk());
  const caY = C.caCli(c.code, mY), caYP = C.caCli(c.code, mY.map(m => U.addM(m, -12)));
  const enc = C.encours(c.code), lastV = A.can('visites') ? M.visitesClient(c.code)[0] : null;
  const lastCmd = (C.D.byClient[c.code] || []).filter(d => d.type === 'CC').pop();
  const dv = (C.D.byClient[c.code] || []).filter(d => d.type === 'DE' && d.statut === 'En cours');
  const obj = ((S.d.objectifs.clients || {})[c.code] || {})[y];
  const ini = c.nom.replace(/^(SARL|SAS|EURL|SASU|Ent\.|Commune de|Mairie de)\s+/i, '').split(/\s+/).filter(w => w.length > 1).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const showEnc = A.can('reglements') || A.can('factures');
  return `<div class="card">
    <div class="fiche-h">
      <div class="badge">${e(ini)}</div>
      <div class="info">
        <div class="row" style="gap:8px">${UI.tag(et.label, et.k)}${c.categorie ? UI.tag(c.categorie, 'kraft') : ''}${c.tarif ? UI.tag(c.tarif, 'blue') : ''}${c.source && C.D.meta.sansLignes ? UI.tag(c.source, '') : ''}${enc.echu > 0 && showEnc ? UI.tag(U.eur(enc.echu) + ' échus', 'red') : ''}${enc.total > c.plafondEncours && showEnc ? UI.tag('Plafond d\'encours dépassé', 'orange') : ''}</div>
        <div class="meta">
          ${c.adresse || c.ville ? `<span>${U.icon('pin')}${[c.adresse, [c.cp, c.ville].filter(Boolean).join(' ')].filter(Boolean).map(e).join(', ')}</span>` : c.dept ? `<span>${U.icon('pin')}Département ${e(c.dept)}</span>` : ''}
          ${c.contact ? `<span>${U.icon('user')}${e(c.contact)}${c.telContact ? ` · <a href="tel:${e(c.telContact.replace(/\s/g, ''))}">${e(c.telContact)}</a>` : ''}</span>` : ''}
          ${c.tel ? `<span>${U.icon('phone')}<a href="tel:${e(c.tel.replace(/\s/g, ''))}">${e(c.tel)}</a></span>` : ''}
          ${c.email ? `<span>${U.icon('mail')}<a href="mailto:${e(c.email)}">${e(c.email)}</a></span>` : ''}
          <span>${U.icon('users')}${C.D.com[c.commercial] && C.D.com[c.commercial].comptoir ? 'Portefeuille' : 'Commercial'} : <b>${e(C.nomCom(c.commercial))}</b></span>
          ${c.codeCompta ? `<span>${U.icon('tag')}Code compta : <b class="mono">${e(c.codeCompta)}</b></span>` : ''}
        </div>
      </div>
      <div class="row no-print" style="align-self:flex-start">
        ${A.canEdit('visites') ? `<button class="btn orange sm" onclick="ACT.visite(null,'${c.code}')">${U.icon('plus')} Visite</button>` : ''}
        ${A.canEdit('relances') ? `<button class="btn ghost sm" onclick="ACT.relance(null,'${c.code}')">${U.icon('bell')} Relance</button>` : ''}
        ${A.canEdit('notes') ? `<button class="btn ghost sm" onclick="ACT.note('${c.code}')">${U.icon('note')} Note</button>` : ''}
      </div>
    </div>
    <div class="grid g5" style="margin-top:16px">
      ${UI.kpi('CA 12 mois', U.eur(ev.n.ca), U.delta(ev.n.ca, ev.p.ca) + ' vs 12 mois préc.')}
      ${UI.kpi('CA ' + y, U.eur(caY.ca), (obj ? U.pct(caY.ca / obj.ca * 100) + ' de l\'objectif · ' : '') + U.delta(caY.ca, caYP.ca) + ' vs N-1', 'orange')}
      ${A.marges() ? UI.kpi('Taux de marge', U.pct(ev.n.tx), U.eur(ev.n.marge) + ' sur 12 mois', 'kraft') : UI.kpi('Factures 12 mois', U.num(ev.n.nb), '', 'kraft')}
      ${!showEnc && (A.attente('reglements') || A.attente('factures')) ? UI.kpiOff('Encours') : ''}${showEnc ? UI.kpi('Encours', U.eur(enc.total), `plafond ${U.eur(c.plafondEncours)}${enc.delaiMoyen != null ? ' · paie en ' + Math.round(enc.delaiMoyen) + ' j' : ''}`, enc.echu ? 'red' : 'green', A.can('reglements') ? `App.go('#/client/${c.code}/reglements')` : '') : (A.can('devis') ? UI.kpi('Devis en cours', U.num(dv.length), U.eur(U.sum(dv, d => d.ht)), 'blue') : UI.kpi('Mois avec achats', U.num(M.glissant(c.code).nb) + ' / 12', 'sur les 12 derniers mois', 'blue'))}
      ${A.can('visites') ? UI.kpi('Dernier contact', lastV ? U.fdate(lastV.date) : '—', `${lastV ? e(lastV.type) + ' · ' : 'aucune visite · '}dernière cde ${lastCmd ? U.fdate(lastCmd.date) : '—'}`, 'steel') : UI.kpi('Dernière commande', lastCmd ? U.fdate(lastCmd.date) : '—', lastCmd ? U.eur(lastCmd.ht) : '', 'steel')}
    </div>
  </div>`;
}

const PANES = {};
/* Tableau mois par mois : année en cours / année précédente (CA, marge, écart) */
function moisParMois(c){
  const y = UI.get('cl_y_' + c.code, U.curYear()), yp = String(+y - 1), ag = C.D.agg.cli[c.code] || {}, cur = U.curMk();
  const rows = U.monthsOfYear(y).map(m => { const n = ag[m] || {ca:0, marge:0}, p = ag[U.addM(m, -12)] || {ca:0, marge:0}; return {m, n, p, futur: m > cur}; });
  const tn = U.sum(rows.filter(r => !r.futur), r => r.n.ca), tp = U.sum(rows.filter(r => !r.futur), r => r.p.ca), tpa = U.sum(rows, r => r.p.ca);
  const mn = U.sum(rows, r => r.n.marge), mp = U.sum(rows.filter(r => !r.futur), r => r.p.marge);
  return `<div class="card"><div class="card-h"><div><div class="eyebrow">Mois par mois</div><h3>CA ${y} / ${yp}${A.marges() ? ' et marge' : ''}</h3></div>
    <select class="inline" onchange="UI.set('cl_y_${c.code}',this.value)">${UI.years().map(x => `<option ${x === y ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
    <div class="tbl-wrap"><table class="t"><thead><tr><th>Mois</th><th class="num">CA ${y}</th><th class="num">CA ${yp}</th><th class="num">Écart</th>${A.marges() ? `<th class="num">Marge ${y}</th><th class="num">Taux</th><th class="num">Taux ${yp}</th>` : ''}</tr></thead><tbody>
    ${rows.map(r => `<tr class="${r.futur ? 'mute' : ''}"><td><b>${U.monthLabel(r.m)}</b></td><td class="num">${r.futur ? '—' : `<b>${U.eur(r.n.ca)}</b>`}</td><td class="num">${U.eur(r.p.ca)}</td>
      <td class="num">${r.futur ? '—' : `<span class="${r.n.ca - r.p.ca >= 0 ? 'ok-t' : 'bad-t'}">${r.n.ca - r.p.ca >= 0 ? '+' : ''}${U.eur(r.n.ca - r.p.ca)}</span>`}</td>
      ${A.marges() ? `<td class="num">${r.futur ? '—' : U.eur(r.n.marge)}</td><td class="num">${r.n.ca ? U.pct(r.n.marge / r.n.ca * 100) : '—'}</td><td class="num mute">${r.p.ca ? U.pct(r.p.marge / r.p.ca * 100) : '—'}</td>` : ''}</tr>`).join('')}
    </tbody><tfoot><tr><td>Total${y === U.curYear() ? ' à date' : ''}</td><td class="num">${U.eur(tn)}</td><td class="num">${U.eur(tp)}${y === U.curYear() && tpa !== tp ? `<div class="hint">année entière ${U.eur(tpa)}</div>` : ''}</td><td class="num">${U.delta(tn, tp)}</td>
      ${A.marges() ? `<td class="num">${U.eur(mn)}</td><td class="num">${tn ? U.pct(mn / tn * 100) : '—'}</td><td class="num">${tp ? U.pct(mp / tp * 100) : '—'}</td>` : ''}</tr></tfoot></table></div></div>`;
}
/* ---------------- Synthèse ---------------- */
PANES.synthese = c => {
  const cur = C.dernierMois(), months = U.rangeM(U.addM(cur, -23), cur), last12 = months.slice(12);
  const vals = last12.map(m => ((C.D.agg.cli[c.code] || {})[m] || {}).ca || 0);
  const prev = last12.map(m => ((C.D.agg.cli[c.code] || {})[U.addM(m, -12)] || {}).ca || 0);
  const fams = C.D.familles.map(f => ({f, v:C.sumAgg(C.D.agg.cliFam[c.code + '|' + f.code], last12).ca, p:C.sumAgg(C.D.agg.cliFam[c.code + '|' + f.code], months.slice(0, 12)).ca})).filter(x => x.v || x.p).sort((a, b) => b.v - a.v);
  const docs = (C.D.byClient[c.code] || []).filter(d => A.can({DE:'devis', CC:'commandes', BL:'livraisons', FA:'factures', AV:'factures'}[d.type]));
  const evts = docs.filter(d => d.type !== 'BL').slice(-14).map(d => ({date:d.date, k:{DE:'', CC:'orange', FA:'green', AV:'red'}[d.type], html:`${C.TYPES[d.type].label} ${UI.docLink(d.num)} · <b>${U.eur(d.ht)}</b> ${UI.statut(d)}`, sub:d.ref || ''}))
    .concat((A.can('visites') ? M.visitesClient(c.code) : []).slice(0, 8).map(v => ({date:v.date, k:'kraft', html:`Visite · ${e(v.type)} ${UI.tag(v.resultat, S.tagResultat(v.resultat))}`, sub:(v.compteRendu || '').slice(0, 120) + ' — ' + C.nomCom(v.commercial)})))
    .concat(M.notes(c.code).slice(0, 4).map(n => ({date:n.date, k:'blue', html:`Note de ${e(n.auteur || '')}`, sub:n.texte.slice(0, 140)})))
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 14);
  const pal = [U.COL.blue, U.COL.orange, U.COL.kraft, U.COL.green, U.COL.steel, U.COL.yellow];
  return `<div class="grid g21">
    <div class="stack">
      <div class="card"><div class="card-h"><h3>CA mensuel</h3><span class="hint">12 derniers mois comparés à l'année précédente</span></div>
        ${U.chart(last12.map(U.monthShort), [{name:'12 derniers mois', values:vals, color:U.COL.blue, type:'bar'}, {name:'Année précédente', values:prev, color:U.COL.steel, type:'line'}], {fmt:U.eur, h:230})}</div>
      ${C.D.familles.length ? '' : moisParMois(c)}${!C.D.familles.length && A.sansLignes() ? UI.cardOff('Ce que le client achète', 'Familles de produits achetées sur 12 mois et leur évolution.') : ''}
      <div class="card" style="${C.D.familles.length ? '' : 'display:none'}"><div class="card-h"><h3>Ce que le client achète</h3><span class="hint">12 derniers mois · évolution vs 12 mois préc.</span></div>
        ${fams.length ? U.hbars(fams.slice(0, 9).map((x, i) => ({label:x.f.libelle, sub:x.p ? (x.v >= x.p ? '▲ ' : '▼ ') + U.pct(U.varPct(x.v, x.p)) : 'nouveau', value:x.v, color:pal[i % pal.length]})), {fmt:U.eur}) : U.empty('Aucun achat sur 12 mois.')}
        ${fams.filter(x => x.p > 300 && x.v === 0).length ? `<div class="note orange" style="margin-top:12px">${U.icon('alert')} Familles abandonnées : <b>${fams.filter(x => x.p > 300 && x.v === 0).map(x => e(x.f.libelle)).join(', ')}</b> (achetées l'an dernier, plus rien depuis 12 mois).</div>` : ''}</div>
    </div>
    <div class="stack">
      <div class="card"><h3 style="margin-bottom:10px">${C.D.meta.sansLignes ? 'Informations client' : 'Conditions commerciales'} <span class="hint" style="font-family:var(--f-body);font-weight:400">${C.D.meta.sansLignes ? 'GIVEDIS OS' : 'CODIAL'}</span></h3>
        <dl class="dl-grid">${[['Code client', c.codeCompta || c.code, 'mono'], ['Client depuis', U.fdate(c.dateCreation)], ['Activité / réseau', c.categorie], ['Règlement', c.modeReglement], ['Tarif', c.tarif],
          (A.can('reglements') || A.can('factures')) && c.plafondEncours ? ['Plafond d\'encours', U.eur(c.plafondEncours)] : null, ['SIRET', c.siret, 'mono']].filter(x => x && x[1] && x[1] !== '—').map(x => `<dt>${x[0]}</dt><dd class="${x[2] || ''}">${e(x[1])}</dd>`).join('')}</dl>
        ${C.D.familles.length ? `<div class="chk-g">Remises par famille</div>
        <div style="display:grid;grid-template-columns:1fr auto;gap:2px 12px;font-size:13px">${C.D.familles.filter(f => fams.some(x => x.f.code === f.code) || c.remises[f.code] >= 30).map(f => `<span>${e(f.libelle)}</span><b class="num">${c.remises[f.code]} %</b>`).join('')}</div>` : ''}</div>
      <div class="card"><h3 style="margin-bottom:12px">Fil d'activité</h3>${evts.length ? `<div class="timeline">${evts.map(x => `<div class="tl ${x.k}"><div class="d">${U.fdate(x.date)}</div><div style="font-size:13.5px">${x.html}</div>${x.sub ? `<div class="hint">${e(x.sub)}</div>` : ''}</div>`).join('')}</div>` : U.empty('Aucune activité.')}</div>
    </div></div>`;
};
/* ---------------- Documents ---------------- */
['devis','commandes','livraisons','factures'].forEach(id => {
  const type = {devis:'DE', commandes:'CC', livraisons:'BL', factures:'FA'}[id];
  PANES[id] = c => {
    const r = UI.docList(type, {client:c.code});
    let head = '';
    if(type === 'DE'){ const t = M.transfo(r.rows); head = `<div class="grid g4" style="margin-bottom:14px">${UI.kpi('Devis', U.num(t.n), U.eur(t.montant))}${UI.kpi('Acceptés', U.num(t.ok), U.eur(t.montantOk), 'green')}${UI.kpi('Transformation', U.pct(t.taux), 'sur les devis tranchés', 'blue')}${UI.kpi('En cours', U.num(r.rows.filter(d => d.statut === 'En cours').length), U.eur(U.sum(r.rows.filter(d => d.statut === 'En cours'), d => d.ht)), 'orange')}</div>`; }
    return head + r.html;
  };
});
/* ---------------- Règlements ---------------- */
PANES.reglements = c => {
  const enc = C.encours(c.code), fas = (C.D.byClient[c.code] || []).filter(d => d.type === 'FA');
  const ouvertes = fas.map(f => ({f, s:C.solde(f)})).filter(x => x.s.reste > 0.5).sort((a, b) => (a.f.echeance || '').localeCompare(b.f.echeance || ''));
  const regs = (C.D.regByClient[c.code] || []).slice().reverse();
  const tranches = [['Non échu', x => !x.s.retard], ['1 – 30 j', x => x.s.retard > 0 && x.s.retard <= 30], ['31 – 60 j', x => x.s.retard > 30 && x.s.retard <= 60], ['+ de 60 j', x => x.s.retard > 60]];
  return `<div class="grid g4" style="margin-bottom:14px">
    ${UI.kpi('Encours total', U.eur(enc.total), enc.nb + ' facture' + (enc.nb > 1 ? 's' : '') + ' ouverte' + (enc.nb > 1 ? 's' : ''), enc.total > c.plafondEncours ? 'orange' : '')}
    ${UI.kpi('Dont échu', U.eur(enc.echu), enc.maxRetard ? 'retard maxi ' + enc.maxRetard + ' j' : 'aucun retard', enc.echu ? 'red' : 'green')}
    ${UI.kpi('Délai moyen de paiement', enc.delaiMoyen != null ? Math.round(enc.delaiMoyen) + ' j' : '—', 'date facture → règlement', 'kraft')}
    ${UI.kpi('Plafond', U.eur(c.plafondEncours), U.pct(c.plafondEncours ? enc.total / c.plafondEncours * 100 : 0) + ' utilisé', 'steel')}
  </div>
  <div class="grid g21">
    <div class="card flush"><div class="card-h"><h3>Factures ouvertes</h3></div>
      ${UI.table('cl_ouv' + c.code, ouvertes, [
        {key:'num', label:'Facture', fmt:x => UI.docLink(x.f.num), get:x => x.f.num},
        {key:'date', label:'Date', fmt:x => U.fdate(x.f.date), get:x => x.f.date},
        {key:'ech', label:'Échéance', fmt:x => U.fdate(x.f.echeance) + (x.s.retard ? ` <span class="tag red">${x.s.retard} j</span>` : ''), get:x => x.f.echeance},
        {key:'ttc', label:'TTC', num:true, fmt:x => U.eur2(x.s.du), get:x => x.s.du},
        {key:'reste', label:'Reste dû', num:true, fmt:x => `<b>${U.eur2(x.s.reste)}</b>`, get:x => x.s.reste}
      ], {all:true, sort:'ech', dir:1, onclick:x => `UI.openDoc('${x.f.num}')`, empty:'Aucune facture ouverte : tout est réglé.'})}</div>
    <div class="card"><h3 style="margin-bottom:10px">Balance âgée</h3>${U.hbars(tranches.map(([l, f], i) => ({label:l, value:U.sum(ouvertes.filter(f), x => x.s.reste), color:[U.COL.blue, U.COL.yellow, U.COL.orange, U.COL.red][i]})), {fmt:U.eur})}</div>
  </div>
  <div class="card flush"><div class="card-h"><h3>Historique des règlements</h3></div>
    ${UI.table('cl_reg' + c.code, regs, [
      {key:'num', label:'N°', fmt:r => `<span class="mono">${e(r.num)}</span>`, get:r => r.num},
      {key:'date', label:'Date', fmt:r => U.fdate(r.date), get:r => r.date},
      {key:'fa', label:'Facture', fmt:r => UI.docLink(r.facture), get:r => r.facture},
      {key:'mode', label:'Mode', get:r => r.mode},
      {key:'mt', label:'Montant', num:true, fmt:r => `<b>${U.eur2(r.montant)}</b>`, get:r => r.montant}
    ], {sort:'date', per:20, csv:'Reglements_' + c.code})}</div>`;
};
/* ---------------- Articles achetés ---------------- */
PANES.articles = c => {
  const k = 'ca_per', per = UI.periode(k), q = U.norm(UI.get('ca_q', ''));
  let rows = C.articlesClient(c.code, per.from, per.to);
  if(q) rows = rows.filter(r => U.norm(r.ref + ' ' + r.des + ' ' + C.libFam(r.fam)).includes(q));
  const today = U.todayIso();
  const avant = C.articlesClient(c.code, U.addD(today, -730), U.addD(today, -181)).filter(a => a.nb >= 2);
  const recents = new Set(C.articlesClient(c.code, U.addD(today, -180), today).map(a => a.ref));
  const plusAchetes = avant.filter(a => !recents.has(a.ref)).sort((a, b) => b.ca - a.ca).slice(0, 12);
  return `<div class="filters">${UI.search('ca_q', 'Référence, désignation, famille…')}${UI.selPeriode(k)}</div>
  <div class="card flush">${UI.table('cl_art' + c.code, rows, [
    {key:'ref', label:'Réf.', fmt:r => UI.ref(r.ref), get:r => r.ref},
    {key:'des', label:'Désignation', fmt:r => `<b>${e(r.des)}</b><div class="hint">${e(C.libFam(r.fam))}</div>`, get:r => r.des},
    {key:'qte', label:'Qté', num:true, fmt:r => U.num(r.qte), get:r => r.qte},
    {key:'nb', label:'Achats', num:true, get:r => r.nb},
    {key:'ca', label:'CA HT', num:true, fmt:r => `<b>${U.eur(r.ca)}</b>`, get:r => r.ca},
    {key:'tx', label:'Marge', num:true, marge:true, fmt:r => U.pct(r.ca ? r.marge / r.ca * 100 : 0), get:r => r.ca ? r.marge / r.ca : 0},
    {key:'px', label:'Dernier prix net', num:true, fmt:r => `${U.eur2(r.dernierPrix)}<div class="hint">remise ${r.dernierRem} %</div>`, get:r => r.dernierPrix},
    {key:'der', label:'Dernier achat', fmt:r => U.fdate(r.derniere), get:r => r.derniere},
    {key:'h', label:'', nosort:true, show:A.can('prix'), fmt:r => `<button class="btn ghost sm" onclick="event.stopPropagation();UI.set('cp_ref','${r.ref}',1);App.go('#/client/${c.code}/prix')">${U.icon('tag')} Prix</button>`, csv:() => ''}
  ], {sort:'ca', csv:'Articles_' + c.code, onclick:r => A.can('prix') ? `UI.set('cp_ref','${r.ref}',1);App.go('#/client/${c.code}/prix')` : ''})}</div>
  ${plusAchetes.length ? `<div class="card flush"><div class="card-h"><div><div class="eyebrow">Opportunités</div><h3>${U.icon('alert')} Articles qu'il n'achète plus</h3></div><span class="hint">achetés régulièrement il y a 6 à 24 mois, plus rien depuis 6 mois</span></div>
    ${UI.table('cl_plus' + c.code, plusAchetes, [
      {key:'ref', label:'Réf.', fmt:r => UI.ref(r.ref), get:r => r.ref},
      {key:'des', label:'Désignation', fmt:r => `<b>${e(r.des)}</b>`, get:r => r.des},
      {key:'nb', label:'Achats', num:true, get:r => r.nb},
      {key:'ca', label:'CA sur la période', num:true, fmt:r => U.eur(r.ca), get:r => r.ca},
      {key:'der', label:'Dernier achat', fmt:r => U.fdate(r.derniere), get:r => r.derniere}
    ], {all:true, sort:'ca'})}</div>` : ''}`;
};
/* ---------------- Historique des prix ---------------- */
PANES.prix = c => {
  const arts = C.articlesClient(c.code).filter(a => a.nb > 0).sort((a, b) => b.ca - a.ca);
  if(!arts.length) return `<div class="card">${U.empty('Aucun article acheté.')}</div>`;
  const ref = arts.some(a => a.ref === UI.get('cp_ref')) ? UI.get('cp_ref') : arts[0].ref;
  const a = C.D.art[ref], h = C.histoPrix(c.code, ref, ['DE', 'FA']);
  const fa = h.filter(x => x.type === 'FA'), dev = h.filter(x => x.type === 'DE');
  const mg = A.marges();
  /* Courbe : un point par mois (dernier prix facturé), tarif brut, PA */
  const months = fa.length ? U.rangeM(U.mk(h[0].date), U.curMk()) : [];
  const lastIn = (arr, m) => { const l = arr.filter(x => x.date.slice(0, 7) === m); return l.length ? l[l.length - 1] : null; };
  const series = [{name:'Prix net facturé', values:months.map(m => (lastIn(fa, m) || {}).pun ?? null), color:U.COL.blue}, {name:'Tarif brut', values:months.map(m => (C.tarifAt(a, m + '-15') || {}).pv), color:U.COL.steel, type:'dash'}];
  if(dev.length) series.push({name:'Prix net devis', values:months.map(m => (lastIn(dev, m) || {}).pun ?? null), color:U.COL.orange});
  if(mg) series.push({name:'Prix d\'achat', values:months.map(m => (C.tarifAt(a, m + '-15') || {}).pa), color:U.COL.red, type:'dash'});
  const marche = C.prixMarche(ref, U.addD(U.todayIso(), -365));
  const first = fa[0], last = fa[fa.length - 1], ta = C.tarifActuel(a);
  /* Tableau récapitulatif : articles récurrents */
  const recap = arts.filter(x => x.nb >= 2).map(x => { const hh = C.histoPrix(c.code, x.ref, ['FA']); const f0 = hh[0], f1 = hh[hh.length - 1]; return {x, f0, f1, v:U.varPct(f1.pun, f0.pun), dr:f1.rem - f0.rem, tx:f1.tx}; });
  return `<div class="filters"><select class="inline" style="min-width:380px" onchange="UI.set('cp_ref',this.value)">${arts.map(x => `<option value="${x.ref}" ${x.ref === ref ? 'selected' : ''}>${e(x.ref)} — ${e(x.des)} (${U.eur(x.ca)})</option>`).join('')}</select></div>
  <div class="grid g4" style="margin-bottom:14px">
    ${UI.kpi('Prix net actuel', last ? U.eur2(last.pun) : '—', last ? 'facturé le ' + U.fdate(last.date) + ' · remise ' + last.rem + ' %' : '')}
    ${UI.kpi('Évolution', first && last ? U.delta(last.pun, first.pun).replace(/<[^>]+>/g, '') : '—', first ? 'depuis le ' + U.fdate(first.date) + ' (' + U.eur2(first.pun) + ')' : '', first && last && last.pun >= first.pun ? 'green' : 'orange')}
    ${UI.kpi('Tarif brut en vigueur', U.eur2(ta.pv), 'depuis le ' + U.fdate(ta.depuis) + (mg ? ' · PA ' + U.eur2(ta.pa) : ''), 'steel')}
    ${marche ? UI.kpi('Autres clients (12 mois)', U.eur2(marche.moy), `min ${U.eur2(marche.min)} · max ${U.eur2(marche.max)} · ${marche.n} ventes`, last && last.pun < marche.moy * .97 ? 'orange' : 'kraft') : UI.kpi('Autres clients', '—', '', 'kraft')}
  </div>
  <div class="card"><div class="card-h"><div><div class="eyebrow">${e(a.ref)} · ${e(C.libFam(a.famille))} · ${e(a.marque)}</div><h3>${e(a.designation)}</h3></div></div>
    ${months.length > 1 ? U.chart(months.map(U.monthShort), series, {fmt:U.eur2, h:240, connect:true}) : ''}
    ${marche && last && last.pun < marche.min * 1.01 ? `<div class="note orange" style="margin-top:10px">Ce client a l'un des prix les plus bas pratiqués sur cet article.</div>` : ''}</div>
  <div class="card flush"><div class="card-h"><h3>Toutes les lignes (devis et factures)</h3></div>
    ${UI.table('cp_l' + c.code + ref, h.slice().reverse(), [
      {key:'date', label:'Date', fmt:x => U.fdate(x.date), get:x => x.date},
      {key:'num', label:'Document', fmt:x => `${UI.tag(C.TYPES[x.type].label, x.type === 'FA' ? 'green' : 'blue')} ${UI.docLink(x.num)}`, get:x => x.num},
      {key:'qte', label:'Qté', num:true, get:x => x.qte},
      {key:'pub', label:'PU brut', num:true, fmt:x => U.eur2(x.pub), get:x => x.pub},
      {key:'rem', label:'Remise', num:true, fmt:x => x.rem + ' %', get:x => x.rem},
      {key:'pun', label:'PU net', num:true, fmt:x => `<b>${U.eur2(x.pun)}</b>`, get:x => x.pun},
      {key:'pa', label:'PA', num:true, marge:true, fmt:x => U.eur2(x.pa), get:x => x.pa},
      {key:'tx', label:'Marge', num:true, marge:true, fmt:x => U.pct(x.tx), get:x => x.tx}
    ], {all:true, sort:'date', csv:'Prix_' + c.code + '_' + ref})}</div>
  <div class="card flush"><div class="card-h"><div><div class="eyebrow">Articles achetés au moins 2 fois</div><h3>Évolution des prix, article par article</h3></div></div>
    ${UI.table('cp_recap' + c.code, recap, [
      {key:'des', label:'Article', fmt:r => `${UI.ref(r.x.ref)} <b>${e(r.x.des)}</b>`, get:r => r.x.des},
      {key:'d0', label:'1er prix', num:true, fmt:r => `${U.eur2(r.f0.pun)}<div class="hint">${U.fdate(r.f0.date)} · ${r.f0.rem} %</div>`, get:r => r.f0.pun},
      {key:'d1', label:'Dernier prix', num:true, fmt:r => `<b>${U.eur2(r.f1.pun)}</b><div class="hint">${U.fdate(r.f1.date)} · ${r.f1.rem} %</div>`, get:r => r.f1.pun},
      {key:'v', label:'Évolution', num:true, fmt:r => U.delta(r.f1.pun, r.f0.pun), get:r => r.v},
      {key:'dr', label:'Remise', num:true, fmt:r => r.dr ? `<span class="${r.dr > 0 ? 'warn-t' : 'ok-t'}">${r.dr > 0 ? '+' : ''}${r.dr} pts</span>` : '=', get:r => r.dr},
      {key:'tx', label:'Marge actuelle', num:true, marge:true, fmt:r => U.pct(r.tx), get:r => r.tx}
    ], {sort:'v', dir:1, per:15, onclick:r => `UI.set('cp_ref','${r.x.ref}')`, csv:'Evolution_prix_' + c.code})}</div>`;
};
/* ---------------- Visites & relances ---------------- */
PANES.visites = c => {
  const vs = M.visitesClient(c.code), rel = M.relancesClient(c.code).sort((a, b) => (a.faite - b.faite) || b.date.localeCompare(a.date));
  return `<div class="grid g21">
    <div class="card"><div class="card-h"><h3>Visites (${vs.length})</h3>${A.canEdit('visites') ? `<button class="btn orange sm" onclick="ACT.visite(null,'${c.code}')">${U.icon('plus')} Nouvelle visite</button>` : ''}</div>
      ${vs.length ? `<div class="timeline">${vs.map(v => `<div class="tl ${S.tagResultat(v.resultat) || ''}"><div class="d">${U.fdateL(v.date)} · ${e(C.nomCom(v.commercial))}</div>
        <div style="font-weight:600">${e(v.type)} ${UI.tag(v.resultat, S.tagResultat(v.resultat))}${v.montantCommande ? ' · cde ' + U.eur(v.montantCommande) : v.montantDevis ? ' · devis ' + U.eur(v.montantDevis) : ''}
        ${A.canEdit('visites') ? `<button class="lnk small" style="margin-left:6px" onclick="ACT.visite('${v.id}')">modifier</button>` : ''}</div>
        <div class="small" style="white-space:pre-wrap">${e(v.compteRendu || '')}</div></div>`).join('')}</div>` : U.empty('Aucune visite enregistrée.', 'map')}</div>
    <div class="card"><div class="card-h"><h3>Relances</h3>${A.canEdit('relances') ? `<button class="btn ghost sm" onclick="ACT.relance(null,'${c.code}')">${U.icon('plus')} Ajouter</button>` : ''}</div>
      ${rel.length ? rel.map(r => `<div style="padding:8px 0;border-bottom:1px dashed var(--line)"><div class="row between"><b class="${!r.faite && r.date < U.todayIso() ? 'bad-t' : ''}">${U.fdate(r.date)}</b>${r.faite ? UI.tag('faite', 'green') : A.canEdit('relances') ? `<button class="btn sm" onclick="ACT.relanceFaite('${r.id}')">${U.icon('check')} Fait</button>` : UI.tag('à faire', 'orange')}</div><div class="small">${e(r.objet || '')}</div></div>`).join('') : U.empty('Aucune relance.', 'bell')}</div>
  </div>`;
};
/* ---------------- Notes ---------------- */
PANES.notes = c => {
  const ns = M.notes(c.code);
  return `<div class="card"><div class="card-h"><h3>Notes internes</h3>${A.canEdit('notes') ? `<button class="btn orange sm" onclick="ACT.note('${c.code}')">${U.icon('plus')} Nouvelle note</button>` : ''}</div>
    <p class="hint" style="margin-top:-6px">Informations utiles à l'équipe : habitudes, interlocuteurs, points d'attention. Jamais envoyées dans CODIAL.</p>
    ${ns.length ? ns.map(n => `<div class="note" style="margin-bottom:10px"><div class="row between"><b>${e(n.auteur || '')}</b><span class="hint">${U.fdate(n.date)} ${A.canEdit('notes') ? `<button class="lnk small" onclick="ACT.note('${c.code}','${n.id}')">modifier</button>` : ''}</span></div><div style="white-space:pre-wrap;margin-top:4px">${e(n.texte)}</div></div>`).join('') : U.empty('Aucune note pour l\'instant.', 'note')}</div>`;
};
ACT.note = (code, id) => {
  const n = id ? S.d.notes.find(x => x.id === id) : {texte:''};
  U.modal(`<h3>${id ? 'Modifier la note' : 'Nouvelle note'} — ${e(C.nomClient(code))}</h3><textarea id="nTxt" style="min-height:140px">${e(n.texte)}</textarea>
    <div class="row between" style="margin-top:12px">${id ? `<button class="btn ghost" onclick="ACT.delNote('${id}')">${U.icon('trash')} Supprimer</button>` : '<span></span>'}
    <span class="row"><button class="btn ghost" onclick="U.closeModal()">Annuler</button><button class="btn" onclick="ACT.saveNote('${code}','${id || ''}')">${U.icon('check')} Enregistrer</button></span></div>`);
};
ACT.saveNote = async (code, id) => {
  const t = document.getElementById('nTxt').value.trim(); if(!t) return U.toast('Note vide.', 'bad');
  const old = id ? S.d.notes.find(x => x.id === id) : {};
  await S.put('notes', Object.assign({}, old, {id:id || undefined, client:code, commercial:C.D.cli[code].commercial, texte:t, date: old.date || U.todayIso(), auteur: old.auteur || A.current.nom}));
  U.closeModal(); U.toast('Note enregistrée.', 'ok'); App.render();
};
ACT.delNote = id => U.confirm('Supprimer cette note ?', async () => { await S.del('notes', id); App.render(); }, 'Supprimer');
})();
