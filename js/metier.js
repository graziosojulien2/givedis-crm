/* =====================================================================
   GIVEDIS CRM — Règles métier (reprises de GIVEDIS OS)
   Statistiques mensuelles, objectifs, primes (critères + palier),
   rentabilité, nouveaux clients, dormants, analyse.
   Les chiffres viennent de CODIAL ; les saisies manuelles complètent.
   ===================================================================== */
(function(){
'use strict';
const M = window.M = {};

/* ---------------- Périmètre ---------------- */
M.coms = () => C.D.commerciaux.filter(c => c.actif !== false && A.inScope(c.code));
M.terrain = () => M.coms().filter(c => !c.comptoir);
M.comCodes = () => M.coms().map(c => c.code);
const vis = x => A.inScope(x.commercial) && (!x.client || C.D.cli[x.client] || !A.coms());
M.visites = () => S.d.visites.filter(vis);
M.relances = () => S.d.relances.filter(vis);
M.notes = code => S.d.notes.filter(n => n.client === code && A.inScope(n.commercial)).sort((a, b) => b.date.localeCompare(a.date));
M.visitesClient = code => S.d.visites.filter(v => v.client === code && A.inScope(v.commercial)).sort((a, b) => b.date.localeCompare(a.date));
M.relancesClient = code => S.d.relances.filter(r => r.client === code && A.inScope(r.commercial));

/* ---------------- Objectifs ---------------- */
M.objAn = (com, y) => ((S.d.objectifs.annuel[com] || {})[y]) || {ca:0, marge:0};
M.objMois = (com, mk) => {
  const a = M.objAn(com, mk.slice(0, 4));
  const base = {ca:(+a.ca || 0) / 12, marge:(+a.marge || 0) / 12};
  const m = (S.d.objectifs.mensuel[com] || {})[mk];
  if(!m) return base;
  return {ca: m.ca != null && m.ca !== '' ? +m.ca : base.ca, marge: m.marge != null && m.marge !== '' ? +m.marge : base.marge};
};
M.objCumul = (com, y, uptoM) => { let ca = 0, marge = 0; for(let m = 1; m <= uptoM; m++){ const o = M.objMois(com, y + '-' + String(m).padStart(2, '0')); ca += o.ca; marge += o.marge; } return {ca, marge}; };

/* ---------------- Chiffres d'un commercial sur un mois ---------------- */
M.officiel = (com, mk) => (S.d.officiels[com] || {})[mk] || null;
/* ---------- Règles GIVEDIS OS : propriétaire, nouveaux clients, clients actifs ---------- */
M.seuil = () => +(S.d.settings.seuilActif || 250);
/* Propriétaire d'un client sur un mois : transfert (à partir de son mois), sinon portefeuille validé
   de l'exercice, sinon le commercial de CODIAL. */
let TRI = null;
M.proprietaireMois = (c, mk) => {
  const base = c.commercialCodial || c.commercial;
  if(!TRI){ TRI = {}; Object.values(S.d.transferts || {}).filter(t => !t.annule).forEach(t => (TRI[t.client] = TRI[t.client] || []).push(t)); Object.values(TRI).forEach(l => l.sort((a, b) => a.mois.localeCompare(b.mois) || (a.le || '').localeCompare(b.le || ''))); }
  const tr = (TRI[c.code] || []).filter(t => t.mois <= mk);
  if(tr.length) return tr[tr.length - 1].vers;
  const pf = (S.d.portefeuilles || {})[mk.slice(0, 4)];
  if(pf && pf.statut === 'valide' && pf.affect && pf.affect[c.code]) return pf.affect[c.code];
  return base;
};
M.proprietaireActuel = c => M.proprietaireMois(c, U.curMk());
M.estComptoir = com => !!((C.D && C.D.com[com]) || (C.raw && C.raw.commerciaux.find(x => x.code === com)) || {}).comptoir;
M.caMois = (code, mk) => (((C.D.agg.cli[code] || {})[mk]) || {}).ca || 0;
/* Nouveau client (règle des 12 mois) : le mois de sa 1re commande de l'année, si elle dépasse le seuil
   (250 €) et qu'il n'a rien commandé dans les 12 mois d'avant. Un client du magasin n'est jamais
   nouveau (ses commandes prises par un commercial comptent seulement en CA). */
const NV = {};
const CDE = {};
M.resetCache = () => { Object.keys(NV).forEach(k => delete NV[k]); Object.keys(CDE).forEach(k => delete CDE[k]); TRI = null; };
M.moisNouveau = (c, y) => {
  const k = c.code + '|' + y; if(k in NV) return NV[k];
  const lim = y === U.curYear() ? U.curMk() : y + '-12'; let res = null;
  for(const m of U.monthsOfYear(y)){
    if(m > lim) break;
    const ca = M.caMois(c.code, m);
    if(ca > 0){
      let avant = false; for(let i = 1; i <= 12 && !avant; i++) if(M.caMois(c.code, U.addM(m, -i)) > 0) avant = true;
      res = !avant && ca > M.seuil() && !M.estComptoir(M.proprietaireMois(c, m)) ? m : null;
      break;
    }
  }
  return NV[k] = res;
};
const premiereFa = (c, mk) => (C.D.byClient[c.code] || []).find(d => d.type === 'FA' && d.date.slice(0, 7) === mk) || {date:mk + '-15', num:'', commercial:c.commercial};
M.nouveauxDuMois = (com, mk) => C.D.clients.filter(c => (!com || M.proprietaireMois(c, mk) === com) && M.moisNouveau(c, mk.slice(0, 4)) === mk)
  .map(c => ({client:c, fa:Object.assign({}, premiereFa(c, mk), {ht:M.caMois(c.code, mk), commercial:M.proprietaireMois(c, mk)})}));
M.nouveauxPeriode = (coms, from, to) => {
  const out = [];
  U.rangeM(U.mk(from), U.mk(to)).forEach(mk => (coms || [null]).forEach(com => M.nouveauxDuMois(com, mk).forEach(x => out.push(x))));
  return out.sort((a, b) => b.fa.date.localeCompare(a.fa.date));
};
/* Gros nouveaux clients retenus pour la prime : au moins 3 nouveaux comptes dans le mois,
   les 2 premiers servent de seuil (on y met d'abord les plus petits). */
M.nvxPrimes = (com, mk, seuil) => {
  const l = M.nouveauxDuMois(com, mk), gros = l.filter(x => x.fa.ht >= (+seuil || 0)).sort((a, b) => a.fa.ht - b.fa.ht);
  if(l.length < 3) return [];
  return gros.slice(Math.max(0, 2 - (l.length - gros.length)));
};
/* Clients actifs : au moins le seuil (250 €) de commandes dans le mois, dans le portefeuille du mois */
M.clientsDe = (com, mk) => { const k = com + '|' + mk; return CDE[k] || (CDE[k] = C.D.clients.filter(c => M.proprietaireMois(c, mk) === com)); };
M.actifsDuMois = (com, mk) => M.clientsDe(com, mk).filter(c => M.caMois(c.code, mk) >= M.seuil());
/* Client fidélisé sur l'année : au moins le seuil chaque mois depuis sa 1re commande au seuil, sans mois raté */
M.fidelise = (c, y, minMois) => {
  const lim = y === U.curYear() ? U.addM(U.curMk(), -1) : y + '-12';
  const ms = U.monthsOfYear(y).filter(m => m <= lim); const i0 = ms.findIndex(m => M.caMois(c.code, m) >= M.seuil());
  if(i0 < 0) return false; const suite = ms.slice(i0);
  return suite.every(m => M.caMois(c.code, m) >= M.seuil()) && suite.length >= (+minMois || 1);
};
M.porteAnnuelle = (com, y) => {
  const P = S.d.primes || {}, actif = !!(P.gate && P.gate.actif), seuil = actif ? (+P.gate.seuil || 0) : 0;
  const objCA = +M.objAn(com, y).ca || 0, ca = M.ytd(com, String(y), 12).ca, val = objCA ? ca / objCA * 100 : 0;
  return {actif, seuil, objCA, ca, val, ok: !actif || (objCA > 0 && val >= seuil)};
};
M.rdvQualifie = v => { const r = S.d.settings.rdvQualifie || {}; return (r.resultats || []).includes(v.resultat) || (r.types || []).includes(v.type); };
M.devisMois = (com, mk) => C.D.byType.DE.filter(d => d.commercial === com && d.date.slice(0, 7) === mk);
M.transfo = devis => {
  const decides = devis.filter(d => d.statut !== 'En cours');
  const ok = devis.filter(d => d.statut === 'Accepté');
  return {n:devis.length, ok:ok.length, decides:decides.length, taux: decides.length ? ok.length / decides.length * 100 : 0,
          montant:U.sum(devis, d => d.ht), montantOk:U.sum(ok, d => d.ht)};
};
M.stats = (com, mk) => {
  const c = C.caCom(com, [mk]), off = M.officiel(com, mk);
  const ca = off && off.ca != null && off.ca !== '' ? +off.ca : c.ca;
  const marge = off && off.marge != null && off.marge !== '' ? +off.marge : c.marge;
  const vs = S.d.visites.filter(v => v.commercial === com && v.date.slice(0, 7) === mk);
  const tr = M.transfo(M.devisMois(com, mk));
  return {mk, com, ca, marge, caCodial:c.ca, margeCodial:c.marge, officiel:!!off, nbFactures:c.nb,
    txmarge: ca ? marge / ca * 100 : 0,
    visites: vs.length, commandesVisite: vs.filter(v => S.estCommande(v)).length, prospection: vs.filter(v => v.type === 'Prospection').length,
    actifs: M.actifsDuMois(com, mk).length,
    rdv: vs.filter(M.rdvQualifie).length,
    devis: tr.n, devisOk: tr.ok, txtransfo: tr.taux, devisMontant: tr.montant,
    nouveaux: M.nouveauxDuMois(com, mk).length};
};
M.ytd = (com, y, uptoM) => {
  const r = {ca:0, marge:0, visites:0, nouveaux:0, devis:0};
  for(let m = 1; m <= uptoM; m++){ const s = M.stats(com, y + '-' + String(m).padStart(2, '0')); r.ca += s.ca; r.marge += s.marge; r.visites += s.visites; r.nouveaux += s.nouveaux; r.devis += s.devis; }
  r.tx = r.ca ? r.marge / r.ca * 100 : 0; return r;
};
/* CA à date (comparaisons N-1 « à jour égal » sur le mois en cours) */
M.caPeriode = (coms, from, to) => {
  const r = {ca:0, marge:0}, set = new Set(coms);
  C.D.byType.FA.concat(C.D.byType.AV).forEach(d => { if(d.date >= from && d.date <= to && set.has(d.commercial)){ r.ca += d.ht; r.marge += d.marge; } });
  return r;
};
/* Part du mois écoulée en jours ouvrés (1 pour un mois terminé) */
M.avancementMois = mk => { if(mk !== U.curMk()) return 1; const t = U.todayIso(); return U.joursOuvres(mk + '-01', t) / Math.max(1, U.joursOuvres(mk + '-01', U.endOfMonth(mk + '-01'))); };
M.nvxAuDessus = (com, mk, seuil) => M.nvxPrimes(com, mk, seuil).length;

/* ---------------- Primes (moteur de GIVEDIS OS) ---------------- */
/* Prime d'un commercial sur un mois. Un mois clôturé renvoie le résultat figé (opts.live pour recalculer). */
M.calcPrime = (com, mk, opts={}) => {
  const clo = (S.d.clotures || {})[mk];
  if(clo && clo.primes && clo.primes[com] && !opts.live) return Object.assign({}, clo.primes[com], {fige:true, clotureLe:clo.le});
  const st = M.stats(com, mk), obj = M.objMois(com, mk), P = opts.regles || S.d.primes;
  const valeur = c => {
    if(c.type === 'txobjectif') return obj.ca ? st.ca / obj.ca * 100 : 0;
    if(c.type === 'nvxseuil') return M.nvxAuDessus(com, mk, c.param);
    return ({ca:st.ca, marge:st.marge, txmarge:st.txmarge, nouveaux:st.nouveaux, visites:st.visites, rdv:st.rdv, txtransfo:st.txtransfo, commandes:st.commandesVisite}[c.type] ?? 0);
  };
  let gateOk = true, gateVal = 0, gateSeuil = 0;
  if(P.gate && P.gate.actif){ gateVal = obj.ca ? st.ca / obj.ca * 100 : 0; gateSeuil = +P.gate.seuil || 0; gateOk = gateVal >= gateSeuil; }
  const cibleDe = c => c.cibleSource === 'objectifCA' ? (+obj.ca || 0) : c.cibleSource === 'objectifMarge' ? (+obj.marge || 0) : (+c.cible || 0);
  /* Critères accordés à la main (ex. visites faites mais rapports saisis après coup) : versés en entier si le palier d'ouverture est atteint */
  const accordes = (((P.accordes || {})[mk] || {})[com]) || [];
  const lignes = P.criteres.filter(c => c.actif !== false).map(c => {
    const v = valeur(c), cible = cibleDe(c), taux = cible ? v / cible : 0;
    const mode = (c.mode && c.mode !== 'auto') ? c.mode : (P.proratisation ? 'prorata' : 'seuil');
    if(accordes.includes(c.id)) return Object.assign({}, c, {mode, valeur:v, cible, taux:100, accorde:true, montant_du:gateOk ? Math.round(+c.montant || 0) : 0, brut:Math.round(+c.montant || 0)});
    const brut = mode === 'prorata' ? Math.min(1, taux) * (+c.montant || 0) : (taux >= 1 ? (+c.montant || 0) : 0);
    return Object.assign({}, c, {mode, valeur:v, cible, taux:taux * 100, sansObjectif:(c.cibleSource || '').startsWith('objectif') && !cible,
      montant_du: gateOk ? Math.round(brut) : 0, brut: Math.round(brut)});
  });
  /* Prime mensuelle « clients actifs » : tout ou rien, cible et montant par portefeuille, soumise à la porte */
  const PA = opts.actifs || S.d.primeActifs || {};
  if(PA.actif){
    const r = (PA.coms || {})[com] || {}, cible = +r.cible || 0, mt = +r.montant || 0;
    if(cible && mt){ const v = st.actifs, ok = v >= cible; lignes.push({id:'actifs', label:'Clients actifs (≥ ' + U.eur(M.seuil()) + ' dans le mois)', type:'actifs', mode:'seuil', valeur:v, cible, taux:cible ? v / cible * 100 : 0, montant:mt, brut:ok ? mt : 0, montant_du:gateOk && ok ? mt : 0}); }
  }
  return {st, obj, lignes, total:U.sum(lignes, l => l.montant_du), potentiel:U.sum(lignes, l => +l.montant || 0), gateOk, gateVal, gateSeuil, gateActif:!!(P.gate && P.gate.actif)};
};
M.fmtCrit = (c, v) => ['ca','marge','eur'].includes(c.type) ? U.eur(v) : ['txmarge','txtransfo','txobjectif'].includes(c.type) ? U.pct(v) : U.num(v);
M.CRIT_TYPES = [
  {v:'ca', l:"Chiffre d'affaires (€)"}, {v:'marge', l:'Marge dégagée (€)'}, {v:'txmarge', l:'Taux de marge (%)'},
  {v:'nouveaux', l:'Nouveaux clients'}, {v:'nvxseuil', l:'Nouveaux clients au-dessus d\'un montant'},
  {v:'visites', l:'Visites réalisées'}, {v:'rdv', l:'RDV qualifiés'}, {v:'commandes', l:'Commandes prises en visite'},
  {v:'txtransfo', l:'Taux de transformation des devis (%)'}, {v:'txobjectif', l:'% de l\'objectif CA'}
];

/* ---------------- Primes annuelles : prime marge et prime fidélité ---------------- */
M.confPrimeMarge = y => { const pm = (S.d.primeMarge = S.d.primeMarge || {}); return pm[y] = pm[y] || {actif:false, memePourTous:true, regle:{type:'paliers', pas:1, montant:null, plafond:null, grille:[]}, coms:{}}; };
M.refMarge = (com, y) => {
  const c = M.confPrimeMarge(y), man = ((c.coms || {})[com] || {}).ref;
  if(man != null && man !== '') return +man;
  const r = C.caCom(com, U.monthsOfYear(String(+y - 1))); return r.ca ? r.marge / r.ca * 100 : null;
};
M.montantPalier = (regle, d) => {
  if(!regle || d <= 0) return 0;
  let m = 0;
  if(regle.type === 'grille') (regle.grille || []).forEach(g => { if(d >= +g.pts && +g.montant > m) m = +g.montant; });
  else { const pas = +regle.pas || 1, mt = +regle.montant || 0; m = Math.floor(d / pas + 1e-9) * mt; }
  if(regle.plafond != null && regle.plafond !== '' && m > +regle.plafond) m = +regle.plafond;
  return m;
};
M.primeMarge = (com, y, conf) => {
  const c = conf || M.confPrimeMarge(y), ms = U.monthsOfYear(y).filter(m => m <= U.curMk());
  const r = C.caCom(com, ms), taux = r.ca ? r.marge / r.ca * 100 : null, ref = M.refMarge(com, y);
  const regle = c.memePourTous === false ? (((c.coms || {})[com] || {}).regle || c.regle) : c.regle;
  const d = taux != null && ref != null ? taux - ref : null, brut = d != null ? M.montantPalier(regle, d) : 0, porte = M.porteAnnuelle(com, y);
  return {taux, ref, ecart:d, brut, du:c.actif && porte.ok ? brut : 0, porte, regle, actif:!!c.actif, ca:r.ca, marge:r.marge};
};
M.confFidelite = () => S.d.primeFidelite = S.d.primeFidelite || {actif:false, minMois:0, coms:{}};
M.primeFidelite = (com, y, conf) => {
  const c = conf || M.confFidelite(), r = (c.coms || {})[com] || {}, cible = +r.cible || 0, mt = +r.montant || 0;
  const fid = M.clientsDe(com, U.curYear() === y ? U.curMk() : y + '-12').filter(cl => M.fidelise(cl, y, c.minMois));
  const porte = M.porteAnnuelle(com, y), ok = cible > 0 && fid.length >= cible;
  return {nb:fid.length, clients:fid, cible, montant:mt, brut:ok ? mt : 0, du:c.actif && ok && porte.ok ? mt : 0, porte, actif:!!c.actif};
};

/* ---------------- Rentabilité ---------------- */
M.rentaConf = com => {
  const r = S.d.rentabilite; r.selection = r.selection || {};
  return r.selection[com] = r.selection[com] || {mode:'nouveaux', depuis:((S.d.renta3 || {}).debut || '2025-10') + '-01', inclus:[], exclus:[]};
};
M.rentaClient = (com, c) => {
  const s = M.rentaConf(com);
  if(s.exclus.includes(c.code)) return false;
  if(s.inclus.includes(c.code)) return true;
  return s.mode === 'portefeuille' ? true : c.dateCreation >= s.depuis;
};
M.coutMois = (com, mk) => { const x = (S.d.rentabilite.couts[com] || {})[mk]; if(x != null && x !== '') return +x; const c = (S.d.rentabilite.coutsCom || {})[com]; return c != null && c !== '' ? +c : (+S.d.rentabilite.coutDefaut || 0); };
M.renta = (com, y) => {
  const cls = C.D.clients.filter(c => c.commercial === com && M.rentaClient(com, c));
  const cur = U.curMk();
  let cum = 0, eq = null;
  const lignes = U.monthsOfYear(y).map(mk => {
    const actif = mk <= cur;
    const mg = actif ? U.sum(cls, c => ((C.D.agg.cli[c.code] || {})[mk] || {}).marge || 0) : 0;
    const ca = actif ? U.sum(cls, c => ((C.D.agg.cli[c.code] || {})[mk] || {}).ca || 0) : 0;
    const cout = actif ? M.coutMois(com, mk) : 0;
    cum += mg - cout; if(eq == null && actif && cum >= 0) eq = mk;
    return {mk, ca, marge:mg, cout, resultat:mg - cout, cumul:cum, actif};
  });
  const marge = U.sum(lignes, l => l.marge), coutTotal = U.sum(lignes, l => l.cout);
  return {lignes, nbClients:cls.length, marge, ca:U.sum(lignes, l => l.ca), coutTotal, resultat:marge - coutTotal, ratio: coutTotal ? marge / coutTotal * 100 : 0, moisEquilibre:eq, clients:cls};
};

/* ---------------- Clients : état, dormants, évolution ---------------- */
M.etatClient = c => {
  const last = C.D.derniereFacture[c.code], today = C.dateRef(), j = +S.d.settings.joursDormant || 90;
  const first = C.D.premiereFacture[c.code];
  if(!last) return {k:'', label:'Sans achat', jours:null};
  const jours = U.daysBetween(last, today);
  if(first && first.date >= U.addD(today, -90) && c.dateCreation >= U.addD(today, -455)) return {k:'yellow', label:'Nouveau', jours};
  if(jours > 365) return {k:'red', label:'Perdu', jours};
  if(jours > j) return {k:'orange', label:'Dormant', jours};
  return {k:'green', label:'Actif', jours};
};
M.glissant = (code, nbMois=12, decal=0) => { const end = U.addM(C.dernierMois(), -decal); return C.caCli(code, U.rangeM(U.addM(end, -nbMois + 1), end)); };
M.evolClient = c => {
  const n = M.glissant(c.code, 12, 0), p = M.glissant(c.code, 12, 12);
  return {n, p, var: U.varPct(n.ca, p.ca), ecart: n.ca - p.ca};
};
M.dormants = () => {
  const j = +S.d.settings.joursDormant || 90, today = C.dateRef();
  return C.D.clients.map(c => {
    const last = C.D.derniereFacture[c.code]; if(!last) return null;
    const jours = U.daysBetween(last, today); if(jours <= j || jours > 365) return null;
    const ca12 = C.caCli(c.code, U.rangeM(U.addM(U.mk(last), -11), U.mk(last))).ca;
    const lastV = M.visitesClient(c.code)[0];
    return {c, last, jours, ca12, lastVisite: lastV ? lastV.date : null};
  }).filter(Boolean).sort((a, b) => b.ca12 - a.ca12);
};
M.devisARelancer = () => {
  const today = U.todayIso();
  return C.D.byType.DE.filter(d => d.statut === 'En cours').map(d => ({d, age:U.daysBetween(d.date, today), valide: !d.validite || d.validite >= today}))
    .sort((a, b) => b.d.ht - a.d.ht);
};
})();
