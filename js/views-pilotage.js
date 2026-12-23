/* =====================================================================
   GIVEDIS CRM — PILOTAGE
   Tableau de bord · Clients · Visites · Relances & dormants · Objectifs
   · Analyse · Compte rendu mensuel
   ===================================================================== */
(function(){
'use strict';
const e = U.esc;
const V = window.VIEWS;
const ACT = {}; window.ACT = ACT;   // actions (formulaires, boutons)

/* =================== TABLEAU DE BORD =================== */
V.dashboard = {
  eyebrow: () => 'Bonjour ' + (A.current.nom || '').split(' ')[0], title: 'Tableau de bord',
  render(){
    const mk = UI.get('db_mois', C.dernierMois()), y = mk.slice(0, 4), yP = String(+y - 1), mIdx = +mk.slice(5, 7);
    const coms = UI.comFilter('db_com');
    const mg = A.marges();
    const isCur = mk === U.curMk(), av = M.avancementMois(mk), jourN1 = (+y - 1) + U.todayIso().slice(4);
    /* Mois en cours : comparaison N-1 à jour égal */
    const pYtd = c => isCur ? M.caPeriode([c], yP + '-01-01', jourN1).ca : M.ytd(c, yP, mIdx).ca;
    const rows = coms.map(c => ({c, s:M.stats(c, mk), o:M.objMois(c, mk), n:M.ytd(c, y, mIdx), p:{ca:pYtd(c)}, oa:M.objCumul(c, y, mIdx), pr: A.can('primes') && !(C.D.com[c] || {}).comptoir ? M.calcPrime(c, mk) : null}));
    const T = k => U.sum(rows, r => k(r));
    const ca = T(r => r.s.ca), obj = T(r => r.o.ca), caP = isCur ? M.caPeriode(coms, U.addM(mk, -12) + '-01', jourN1).ca : U.sum(coms, c => M.stats(c, U.addM(mk, -12)).ca);
    const cum = T(r => r.n.ca), cumP = T(r => r.p.ca), cumObj = T(r => r.oa.ca), cumMg = T(r => r.n.marge);
    const devis = C.D.byType.DE.filter(d => d.statut === 'En cours' && coms.includes(d.commercial));
    const today = U.todayIso();
    let echu = 0, nbEchu = 0;
    if(A.can('reglements') || A.can('factures')) C.D.byType.FA.forEach(f => { if(!coms.includes(f.commercial) || !f.echeance || f.echeance >= today) return; const s = C.solde(f); if(s.reste > 0.5){ echu += s.reste; nbEchu++; } });
    const rel = M.relances().filter(r => !r.faite && r.date <= today && coms.includes(r.commercial));

    /* Graphique mensuel */
    const months = U.monthsOfYear(y), cur = U.curMk();
    const sN = months.map(m => m <= cur ? U.sum(coms, c => M.stats(c, m).ca) : null);
    const sP = months.map(m => U.sum(coms, c => M.stats(c, U.addM(m, -12)).ca));
    const sO = months.map(m => U.sum(coms, c => M.objMois(c, m).ca));

    /* Alertes */
    const alertes = [];
    devis.filter(d => d.ht >= 2000 && U.daysBetween(d.date, today) >= 10).sort((a, b) => b.ht - a.ht).slice(0, 4)
      .forEach(d => alertes.push({k:'blue', ic:'file', t:`Devis ${d.num} de ${U.eur(d.ht)} sans réponse depuis ${U.daysBetween(d.date, today)} j`, s:C.nomClient(d.client), on:`UI.openDoc('${d.num}')`}));
    if(A.can('reglements')) C.D.byType.FA.filter(f => coms.includes(f.commercial) && f.echeance && f.echeance < U.addD(today, -30)).map(f => ({f, s:C.solde(f)})).filter(x => x.s.reste > 500).sort((a, b) => b.s.reste - a.s.reste).slice(0, 3)
      .forEach(x => alertes.push({k:'red', ic:'euro', t:`${U.eur(x.s.reste)} impayés depuis ${x.s.retard} j (${x.f.num})`, s:C.nomClient(x.f.client), on:`UI.openDoc('${x.f.num}')`}));
    C.D.clients.filter(c => coms.includes(c.commercial)).map(c => ({c, ev:M.evolClient(c)})).filter(x => x.ev.p.ca > 5000 && x.ev.var != null && x.ev.var < -30 && x.ev.n.ca > 0 && M.etatClient(x.c).label === 'Actif').sort((a, b) => a.ev.ecart - b.ev.ecart).slice(0, 3)
      .forEach(x => alertes.push({k:'orange', ic:'trendDown', t:`CA en baisse de ${U.pct(-x.ev.var)} sur 12 mois (${U.eur(x.ev.ecart)})`, s:x.c.nom, on:`App.go('#/client/${x.c.code}')`}));
    if(A.can('articles')) { const rupt = C.D.articles.filter(a => a.stock <= a.stockMini); if(rupt.length) alertes.push({k:'yellow', ic:'box', t:`${rupt.length} article${rupt.length > 1 ? 's' : ''} sous le stock minimum`, s:'Voir le stock', on:`UI.set('art_alerte',true,1);App.go('#/articles')`}); }

    /* Top clients et familles (année) */
    const ytdM = U.rangeM(y + '-01', mk);
    const top = C.D.clients.filter(c => coms.includes(c.commercial)).map(c => ({c, v:C.caCli(c.code, ytdM).ca})).sort((a, b) => b.v - a.v).slice(0, 8);
    const famTot = C.D.familles.map(f => ({f, v:U.sum(coms, c => C.sumAgg(C.D.agg.comFam[c + '|' + f.code], ytdM).ca)})).sort((a, b) => b.v - a.v);
    const pal = [U.COL.blue, U.COL.orange, U.COL.kraft, U.COL.green, U.COL.steel, U.COL.yellow, '#7a5aa6'];
    const famParts = famTot.slice(0, 6).map((x, i) => ({label:x.f.libelle, value:x.v, color:pal[i]})).concat([{label:'Autres familles', value:U.sum(famTot.slice(6), x => x.v), color:'#c5ccd3'}]);

    return `
    <div class="filters no-print">${UI.selMonth('db_mois', C.dernierMois())}${UI.selCom('db_com')}<span class="spacer"></span><span class="hint">${C.D.meta.sansLignes ? 'Chiffres GIVEDIS OS : CA client par client, hors taxes' : 'Chiffres CODIAL : factures − avoirs, hors taxes'}${rows.some(r => r.s.officiel) ? ' · corrections officielles appliquées' : ''}</span></div>
    <div class="grid g5">
      ${UI.kpi(isCur ? 'CA du mois à date' : 'CA ' + U.monthLabel(mk).toLowerCase(), U.eur(ca), `${obj ? U.pct(ca / obj * 100) + ' de l\'objectif' + (isCur ? ' (rythme attendu ' + U.pct(av * 100) + ')' : '') + ' · ' : ''}${U.delta(ca, caP)} vs N-1${isCur ? ' à date' : ''}`, ca >= obj * av ? 'green' : '')}
      ${UI.kpi('CA cumulé ' + y, U.eur(cum), `${cumObj ? U.pct(cum / (cumObj - obj * (1 - av)) * 100) + ' de l\'objectif à date · ' : ''}${U.delta(cum, cumP)} vs N-1${isCur ? ' à date' : ''}`, 'orange')}
      ${mg ? UI.kpi('Marge cumulée', U.eur(cumMg), `taux ${U.pct(cum ? cumMg / cum * 100 : 0)}`, 'kraft') : UI.kpi('Factures du mois', U.num(T(r => r.s.nbFactures)), '', 'kraft')}
      ${A.attente('devis') ? UI.kpiOff('Devis en cours') : ''}${A.can('devis') ? UI.kpi('Devis en cours', U.num(devis.length), U.eur(U.sum(devis, d => d.ht)) + ' à transformer', 'blue', `App.go('#/devis')`) : UI.kpi('Visites du mois', U.num(T(r => r.s.visites)), '', 'blue')}
      ${A.attente('reglements') ? UI.kpiOff('Échu non réglé') : ''}${A.can('reglements') ? UI.kpi('Échu non réglé', U.eur(echu), nbEchu + ' facture' + (nbEchu > 1 ? 's' : '') + ' en retard', echu > 0 ? 'red' : 'green', `App.go('#/reglements')`) : UI.kpi('Relances à faire', U.num(rel.length), 'aujourd\'hui ou en retard', rel.length ? 'red' : 'green', `App.go('#/relances')`)}
    </div>
    <div class="grid g21" style="margin-top:16px">
      <div class="card"><div class="card-h"><div><div class="eyebrow">Exercice ${y}</div><h3>Chiffre d'affaires mensuel</h3></div></div>
        ${U.chart(months.map(m => U.MOISC[+m.slice(5) - 1]), [
          {name:'CA ' + y, values:sN, color:U.COL.blue, type:'bar'},
          {name:'CA ' + yP, values:sP, color:U.COL.steel, type:'line'},
          {name:'Objectif', values:sO, color:U.COL.orange, type:'dash'}], {fmt:U.eur, h:250})}</div>
      <div class="card"><div class="card-h"><h3>${U.icon('alert')} À surveiller</h3>${A.can('relances') ? `<a href="#/relances" class="small">${rel.length} relance${rel.length > 1 ? 's' : ''} à faire →</a>` : ''}</div>
        ${alertes.length ? `<div class="timeline">${alertes.slice(0, 8).map(a => `<div class="tl ${a.k}" style="cursor:pointer" onclick="${a.on}"><div style="font-weight:600;font-size:13.5px">${e(a.t)}</div><div class="d">${e(a.s)}</div></div>`).join('')}</div>` : U.empty('Rien d\'urgent. Bonne journée !', 'check')}</div>
    </div>
    <div class="card flush"><div class="card-h"><div><div class="eyebrow">${U.monthLabel(mk)}</div><h3>Par commercial</h3></div></div>
      ${UI.table('db_coms', rows, [
        {key:'nom', label:'Commercial', fmt:r => `<b>${e(C.nomCom(r.c))}</b>`, get:r => C.nomCom(r.c)},
        {key:'ca', label:'CA du mois', num:true, fmt:r => `<b>${U.eur(r.s.ca)}</b>${r.s.officiel ? ' ' + UI.tag('officiel', 'yellow') : ''}`, get:r => r.s.ca},
        {key:'obj', label:'% objectif', num:true, fmt:r => r.o.ca ? `<div style="min-width:90px">${U.pct(r.s.ca / r.o.ca * 100)}${U.progress(r.s.ca / r.o.ca * 100, r.s.ca >= r.o.ca * av ? 'ok' : r.s.ca / r.o.ca > .8 * av ? 'warn' : 'bad')}</div>` : '<span class="mute">—</span>', get:r => r.o.ca ? r.s.ca / r.o.ca : 0},
        {key:'cum', label:'Cumul ' + y, num:true, fmt:r => U.eur(r.n.ca), get:r => r.n.ca},
        {key:'var', label:isCur ? 'vs N-1 à date' : 'vs N-1', num:true, fmt:r => U.delta(r.n.ca, r.p.ca), get:r => U.varPct(r.n.ca, r.p.ca)},
        {key:'tx', label:'Taux marge', num:true, marge:true, fmt:r => U.pct(r.n.tx), get:r => r.n.tx},
        {key:'vis', label:'Visites', num:true, get:r => r.s.visites},
        {key:'dev', label:'Devis', num:true, fmt:r => `${r.s.devis}${r.s.devis ? ` <span class="hint">${U.pct(r.s.txtransfo)}</span>` : ''}`, get:r => r.s.devis},
        {key:'nvx', label:'Nouveaux', num:true, get:r => r.s.nouveaux},
        {key:'prime', label:'Prime', num:true, show:A.can('primes'), fmt:r => r.pr ? `<b>${U.eur(r.pr.total)}</b>${r.pr.gateActif && !r.pr.gateOk ? '<div class="hint bad-t">palier non atteint</div>' : ''}` : '<span class="mute">—</span>', get:r => r.pr ? r.pr.total : 0}
      ], {all:true, sort:'ca', foot:{nom:'Total', ca:U.eur(ca), obj: obj ? U.pct(ca / obj * 100) : '', cum:U.eur(cum), var:U.delta(cum, cumP), vis:U.num(T(r => r.s.visites)), dev:U.num(T(r => r.s.devis)), nvx:U.num(T(r => r.s.nouveaux)), prime:A.can('primes') ? U.eur(T(r => r.pr ? r.pr.total : 0)) : ''}})}
    </div>
    <div class="grid g2">
      <div class="card"><div class="card-h"><div><div class="eyebrow">Cumul ${y}</div><h3>Meilleurs clients</h3></div><a href="#/clients" class="small">Tous les clients →</a></div>
        ${U.hbars(top.map(x => ({label:x.c.nom, sub:x.c.ville + ' · ' + C.nomCom(x.c.commercial), value:x.v, onclick:`App.go('#/client/${x.c.code}')`})), {fmt:U.eur})}</div>
      ${!C.D.familles.length && A.sansLignes() ? UI.cardOff('Répartition par famille', 'Part de chaque famille de produits dans le CA.') : ''}${C.D.familles.length ? `<div class="card"><div class="card-h"><div><div class="eyebrow">Cumul ${y}</div><h3>Répartition par famille</h3></div></div>${U.donut(famParts, 170)}</div>`
        : `<div class="card"><div class="card-h"><div><div class="eyebrow">Cumul ${y}</div><h3>Répartition par portefeuille</h3></div></div>${U.donut(coms.map((c, i) => ({label:C.nomCom(c), value:C.caCom(c, ytdM).ca, color:pal[i % pal.length]})), 170)}</div>`}
    </div>`;
  }
};

/* =================== CLIENTS =================== */
V.clients = {
  eyebrow:'Portefeuille', title:'Clients',
  render(){
    const q = U.norm(UI.get('cl_q', '')), com = UI.get('cl_com', ''), cat = UI.get('cl_cat', ''), et = UI.get('cl_etat', '');
    const coms = UI.comFilter('cl_com');
    const last12 = U.rangeM(U.addM(C.dernierMois(), -11), C.dernierMois());
    let rows = C.D.clients.filter(c => coms.includes(c.commercial)).map(c => {
      const ev = M.evolClient(c), etat = M.etatClient(c);
      return {c, ev, etat, ca12:ev.n.ca, tx:ev.n.tx, last:C.D.derniereFacture[c.code] || '', spark:last12.map(m => ((C.D.agg.cli[c.code] || {})[m] || {}).ca || 0)};
    });
    const cats = [...new Set(C.D.clients.map(c => c.categorie))].sort();
    const counts = U.groupBy(rows, r => r.etat.label);
    if(cat) rows = rows.filter(r => r.c.categorie === cat);
    if(et) rows = rows.filter(r => r.etat.label === et);
    if(q) rows = rows.filter(r => U.norm([r.c.nom, r.c.code, r.c.ville, r.c.cp, r.c.contact, r.c.categorie].join(' ')).includes(q));
    const showEnc = A.can('reglements') || A.can('factures');
    return `
    <div class="grid g5" style="margin-bottom:16px">
      ${['Actif','Nouveau','Dormant','Perdu','Sans achat'].map((k, i) => UI.kpi({Actif:'Actifs', Nouveau:'Nouveaux', Dormant:'Dormants', Perdu:'Perdus'}[k] || k, U.num((counts[k] || []).length), i === 2 ? `plus de ${S.d.settings.joursDormant} j sans commande` : i === 3 ? 'plus d\'un an sans commande' : i === 1 ? '1re facture il y a moins de 3 mois' : '', ['green','yellow','orange','red','steel'][i], `UI.set('cl_etat','${et === k ? '' : k}')`)).join('')}
    </div>
    <div class="filters">${UI.search('cl_q', 'Nom, ville, code, contact…')}${UI.selCom('cl_com')}
      <select class="inline" onchange="UI.set('cl_cat',this.value)"><option value="">Toutes les activités</option>${cats.map(x => `<option ${x === cat ? 'selected' : ''}>${e(x)}</option>`).join('')}</select>
      <select class="inline" onchange="UI.set('cl_etat',this.value)"><option value="">Tous les états</option>${['Actif','Nouveau','Dormant','Perdu','Sans achat'].map(x => `<option ${x === et ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
    <div class="card flush">${UI.table('clients', rows, [
      {key:'nom', label:'Client', w:'240px', fmt:r => `<b>${e(r.c.nom)}</b><div class="hint">${[r.c.codeCompta || (C.D.meta.sansLignes ? '' : r.c.code), [r.c.cp, r.c.ville].filter(Boolean).join(' ')].filter(Boolean).map(e).join(' · ')}</div>`, get:r => r.c.nom},
      {key:'cat', label:'Activité', get:r => r.c.categorie, show:cats.some(x => x !== 'Non renseignée')},
      {key:'com', label:'Commercial', get:r => C.nomCom(r.c.commercial), show:M.coms().length > 1},
      {key:'ca12', label:'CA 12 mois', num:true, fmt:r => `<b>${U.eur(r.ca12)}</b>`, get:r => r.ca12},
      {key:'spark', label:'Tendance', nosort:true, fmt:r => U.spark(r.spark, r.ev.var != null && r.ev.var < -15 ? U.COL.red : U.COL.blue), csv:() => ''},
      {key:'var', label:'Évolution', num:true, fmt:r => U.delta(r.ev.n.ca, r.ev.p.ca), get:r => r.ev.var},
      {key:'tx', label:'Marge', num:true, marge:true, fmt:r => U.pct(r.tx), get:r => r.tx},
      {key:'last', label:'Dernière facture', fmt:r => r.last ? U.fdate(r.last) : '—', get:r => r.last},
      {key:'enc', label:'Encours', num:true, show:showEnc, fmt:r => { const x = C.encours(r.c.code); return x.total ? `${U.eur(x.total)}${x.echu ? `<div class="hint bad-t">${U.eur(x.echu)} échus</div>` : ''}` : '—'; }, get:r => C.encours(r.c.code).total},
      {key:'etat', label:'État', fmt:r => UI.tag(r.etat.label, r.etat.k), get:r => r.etat.label}
    ], {sort:'ca12', onclick:r => `App.go('#/client/${r.c.code}')`, csv:'Clients'})}</div>`;
  }
};

/* =================== VISITES =================== */
V.visites = {
  eyebrow:'Terrain', title:'Visites',
  render(){
    const per = UI.periode('vi_per'), coms = UI.comFilter('vi_com'), ty = UI.get('vi_type', ''), re = UI.get('vi_res', ''), q = U.norm(UI.get('vi_q', '')), vue = UI.get('vi_vue', 'tout');
    let rows = M.visites().filter(v => v.date >= per.from && v.date <= per.to && coms.includes(v.commercial));
    const all = rows;
    if(vue === 'prospection') rows = rows.filter(v => v.type === 'Prospection');
    if(vue === 'clients') rows = rows.filter(v => v.type !== 'Prospection');
    if(ty) rows = rows.filter(v => v.type === ty);
    if(re) rows = rows.filter(v => v.resultat === re);
    if(q) rows = rows.filter(v => U.norm((v.client ? C.nomClient(v.client) : v.clientNom || '') + ' ' + (v.compteRendu || '')).includes(q));
    const n = all.length, cmd = all.filter(S.estCommande).length, dev = all.filter(v => v.resultat === 'Devis établi').length, rdv = all.filter(M.rdvQualifie).length;
    const prosp = all.filter(v => v.type === 'Prospection'), ouv = prosp.filter(v => v.resultat === 'Ouverture de compte remplie').length;
    const parType = S.TYPES_VISITE.map(t => ({t, n:all.filter(v => v.type === t).length})).filter(x => x.n);
    return `
    <div class="filters"><div class="seg">${[['tout','Toutes'],['prospection','Prospection'],['clients','Visites clients']].map(([k, l]) => `<button class="${vue === k ? 'on' : ''}" onclick="UI.set('vi_vue','${k}')">${l}</button>`).join('')}</div>${UI.search('vi_q', 'Client, compte rendu…')}${UI.selCom('vi_com')}
      <select class="inline" onchange="UI.set('vi_type',this.value)"><option value="">Tous les types</option>${S.TYPES_VISITE.map(x => `<option ${x === ty ? 'selected' : ''}>${x}</option>`).join('')}</select>
      <select class="inline" onchange="UI.set('vi_res',this.value)"><option value="">Tous les résultats</option>${S.RESULTATS.map(x => `<option ${x.v === re ? 'selected' : ''}>${x.v}</option>`).join('')}</select>
      ${UI.selPeriode('vi_per')}<span class="spacer"></span>${A.canEdit('visites') ? `<button class="btn orange" onclick="ACT.visite()">${U.icon('plus')} Nouvelle visite</button>` : ''}</div>
    <div class="grid g5" style="margin-bottom:16px">
      ${UI.kpi('Visites', U.num(n), U.num1(n / Math.max(1, U.rangeM(U.mk(per.from), U.mk(per.to)).length)) + ' par mois')}
      ${UI.kpi('RDV qualifiés', U.num(rdv), U.pct(n ? rdv / n * 100 : 0) + ' des visites', 'orange')}
      ${UI.kpi('Ventes / commandes', U.num(cmd), U.pct(n ? cmd / n * 100 : 0) + ' · ' + dev + ' devis établis', 'green')}
      ${UI.kpi('Prospection', U.num(prosp.length), ouv + ' ouverture' + (ouv > 1 ? 's' : '') + ' de compte · potentiel ' + U.keur(U.sum(prosp, v => +(v.prospection || {}).potentiel || 0)), 'blue')}
      ${UI.kpi('Clients vus', U.num(new Set(all.map(v => v.client || v.clientNom)).size), 'clients différents', 'kraft')}
    </div>
    <div class="grid g21">
      <div class="card flush">${UI.table('visites', rows, [
        {key:'date', label:'Date', fmt:v => U.fdate(v.date), get:v => v.date},
        {key:'client', label:'Client', w:'170px', fmt:v => (v.client ? UI.cli(v.client) : `${e(v.clientNom || '—')} <span class="tag orange">prospect</span>`) + (v.ville ? `<div class="hint">${e(v.ville)}</div>` : ''), get:v => v.client ? C.nomClient(v.client) : v.clientNom},
        {key:'com', label:'Commercial', get:v => C.nomCom(v.commercial), show:M.coms().length > 1},
        {key:'type', label:'Type', get:v => v.type},
        {key:'res', label:'Résultat', fmt:v => UI.tag(v.resultat, S.tagResultat(v.resultat)) + (v.montantCommande ? `<div class="hint">cde ${U.eur(v.montantCommande)}</div>` : v.montantDevis ? `<div class="hint">devis ${U.eur(v.montantDevis)}</div>` : ''), get:v => v.resultat},
        {key:'cr', label:'Compte rendu', fmt:v => (v.prospection ? `<div class="small"><b>Potentiel ${U.eur(+v.prospection.potentiel || 0)}</b> · ${e(v.prospection.achats || '')} · fourn. ${e(v.prospection.fournisseur || '—')}</div>` : '') + `<span class="small">${e((v.compteRendu || (v.prospection || {}).planAction || '').slice(0, 110))}${(v.compteRendu || '').length > 110 ? '…' : ''}</span>`, get:v => v.compteRendu || ''},
        {key:'act', label:'', nosort:true, show:A.canEdit('visites'), fmt:v => `<button class="btn ghost icon sm" title="Modifier" onclick="event.stopPropagation();ACT.visite('${v.id}')">${U.icon('edit')}</button>`, csv:() => ''}
      ], {sort:'date', csv:'Visites', onclick:v => `ACT.voirVisite('${v.id}')`, empty:'Aucune visite sur cette période.'})}</div>
      <div class="card"><h3 style="margin-bottom:10px">Par type de visite</h3>${U.hbars(parType.map(x => ({label:x.t, value:x.n, color:U.COL.kraft})))}
        <h3 style="margin:18px 0 10px">Par résultat</h3>${U.donut(S.RESULTATS.map((r, i) => ({label:r.v, value:all.filter(v => v.resultat === r.v).length, color:[U.COL.green, U.COL.blue, U.COL.orange, U.COL.red, U.COL.steel][i]})), 140)}</div>
    </div>`;
  }
};
ACT.voirVisite = id => {
  const v = S.d.visites.find(x => x.id === id); if(!v) return;
  U.modal(`<div class="eyebrow">${e(v.type)} · ${U.fdateL(v.date)}</div><h3>${v.client ? UI.cli(v.client) : e(v.clientNom)}</h3>
    <dl class="dl-grid"><dt>Commercial</dt><dd>${e(C.nomCom(v.commercial))}</dd><dt>Résultat</dt><dd>${UI.tag(v.resultat, S.tagResultat(v.resultat))}</dd>
    ${v.montantDevis ? `<dt>Montant devis</dt><dd>${U.eur(v.montantDevis)}</dd>` : ''}${v.montantCommande ? `<dt>Montant commande</dt><dd>${U.eur(v.montantCommande)}</dd>` : ''}
    ${v.devis ? `<dt>Devis CODIAL</dt><dd>${UI.docLink(v.devis)}</dd>` : ''}${v.commande ? `<dt>Commande CODIAL</dt><dd>${UI.docLink(v.commande)}</dd>` : ''}
    ${v.prospection ? `<dt>Potentiel</dt><dd>${U.eur(+v.prospection.potentiel || 0)}</dd><dt>Achats</dt><dd>${e(v.prospection.achats || '—')}</dd><dt>Fournisseur habituel</dt><dd>${e(v.prospection.fournisseur || '—')}</dd><dt>Plan d'action</dt><dd>${e(v.prospection.planAction || '—')}</dd>` : ''}
    ${v.source ? `<dt>Source</dt><dd>${e(v.source)}</dd>` : ''}
    ${v.contact && v.contact.nom ? `<dt>Contact</dt><dd>${e([v.contact.prenom, v.contact.nom].join(' '))} ${e(v.contact.tel || '')}</dd>` : ''}</dl>
    <div class="note" style="margin-top:14px;white-space:pre-wrap">${e(v.compteRendu || 'Pas de compte rendu.')}</div>
    ${A.canEdit('visites') ? `<div class="row end" style="margin-top:14px"><button class="btn ghost" onclick="ACT.visite('${v.id}')">${U.icon('edit')} Modifier</button></div>` : ''}`, {nofocus:true});
};
ACT.visite = (id, clientCode) => {
  const v = id ? S.d.visites.find(x => x.id === id) : {date:U.todayIso(), commercial:A.monCommercial() || (M.terrain()[0] || {}).code, client:clientCode || '', type:'Suivi', resultat:'Suivi simple', compteRendu:''};
  const pr = v.prospection || {};
  U.modal(`<h3>${id ? 'Modifier la visite' : 'Nouvelle visite'}</h3>
    <div class="grid g2"><label class="f"><span>Date</span><input type="date" id="vDate" value="${v.date}"></label>
      <label class="f"><span>Commercial</span><select id="vCom" ${A.monCommercial() && !A.isAdmin() ? 'disabled' : ''}>${UI.comOptions(v.commercial)}</select></label></div>
    <label class="f"><span>Client</span><input id="vCliQ" type="search" placeholder="Rechercher un client…" autocomplete="off" oninput="ACT.filtreCli(this.value)" style="margin-bottom:6px"><select id="vCli" onchange="document.getElementById('vProspBox').style.display=this.value==='__prospect'?'grid':'none'">${UI.clientOptions(v.client)}<option value="__prospect" ${!v.client && id ? 'selected' : ''}>➕ Prospect (pas encore client)</option></select></label>
    <div class="grid g2" id="vProspBox" style="display:${!v.client && id ? 'grid' : 'none'}"><label class="f"><span>Nom du prospect</span><input id="vPNom" value="${e(v.clientNom || '')}"></label><label class="f"><span>Ville</span><input id="vPVille" value="${e(v.ville || '')}"></label></div>
    <div class="grid g2"><label class="f"><span>Type</span><select id="vType" onchange="document.getElementById('vProsp').style.display=this.value==='Prospection'?'block':'none'">${S.TYPES_VISITE.map(t => `<option ${t === v.type ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="f"><span>Résultat</span><select id="vRes">${S.RESULTATS.map(r => `<option ${r.v === v.resultat ? 'selected' : ''}>${r.v}</option>`).join('')}</select></label></div>
    <div class="grid g2"><label class="f"><span>Montant devis HT (info)</span><input type="number" id="vMd" value="${v.montantDevis || ''}" min="0" step="1"></label>
      <label class="f"><span>Montant commande HT (info)</span><input type="number" id="vMc" value="${v.montantCommande || ''}" min="0" step="1"></label></div>
    <p class="hint" style="margin:-6px 0 10px">Ces montants sont indicatifs : le CA et les primes viennent toujours des factures CODIAL.</p>
    <div id="vProsp" style="display:${v.type === 'Prospection' ? 'block' : 'none'}" class="note blue"><b>RDV de prospection</b> — champs obligatoires pour valider la visite
      <div class="grid g2" style="margin-top:8px"><label class="f"><span>Potentiel annuel (€)</span><input type="number" id="vPPot" value="${pr.potentiel || ''}" min="0"></label><label class="f"><span>Ce qu'il achète</span><input id="vPAch" value="${e(pr.achats || '')}"></label>
      <label class="f"><span>Fournisseur habituel</span><input id="vPFour" value="${e(pr.fournisseur || '')}"></label><label class="f"><span>Plan d'action</span><input id="vPPlan" value="${e(pr.planAction || '')}"></label></div></div>
    <label class="f"><span>Compte rendu</span><textarea id="vCr">${e(v.compteRendu || '')}</textarea></label>
    ${id ? '' : `<label class="row" style="gap:8px;margin-bottom:8px"><input type="checkbox" id="vRel" onchange="document.getElementById('vRelBox').style.display=this.checked?'grid':'none'"> Programmer une relance</label>
    <div class="grid g2" id="vRelBox" style="display:none"><label class="f"><span>Date de relance</span><input type="date" id="vRelD" value="${U.addD(U.todayIso(), 14)}"></label><label class="f"><span>Objet</span><input id="vRelO" placeholder="Rappeler pour…"></label></div>`}
    <div class="row between" style="margin-top:6px">${id ? `<button class="btn ghost" onclick="ACT.delVisite('${id}')">${U.icon('trash')} Supprimer</button>` : '<span></span>'}
      <span class="row"><button class="btn ghost" onclick="U.closeModal()">Annuler</button><button class="btn" onclick="ACT.saveVisite('${id || ''}')">${U.icon('check')} Enregistrer</button></span></div>`, {wide:true, nofocus:window.innerWidth < 700});
};
ACT.filtreCli = q => {
  const s = document.getElementById('vCli'), n = U.norm(q || ''); let first = null;
  [...s.options].forEach(o => { const ok = !o.value || o.value === '__prospect' || !n || U.norm(o.text).includes(n); o.hidden = !ok; if(ok && o.value && o.value !== '__prospect' && !first) first = o; });
  if(n && first && (s.selectedIndex < 0 || s.options[s.selectedIndex].hidden || !s.value)) s.value = first.value;
};
ACT.saveVisite = async id => {
  const g = x => document.getElementById(x);
  let client = g('vCli').value; if(!client) return U.toast('Choisissez un client ou un prospect.', 'bad');
  const prospect = client === '__prospect'; if(prospect){ if(!g('vPNom').value.trim()) return U.toast('Nom du prospect obligatoire.', 'bad'); client = null; }
  let prospection = null;
  if(g('vType').value === 'Prospection'){
    prospection = {potentiel:+g('vPPot').value || 0, achats:g('vPAch').value.trim(), fournisseur:g('vPFour').value.trim(), planAction:g('vPPlan').value.trim()};
    if(!prospection.potentiel || !prospection.achats || !prospection.fournisseur || !prospection.planAction) return U.toast('Prospection : potentiel, achats, fournisseur habituel et plan d\'action sont obligatoires.', 'bad');
  }
  const com = g('vCom').value;
  if(!A.inScope(com)) return U.toast('Commercial hors de votre périmètre.', 'bad');
  const old = id ? S.d.visites.find(x => x.id === id) : {};
  const v = Object.assign({}, old, {id: id || undefined, date:g('vDate').value, commercial:com, client, clientNom:prospect ? g('vPNom').value.trim() : (old.clientNom || null), ville:prospect ? g('vPVille').value.trim() : (old.ville || ''), prospection, type:g('vType').value, resultat:g('vRes').value,
    compteRendu:g('vCr').value.trim(), montantDevis:+g('vMd').value || 0, montantCommande:+g('vMc').value || 0, auteur:A.current.nom, majLe:new Date().toISOString()});
  await S.put('visites', v);
  if(!id && g('vRel') && g('vRel').checked) await S.put('relances', {client, clientNom:v.clientNom, commercial:com, date:g('vRelD').value, objet:g('vRelO').value || 'Relance suite visite', faite:false, visite:v.id, auteur:A.current.nom});
  U.closeModal(); U.toast('Visite enregistrée.', 'ok'); App.refreshNav(); App.render();
};
ACT.delVisite = id => U.confirm('Supprimer définitivement cette visite ?', async () => { await S.del('visites', id); U.toast('Visite supprimée.'); App.render(); }, 'Supprimer');

/* =================== RELANCES & DORMANTS =================== */
V.relances = {
  eyebrow:'Suivi', title:'Relances & dormants',
  render(){
    const coms = UI.comFilter('re_com'), today = U.todayIso();
    const rel = M.relances().filter(r => coms.includes(r.commercial));
    const aFaire = rel.filter(r => !r.faite).sort((a, b) => a.date.localeCompare(b.date));
    const retard = aFaire.filter(r => r.date < today), jour = aFaire.filter(r => r.date === today), venir = aFaire.filter(r => r.date > today);
    const devis = A.can('devis') ? M.devisARelancer().filter(x => coms.includes(x.d.commercial)) : [];
    const dorm = M.dormants().filter(x => coms.includes(x.c.commercial));
    const baisse = C.D.clients.filter(c => coms.includes(c.commercial)).map(c => ({c, ev:M.evolClient(c)})).filter(x => x.ev.p.ca > 3000 && x.ev.var != null && x.ev.var <= -(+S.d.settings.seuilBaisse || 15) && M.etatClient(x.c).label === 'Actif').sort((a, b) => a.ev.ecart - b.ev.ecart);
    const relRow = r => `<tr><td>${U.fdate(r.date)}${r.date < today ? ` <span class="tag red">${U.daysBetween(r.date, today)} j</span>` : ''}</td><td>${r.client ? UI.cli(r.client) : e(r.clientNom || '—')}</td>${M.coms().length > 1 ? `<td>${e(C.nomCom(r.commercial))}</td>` : ''}<td>${e(r.objet || '')}</td>
      <td class="num">${A.canEdit('relances') ? `<button class="btn sm" onclick="ACT.relanceFaite('${r.id}')">${U.icon('check')} Fait</button> <button class="btn ghost icon sm" onclick="ACT.relance('${r.id}')">${U.icon('edit')}</button>` : ''}</td></tr>`;
    const relTable = list => list.length ? `<div class="tbl-wrap"><table class="t"><thead><tr><th>Échéance</th><th>Client</th>${M.coms().length > 1 ? '<th>Commercial</th>' : ''}<th>Objet</th><th></th></tr></thead><tbody>${list.map(relRow).join('')}</tbody></table></div>` : '';
    return `
    <div class="filters">${UI.selCom('re_com')}<span class="spacer"></span>${A.canEdit('relances') ? `<button class="btn orange" onclick="ACT.relance()">${U.icon('plus')} Nouvelle relance</button>` : ''}</div>
    <div class="grid g4" style="margin-bottom:16px">
      ${UI.kpi('En retard', U.num(retard.length), 'relances dépassées', retard.length ? 'red' : 'green')}
      ${UI.kpi('Aujourd\'hui', U.num(jour.length), '', 'orange')}
      ${A.attente('devis') ? UI.kpiOff('Devis à relancer') : ''}${A.can('devis') ? UI.kpi('Devis à relancer', U.num(devis.length), U.eur(U.sum(devis, x => x.d.ht)) + ' en jeu', 'blue') : UI.kpi('À venir', U.num(venir.length), '', 'blue')}
      ${UI.kpi('Clients dormants', U.num(dorm.length), U.eur(U.sum(dorm, x => x.ca12)) + ' de CA annuel en sommeil', 'kraft')}
    </div>
    <div class="card flush"><div class="card-h"><h3>${U.icon('bell')} Relances programmées</h3><span class="hint">${venir.length} à venir</span></div>
      ${retard.length + jour.length ? relTable(retard.concat(jour)) : `<div style="padding:0 18px 14px">${U.empty('Aucune relance en retard ni pour aujourd\'hui.', 'check')}</div>`}
      ${venir.length ? `<details style="padding:8px 18px 14px"><summary class="lnk">Voir les ${venir.length} relances à venir</summary><div style="margin-top:10px">${relTable(venir)}</div></details>` : ''}</div>
    ${A.attente('devis') ? UI.cardOff('Devis en attente de réponse', 'Les devis CODIAL sans réponse, triés par ancienneté, avec relance en un clic.') : ''}${A.can('devis') ? `<div class="card flush"><div class="card-h"><div><div class="eyebrow">CODIAL</div><h3>${U.icon('file')} Devis en attente de réponse</h3></div><span class="hint">Triés par montant</span></div>
      ${UI.table('re_devis', devis, [
        {key:'num', label:'Devis', fmt:x => UI.docLink(x.d.num), get:x => x.d.num},
        {key:'date', label:'Émis le', fmt:x => U.fdate(x.d.date), get:x => x.d.date},
        {key:'age', label:'Âge', num:true, fmt:x => `<span class="${x.age > 21 ? 'bad-t' : x.age > 10 ? 'warn-t' : ''}">${x.age} j</span>`, get:x => x.age},
        {key:'client', label:'Client', fmt:x => UI.cli(x.d.client) + `<div class="hint">${e(x.d.ref || '')}</div>`, get:x => C.nomClient(x.d.client)},
        {key:'com', label:'Commercial', get:x => C.nomCom(x.d.commercial), show:M.coms().length > 1},
        {key:'ht', label:'Montant HT', num:true, fmt:x => `<b>${U.eur(x.d.ht)}</b>`, get:x => x.d.ht},
        {key:'val', label:'Validité', fmt:x => x.valide ? U.fdate(x.d.validite) : UI.tag('expire', 'red'), get:x => x.d.validite},
        {key:'act', label:'', nosort:true, show:A.canEdit('relances'), fmt:x => `<button class="btn ghost sm" onclick="event.stopPropagation();ACT.relance(null,'${x.d.client}','Relancer le devis ${x.d.num} (${U.eur(x.d.ht)})')">${U.icon('bell')} Programmer</button>`, csv:() => ''}
      ], {sort:'ht', per:15, onclick:x => `UI.openDoc('${x.d.num}')`, empty:'Aucun devis en attente.'})}</div>` : ''}
    <div class="grid g2">
      <div class="card flush"><div class="card-h"><div><div class="eyebrow">Plus de ${S.d.settings.joursDormant} jours sans facture</div><h3>${U.icon('clock')} Clients dormants</h3></div></div>
        ${UI.table('re_dorm', dorm, [
          {key:'nom', label:'Client', fmt:x => UI.cli(x.c.code) + `<div class="hint">${e(x.c.ville)}${M.coms().length > 1 ? ' · ' + e(C.nomCom(x.c.commercial)) : ''}</div>`, get:x => x.c.nom},
          {key:'jours', label:'Sans commande', num:true, fmt:x => `${x.jours} j`, get:x => x.jours},
          {key:'ca12', label:'CA 12 mois avant', num:true, fmt:x => U.eur(x.ca12), get:x => x.ca12},
          {key:'vis', label:'Dernière visite', fmt:x => x.lastVisite ? U.fdate(x.lastVisite) : '<span class="bad-t">aucune</span>', get:x => x.lastVisite || ''},
          {key:'act', label:'', nosort:true, show:A.canEdit('relances'), fmt:x => `<button class="btn ghost icon sm" title="Programmer une relance" onclick="event.stopPropagation();ACT.relance(null,'${x.c.code}','Reprendre contact (client dormant)')">${U.icon('bell')}</button>`, csv:() => ''}
        ], {sort:'ca12', per:12, onclick:x => `App.go('#/client/${x.c.code}')`, empty:'Aucun client dormant.'})}</div>
      <div class="card flush"><div class="card-h"><div><div class="eyebrow">12 mois glissants vs 12 mois précédents</div><h3>${U.icon('trendDown')} Clients actifs en forte baisse</h3></div></div>
        ${UI.table('re_baisse', baisse, [
          {key:'nom', label:'Client', fmt:x => UI.cli(x.c.code), get:x => x.c.nom},
          {key:'p', label:'Avant', num:true, fmt:x => U.eur(x.ev.p.ca), get:x => x.ev.p.ca},
          {key:'n', label:'Maintenant', num:true, fmt:x => U.eur(x.ev.n.ca), get:x => x.ev.n.ca},
          {key:'var', label:'Écart', num:true, fmt:x => `<b class="bad-t">${U.eur(x.ev.ecart)}</b><div class="hint">${U.pct(x.ev.var)}</div>`, get:x => x.ev.ecart}
        ], {sort:'var', dir:1, per:12, onclick:x => `App.go('#/client/${x.c.code}')`, empty:'Aucun client en forte baisse.'})}</div>
    </div>`;
  }
};
ACT.relance = (id, client, objet) => {
  const r = id ? S.d.relances.find(x => x.id === id) : {date:U.addD(U.todayIso(), 7), client:client || '', objet:objet || '', commercial: client && C.D.cli[client] ? C.D.cli[client].commercial : (A.monCommercial() || (M.terrain()[0] || {}).code)};
  U.modal(`<h3>${id ? 'Modifier la relance' : 'Nouvelle relance'}</h3>
    <label class="f"><span>Client</span><select id="rCli">${UI.clientOptions(r.client)}</select></label>
    <div class="grid g2"><label class="f"><span>Date</span><input type="date" id="rDate" value="${r.date}"></label>
    <label class="f"><span>Commercial</span><select id="rCom">${UI.comOptions(r.commercial)}</select></label></div>
    <label class="f"><span>Objet</span><input id="rObj" value="${e(r.objet || '')}" placeholder="Rappeler pour…"></label>
    <div class="row between">${id ? `<button class="btn ghost" onclick="ACT.delRelance('${id}')">${U.icon('trash')} Supprimer</button>` : '<span></span>'}
    <span class="row"><button class="btn ghost" onclick="U.closeModal()">Annuler</button><button class="btn" onclick="ACT.saveRelance('${id || ''}')">${U.icon('check')} Enregistrer</button></span></div>`);
};
ACT.saveRelance = async id => {
  const g = x => document.getElementById(x).value;
  if(!g('rCli')) return U.toast('Choisissez un client.', 'bad');
  if(!A.inScope(g('rCom'))) return U.toast('Commercial hors de votre périmètre.', 'bad');
  const old = id ? S.d.relances.find(x => x.id === id) : {faite:false};
  await S.put('relances', Object.assign({}, old, {id:id || undefined, client:g('rCli'), date:g('rDate'), commercial:g('rCom'), objet:g('rObj'), auteur:old.auteur || A.current.nom}));
  U.closeModal(); U.toast('Relance enregistrée.', 'ok'); App.refreshNav(); App.render();
};
ACT.relanceFaite = async id => { const r = S.d.relances.find(x => x.id === id); await S.put('relances', Object.assign({}, r, {faite:true, faiteLe:U.todayIso(), faitePar:A.current.nom})); U.toast('Relance clôturée.', 'ok'); App.refreshNav(); App.render(); };
ACT.delRelance = id => U.confirm('Supprimer cette relance ?', async () => { await S.del('relances', id); App.refreshNav(); App.render(); }, 'Supprimer');

/* =================== OBJECTIFS =================== */
V.objectifs = {
  eyebrow:'Saisie manuelle', title:'Objectifs',
  render(){
    const y = UI.get('ob_year', U.curYear()), coms = M.coms(), ed = A.canEdit('objectifs'), cur = U.curMk();
    const months = U.monthsOfYear(y);
    const com = UI.get('ob_com', '') && coms.some(c => c.code === UI.get('ob_com')) ? UI.get('ob_com') : (coms[0] || {}).code;
    const inp = (val, on, ph='') => ed ? `<input type="number" class="num" style="min-width:90px" value="${val === '' || val == null ? '' : Math.round(val)}" placeholder="${ph}" onchange="${on}">` : (val ? U.eur(val) : `<span class="mute">${ph || '—'}</span>`);
    const anRows = coms.map(c => { const o = M.objAn(c.code, y), r = C.caCom(c.code, months), rp = C.caCom(c.code, U.monthsOfYear(String(+y - 1))); return {c, o, r, rp}; });
    const mens = S.d.objectifs.mensuel[com] || {};
    /* Objectifs clients (facultatifs) */
    const oc = S.d.objectifs.clients || {};
    const cls = C.D.clients.filter(c => c.commercial === com).map(c => ({c, prev:C.caCli(c.code, U.monthsOfYear(String(+y - 1))).ca, real:C.caCli(c.code, months).ca, obj:((oc[c.code] || {})[y] || {}).ca})).filter(x => x.prev > 0 || x.real > 0 || x.obj).sort((a, b) => b.prev - a.prev);
    return `
    <div class="filters">${UI.selYear('ob_year')}<span class="spacer"></span>${ed ? '<span class="hint">Les modifications sont enregistrées automatiquement.</span>' : UI.lock()}</div>
    <div class="card flush"><div class="card-h"><div><div class="eyebrow">Exercice ${y}</div><h3>Objectifs annuels par commercial</h3></div></div>
      <div class="tbl-wrap"><table class="t"><thead><tr><th>Commercial</th><th class="num">CA ${+y - 1} réalisé</th><th class="num">Objectif CA ${y}</th><th class="num">Progression demandée</th>${A.marges() ? '<th class="num">Objectif marge</th>' : ''}<th class="num">Réalisé ${y}</th><th style="width:180px">Avancement</th></tr></thead><tbody>
      ${anRows.map(x => `<tr><td><b>${e(x.c.nom)}</b></td><td class="num">${U.eur(x.rp.ca)}</td><td class="num">${inp(x.o.ca, `ACT.setObjAn('${x.c.code}','${y}','ca',this.value)`)}</td>
        <td class="num">${x.o.ca && x.rp.ca ? U.delta(x.o.ca, x.rp.ca) : '—'}</td>${A.marges() ? `<td class="num">${inp(x.o.marge, `ACT.setObjAn('${x.c.code}','${y}','marge',this.value)`)}</td>` : ''}
        <td class="num"><b>${U.eur(x.r.ca)}</b></td><td>${x.o.ca ? `${U.progress(x.r.ca / x.o.ca * 100, x.r.ca >= x.o.ca ? 'ok' : '')}<div class="hint">${U.pct(x.r.ca / x.o.ca * 100)}</div>` : '—'}</td></tr>`).join('')}
      </tbody></table></div></div>
    <div class="card flush"><div class="card-h"><div><div class="eyebrow">Répartition mensuelle · vide = 1/12 de l'objectif annuel</div><h3>Objectifs mensuels</h3></div>
      <select class="inline" onchange="UI.set('ob_com',this.value)">${coms.map(c => `<option value="${c.code}" ${c.code === com ? 'selected' : ''}>${e(c.nom)}</option>`).join('')}</select></div>
      <div class="tbl-wrap"><table class="t"><thead><tr><th>Mois</th><th class="num">Objectif CA</th><th class="num">Réalisé</th><th class="num">%</th><th class="num">N-1</th>${A.marges() ? '<th class="num">Objectif marge</th><th class="num">Marge réalisée</th>' : ''}</tr></thead><tbody>
      ${months.map(m => { const o = M.objMois(com, m), s = m <= cur ? M.stats(com, m) : null, p = M.stats(com, U.addM(m, -12)); const mm = mens[m] || {};
        return `<tr><td><b>${U.monthLabel(m)}</b></td><td class="num">${inp(mm.ca, `ACT.setObjMois('${com}','${m}','ca',this.value)`, U.num(o.ca))}</td>
        <td class="num">${s ? `<b>${U.eur(s.ca)}</b>` : '—'}</td><td class="num">${s && o.ca ? `<span class="${s.ca >= o.ca ? 'ok-t' : 'bad-t'}">${U.pct(s.ca / o.ca * 100)}</span>` : '—'}</td><td class="num mute">${U.eur(p.ca)}</td>
        ${A.marges() ? `<td class="num">${inp(mm.marge, `ACT.setObjMois('${com}','${m}','marge',this.value)`, U.num(o.marge))}</td><td class="num">${s ? U.eur(s.marge) : '—'}</td>` : ''}</tr>`; }).join('')}
      </tbody></table></div></div>
    <div class="card flush"><div class="card-h"><div><div class="eyebrow">Facultatif</div><h3>Objectifs par client — ${e(C.nomCom(com))}</h3></div><span class="hint">Pour suivre vos comptes clés</span></div>
      ${UI.table('ob_cli', cls, [
        {key:'nom', label:'Client', fmt:x => UI.cli(x.c.code), get:x => x.c.nom},
        {key:'prev', label:'CA ' + (+y - 1), num:true, fmt:x => U.eur(x.prev), get:x => x.prev},
        {key:'obj', label:'Objectif ' + y, num:true, fmt:x => inp(x.obj, `ACT.setObjCli('${x.c.code}','${y}',this.value)`), get:x => x.obj || 0, csv:x => x.obj || ''},
        {key:'real', label:'Réalisé ' + y, num:true, fmt:x => `<b>${U.eur(x.real)}</b>`, get:x => x.real},
        {key:'av', label:'Avancement', fmt:x => x.obj ? `<div style="min-width:120px">${U.progress(x.real / x.obj * 100, x.real >= x.obj ? 'ok' : '')}<span class="hint">${U.pct(x.real / x.obj * 100)}</span></div>` : '<span class="mute">—</span>', get:x => x.obj ? x.real / x.obj : -1}
      ], {sort:'prev', per:25, csv:'Objectifs_clients'})}</div>`;
  }
};
const numOrNull = v => v === '' || v == null ? null : +v;
ACT.setObjAn = async (com, y, k, v) => { const o = S.d.objectifs.annuel; o[com] = o[com] || {}; o[com][y] = o[com][y] || {ca:0, marge:0}; o[com][y][k] = +v || 0; await S.save('objectifs'); U.toast('Objectif enregistré.', 'ok'); App.render(); };
ACT.setObjMois = async (com, m, k, v) => { const o = S.d.objectifs.mensuel; o[com] = o[com] || {}; o[com][m] = o[com][m] || {}; o[com][m][k] = numOrNull(v); if(o[com][m].ca == null && o[com][m].marge == null) delete o[com][m]; await S.save('objectifs'); App.render(); };
ACT.setObjCli = async (code, y, v) => { const o = S.d.objectifs.clients = S.d.objectifs.clients || {}; o[code] = o[code] || {}; if(v === '') delete o[code][y]; else o[code][y] = {ca:+v}; await S.save('objectifs'); App.render(); };

/* =================== ANALYSE =================== */
V.analyse = {
  eyebrow:'Comprendre', title:'Analyse',
  render(){
    const coms = UI.comFilter('an_com'), seuil = +UI.get('an_seuil', 15), cur = C.dernierMois();
    const N = U.rangeM(U.addM(cur, -11), cur), P = U.rangeM(U.addM(cur, -23), U.addM(cur, -12));
    const cls = C.D.clients.filter(c => coms.includes(c.commercial)).map(c => { const n = C.caCli(c.code, N), p = C.caCli(c.code, P); return {c, n, p, ecart:n.ca - p.ca, v:U.varPct(n.ca, p.ca), dtx: p.ca && n.ca ? n.tx - p.tx : null}; }).filter(x => x.n.ca || x.p.ca);
    const prog = cls.filter(x => x.p.ca > 0 && x.v != null && x.v >= seuil).sort((a, b) => b.ecart - a.ecart);
    const perte = cls.filter(x => x.p.ca > 0 && x.v != null && x.v <= -seuil && x.n.ca > 0).sort((a, b) => a.ecart - b.ecart);
    const perdus = cls.filter(x => x.p.ca > 0 && x.n.ca <= 0).sort((a, b) => b.p.ca - a.p.ca);
    const gagnes = cls.filter(x => x.p.ca <= 0 && x.n.ca > 0).sort((a, b) => b.n.ca - a.n.ca);
    const totN = U.sum(cls, x => x.n.ca), totP = U.sum(cls, x => x.p.ca);
    /* Effet volume par catégorie de clients */
    const bridge = [['Clients en progression', U.sum(prog, x => x.ecart)], ['Nouveaux clients', U.sum(gagnes, x => x.n.ca)], ['Clients en baisse', U.sum(perte, x => x.ecart)], ['Clients perdus', -U.sum(perdus, x => x.p.ca)]];
    const autres = totN - totP - U.sum(bridge, b => b[1]);
    /* Familles */
    const fams = C.D.familles.map(f => { const n = U.sum(coms, c => C.sumAgg(C.D.agg.comFam[c + '|' + f.code], N).ca), p = U.sum(coms, c => C.sumAgg(C.D.agg.comFam[c + '|' + f.code], P).ca), mn = U.sum(coms, c => C.sumAgg(C.D.agg.comFam[c + '|' + f.code], N).marge); return {f, n, p, ecart:n - p, v:U.varPct(n, p), tx: n ? mn / n * 100 : 0}; }).sort((a, b) => b.ecart - a.ecart);
    /* Ce qui marche : effet des visites */
    const vs = M.visites().filter(v => coms.includes(v.commercial) && v.date >= N[0] + '-01');
    const visites6 = new Set(vs.filter(v => v.date >= U.addM(cur, -5) + '-01').map(v => v.client));
    const actifs = cls.filter(x => x.p.ca > 0);
    const grpV = actifs.filter(x => visites6.has(x.c.code)), grpNV = actifs.filter(x => !visites6.has(x.c.code));
    const evo = g => U.varPct(U.sum(g, x => x.n.ca), U.sum(g, x => x.p.ca));
    const parType = S.TYPES_VISITE.map(t => { const l = vs.filter(v => v.type === t); return {t, n:l.length, ok:l.filter(v => S.estCommande(v) || v.resultat === 'Devis établi' || v.resultat === 'Ouverture de compte remplie').length}; }).filter(x => x.n >= 3).sort((a, b) => b.ok / b.n - a.ok / a.n);
    const devis = C.D.byType.DE.filter(d => coms.includes(d.commercial) && d.date >= N[0] + '-01');
    const trCom = coms.map(c => ({c, t:M.transfo(devis.filter(d => d.commercial === c))})).filter(x => x.t.n);
    const tranche = [[0, 500, '< 500 €'], [500, 2000, '500 – 2 000 €'], [2000, 5000, '2 000 – 5 000 €'], [5000, 1e9, '> 5 000 €']].map(([a, b, l]) => ({l, t:M.transfo(devis.filter(d => d.ht >= a && d.ht < b))}));
    const motifs = U.groupBy(devis.filter(d => d.statut === 'Refusé' && d.motif), d => d.motif);
    const mgBaisse = A.marges() ? cls.filter(x => x.dtx != null && x.dtx <= -(+UI.get('an_mg', 4)) && x.n.ca > 2000).sort((a, b) => a.dtx - b.dtx) : [];
    const lst = (list, f) => UI.table('an_' + f, list, [
      {key:'nom', label:'Client', fmt:x => UI.cli(x.c.code) + `<div class="hint">${e(x.c.categorie !== 'Non renseignée' ? x.c.categorie : (x.c.ville || ''))}</div>`, get:x => x.c.nom},
      {key:'p', label:'12 mois préc.', num:true, fmt:x => U.eur(x.p.ca), get:x => x.p.ca},
      {key:'n', label:'12 derniers mois', num:true, fmt:x => `<b>${U.eur(x.n.ca)}</b>`, get:x => x.n.ca},
      {key:'e', label:'Écart', num:true, fmt:x => `<b class="${x.ecart >= 0 ? 'ok-t' : 'bad-t'}">${x.ecart >= 0 ? '+' : ''}${U.eur(x.ecart)}</b><div class="hint">${x.v == null ? 'nouveau' : U.pct(x.v)}</div>`, get:x => x.ecart}
    ], {per:10, sort:'e', dir: f === 'prog' || f === 'gagnes' ? -1 : 1, onclick:x => `App.go('#/client/${x.c.code}')`});
    return `
    <div class="filters">${UI.selCom('an_com')}<label class="row small" style="gap:6px">Seuil de variation <select class="inline" onchange="UI.set('an_seuil',this.value)">${[5,10,15,20,30].map(s => `<option ${s === seuil ? 'selected' : ''} value="${s}">${s} %</option>`).join('')}</select></label>
      <span class="spacer"></span><span class="hint">12 derniers mois (${U.monthShort(N[0])} → ${U.monthShort(cur)}) comparés aux 12 mois précédents</span></div>
    <div class="grid g5" style="margin-bottom:16px">
      ${UI.kpi('CA 12 mois', U.eur(totN), U.delta(totN, totP) + ' vs 12 mois préc.')}
      ${UI.kpi('En progression', U.num(prog.length), '+' + U.eur(U.sum(prog, x => x.ecart)), 'green')}
      ${UI.kpi('En baisse', U.num(perte.length), U.eur(U.sum(perte, x => x.ecart)), 'orange')}
      ${UI.kpi('Perdus', U.num(perdus.length), U.eur(-U.sum(perdus, x => x.p.ca)), 'red')}
      ${UI.kpi('Gagnés', U.num(gagnes.length), '+' + U.eur(U.sum(gagnes, x => x.n.ca)), 'yellow')}
    </div>
    <div class="grid g12">
      <div class="card"><h3 style="margin-bottom:4px">D'où vient l'écart ?</h3><p class="hint" style="margin:0 0 10px">${U.eur(totP)} → ${U.eur(totN)}</p>
        ${U.hbars(bridge.concat([['Autres variations', autres]]).map(([l, v]) => ({label:l, value:v, color: v >= 0 ? U.COL.green : U.COL.red})), {fmt:v => (v >= 0 ? '+' : '') + U.eur(v)})}</div>
      ${!C.D.familles.length && A.sansLignes() ? UI.cardOff('Familles de produits', 'Évolution du CA par famille de produits.') : ''}<div class="card" style="${C.D.familles.length ? '' : 'display:none'}"><h3 style="margin-bottom:10px">Familles de produits</h3>
        <div class="tbl-wrap"><table class="t"><thead><tr><th>Famille</th><th class="num">12 mois préc.</th><th class="num">12 derniers mois</th><th class="num">Évolution</th>${A.marges() ? '<th class="num">Taux de marge</th>' : ''}</tr></thead><tbody>
        ${fams.filter(x => x.n || x.p).map(x => `<tr><td><b>${e(x.f.libelle)}</b></td><td class="num">${U.eur(x.p)}</td><td class="num">${U.eur(x.n)}</td><td class="num">${U.delta(x.n, x.p)}</td>${A.marges() ? `<td class="num">${U.pct(x.tx)}</td>` : ''}</tr>`).join('')}</tbody></table></div></div>
    </div>
    <div class="grid g2">
      <div class="card flush"><div class="card-h"><h3>${U.icon('trendUp')} Ce qui progresse</h3></div>${lst(prog, 'prog')}</div>
      <div class="card flush"><div class="card-h"><h3>${U.icon('trendDown')} Ce qui recule</h3></div>${lst(perte, 'perte')}</div>
      <div class="card flush"><div class="card-h"><h3>Clients perdus</h3><span class="hint">plus aucune facture depuis 12 mois</span></div>${lst(perdus, 'perdus')}</div>
      <div class="card flush"><div class="card-h"><h3>Clients gagnés</h3><span class="hint">aucune facture les 12 mois précédents</span></div>${lst(gagnes, 'gagnes')}</div>
    </div>
    <h2 style="margin:8px 0 12px">Ce qui marche, ce qui ne marche pas</h2>
    <div class="grid g3">
      <div class="card"><div class="eyebrow">Effet des visites</div><h3 style="margin-bottom:10px">Clients visités vs non visités</h3>
        <p class="small" style="margin:0 0 10px">Clients actifs visités dans les 6 derniers mois comparés aux autres.</p>
        ${U.hbars([{label:'Visités (' + grpV.length + ')', value:evo(grpV) || 0, color:(evo(grpV) || 0) >= 0 ? U.COL.green : U.COL.red}, {label:'Non visités (' + grpNV.length + ')', value:evo(grpNV) || 0, color:(evo(grpNV) || 0) >= 0 ? U.COL.green : U.COL.red}], {fmt:v => (v >= 0 ? '+' : '') + U.pct(v)})}
        ${evo(grpV) != null && evo(grpNV) != null ? `<div class="note ${evo(grpV) > evo(grpNV) ? 'blue' : 'orange'}" style="margin-top:12px">${evo(grpV) > evo(grpNV) ? `Les clients visités progressent de <b>${U.num1(evo(grpV) - evo(grpNV))} points</b> de plus que les autres.` : 'Les visites ne font pas encore la différence : à creuser par type de visite.'}</div>` : ''}</div>
      <div class="card"><div class="eyebrow">Efficacité des visites</div><h3 style="margin-bottom:10px">Taux de devis/commande par type</h3>
        ${parType.length ? U.hbars(parType.map(x => ({label:x.t, sub:x.n + ' visites', value:x.ok / x.n * 100, color:U.COL.kraft})), {fmt:U.pct}) : U.empty('Pas assez de visites.')}</div>
      <div class="card"><div class="eyebrow">Devis CODIAL · 12 mois</div><h3 style="margin-bottom:10px">Transformation des devis</h3>
        ${U.hbars(trCom.map(x => ({label:C.nomCom(x.c), sub:x.t.n + ' devis · ' + U.eur(x.t.montant), value:x.t.taux, color:U.COL.blue})), {fmt:U.pct})}
        <div class="chk-g">Par montant</div>${U.hbars(tranche.filter(x => x.t.n).map(x => ({label:x.l, sub:x.t.n + ' devis', value:x.t.taux, color:U.COL.steel})), {fmt:U.pct})}
        ${Object.keys(motifs).length ? `<div class="chk-g">Motifs de refus</div><p class="small" style="margin:0">${Object.entries(motifs).sort((a, b) => b[1].length - a[1].length).map(([m, l]) => `${e(m)} <b>${l.length}</b>`).join(' · ')}</p>` : ''}</div>
    </div>
    ${A.marges() ? `<div class="card flush"><div class="card-h"><div><div class="eyebrow">Rentabilité</div><h3>Clients dont le taux de marge baisse</h3></div>
      <label class="row small" style="gap:6px">Baisse d'au moins <select class="inline" onchange="UI.set('an_mg',this.value)">${[2,4,6,10].map(s => `<option ${s == UI.get('an_mg', 4) ? 'selected' : ''} value="${s}">${s} points</option>`).join('')}</select></label></div>
      ${UI.table('an_mg', mgBaisse, [
        {key:'nom', label:'Client', fmt:x => UI.cli(x.c.code), get:x => x.c.nom},
        {key:'ca', label:'CA 12 mois', num:true, fmt:x => U.eur(x.n.ca), get:x => x.n.ca},
        {key:'txp', label:'Taux avant', num:true, fmt:x => U.pct(x.p.tx), get:x => x.p.tx},
        {key:'txn', label:'Taux actuel', num:true, fmt:x => `<b>${U.pct(x.n.tx)}</b>`, get:x => x.n.tx},
        {key:'d', label:'Écart', num:true, fmt:x => `<b class="bad-t">${U.num1(x.dtx)} pts</b>`, get:x => x.dtx}
      ], {per:10, sort:'d', dir:1, onclick:x => `App.go('#/client/${x.c.code}/prix')`, empty:'Aucune dégradation notable.'})}</div>` : ''}`;
  }
};

/* =================== COMPTE RENDU MENSUEL =================== */
V.compterendu = {
  eyebrow:'Reporting', title:'Compte rendu mensuel',
  render(){
    const crDef = C.dernierMois() < U.curMk() ? C.dernierMois() : U.addM(U.curMk(), U.today().getDate() < 8 ? -1 : 0), mk = UI.get('cr_mois', crDef);
    const coms = M.coms(); const com = coms.some(c => c.code === UI.get('cr_com')) ? UI.get('cr_com') : (M.terrain()[0] || coms[0] || {}).code;
    if(!com) return U.empty('Aucun commercial.');
    const y = mk.slice(0, 4), mi = +mk.slice(5, 7);
    const s = M.stats(com, mk), o = M.objMois(com, mk), sp = M.stats(com, U.addM(mk, -12)), ytd = M.ytd(com, y, mi), ytdP = M.ytd(com, String(+y - 1), mi), oc = M.objCumul(com, y, mi);
    const pr = A.can('primes') ? M.calcPrime(com, mk) : null;
    const top = C.D.clients.filter(c => c.commercial === com).map(c => ({c, v:C.caCli(c.code, [mk]).ca, p:C.caCli(c.code, [U.addM(mk, -12)]).ca})).filter(x => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 10);
    const nvx = M.nouveauxDuMois(com, mk);
    const dv = C.D.byType.DE.filter(d => d.commercial === com && d.statut === 'En cours').sort((a, b) => b.ht - a.ht).slice(0, 8);
    const vs = S.d.visites.filter(v => v.commercial === com && v.date.slice(0, 7) === mk);
    const baisses = C.D.clients.filter(c => c.commercial === com).map(c => ({c, ev:M.evolClient(c)})).filter(x => x.ev.var != null && x.ev.var < -20 && x.ev.p.ca > 3000).sort((a, b) => a.ev.ecart - b.ev.ecart).slice(0, 6);
    const key = mk + '|' + com, cr = S.d.comptesRendus[key] || {};
    const mg = A.marges();
    return `
    <div class="filters no-print">${UI.selMonth('cr_mois', crDef)}<select class="inline" onchange="UI.set('cr_com',this.value)">${coms.map(c => `<option value="${c.code}" ${c.code === com ? 'selected' : ''}>${e(c.nom)}</option>`).join('')}</select>
      <span class="spacer"></span><button class="btn" onclick="window.print()">${U.icon('print')} Imprimer / PDF</button></div>
    <div class="card" style="border-top:5px solid var(--blue)">
      <div class="row between"><div><div class="eyebrow">Compte rendu mensuel</div><h2>${e(C.nomCom(com))} — ${U.monthLabel(mk)}</h2></div><img src="assets/logo-givedis.png" alt="GIVEDIS" style="height:30px"></div>
      <div class="hint" style="margin-top:4px">Édité le ${U.fdateL(U.todayIso())} par ${e(A.current.nom)} · ${C.D.meta.sansLignes ? 'chiffres GIVEDIS OS (CA client par client, HT)' : 'chiffres CODIAL (factures − avoirs HT)'}</div>
    </div>
    <div class="grid g4" style="margin-bottom:16px">
      ${UI.kpi('CA du mois', U.eur(s.ca), (o.ca ? U.pct(s.ca / o.ca * 100) + ' de ' + U.eur(o.ca) : 'pas d\'objectif') + ' · ' + U.delta(s.ca, sp.ca) + ' vs N-1', s.ca >= o.ca ? 'green' : 'orange')}
      ${UI.kpi('Cumul ' + y, U.eur(ytd.ca), (oc.ca ? U.pct(ytd.ca / oc.ca * 100) + ' de l\'objectif · ' : '') + U.delta(ytd.ca, ytdP.ca) + ' vs N-1')}
      ${mg ? UI.kpi('Marge du mois', U.eur(s.marge), 'taux ' + U.pct(s.txmarge) + ' · cumul ' + U.pct(ytd.tx), 'kraft') : UI.kpi('Factures', U.num(s.nbFactures), '', 'kraft')}
      ${pr ? UI.kpi('Prime du mois', U.eur(pr.total), 'sur ' + U.eur(pr.potentiel) + ' possibles' + (pr.gateActif && !pr.gateOk ? ' · palier non atteint' : ''), pr.total ? 'green' : 'red') : UI.kpi('Nouveaux clients', U.num(s.nouveaux), '', 'yellow')}
    </div>
    <div class="grid g4" style="margin-bottom:16px">
      ${UI.kpi('Visites', U.num(s.visites), U.num(s.rdv) + ' RDV qualifiés', 'steel')}
      ${A.attente('devis') ? UI.kpiOff('Devis émis') + UI.kpiOff('Transformation') : ''}${A.can('devis') ? UI.kpi('Devis émis', U.num(s.devis), U.eur(s.devisMontant), 'blue') : UI.kpi('Commandes prises en visite', U.num(s.commandesVisite), '', 'blue')}
      ${A.can('devis') ? UI.kpi('Transformation', U.pct(s.txtransfo), s.devisOk + ' devis acceptés', 'blue') : UI.kpi('Clients facturés', U.num(C.D.clients.filter(c => c.commercial === com && C.caCli(c.code, [mk]).ca > 0).length), 'dans le mois', 'blue')}
      ${UI.kpi('Nouveaux clients', U.num(nvx.length), nvx.length ? U.eur(U.sum(nvx, x => x.fa.ht)) + ' de 1res factures' : '', 'yellow')}
    </div>
    <div class="grid g2">
      <div class="card"><h3 style="margin-bottom:10px">Principaux clients du mois</h3>
        <table class="t"><thead><tr><th>Client</th><th class="num">CA</th><th class="num">N-1</th></tr></thead><tbody>${top.map(x => `<tr><td>${UI.cli(x.c.code)}</td><td class="num"><b>${U.eur(x.v)}</b></td><td class="num mute">${U.eur(x.p)}</td></tr>`).join('') || `<tr><td colspan="3" class="mute">Aucune facture.</td></tr>`}</tbody></table></div>
      ${A.attente('devis') ? UI.cardOff('Devis en cours à suivre', 'Les devis du commercial encore sans réponse.') : ''}<div class="card" style="${A.can('devis') ? '' : 'display:none'}"><h3 style="margin-bottom:10px">Devis en cours à suivre</h3>
        <table class="t"><thead><tr><th>Devis</th><th>Client</th><th class="num">Montant</th></tr></thead><tbody>${dv.map(d => `<tr><td>${UI.docLink(d.num)}<div class="hint">${U.fdate(d.date)}</div></td><td>${UI.cli(d.client)}</td><td class="num">${U.eur(d.ht)}</td></tr>`).join('') || `<tr><td colspan="3" class="mute">Aucun devis en cours.</td></tr>`}</tbody></table></div>
      <div class="card"><h3 style="margin-bottom:10px">Nouveaux clients</h3>${nvx.length ? `<table class="t"><tbody>${nvx.map(x => `<tr><td>${UI.cli(x.client.code)}<div class="hint">${[x.client.categorie !== 'Non renseignée' ? x.client.categorie : '', x.client.ville].filter(Boolean).map(e).join(' · ')}</div></td><td class="num">${U.eur(x.fa.ht)}</td></tr>`).join('')}</tbody></table>` : '<p class="mute">Aucun nouveau client ce mois-ci.</p>'}</div>
      <div class="card"><h3 style="margin-bottom:10px">Points de vigilance</h3>${baisses.length ? `<table class="t"><tbody>${baisses.map(x => `<tr><td>${UI.cli(x.c.code)}</td><td class="num bad-t">${U.pct(x.ev.var)}</td><td class="num">${U.eur(x.ev.ecart)}</td></tr>`).join('')}</tbody></table><p class="hint">Évolution sur 12 mois glissants.</p>` : '<p class="mute">Aucun client en forte baisse.</p>'}</div>
    </div>
    ${pr ? `<div class="card"><h3 style="margin-bottom:10px">Détail de la prime</h3><table class="t"><thead><tr><th>Critère</th><th class="num">Réalisé</th><th class="num">Cible</th><th class="num">Atteinte</th><th class="num">Montant</th></tr></thead><tbody>
      ${pr.lignes.map(l => `<tr><td>${e(l.label)}</td><td class="num">${M.fmtCrit(l, l.valeur)}</td><td class="num">${l.sansObjectif ? '<span class="mute">pas d\'objectif</span>' : M.fmtCrit(l, l.cible)}</td><td class="num">${U.pct(Math.min(999, l.taux))}</td><td class="num"><b>${U.eur(l.montant_du)}</b></td></tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="4">Total${pr.gateActif ? ` (palier ${U.pct(pr.gateVal)} / ${pr.gateSeuil} % ${pr.gateOk ? 'atteint' : 'non atteint'})` : ''}</td><td class="num">${U.eur(pr.total)}</td></tr></tfoot></table></div>` : ''}
    <div class="card"><h3 style="margin-bottom:10px">Activité terrain (${vs.length} visites)</h3>
      ${vs.length ? `<table class="t"><thead><tr><th>Date</th><th>Client</th><th>Type</th><th>Résultat</th><th>Compte rendu</th></tr></thead><tbody>${vs.sort((a, b) => a.date.localeCompare(b.date)).map(v => `<tr><td>${U.fdate(v.date)}</td><td>${v.client ? UI.cli(v.client) : e(v.clientNom)}</td><td>${e(v.type)}</td><td>${UI.tag(v.resultat, S.tagResultat(v.resultat))}</td><td class="small">${e(v.compteRendu || '')}</td></tr>`).join('')}</tbody></table>` : '<p class="mute">Aucune visite saisie.</p>'}</div>
    <div class="card" style="border-left:5px solid var(--orange)"><h3 style="margin-bottom:10px">Commentaire du responsable</h3>
      ${A.canEdit('compterendu') ? `<textarea id="crTxt" class="no-print" placeholder="Analyse du mois, points forts, axes de progrès, plan d'action…">${e(cr.texte || '')}</textarea>
        <div class="row between no-print" style="margin-top:8px"><span class="hint">${cr.date ? 'Enregistré le ' + U.fdate(cr.date) + ' par ' + e(cr.auteur) : ''}</span><button class="btn" onclick="ACT.saveCR('${key}')">${U.icon('save')} Enregistrer le commentaire</button></div>
        <div class="print-only" style="white-space:pre-wrap">${e(cr.texte || '')}</div>`
      : `<div style="white-space:pre-wrap">${e(cr.texte || 'Pas encore de commentaire.')}</div>${cr.auteur ? `<div class="hint" style="margin-top:6px">${e(cr.auteur)} · ${U.fdate(cr.date)}</div>` : ''}`}</div>`;
  }
};
ACT.saveCR = async key => { S.d.comptesRendus[key] = {texte:document.getElementById('crTxt').value, auteur:A.current.nom, date:U.todayIso()}; await S.save('comptesRendus'); U.toast('Commentaire enregistré.', 'ok'); App.render(); };
})();
