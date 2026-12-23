/* =====================================================================
   GIVEDIS CRM — LA « PRISE CODIAL »
   ---------------------------------------------------------------------
   C'est le SEUL endroit qui sait d'où viennent les données CODIAL.
   Tout le reste de l'application lit le format canonique ci-dessous.
   Le jour du branchement, seul le chargeur (loadFirebase) et le script
   de synchronisation sont à ajuster ; aucun écran ne change.

   FORMAT CANONIQUE
   ----------------
   commerciaux : [{code, nom, actif, comptoir?}]
   familles    : [{code, libelle}]
   fournisseurs: [{code, nom, ville, tel, delai, franco}]
   articles    : [{ref, designation, famille, marque, fournisseur, unite,
                   tarifs:[{depuis:'AAAA-MM-JJ', pv, pa}], stock, stockMini, emplacement, cmup}]
   clients     : [{code, nom, categorie, adresse, cp, ville, dept, tel, email,
                   contact, telContact, siret, commercial, dateCreation,
                   modeReglement, plafondEncours, remises:{FAM:%}, tarif, actif}]
   documents   : [{num, type:'DE'|'CC'|'BL'|'FA'|'AV', date, client, commercial,
                   ref, statut, origine, suite, motif?, validite?, livraison?, echeance?,
                   lignes:[{ref, des, fam, qte, pub, rem, pun, pa, mt}],
                   ht, marge, tva, ttc}]      (avoirs : montants négatifs)
   reglements  : [{num, date, client, facture, montant, mode}]
   achats      : [{num, type:'CF'|'BR'|'FF', date, fournisseur, statut, origine, suite,
                   echeance?, lignes:[{ref, des, qte, pu, mt}], ht}]

   STOCKAGE FIRESTORE (alimenté par le script de synchro, en lots pour
   limiter le nombre de lectures) :
   codial/meta                         {derniereSynchro, debut, societe}
   codial_ref/{kind}_{n}               {kind:'commerciaux'|'familles'|'fournisseurs'|'articles', items:[…]}
   codial_clients/{commercial}_{n}     {commercial, items:[clients…]}
   codial_docs/{commercial}_{AAAA-MM}  {commercial, mois, documents:[…], reglements:[…]}
   codial_achats/{AAAA-MM}             {mois, items:[achats…]}
   ===================================================================== */
(function(){
'use strict';
const C = window.C = {};
C.TYPES = {
  DE:{label:'Devis', plural:'Devis', icon:'file', color:'blue'},
  CC:{label:'Commande', plural:'Commandes', icon:'cart', color:'orange'},
  BL:{label:'Bon de livraison', plural:'Bons de livraison', icon:'truck', color:'kraft'},
  FA:{label:'Facture', plural:'Factures', icon:'invoice', color:'green'},
  AV:{label:'Avoir', plural:'Avoirs', icon:'invoice', color:'red'},
  CF:{label:'Commande fournisseur', plural:'Commandes fournisseurs', icon:'cart', color:'orange'},
  BR:{label:'Réception', plural:'Réceptions', icon:'truck', color:'kraft'},
  FF:{label:'Facture fournisseur', plural:'Factures fournisseurs', icon:'invoice', color:'green'}
};

/* ---------------- Chargement ---------------- */
C.raw = null;   // tout CODIAL (mode démo) ou ce que Firestore a renvoyé
C.D = null;     // vue filtrée selon le périmètre de l'utilisateur, indexée

C.rebuild = () => { C.D = build(C.raw, C.D ? C.D.scope : null); if(window.M && M.resetCache) M.resetCache(); return C.D; };
C.load = async (scope) => {
  if(CONFIG.SOURCE === 'firebase') C.raw = await loadFirebase(scope);
  else { if(!C.raw) C.raw = CODIAL_DEMO.generate(); }
  C.D = build(C.raw, scope);
  return C.D;
};

async function loadFirebase(scope){
  const db = firebase.firestore();
  const coms = scope && scope.coms;               // null = tous
  const out = {meta:{}, commerciaux:[], familles:[], fournisseurs:[], articles:[], clients:[], documents:[], reglements:[], achats:[]};
  const meta = await db.doc('codial/meta').get(); out.meta = meta.exists ? meta.data() : {};
  const ref = await db.collection('codial_ref').get();
  ref.forEach(d => { const x = d.data(); if(out[x.kind]) out[x.kind].push(...(x.items || [])); });
  /* Firestore limite « in » à 30 valeurs : largement suffisant pour une équipe commerciale */
  const byCom = (col) => coms ? db.collection(col).where('commercial', 'in', coms).get() : db.collection(col).get();
  const [cl, dc] = await Promise.all([byCom('codial_clients'), byCom('codial_docs')]);
  cl.forEach(d => out.clients.push(...(d.data().items || [])));
  const vus = new Set(), refs = [];
  dc.forEach(d => { const x = d.data(); (x.documents || []).forEach(doc => { if(!vus.has(doc.num)){ vus.add(doc.num); out.documents.push(doc); } }); out.reglements.push(...(x.reglements || [])); refs.push(...(x.clientsRef || [])); });
  /* Clients d'un autre portefeuille chez qui ce commercial a vendu (règle magasin) : fiche minimale */
  const connus = new Set(out.clients.map(c => c.code));
  refs.forEach(c => { if(!connus.has(c.code)){ connus.add(c.code); out.clients.push(Object.assign({categorie:'Non renseignée', actif:true}, c)); } });
  if(!scope || scope.achats){
    try { const ac = await db.collection('codial_achats').get(); ac.forEach(d => out.achats.push(...(d.data().items || []))); }
    catch(e){ /* pas le droit de lire les achats : on laisse vide */ }
  }
  out.documents.sort((a, b) => a.date.localeCompare(b.date) || a.num.localeCompare(b.num));
  out.meta.source = 'firebase';
  return out;
}

/* ---------------- Indexation + périmètre ---------------- */
function build(raw, scope){
  const coms = scope && scope.coms ? new Set(scope.coms) : null;
  const D = {meta: raw.meta, scope};
  D.commerciaux = raw.commerciaux;
  D.familles = raw.familles; D.fournisseurs = raw.fournisseurs; D.articles = raw.articles;
  /* Propriétaire du client sur l'exercice en cours : portefeuille validé de l'année ou transfert
     (saisies du CRM), sinon le commercial de CODIAL. Les pièces gardent le nom de leur vendeur. */
  const own = typeof window.M !== 'undefined' && M.proprietaireActuel ? M.proprietaireActuel : null;
  const tous = raw.clients.map(c => { const o = own ? own(c) : c.commercial; return o && o !== c.commercial ? Object.assign({}, c, {commercial:o, commercialCodial:c.commercial}) : c; });
  D.clients = coms ? tous.filter(c => coms.has(c.commercial)) : tous;
  const cset = new Set(D.clients.map(c => c.code));
  /* Règle magasin : les commandes d'un commercial chez le client d'un autre portefeuille comptent dans son CA */
  D.documents = raw.documents.filter(d => cset.has(d.client) || (coms && coms.has(d.commercial)));
  const horsSet = new Set(D.documents.filter(d => !cset.has(d.client)).map(d => d.client));
  D.clientsHors = tous.filter(c => horsSet.has(c.code));
  D.reglements = raw.reglements.filter(r => cset.has(r.client));
  D.achats = scope && scope.achats === false ? [] : raw.achats;

  const ix = (a, k) => { const m = {}; a.forEach(x => m[x[k]] = x); return m; };
  D.cli = ix(D.clients.concat(D.clientsHors), 'code'); D.art = ix(D.articles, 'ref'); D.four = ix(D.fournisseurs, 'code');
  D.com = ix(D.commerciaux, 'code'); D.fam = ix(D.familles, 'code');
  D.doc = ix(D.documents, 'num'); raw.achats && (D.ach = ix(D.achats, 'num'));
  D.byType = U.groupBy(D.documents, d => d.type);
  ['DE','CC','BL','FA','AV'].forEach(t => D.byType[t] = D.byType[t] || []);
  D.byClient = U.groupBy(D.documents, d => d.client);
  D.regByFacture = U.groupBy(D.reglements, r => r.facture);
  D.regByClient = U.groupBy(D.reglements, r => r.client);
  D.avByFacture = U.groupBy(D.byType.AV.filter(a => a.origine), a => a.origine);

  /* Agrégats CA / marge (factures − avoirs, HT) */
  const A = D.agg = {com:{}, cli:{}, fam:{}, comFam:{}, cliFam:{}, art:{}, tot:{}};
  const add = (o, k, mk, ca, mg, n) => { const a = (o[k] = o[k] || {}); const b = (a[mk] = a[mk] || {ca:0, marge:0, nb:0}); b.ca += ca; b.marge += mg; b.nb += n; };
  D.premiereFacture = {}; D.derniereFacture = {};
  D.documents.forEach(d => {
    if(d.type !== 'FA' && d.type !== 'AV') return;
    const mk = d.date.slice(0, 7), n = d.type === 'FA' ? 1 : 0;
    add(A.com, d.commercial, mk, d.ht, d.marge, n);
    add(A.cli, d.client, mk, d.ht, d.marge, n);
    add(A.tot, '_', mk, d.ht, d.marge, n);
    if(d.type === 'FA'){
      if(!D.premiereFacture[d.client] || d.date < D.premiereFacture[d.client].date) D.premiereFacture[d.client] = d;
      if(!D.derniereFacture[d.client] || d.date > D.derniereFacture[d.client]) D.derniereFacture[d.client] = d.date;
    }
    const sg = d.type === 'AV' ? -1 : 1;
    d.lignes.forEach(l => {
      const ca = sg * l.mt, mg = sg * (l.pun - l.pa) * l.qte;
      add(A.fam, l.fam, mk, ca, mg, 0);
      add(A.comFam, d.commercial + '|' + l.fam, mk, ca, mg, 0);
      add(A.cliFam, d.client + '|' + l.fam, mk, ca, mg, 0);
      add(A.art, l.ref, mk, ca, mg, sg * l.qte);
    });
  });
  A.tot = A.tot._ || {};
  return D;
}

/* ---------------- Requêtes ---------------- */
C.tarifAt = (a, date) => { if(!a) return null; let t = a.tarifs[0]; for(const x of a.tarifs){ if(x.depuis <= date) t = x; else break; } return t; };
C.tarifActuel = a => a ? a.tarifs[a.tarifs.length - 1] : null;

/* Somme d'un agrégat {mk:{ca,marge,nb}} sur une liste de mois */
C.sumAgg = (o, months) => { const r = {ca:0, marge:0, nb:0}; if(!o) return r; months.forEach(m => { const x = o[m]; if(x){ r.ca += x.ca; r.marge += x.marge; r.nb += x.nb; } }); r.tx = r.ca ? r.marge / r.ca * 100 : 0; return r; };
C.caCom  = (com, months) => C.sumAgg(C.D.agg.com[com], months);
C.caCli  = (code, months) => C.sumAgg(C.D.agg.cli[code], months);
C.caTot  = months => C.sumAgg(C.D.agg.tot, months);
C.caComs = (coms, months) => { const r = {ca:0, marge:0, nb:0}; coms.forEach(c => { const x = C.caCom(c, months); r.ca += x.ca; r.marge += x.marge; r.nb += x.nb; }); r.tx = r.ca ? r.marge/r.ca*100 : 0; return r; };

/* Situation d'une facture */
C.solde = fa => {
  if(fa.paye) return {regle:fa.ttc, du:fa.ttc, reste:0, statut:'Réglée', k:'green', retard:0, datePaiement:null, regs:[], avoirs:[]};
  const regs = C.D.regByFacture[fa.num] || [];
  const avoirs = C.D.avByFacture[fa.num] || [];
  const regle = U.sum(regs, r => r.montant), du = fa.ttc + U.sum(avoirs, a => a.ttc);
  const reste = Math.round((du - regle) * 100) / 100;
  const today = U.todayIso();
  let statut, k;
  if(reste <= 0.5){ statut = 'Réglée'; k = 'green'; }
  else if(fa.echeance && fa.echeance < today){ statut = regle > 0 ? 'Échue (partiel)' : 'Échue'; k = 'red'; }
  else if(regle > 0){ statut = 'Partiellement réglée'; k = 'yellow'; }
  else { statut = 'À échoir'; k = 'blue'; }
  const retard = reste > 0.5 && fa.echeance && fa.echeance < today ? U.daysBetween(fa.echeance, today) : 0;
  const datePaiement = reste <= 0.5 && regs.length ? regs[regs.length - 1].date : null;
  return {regle, du, reste: Math.max(0, reste), statut, k, retard, datePaiement, regs, avoirs};
};
/* Encours client : factures non soldées */
C.encours = code => {
  const fas = (C.D.byClient[code] || []).filter(d => d.type === 'FA');
  let total = 0, echu = 0, nb = 0, maxRetard = 0, dso = [];
  fas.forEach(f => {
    const s = C.solde(f);
    if(s.reste > 0.5){ total += s.reste; nb++; if(s.retard > 0){ echu += s.reste; maxRetard = Math.max(maxRetard, s.retard); } }
    if(s.datePaiement) dso.push(U.daysBetween(f.date, s.datePaiement));
  });
  return {total, echu, nb, maxRetard, delaiMoyen: dso.length ? U.sum(dso) / dso.length : null};
};
/* Statut « vivant » des documents (calculé) */
C.statut = d => {
  if(d.type === 'FA'){ const s = C.solde(d); return {label:s.statut, k:s.k}; }
  if(d.type === 'AV') return {label: d.motif || 'Avoir', k:'red'};
  const k = {'En cours':'blue','Accepté':'green','Refusé':'red','Expiré':'mute','Facturée':'green','Livrée':'kraft','Facturé':'green','À facturer':'orange',
             'Reçue':'green','En attente de livraison':'orange','À recevoir en facture':'yellow','Réglée':'green','À régler':'yellow'}[d.statut] || '';
  return {label: d.statut || '—', k};
};
/* Chaîne documentaire complète (devis → commande → BL → facture → avoirs) */
C.chaine = d => {
  const all = Object.assign({}, C.D.doc, C.D.ach || {});
  let first = d; const seen = new Set();
  while(first.origine && all[first.origine] && !seen.has(first.num)){ seen.add(first.num); first = all[first.origine]; }
  const out = [first]; let cur = first;
  while(cur.suite && all[cur.suite]){ cur = all[cur.suite]; out.push(cur); }
  const fa = out.find(x => x.type === 'FA');
  if(fa) (C.D.avByFacture[fa.num] || []).forEach(a => out.push(a));
  return out;
};

/* Articles achetés par un client (factures − avoirs) */
C.articlesClient = (code, from, to) => {
  const m = {};
  (C.D.byClient[code] || []).forEach(d => {
    if(d.type !== 'FA' && d.type !== 'AV') return;
    if(from && d.date < from) return; if(to && d.date > to) return;
    const sg = d.type === 'AV' ? -1 : 1;
    d.lignes.forEach(l => {
      const x = (m[l.ref] = m[l.ref] || {ref:l.ref, des:l.des, fam:l.fam, qte:0, ca:0, marge:0, nb:0, derniere:null, premier:null, dernierPrix:null, dernierRem:null});
      x.qte += sg * l.qte; x.ca += sg * l.mt; x.marge += sg * (l.pun - l.pa) * l.qte;
      if(sg > 0){ x.nb++; if(!x.derniere || d.date >= x.derniere){ x.derniere = d.date; x.dernierPrix = l.pun; x.dernierRem = l.rem; } if(!x.premier || d.date < x.premier) x.premier = d.date; }
    });
  });
  return Object.values(m);
};
/* Historique des prix d'un article pour un client (devis, commandes et factures) */
C.histoPrix = (code, ref, types=['DE','FA']) => {
  const out = [];
  (C.D.byClient[code] || []).forEach(d => {
    if(!types.includes(d.type)) return;
    d.lignes.forEach(l => { if(l.ref === ref) out.push({date:d.date, num:d.num, type:d.type, qte:l.qte, pub:l.pub, rem:l.rem, pun:l.pun, pa:l.pa, tx: l.pun ? (l.pun - l.pa) / l.pun * 100 : 0}); });
  });
  return out.sort((a, b) => a.date.localeCompare(b.date));
};
/* Prix pratiqués sur un article, tous clients du périmètre (12 derniers mois) */
C.prixMarche = (ref, from) => {
  const out = [];
  C.D.byType.FA.forEach(d => { if(from && d.date < from) return; d.lignes.forEach(l => { if(l.ref === ref) out.push({client:d.client, date:d.date, pun:l.pun, rem:l.rem, qte:l.qte}); }); });
  if(!out.length) return null;
  const p = out.map(x => x.pun).sort((a, b) => a - b);
  return {n:out.length, min:p[0], max:p[p.length-1], moy:U.sum(p)/p.length, med:p[Math.floor(p.length/2)], lignes:out};
};
/* Dernier mois couvert par les données (mode test : la sauvegarde peut s'arrêter avant aujourd'hui) */
C.dernierMois = () => { if(C.D.meta.dernierMoisComplet) return C.D.meta.dernierMoisComplet < U.curMk() ? C.D.meta.dernierMoisComplet : U.curMk(); const t = C.D.byType.FA, last = t.length ? t[t.length - 1].date.slice(0, 7) : U.curMk(); return last < U.curMk() ? last : U.curMk(); };
C.dateRef = () => { const m = C.dernierMois(); return m < U.curMk() ? U.endOfMonth(m + '-01') : U.todayIso(); };
C.nomClient = code => (C.D.cli[code] || {}).nom || code;
C.nomCom = code => (C.D.com[code] || (C.raw && C.raw.commerciaux.find(c => c.code === code)) || {}).nom || code || '—';
C.nomFour = code => (C.D.four[code] || {}).nom || code;
C.libFam = code => (C.D.fam[code] || {}).libelle || code;
})();
