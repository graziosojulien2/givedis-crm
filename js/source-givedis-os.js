/* =====================================================================
   GIVEDIS CRM — Source de TEST : sauvegarde GIVEDIS OS
   ---------------------------------------------------------------------
   Permet d'essayer le CRM sur les vraies données de GIVEDIS OS en
   attendant CODIAL. La sauvegarde JSON (onglet Sauvegarde de GIVEDIS OS)
   est lue dans le navigateur, gardée sur ce poste (IndexedDB) et
   convertie au format canonique de la « prise CODIAL ».

   Ce que GIVEDIS OS fournit : clients et portefeuilles, CA et taux de
   marge par client et par mois (2026), historique compta 2025 (CA et
   achats par client et par mois), visites, objectifs, règles de prime,
   chiffres officiels.
   Ce qu'il ne fournit pas (CODIAL uniquement) : pièces détaillées
   (devis, commandes, BL, factures ligne à ligne), articles, prix,
   remises, règlements, achats. Les rubriques correspondantes sont
   masquées en mode test.

   Chaque mois de chaque client devient une « facture mensuelle » globale.
   Rien n'est jamais envoyé ni modifié dans GIVEDIS OS.
   ===================================================================== */
(function(){
'use strict';
const GOS = window.GOS = {};
const FLAG = 'gcrm_source', DBN = 'gcrm_files', ST = 'files';
/* Rubriques sans données en mode test */
GOS.ABSENT = ['devis', 'commandes', 'livraisons', 'factures', 'reglements', 'articles', 'prix', 'achats', 'lignes'];
GOS.COM = {clement:'CLE', lorris:'LOR', magasin:'CPT'};
const comCode = id => GOS.COM[id] || String(id || '').toUpperCase().slice(0, 6);

GOS.active = () => { try { return localStorage.getItem(FLAG) === 'givedis-os'; } catch(e){ return false; } };

/* ---------------- Stockage local (IndexedDB : le fichier dépasse la place de localStorage) ---------------- */
const idb = () => new Promise((ok, ko) => { const r = indexedDB.open(DBN, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
const put = async (k, v) => { const db = await idb(); return new Promise((ok, ko) => { const t = db.transaction(ST, 'readwrite'); t.objectStore(ST).put(v, k); t.oncomplete = ok; t.onerror = () => ko(t.error); }); };
const get = async k => { const db = await idb(); return new Promise((ok, ko) => { const r = db.transaction(ST).objectStore(ST).get(k); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }); };
const del = async k => { const db = await idb(); return new Promise(ok => { const t = db.transaction(ST, 'readwrite'); t.objectStore(ST).delete(k); t.oncomplete = ok; t.onerror = ok; }); };

GOS.check = json => {
  if(!json || !Array.isArray(json.clients) || !Array.isArray(json.commerciaux)) throw new Error('Ce fichier n\'est pas une sauvegarde GIVEDIS OS (clients et commerciaux introuvables).');
  return true;
};
/* Active le mode test avec une sauvegarde (texte JSON) */
GOS.activer = async (texte, nomFichier) => {
  const json = JSON.parse(texte); GOS.check(json);
  await put('givedis-os', {texte, nom:nomFichier || 'sauvegarde.json', chargeLe:new Date().toISOString()});
  localStorage.setItem(FLAG, 'givedis-os');
  localStorage.removeItem('gcrm_data_os');           // les saisies seront reprises de la sauvegarde
};
GOS.desactiver = async () => { localStorage.removeItem(FLAG); };
GOS.oublier = async () => { await del('givedis-os'); localStorage.removeItem(FLAG); localStorage.removeItem('gcrm_data_os'); };
GOS.fichierPresent = async () => { try { const f = await get('givedis-os'); return f ? {nom:f.nom, chargeLe:f.chargeLe} : null; } catch(e){ return null; } };
GOS.charger = async () => {
  const f = await get('givedis-os'); if(!f) return null;
  const json = JSON.parse(f.texte); GOS.json = json; GOS.fichier = {nom:f.nom, chargeLe:f.chargeLe};
  return GOS.convertir(json, f);
};

/* ---------------- Conversion au format canonique ---------------- */
GOS.convertir = (J, f={}) => {
  const today = U.todayIso(), curMk = U.mk(today);
  const r2 = v => Math.round(v * 100) / 100;
  const commerciaux = J.commerciaux.map(c => ({code:comCode(c.id), nom:c.nom, actif:c.actif !== false, comptoir:c.id === 'magasin', idOS:c.id}));
  /* Taux de marge de repli par commercial et par année : chiffres officiels, sinon 30 % */
  const repli = {};
  Object.entries(J.officiels || {}).forEach(([mk, coms]) => Object.entries(coms || {}).forEach(([com, o]) => {
    const k = com + '|' + mk.slice(0, 4), x = (repli[k] = repli[k] || {ca:0, mg:0}); if(+o.ca > 0 && o.marge != null){ x.ca += +o.ca; x.mg += +o.marge; }
  }));
  const tauxRepli = (com, y) => { const x = repli[com + '|' + y] || repli[com + '|' + (+y + 1)] || repli[com + '|' + (+y - 1)]; return x && x.ca ? x.mg / x.ca * 100 : 30; };
  const tauxClient = (c, mk) => { const m = (c.margeByMonth || {})[mk]; if(m != null && m !== '') return +m; if(c.margeDefaut != null && c.margeDefaut !== '') return +c.margeDefaut; return tauxRepli(c.commercial, mk.slice(0, 4)); };

  /* Clients : un client = toutes les fiches de même nom (règle GIVEDIS OS).
     Propriétaire : le magasin s'il a une fiche (un client attribué au magasin appartient au magasin),
     sinon la fiche qui fait le plus de CA sur l'année la plus récente. Les commandes prises par un
     autre commercial restent à son nom (pièces au nom du vendeur). */
  const cleNom = c => c.nomKey || U.norm(c.nom);
  const groupes = U.groupBy(J.clients, cleNom);
  const anneeMax = (() => { let m = '0000'; J.clients.forEach(c => Object.keys(c.caByMonth || {}).forEach(k => { if(k.slice(0, 4) > m) m = k.slice(0, 4); })); return m; })();
  const caAn = (c, y) => U.sum(Object.entries(c.caByMonth || {}).filter(([k]) => k.startsWith(y)), ([, v]) => +v || 0);
  const proprietaire = fs => fs.find(f => f.commercial === 'magasin' && (f.source === 'compta' || f.enCompta === true || caAn(f, anneeMax) > 0))
    || fs.slice().sort((a, b) => caAn(b, anneeMax) - caAn(a, anneeMax) || U.sum(Object.values(b.caByMonth || {})) - U.sum(Object.values(a.caByMonth || {})))[0];
  const ficheVersGroupe = GOS.ficheVersGroupe = {};
  const clients = [], byGroupe = {};
  Object.entries(groupes).forEach(([k, fs]) => {
    const o = proprietaire(fs), ct = (fs.find(f => f.contact && (f.contact.nom || f.contact.tel || f.contact.email)) || o).contact || {};
    fs.forEach(f => ficheVersGroupe[f.id] = o.id);
    const dept = (fs.find(f => f.dept) || {}).dept || '';
    const cl = {code:o.id, nom:o.nom, categorie:(fs.find(f => f.reseau) || {}).reseau || 'Non renseignée', adresse:'', cp:dept ? String(dept).padStart(2, '0') + '000' : '', ville:(fs.find(f => f.ville) || {}).ville || '',
      dept:dept ? String(dept).padStart(2, '0') : '', tel:'', email:ct.email || '', contact:[ct.prenom, ct.nom].filter(Boolean).join(' '), telContact:ct.tel || '', siret:'',
      commercial:comCode(o.commercial), dateCreation:(fs.map(f => f.dateOuverture || (f.createdAt || '').slice(0, 10)).filter(Boolean).sort()[0] || '2025-01-01').slice(0, 10),
      modeReglement:'', plafondEncours:0, remises:{}, tarif:'', actif:true, source:'GIVEDIS OS', nbFiches:fs.length,
      fiches:fs.map(f => ({id:f.id, commercial:comCode(f.commercial)})),
      prospect: !fs.some(f => f.source === 'compta' || f.enCompta === true || Object.keys(f.caByMonth || {}).length),
      rentaExclu: fs.some(f => f.rentaExclu === true), nomKey:k};
    clients.push(cl); byGroupe[k] = cl;
  });
  /* Historique compta (2025…) : rattaché au client par son nom ; clients absents des fiches = magasin */
  const anneesHisto = Object.keys(J.historique || {});
  const histo = {};     // code client -> {AAAA: {MM:{ca, marge}}}
  anneesHisto.forEach(y => {
    const H = J.historique[y] || {};
    Object.entries(H.clients || {}).forEach(([k, h]) => {
      let cl = byGroupe[k];
      if(!cl){
        cl = {code:'H-' + k, nom:h.nom, categorie:'Non renseignée', adresse:'', cp:'', ville:'', dept:'', tel:'', email:'', contact:'', telContact:'', siret:'', commercial:'CPT',
          dateCreation:y + '-01-01', modeReglement:'', plafondEncours:0, remises:{}, tarif:'', actif:true, source:'Historique compta ' + y, nbFiches:0, fiches:[], nomKey:k};
        clients.push(cl); byGroupe[k] = cl;
      }
      if(h.codes && h.codes.length) cl.codeCompta = h.codes.join(', ');
      const o = ((histo[cl.code] = histo[cl.code] || {})[y] = {});
      Object.entries(h.ca || {}).forEach(([mm, ca]) => {
        ca = +ca || 0; const mca = +(h.mca || {})[mm] || 0, ach = +(h.ach || {})[mm] || 0;
        const taux = mca > 0 ? (mca - ach) / mca : tauxRepli(cl.commercial === 'CPT' ? 'magasin' : cl.commercial === 'CLE' ? 'clement' : 'lorris', y) / 100;
        o[mm] = {ca, marge: ca * taux};
      });
    });
  });
  /* Factures mensuelles (une par fiche et par mois, au nom du commercial de la fiche) */
  const documents = []; let n = 0;
  const pousser = (cid, com, mk, ca, marge) => {
    if(!ca || Math.abs(ca) < 0.005) return;
    const date = mk === curMk ? today : mk + '-15';
    if(date > today) return;
    const type = ca < 0 ? 'AV' : 'FA', mt = Math.abs(ca);
    documents.push({num:(type === 'FA' ? 'M' : 'MA') + mk.replace('-', '') + '-' + String(++n).padStart(5, '0'), type, date, client:cid, commercial:com, ref:'CA du mois', statut:'', origine:null, suite:null,
      lignes:[{ref:'CA', des:'Chiffre d\'affaires du mois', fam:'GLOBAL', qte:1, pub:mt, rem:0, pun:mt, pa:mt - Math.abs(marge), mt}],
      ht:r2(ca), marge:r2(marge), tva:r2(ca * .2), ttc:r2(ca * 1.2), paye:true, mensuel:true});
  };
  J.clients.forEach(f => {
    const cl = byGroupe[cleNom(f)], com = comCode(f.commercial), hy = histo[cl.code] || {};
    Object.entries(f.caByMonth || {}).forEach(([mk, ca]) => {
      if(hy[mk.slice(0, 4)]) return;            // l'historique compta fait foi pour cette année
      ca = +ca || 0; pousser(cl.code, com, mk, ca, ca * tauxClient(f, mk) / 100);
    });
  });
  Object.entries(histo).forEach(([code, ys]) => {
    const cl = clients.find(x => x.code === code);
    Object.entries(ys).forEach(([y, ms]) => Object.entries(ms).forEach(([mm, v]) => pousser(code, cl.commercial, y + '-' + mm, v.ca, v.marge)));
  });
  documents.sort((a, b) => a.date.localeCompare(b.date) || a.num.localeCompare(b.num));
  const debut = documents.length ? documents[0].date.slice(0, 4) + '-01-01' : today.slice(0, 4) + '-01-01';
  /* Dernier mois complet : le dernier mois chiffré est écarté s'il est manifestement partiel
     (moins de 60 % de la moyenne des 3 mois précédents), sauf choix contraire dans Sauvegarde & import */
  const parMois = {}; documents.forEach(d => parMois[d.date.slice(0, 7)] = (parMois[d.date.slice(0, 7)] || 0) + d.ht);
  const ms = Object.keys(parMois).sort(); let dernierComplet = ms[ms.length - 1] || curMk, partiel = null;
  if(ms.length >= 4){ const l = ms[ms.length - 1], moy = (parMois[ms[ms.length - 2]] + parMois[ms[ms.length - 3]] + parMois[ms[ms.length - 4]]) / 3;
    if(parMois[l] < moy * .6){ dernierComplet = ms[ms.length - 2]; partiel = l; } }
  let choix = null; try { choix = localStorage.getItem('gcrm_gos_mois'); } catch(e){}
  if(choix && ms.includes(choix)){ dernierComplet = choix; partiel = ms[ms.length - 1] > choix ? ms[ms.length - 1] : null; }
  return {
    meta:{source:'givedis-os', societe:'GIVEDIS', debut, derniereSynchro:(J.meta && (J.meta.lastImport || J.meta.lastSync)) || f.chargeLe || new Date().toISOString(),
      fichier:f.nom, chargeLe:f.chargeLe, absent:GOS.ABSENT, sansLignes:true, dernierMoisComplet:dernierComplet, moisPartiel:partiel, moisChiffres:ms},
    commerciaux, familles:[], fournisseurs:[], articles:[], clients, documents, reglements:[], achats:[]
  };
};

/* ---------------- Reprise des saisies GIVEDIS OS ---------------- */

GOS.saisies = (J, blank) => {
  const d = blank, today = U.todayIso();
  const mapCom = o => { const r = {}; Object.entries(o || {}).forEach(([k, v]) => r[comCode(k)] = JSON.parse(JSON.stringify(v))); return r; };
  const ob = J.objectifs || {};
  d.objectifs.annuel = mapCom(ob.annuel); d.objectifs.mensuel = mapCom(ob.mensuel);
  (J.visites || []).forEach(v => {
    const com = comCode(v.commercial);
    const cid = (GOS.ficheVersGroupe || {})[v.clientId] || null;
    d.visites.push({id:v.id, date:(v.date || '').slice(0, 10), commercial:com, client:cid, clientNom:v.clientNom, ville:v.ville || '',
      type:v.type || 'Suivi', resultat:v.resultat || 'Suivi simple', compteRendu:v.compteRendu || '', relance:!!v.relance, relanceDate:v.relanceDate || null,
      montantDevis:+v.montantDevis || 0, montantCommande:+v.montantCommande || 0, contact:v.contact || null, prospection:v.prospection || null, source:v.source === 'terrain' ? 'Appli terrain' : 'GIVEDIS OS'});
    if(v.relance && v.relanceDate) d.relances.push({id:'r-' + v.id, client:cid, clientNom:v.clientNom, commercial:com, date:v.relanceDate.slice(0, 10),
      objet:'Relance suite visite du ' + U.fdate(v.date), faite: v.relanceDate.slice(0, 10) < U.addD(today, -45), source:'GIVEDIS OS'});
  });
  d.visites.sort((a, b) => a.date.localeCompare(b.date));
  /* Chiffres officiels des mois clos (un import partiel en cours de mois n'est pas repris) */
  Object.entries(J.officiels || {}).forEach(([mk, coms]) => Object.entries(coms || {}).forEach(([com, o]) => {
    const clos = !o.arrete || o.arrete >= U.endOfMonth(mk + '-01');
    if(!clos || o.ca == null) return;
    if((J.historique || {})[mk.slice(0, 4)]) return;   /* année couverte par l'historique compta : comparaison à périmètre constant */
    const c = comCode(com); d.officiels[c] = d.officiels[c] || {};
    d.officiels[c][mk] = {ca:+o.ca, marge:o.marge != null ? +o.marge : null, note:'Chiffre officiel GIVEDIS OS'};
  }));
  /* Règles de prime : critères connus du CRM */
  if(J.primes && Array.isArray(J.primes.criteres)){
    const ok = M.CRIT_TYPES.map(t => t.v);
    const cr = J.primes.criteres.filter(c => ok.includes(c.type));
    if(cr.length) d.primes = {criteres:cr, gate:J.primes.gate || d.primes.gate, proratisation:J.primes.proratisation !== false};
  }
  const rt = (J.settings || {}).rentabilite; if(rt && rt.coutDefaut) d.rentabilite.coutDefaut = +rt.coutDefaut;
  if(rt && rt.couts) Object.entries(rt.couts).forEach(([com, v]) => { if(v != null && v !== '') d.rentabilite.coutsCom = Object.assign(d.rentabilite.coutsCom || {}, {[comCode(com)]:+v}); });
  /* Objectif global GIVEDIS et réglages des objectifs au % */
  Object.entries(ob.global || {}).forEach(([y, g]) => d.objectifs.global[y] = {ca:+g.ca || 0, pctCa:g.pctCa ?? null});
  Object.entries(ob.reglage || {}).forEach(([y, coms]) => { d.objectifs.reglage[y] = {}; Object.entries(coms || {}).forEach(([com, r]) => d.objectifs.reglage[y][comCode(com)] = {pctCa:r.pctCa ?? null, pctMarge:r.pctMarge ?? null, repartition:r.repartition || 'saison'}); });
  /* Réunions hebdomadaires et Mot de la Direction */
  d.reunions = (J.reunions || []).map(r => JSON.parse(JSON.stringify(r)));
  d.direction = JSON.parse(JSON.stringify(J.direction || {}));
  /* Transferts, portefeuilles par exercice, prime marge, clôtures, seuils */
  const grp = id => (GOS.ficheVersGroupe || {})[id] || id;
  Object.entries((J.settings || {}).transferts || {}).forEach(([id, t]) => d.transferts[id] = Object.assign({}, t, {client:grp(t.client), de:comCode(t.de), vers:comCode(t.vers)}));
  Object.entries(J.portefeuilles || {}).forEach(([y, p]) => { const a = {}; Object.entries(p.affect || {}).forEach(([cid, com]) => a[grp(cid)] = comCode(com)); d.portefeuilles[y] = {statut:p.statut === 'valide' ? 'valide' : 'brouillon', affect:a, source:'GIVEDIS OS'}; });
  Object.entries((J.settings || {}).primeMarge || {}).forEach(([y, c]) => d.primeMarge[y] = JSON.parse(JSON.stringify(c)));
  if((J.settings || {}).seuilActif) d.settings.seuilActif = +J.settings.seuilActif;
  if((J.settings || {}).regleNouveauDepuis) d.settings.regleNouveauDepuis = String(J.settings.regleNouveauDepuis);
  if((J.settings || {}).renta3) d.renta3 = Object.assign(d.renta3, J.settings.renta3);
  /* Historique des modifications de GIVEDIS OS (repris tel quel) */
  Object.entries(J.journal || {}).forEach(([id, j]) => d.journal[id] = {d:j.d, user:'GIVEDIS OS (' + (j.app || '') + ')', cat:j.cat, quoi:j.quoi, avant:j.avant, apres:j.apres});
  d.settings.rdvQualifie = {resultats:['Vente', 'Prise de commande', 'Devis établi', 'RDV concluant', 'Ouverture de compte remplie'], types:[]};
  d.meta.source = 'givedis-os';
  return d;
};
})();
