/* =====================================================================
   GIVEDIS CRM — Saisies manuelles (indépendantes de CODIAL)
   ---------------------------------------------------------------------
   Objectifs, visites, relances, notes clients, règles de prime,
   corrections de chiffres officiels, coûts de rentabilité, commentaires
   des comptes rendus, réglages.
   Rien de tout cela n'est jamais écrit dans CODIAL.
   ===================================================================== */
(function(){
'use strict';
const S = window.S = {};
const SCHEMA = 1; let LS = 'gcrm_data';

S.DEFAULT_CRITERES = [
  {id:'c_ca',      label:"Chiffre d'affaires",       type:'ca',        cible:60000, montant:250, actif:true, mode:'auto', param:0, cibleSource:'objectifCA'},
  {id:'c_marge',   label:"Marge dégagée",            type:'marge',     cible:18000, montant:200, actif:true, mode:'auto', param:0, cibleSource:'fixe'},
  {id:'c_txmarge', label:"Taux de marge",            type:'txmarge',   cible:30,    montant:150, actif:true, mode:'auto', param:0, cibleSource:'fixe'},
  {id:'c_nvx',     label:"Nouveaux clients ouverts", type:'nouveaux',  cible:2,     montant:150, actif:true, mode:'auto', param:0, cibleSource:'fixe'},
  {id:'c_vis',     label:"Visites réalisées",        type:'visites',   cible:40,    montant:100, actif:true, mode:'auto', param:0, cibleSource:'fixe'},
  {id:'c_rdv',     label:"RDV qualifiés",            type:'rdv',       cible:12,    montant:100, actif:true, mode:'auto', param:0, cibleSource:'fixe'},
  {id:'c_txtr',    label:"Taux de transformation des devis", type:'txtransfo', cible:55, montant:100, actif:true, mode:'auto', param:0, cibleSource:'fixe'},
  {id:'c_depass',  label:"Objectif CA dépassé de 10 %", type:'txobjectif', cible:110, montant:300, actif:true, mode:'seuil', param:0, cibleSource:'fixe'},
  {id:'c_nvx800',  label:"Nouveaux clients à plus de 800 € de première commande", type:'nvxseuil', cible:1, montant:200, actif:true, mode:'auto', param:800, cibleSource:'fixe'}
];
/* Types et résultats de visite : ceux de GIVEDIS OS et de l'appli terrain */
S.TYPES_VISITE = ['Suivi','Prospection','Présentation produit','SAV','Autre'];
S.RESULTATS = [
  {v:'Vente', k:'green'}, {v:'Prise de commande', k:'green'}, {v:'Ouverture de compte remplie', k:'green'}, {v:'Devis établi', k:'blue'},
  {v:'RDV concluant', k:'blue'}, {v:'À relancer', k:'orange'}, {v:'Suivi simple', k:''}, {v:'Sans suite', k:'red'}
];
S.estCommande = v => v.resultat === 'Vente' || v.resultat === 'Prise de commande';
/* Anciens libellés (démo d'avant) → libellés GIVEDIS OS */
const ANC_RES = {'Commande':'Vente', 'Devis émis':'Devis établi', 'Information':'Suivi simple'};
const ANC_TYP = {'Visite de suivi':'Suivi', 'Formation produit':'Présentation produit', 'Litige / SAV':'SAV', 'Chantier':'Suivi', 'Salon / événement':'Autre', 'Rendez-vous devis':'Suivi'};
S.tagResultat = r => (S.RESULTATS.find(x => x.v === r) || {k:''}).k;

function blank(){
  return {
    schema: SCHEMA,
    objectifs: {annuel:{}, mensuel:{}, clients:{}, global:{}, reglage:{}},
    visites: [], relances: [], notes: [],
    primes: {criteres: JSON.parse(JSON.stringify(S.DEFAULT_CRITERES)), gate:{actif:true, type:'ca', seuil:100}, proratisation:true},
    primeActifs: {actif:false, coms:{}}, primeFidelite: {actif:false, minMois:0, coms:{}}, primeMarge: {},
    clotures: {}, transferts: {}, portefeuilles: {}, reunions: [], direction: {}, journal: {}, alertesIgnorees: {},
    renta3: {debut:'2025-10', pcts:[33, 66, 100]},
    officiels: {},
    rentabilite: {coutDefaut:4800, couts:{}},
    comptesRendus: {},
    settings: {rdvQualifie:{resultats:['Vente','Prise de commande','Devis établi','RDV concluant','Ouverture de compte remplie'], types:[]}, joursDormant:90, seuilBaisse:15, seuilActif:250, regleNouveauDepuis:'2027'},
    meta: {createdAt: new Date().toISOString()}
  };
}
S.d = null;
const SECTIONS = ['objectifs','primes','officiels','rentabilite','comptesRendus','settings','primeActifs','primeFidelite','primeMarge','clotures','transferts','portefeuilles','reunions','direction','journal','alertesIgnorees','renta3'];

/* ---------------- Chargement ---------------- */
S.init = async () => {
  if(CONFIG.SOURCE === 'firebase') return loadFirebase();
  const test = C.raw && C.raw.meta && C.raw.meta.source === 'givedis-os';
  LS = test ? 'gcrm_data_os' : 'gcrm_data';
  try { S.d = JSON.parse(localStorage.getItem(LS) || 'null'); } catch(e){ S.d = null; }
  if(!S.d){ S.d = test ? GOS.saisies(GOS.json, blank()) : (() => { const b = blank(); S.d = b; seedDemo(); return S.d; })(); persist(); }
  S.d = Object.assign(blank(), S.d);
  S.d.objectifs = Object.assign({annuel:{}, mensuel:{}, clients:{}, global:{}, reglage:{}}, S.d.objectifs);
  S.d.settings = Object.assign(blank().settings, S.d.settings);
  /* Migration des anciens libellés de visite */
  let maj = false;
  S.d.visites.forEach(v => { if(ANC_RES[v.resultat]){ v.resultat = ANC_RES[v.resultat]; maj = true; } if(ANC_TYP[v.type]){ v.type = ANC_TYP[v.type]; maj = true; } });
  if(S.d.settings.rdvQualifie && (S.d.settings.rdvQualifie.resultats || []).some(r => ANC_RES[r])){ S.d.settings.rdvQualifie = blank().settings.rdvQualifie; maj = true; }
  if(maj) persist();
  S._snap = {}; SECTIONS.forEach(k => S._snap[k] = JSON.stringify(S.d[k] === undefined ? null : S.d[k]));
};
async function loadFirebase(){
  const db = firebase.firestore(), d = blank();
  const coms = A.coms();
  const secs = await db.collection('crm').get();
  secs.forEach(s => { if(!SECTIONS.includes(s.id)) return; const x = s.data(); d[s.id] = Array.isArray(d[s.id]) ? (x.items || []) : Object.assign(d[s.id] || {}, x); });
  const q = col => coms ? db.collection(col).where('commercial', 'in', coms.length ? coms : ['—']).get() : db.collection(col).get();
  const [v, r, n, h] = await Promise.all([q('visites'), q('relances'), q('notes'), q('crm_visites_hist')]);
  /* Historique repris de GIVEDIS OS (paquets) + visites saisies dans le CRM (une par document, prioritaires) */
  const vis = {}; h.docs.forEach(x => (x.data().items || []).forEach(it => vis[it.id] = it));
  v.docs.forEach(x => vis[x.id] = Object.assign({id:x.id}, x.data()));
  d.visites = Object.values(vis).filter(x => !x.supprime).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  d.relances = r.docs.map(x => Object.assign({id:x.id}, x.data()));
  d.notes = n.docs.map(x => Object.assign({id:x.id}, x.data()));
  S.d = d;
}
S.blank = () => blank();
S.SECTIONS = SECTIONS;
function persist(){ if(CONFIG.SOURCE !== 'firebase') localStorage.setItem(LS, JSON.stringify(S.d)); }

/* ---------------- Écritures ---------------- */
S.save = async section => {
  journaliser(section);
  if(CONFIG.SOURCE === 'firebase' && SECTIONS.includes(section)){ const v = JSON.parse(JSON.stringify(S.d[section])); await firebase.firestore().doc('crm/' + section).set(Array.isArray(v) ? {items:v} : v); }
  persist();
};
/* ---------------- Historique des modifications ----------------
   Chaque enregistrement d'une section qui pèse sur les primes et les analyses est comparé au
   précédent ; les écarts sont notés (date, auteur, rubrique, quoi, avant, après). */
const JOURNAL_CAT = {objectifs:'Objectifs', primes:'Règles de prime', officiels:'Chiffres officiels', rentabilite:'Rentabilité', primeActifs:'Prime clients actifs',
  primeFidelite:'Prime fidélité', primeMarge:'Prime marge', clotures:'Clôture des primes', transferts:'Transferts de clients', portefeuilles:'Portefeuilles', settings:'Réglages', renta3:'Rentabilité 3 ans'};
const aplatir = (o, p, out) => { if(o && typeof o === 'object' && !Array.isArray(o)){ Object.keys(o).forEach(k => aplatir(o[k], p ? p + ' › ' + k : k, out)); } else out[p] = Array.isArray(o) ? JSON.stringify(o) : o; return out; };
function journaliser(section){
  if(!JOURNAL_CAT[section] || !S._snap) return;
  const avant = aplatir(JSON.parse(S._snap[section] || 'null'), '', {}), apres = aplatir(S.d[section], '', {});
  const cles = [...new Set(Object.keys(avant).concat(Object.keys(apres)))].filter(k => String(avant[k] ?? '') !== String(apres[k] ?? '') && !/updatedAt|^primes › .* › st|snapshot/.test(k));
  const now = new Date().toISOString(), auteur = (window.A && A.current && A.current.nom) || '';
  cles.slice(0, 40).forEach((k, i) => { S.d.journal[U.uid() + i] = {d:now, user:auteur, cat:JOURNAL_CAT[section], quoi:k.replace(/\b(CLE|LOR|CPT)\b/g, m => (window.C && C.nomCom) ? C.nomCom(m) : m), avant:fmtJ(avant[k]), apres:fmtJ(apres[k])}; });
  S._snap[section] = JSON.stringify(S.d[section]);
  if(cles.length && section !== 'journal'){ if(CONFIG.SOURCE === 'firebase') firebase.firestore().doc('crm/journal').set(JSON.parse(JSON.stringify(S.d.journal))).catch(() => {}); }
}
const fmtJ = v => v == null || v === '' ? '—' : typeof v === 'number' ? U.num1(v) : String(v).slice(0, 80);
const colOf = {visites:'visites', relances:'relances', notes:'notes'};
S.put = async (kind, item) => {
  if(!item.id) item.id = U.uid();
  const arr = S.d[kind], i = arr.findIndex(x => x.id === item.id);
  if(i >= 0) arr[i] = item; else arr.push(item);
  if(CONFIG.SOURCE === 'firebase') await firebase.firestore().doc(colOf[kind] + '/' + item.id).set(JSON.parse(JSON.stringify(item)));
  persist(); return item;
};
S.del = async (kind, id) => {
  const it = S.d[kind].find(x => x.id === id);
  S.d[kind] = S.d[kind].filter(x => x.id !== id);
  if(CONFIG.SOURCE === 'firebase'){
    /* Une visite reprise de GIVEDIS OS vit dans un paquet : on la masque par un document « supprimé » */
    if(kind === 'visites' && it && it.repris) await firebase.firestore().doc('visites/' + id).set({id, commercial:it.commercial, date:it.date, supprime:true});
    else await firebase.firestore().doc(colOf[kind] + '/' + id).delete();
  }
  persist();
};
S.exportJSON = () => JSON.stringify({app:'GIVEDIS CRM', exportedAt:new Date().toISOString(), data:S.d}, null, 1);
S.importJSON = async obj => {
  const d = obj && obj.data ? obj.data : obj;
  if(!d || !d.objectifs) throw new Error('Fichier non reconnu.');
  S.d = Object.assign(blank(), d);
  if(CONFIG.SOURCE === 'firebase'){
    for(const s of SECTIONS) await S.save(s);
    for(const k of ['visites','relances','notes']) for(const it of S.d[k]) await S.put(k, it);
  }
  persist();
};
S.resetDemo = () => { localStorage.removeItem(LS); localStorage.removeItem('gcrm_users'); localStorage.removeItem('gcrm_session'); location.reload(); };

/* ---------------- Import depuis GIVEDIS OS ----------------
   Reprend : objectifs, visites (rattachées aux clients CODIAL par le nom),
   relances, règles de prime, corrections officielles, coûts de rentabilité. */
S.importGivedisOS = (os, opts={}) => {
  const db = os && os.objectifs ? os : (os && os.data) || null;
  if(!db || !db.primes) throw new Error('Ce fichier n\'est pas une sauvegarde GIVEDIS OS.');
  const D = C.raw;
  const comMap = {};
  (db.commerciaux || []).forEach(c => {
    const hit = D.commerciaux.find(x => U.norm(x.nom) === U.norm(c.nom) || U.norm(x.code) === U.norm(c.id));
    comMap[c.id] = hit ? hit.code : c.id;
  });
  const byName = {}; D.clients.forEach(c => byName[U.norm(c.nom)] = c.code);
  const rapport = {objectifs:0, visites:0, visitesSansClient:0, relances:0, regles:false, officiels:0, couts:0};
  const mapObj = o => { const r = {}; Object.entries(o || {}).forEach(([com, v]) => r[comMap[com] || com] = v); return r; };
  if(db.objectifs){
    const an = mapObj(db.objectifs.annuel), me = mapObj(db.objectifs.mensuel);
    Object.entries(an).forEach(([c, ys]) => { S.d.objectifs.annuel[c] = Object.assign(S.d.objectifs.annuel[c] || {}, ys); rapport.objectifs += Object.keys(ys).length; });
    Object.entries(me).forEach(([c, ms]) => { S.d.objectifs.mensuel[c] = Object.assign(S.d.objectifs.mensuel[c] || {}, ms); rapport.objectifs += Object.keys(ms).length; });
  }
  (db.visites || []).forEach(v => {
    if(S.d.visites.some(x => x.importId === v.id)) return;
    const code = byName[U.norm(v.clientNom)] || null;
    if(!code) rapport.visitesSansClient++;
    S.d.visites.push({id:U.uid(), importId:v.id, date:v.date, commercial:comMap[v.commercial] || v.commercial, client:code, clientNom:v.clientNom,
      type:v.type || 'Visite de suivi', resultat:v.resultat || 'Information', compteRendu:v.compteRendu || '',
      montantDevis:+v.montantDevis || 0, montantCommande:+v.montantCommande || 0, contact:v.contact || null, source:'GIVEDIS OS'});
    rapport.visites++;
    if(v.relance && v.relanceDate){
      S.d.relances.push({id:U.uid(), client:code, clientNom:v.clientNom, commercial:comMap[v.commercial] || v.commercial, date:v.relanceDate, objet:'Relance suite visite du ' + U.fdate(v.date), faite:false, source:'GIVEDIS OS'});
      rapport.relances++;
    }
  });
  if(opts.regles !== false && db.primes){ S.d.primes = JSON.parse(JSON.stringify(db.primes)); rapport.regles = true; }
  Object.entries(mapObj(db.officiels)).forEach(([c, ms]) => { S.d.officiels[c] = Object.assign(S.d.officiels[c] || {}, ms); rapport.officiels += Object.keys(ms).length; });
  const rt = db.settings && db.settings.rentabilite;
  if(rt){ S.d.rentabilite.coutDefaut = rt.coutDefaut || S.d.rentabilite.coutDefaut; Object.entries(mapObj(rt.couts)).forEach(([c, ms]) => { S.d.rentabilite.couts[c] = Object.assign(S.d.rentabilite.couts[c] || {}, ms); rapport.couts++; }); }
  if(db.settings && db.settings.rdvQualifie) S.d.settings.rdvQualifie = db.settings.rdvQualifie;
  persist();
  return rapport;
};

/* ---------------- Données d'exemple (mode démo) ---------------- */
function seedDemo(){
  const D = C.raw, R = U.rng(777), pick = a => a[Math.floor(R() * a.length)], today = U.todayIso();
  const y = +today.slice(0, 4);
  const terrain = D.commerciaux.filter(c => !c.comptoir).map(c => c.code);
  /* Objectifs annuels : CA de l'année précédente + 6 à 12 % */
  D.commerciaux.forEach(c => {
    S.d.objectifs.annuel[c.code] = {};
    for(let yy = y - 2; yy <= y; yy++){
      const prev = U.sum(D.documents.filter(d => (d.type === 'FA' || d.type === 'AV') && d.commercial === c.code && d.date.startsWith(String(yy - 1))), d => d.ht)
                || U.sum(D.documents.filter(d => (d.type === 'FA' || d.type === 'AV') && d.commercial === c.code && d.date.startsWith(String(yy))), d => d.ht);
      const ca = Math.round(prev * (0.97 + R() * .08) / 1000) * 1000;
      S.d.objectifs.annuel[c.code][yy] = {ca, marge: Math.round(ca * .33 / 500) * 500};
    }
  });
  /* Visites : une par devis émis (rendez-vous devis) + visites de suivi et de prospection */
  const clientsDe = U.groupBy(D.clients, c => c.commercial);
  const debut = U.addD(today, -480);
  D.documents.filter(d => d.type === 'DE' && terrain.includes(d.commercial) && d.date >= debut).forEach(d => {
    if(R() < .4) return;
    S.d.visites.push({id:U.uid(), date:d.date, commercial:d.commercial, client:d.client, type:'Rendez-vous devis', resultat:'Devis émis',
      compteRendu: pick(['Chiffrage demandé pour ' + (d.ref || 'le chantier') + '.','Rendez-vous sur chantier, prise de cotes.','Besoin identifié, devis envoyé dans la foulée.','Comparaison avec le fournisseur actuel, devis à suivre.']),
      montantDevis: d.ht, montantCommande:0, devis:d.num});
  });
  D.documents.filter(d => d.type === 'CC' && terrain.includes(d.commercial) && d.date >= debut && !d.origine).forEach(d => {
    if(R() < .82) return;
    S.d.visites.push({id:U.uid(), date:d.date, commercial:d.commercial, client:d.client, type:'Visite de suivi', resultat:'Commande',
      compteRendu: pick(['Commande prise sur place.','Réassort fait avec le chef d\'équipe.','Passage atelier, commande de consommables.']), montantDevis:0, montantCommande:d.ht, commande:d.num});
  });
  terrain.forEach(com => {
    const pf = clientsDe[com] || [];
    for(let dt = debut; dt <= today; dt = U.addD(dt, 1)){
      const w = new Date(dt + 'T12:00:00').getDay(); if(w === 0 || w === 6) continue;
      const n = R() < .5 ? 1 : R() < .3 ? 2 : 0;
      for(let k = 0; k < n; k++){
        const cl = pick(pf); if(!cl || cl.dateCreation > dt) continue;
        const type = pick(['Visite de suivi','Visite de suivi','Visite de suivi','Prospection','Formation produit','Litige / SAV','Chantier']);
        const res = type === 'Prospection' ? pick(['À relancer','Sans suite','Information','À relancer']) : type === 'Litige / SAV' ? pick(['Information','À relancer']) : pick(['Information','Information','À relancer','Sans suite']);
        const v = {id:U.uid(), date:dt, commercial:com, client:cl.code, type, resultat:res,
          compteRendu: pick(['Point sur les besoins du trimestre.','Présentation de la nouvelle gamme de fixations.','Le client trouve nos délais un peu longs.','Démonstration perforateur 18 V, très intéressé.','Litige sur une livraison incomplète, réglé.','Client satisfait, rien de particulier.','A rencontré un concurrent la semaine dernière.','Gros chantier prévu au printemps, à suivre.','Demande de tarifs sur la serrurerie.','Contact avec le nouveau responsable achats.']),
          montantDevis:0, montantCommande:0};
        if(type === 'Prospection') v.prospection = {potentiel:pick([800, 1500, 3000, 5000, 12000]), achats:pick(['Visserie, fixation','EPI et consommables','Électroportatif','Serrurerie']), fournisseur:pick(['Würth','Plateforme du Bâtiment','Point P','Concurrent local']), planAction:pick(['Envoyer une offre','Repasser avec le catalogue','Proposer une ouverture de compte'])};
        S.d.visites.push(v);
        if(res === 'À relancer'){
          const rd = U.addD(dt, 7 + Math.floor(R() * 21));
          S.d.relances.push({id:U.uid(), client:cl.code, commercial:com, date:rd, objet: pick(['Rappeler pour le chiffrage','Envoyer la documentation','Relancer suite à la démonstration','Proposer un rendez-vous chantier','Faire un point sur le prochain chantier']), faite: rd < U.addD(today, -45) ? true : rd < U.addD(today, -3) ? R() < .7 : false, visite:v.id});
        }
      }
    }
  });
  S.d.visites.sort((a, b) => a.date.localeCompare(b.date));
  /* Quelques notes */
  D.clients.filter((c, i) => i % 7 === 0).forEach(c => S.d.notes.push({id:U.uid(), client:c.code, commercial:c.commercial, date:U.addD(today, -Math.floor(R() * 200)), auteur:(D.commerciaux.find(x => x.code === c.commercial) || {}).nom || '',
    texte: pick(['Préfère être livré le matin avant 10 h.','Le gérant décide seul, passer par lui pour les devis importants.','Sensible au prix sur l\'électroportatif, fidèle sur la visserie.','Travaille surtout sur des marchés publics.','Paiement souvent en retard, voir avec la compta avant gros devis.','Intéressé par un dépôt de consommables sur site.'])}));
}
})();
