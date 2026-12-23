/* =====================================================================
   GIVEDIS CRM — Données en ligne (Firebase) en attendant CODIAL
   ---------------------------------------------------------------------
   Projet Firebase propre au CRM, sans aucun lien avec GIVEDIS OS.
   Les chiffres arrivent de deux façons, uniquement par l'administrateur :
     1. la sauvegarde GIVEDIS OS (clients, CA et marge par client et par
        mois, historique compta) ;
     2. l'import compta annuel (fichier de la compta : tous les clients,
        CA et achats par ligne de vente) — il fait foi pour ses mois.
   Le résultat est rangé au format « prise CODIAL » en gros paquets
   (peu de lectures par connexion) :
     codial/meta · codial_ref/{kind} · codial_clients/{lecteur}_{i}
     codial_docs/{lecteur}_{i}  (lecteur = portefeuille autorisé à lire)
   Reprise unique de l'historique GIVEDIS OS (visites ≤ 2026, relances,
   objectifs, règles…) : crm_visites_hist/{com}_{i} + crm/* .
   Au branchement CODIAL, le script de synchro remplira les mêmes
   collections : le reste du CRM ne change pas.
   ===================================================================== */
(function(){
'use strict';
const Cloud = window.Cloud = {};
const e = U.esc;
const db = () => firebase.firestore();
const TAILLE = 700000;                    // octets JSON max par document (limite Firestore : 1 Mo)
const FIN_HISTO = '2026-12-31';           // visites GIVEDIS OS reprises jusqu'à cette date
Cloud.actif = () => CONFIG.SOURCE === 'firebase';

/* ---------------- Utilitaires ---------------- */
const paquets = (items, tailleMax = TAILLE) => {
  const out = []; let cur = [], t = 0;
  items.forEach(x => { const s = JSON.stringify(x).length + 1; if(cur.length && t + s > tailleMax){ out.push(cur); cur = []; t = 0; } cur.push(x); t += s; });
  if(cur.length) out.push(cur); return out;
};
const propre = o => JSON.parse(JSON.stringify(o));
const ecrireLot = async (ops, prog) => {
  /* ops : [{ref, data} | {ref, del:true}] — par lots de 20 (paquets volumineux) */
  for(let i = 0; i < ops.length; i += 20){
    const b = db().batch();
    ops.slice(i, i + 20).forEach(o => o.del ? b.delete(o.ref) : b.set(o.ref, o.data));
    await b.commit();
    if(prog) prog(Math.min(ops.length, i + 20), ops.length);
  }
};
const lireTexte = f => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ko(new Error('Lecture du fichier impossible.')); r.readAsText(f, 'utf-8'); });
const lireBinaire = f => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(new Uint8Array(r.result)); r.onerror = () => ko(new Error('Lecture du fichier impossible.')); r.readAsArrayBuffer(f); });
const chargerXLSX = () => window.XLSX ? Promise.resolve() : new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'; s.onload = ok; s.onerror = () => ko(new Error('Lecteur Excel indisponible (connexion internet ?).')); document.head.appendChild(s); });

/* ---------------- Publication des chiffres ---------------- */
/* Qui peut lire quoi : un client est lu par son propriétaire actuel ; une pièce par le propriétaire
   du client ET par son vendeur (règle magasin : la commande d'un commercial chez un client du magasin
   compte dans son CA). La direction et l'administrateur lisent tout. */
Cloud.publier = async (raw, prog) => {
  if(!A.isAdmin()) throw new Error('Réservé à l\'administrateur.');
  const own = c => (M.proprietaireActuel ? M.proprietaireActuel(c) : c.commercial) || c.commercial;
  const ownerOf = {}; raw.clients.forEach(c => ownerOf[c.code] = own(c));
  const parLecteur = {};
  const slot = k => parLecteur[k] = parLecteur[k] || {clients:[], docs:[], refs:{}};
  raw.clients.forEach(c => slot(ownerOf[c.code]).clients.push(c));
  raw.documents.forEach(d => {
    const lecteurs = new Set([ownerOf[d.client] || d.commercial, d.commercial]);
    lecteurs.forEach(l => { const s = slot(l); s.docs.push(d); if(ownerOf[d.client] && ownerOf[d.client] !== l) s.refs[d.client] = 1; });
  });
  const ops = [], garder = {codial_clients:new Set(), codial_docs:new Set(), codial_ref:new Set()};
  const cli = {}; raw.clients.forEach(c => cli[c.code] = c);
  Object.entries(parLecteur).forEach(([l, s]) => {
    paquets(s.clients).forEach((items, i) => { const id = l + '_' + i; garder.codial_clients.add(id); ops.push({ref:db().doc('codial_clients/' + id), data:propre({commercial:l, items})}); });
    const refs = Object.keys(s.refs).map(k => cli[k]).filter(Boolean).map(c => ({code:c.code, nom:c.nom, ville:c.ville || '', commercial:ownerOf[c.code], nomKey:c.nomKey || '', hors:true}));
    const ps = paquets(s.docs); if(!ps.length) ps.push([]);
    ps.forEach((documents, i) => { const id = l + '_' + i; garder.codial_docs.add(id); ops.push({ref:db().doc('codial_docs/' + id), data:propre({commercial:l, documents, reglements:[], clientsRef:i === 0 ? refs : []})}); });
  });
  ['commerciaux', 'familles', 'fournisseurs', 'articles'].forEach(k => { garder.codial_ref.add(k); ops.push({ref:db().doc('codial_ref/' + k), data:propre({kind:k, items:raw[k] || []})}); });
  for(const col of Object.keys(garder)){
    const ex = await db().collection(col).get();
    ex.forEach(d => { if(!garder[col].has(d.id)) ops.push({ref:d.ref, del:true}); });
  }
  const meta = Object.assign({}, raw.meta, {publieLe:new Date().toISOString(), publiePar:A.current.nom, nbClients:raw.clients.length, nbDocuments:raw.documents.length});
  delete meta.source;
  ops.push({ref:db().doc('codial/meta'), data:propre(meta)});
  await ecrireLot(ops, prog);
  return ops.length;
};
/* Après un transfert ou la validation d'un portefeuille, les droits de lecture suivent le nouveau propriétaire */
Cloud.republier = () => { if(!Cloud.actif() || !A.isAdmin()) return; Cloud.publier(C.raw).then(() => U.toast('Données en ligne mises à jour.', 'ok')).catch(err => U.toast('Mise à jour en ligne impossible : ' + e(err.message), 'bad')); };

/* ---------------- 1. Sauvegarde GIVEDIS OS → chiffres ---------------- */
/* Les codes client du CRM restent stables d'un import à l'autre (rattachement par le nom). Les mois
   déjà fournis par l'import compta gardent les chiffres de la compta. */
Cloud.preparerOS = async f => {
  const texte = await lireTexte(f), J = JSON.parse(texte); GOS.check(J);
  const neuf = GOS.convertir(J, {nom:f.name, chargeLe:new Date().toISOString()});
  const ancien = C.raw && C.raw.clients && C.raw.clients.length ? C.raw : null;
  const remap = {};
  if(ancien){
    const parNom = {}; ancien.clients.forEach(c => { if(c.nomKey) parNom[c.nomKey] = c.code; });
    neuf.clients.forEach(c => { const o = parNom[c.nomKey]; if(o && o !== c.code){ remap[c.code] = o; c.code = o; } });
    neuf.documents.forEach(d => { if(remap[d.client]) d.client = remap[d.client]; });
    Object.keys(GOS.ficheVersGroupe || {}).forEach(k => { const g = GOS.ficheVersGroupe[k]; if(remap[g]) GOS.ficheVersGroupe[k] = remap[g]; });
    /* Clients créés par l'import compta et absents de GIVEDIS OS : conservés */
    const codes = new Set(neuf.clients.map(c => c.code));
    ancien.clients.filter(c => c.source === 'Import compta' && !codes.has(c.code)).forEach(c => neuf.clients.push(c));
    const moisCompta = new Set((ancien.meta.comptaMois || []));
    if(moisCompta.size){
      neuf.documents = neuf.documents.filter(d => !moisCompta.has(d.date.slice(0, 7))).concat(ancien.documents.filter(d => moisCompta.has(d.date.slice(0, 7))));
      neuf.documents.sort((a, b) => a.date.localeCompare(b.date) || a.num.localeCompare(b.num));
      neuf.meta.comptaMois = [...moisCompta].sort(); neuf.meta.comptaFichiers = ancien.meta.comptaFichiers || [];
      const ms = [...new Set(neuf.documents.map(d => d.date.slice(0, 7)))].sort(); neuf.meta.moisChiffres = ms;
    }
    if(ancien.meta.dernierMoisChoisi && neuf.meta.moisChiffres.includes(ancien.meta.dernierMoisChoisi)){ neuf.meta.dernierMoisComplet = ancien.meta.dernierMoisChoisi; neuf.meta.dernierMoisChoisi = ancien.meta.dernierMoisChoisi; }
    neuf.meta.repriseFaite = ancien.meta.repriseFaite || null;
  }
  neuf.meta.fichierOS = f.name; neuf.meta.importOSLe = new Date().toISOString();
  return {J, raw:neuf, remap};
};

/* ---------------- 2. Reprise unique de l'historique GIVEDIS OS ---------------- */
Cloud.reprise = async (J, prog) => {
  if(!A.isAdmin()) throw new Error('Réservé à l\'administrateur.');
  const blank = S.blank(), d = GOS.saisies(J, blank);
  const visites = d.visites.filter(v => v.date && v.date <= FIN_HISTO).map(v => Object.assign(v, {repris:true}));
  const relances = d.relances.filter(r => !r.faite);
  const ops = [];
  const parCom = U.groupBy(visites, v => v.commercial || 'X');
  const ex = await db().collection('crm_visites_hist').get(); ex.forEach(x => ops.push({ref:x.ref, del:true}));
  Object.entries(parCom).forEach(([com, l]) => paquets(l).forEach((items, i) => ops.push({ref:db().doc('crm_visites_hist/' + com + '_' + i), data:propre({commercial:com, items})})));
  relances.forEach(r => ops.push({ref:db().doc('relances/' + r.id), data:propre(r)}));
  S.SECTIONS.forEach(k => { if(k === 'journal' || k === 'alertesIgnorees') return; const v = d[k]; if(v === undefined) return; ops.push({ref:db().doc('crm/' + k), data:propre(Array.isArray(v) ? {items:v} : v)}); });
  await ecrireLot(ops, prog);
  return {visites:visites.length, relances:relances.length};
};

/* ---------------- 3. Import compta annuel ---------------- */
/* Fichier de la compta, feuille de détail : Date, Code client, Nom, Total HT, Achat (et, si elle
   existe, une colonne Commercial / Représentant / Vendeur). Pour chacun de ses mois, il remplace les
   chiffres de toute la société. */
const nk = x => U.norm(x == null ? '' : String(x)).trim();
const nb = v => { if(typeof v === 'number') return v; const s = String(v == null ? '' : v).replace(/\s|\u00a0/g, '').replace(',', '.'); const n = parseFloat(s); return isNaN(n) ? 0 : n; };
const dateMois = v => {
  if(v instanceof Date && !isNaN(v)) return v.getFullYear() + '-' + String(v.getMonth() + 1).padStart(2, '0');
  if(typeof v === 'number' && v > 20000 && v < 80000){ const d = new Date(Math.round((v - 25569) * 86400000)); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0'); }
  const s = String(v == null ? '' : v).trim(); let m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/); if(m){ const y = m[3].length === 2 ? '20' + m[3] : m[3]; return y + '-' + m[2].padStart(2, '0'); }
  m = s.match(/^(\d{4})-(\d{2})/); return m ? m[1] + '-' + m[2] : null;
};
Cloud.lireCompta = async f => {
  await chargerXLSX();
  const wb = XLSX.read(await lireBinaire(f), {type:'array', cellDates:true});
  let t = null;
  wb.SheetNames.some(nom => {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[nom], {header:1, blankrows:false});
    for(let r = 0; r < Math.min(rows.length, 10); r++){
      const h = Array.from(rows[r] || [], nk), idx = fn => h.findIndex(x => x && fn(x));
      const iD = idx(x => x.includes('date')), iK = idx(x => x.includes('code')), iC = idx(x => x.includes('total ht'));
      const iN = idx(x => x === 'nom' || x.includes('raison sociale') || (x.includes('client') && !x.includes('code')));
      const iA = idx(x => x.includes('achat')), iR = idx(x => /commercial|representant|vendeur/.test(x));
      if(iD >= 0 && iN >= 0 && iC >= 0){ t = {rows, debut:r + 1, iD, iK, iN, iC, iA, iR, feuille:nom}; return true; }
    }
    return false;
  });
  if(!t) throw new Error('Feuille de détail introuvable : il faut des colonnes Date, Nom (client), Total HT et, si possible, Code client et Achat.');
  const lignes = []; let ignorees = 0;
  t.rows.slice(t.debut).forEach(r => {
    const nom = String(r[t.iN] == null ? '' : r[t.iN]).trim(), mk = dateMois(r[t.iD]);
    if(!nom || !mk){ if(nom) ignorees++; return; }
    const a = t.iA >= 0 ? r[t.iA] : null;
    lignes.push({mk, nom, code:t.iK >= 0 ? String(r[t.iK] == null ? '' : r[t.iK]).trim() : '', ca:nb(r[t.iC]), ach:a == null || a === '' ? null : nb(a), vendeur:t.iR >= 0 ? String(r[t.iR] || '').trim() : ''});
  });
  if(!lignes.length) throw new Error('Aucune ligne de vente lisible dans « ' + t.feuille + ' ».');
  return {lignes, ignorees, feuille:t.feuille, avecAchat:t.iA >= 0, avecVendeur:t.iR >= 0, avecCode:t.iK >= 0, fichier:f.name};
};
/* Rapprochement et calcul (sans rien écrire) : renvoie le nouveau jeu de chiffres et un résumé */
Cloud.appliquerCompta = (lu, raw) => {
  const coms = raw.commerciaux || [];
  const comDe = v => { const n = nk(v); if(!n) return null; const c = coms.find(x => nk(x.code) === n || nk(x.nom) === n || nk(x.nom).split(' ')[0] === n.split(' ')[0] || (x.comptoir && /magasin|comptoir|agence/.test(n))); return c ? c.code : null; };
  const parCode = {}, parNom = {};
  raw.clients.forEach(c => { String(c.codeCompta || '').split(/,\s*/).filter(Boolean).forEach(k => parCode[k] = c); parNom[c.nomKey || nk(c.nom)] = c; parNom[nk(c.nom)] = c; });
  const mag = (coms.find(c => c.comptoir) || {}).code || 'CPT';
  const nouveaux = [], agg = {};
  lu.lignes.forEach(l => {
    let c = (l.code && parCode[l.code]) || parNom[nk(l.nom)];
    if(!c){ const k = nk(l.nom); c = {code:'H-' + k.replace(/[^a-z0-9]+/g, '-').slice(0, 40), nom:l.nom, categorie:'Non renseignée', adresse:'', cp:'', ville:'', dept:'', tel:'', email:'', contact:'', telContact:'', siret:'',
      commercial:mag, dateCreation:l.mk + '-01', modeReglement:'', plafondEncours:0, remises:{}, tarif:'', actif:true, source:'Import compta', nbFiches:0, fiches:[], nomKey:k, codeCompta:l.code || ''};
      parNom[k] = c; if(l.code) parCode[l.code] = c; nouveaux.push(c); }
    else if(l.code && !String(c.codeCompta || '').split(/,\s*/).includes(l.code)) c.codeCompta = [c.codeCompta, l.code].filter(Boolean).join(', ');
    const vend = (lu.avecVendeur && comDe(l.vendeur)) || null;
    const k = c.code + '|' + l.mk + '|' + (vend || ''), x = agg[k] || (agg[k] = {c, mk:l.mk, vend, ca:0, mca:0, ach:0});
    x.ca += l.ca; if(l.ach != null && (l.ach || !l.ca)){ x.mca += l.ca; x.ach += l.ach; }
  });
  const mois = [...new Set(lu.lignes.map(l => l.mk))].sort();
  const tauxMoyen = (() => { const t = Object.values(agg).reduce((s, x) => { s.m += x.mca; s.a += x.ach; return s; }, {m:0, a:0}); return t.m ? (t.m - t.a) / t.m : .3; })();
  const today = U.todayIso(), curMk = today.slice(0, 7), r2 = v => Math.round(v * 100) / 100;
  let n = 0; const docs = [];
  Object.values(agg).forEach(x => {
    if(Math.abs(x.ca) < 0.005) return;
    const taux = x.mca ? (x.mca - x.ach) / x.mca : tauxMoyen, marge = x.ca * taux;
    const com = x.vend || (M.proprietaireMois ? M.proprietaireMois(x.c, x.mk) : x.c.commercial) || x.c.commercial;
    const type = x.ca < 0 ? 'AV' : 'FA', mt = Math.abs(x.ca), date = x.mk === curMk ? today : x.mk + '-15';
    docs.push({num:(type === 'FA' ? 'C' : 'CA') + x.mk.replace('-', '') + '-' + String(++n).padStart(5, '0'), type, date, client:x.c.code, commercial:com, ref:'CA du mois (compta)', statut:'', origine:null, suite:null,
      lignes:[{ref:'CA', des:'Chiffre d\'affaires du mois', fam:'GLOBAL', qte:1, pub:mt, rem:0, pun:mt, pa:mt - Math.abs(marge), mt}], ht:r2(x.ca), marge:r2(marge), tva:r2(x.ca * .2), ttc:r2(x.ca * 1.2), paye:true, mensuel:true, compta:true});
  });
  const ms = new Set(mois);
  const out = Object.assign({}, raw, {clients:raw.clients.concat(nouveaux), documents:raw.documents.filter(d => !ms.has(d.date.slice(0, 7))).concat(docs)});
  out.documents.sort((a, b) => a.date.localeCompare(b.date) || a.num.localeCompare(b.num));
  out.meta = Object.assign({}, raw.meta, {comptaMois:[...new Set((raw.meta.comptaMois || []).concat(mois))].sort(),
    comptaFichiers:(raw.meta.comptaFichiers || []).concat([{fichier:lu.fichier, le:new Date().toISOString(), mois:mois[0] + ' → ' + mois[mois.length - 1]}]).slice(-20)});
  out.meta.moisChiffres = [...new Set(out.documents.map(d => d.date.slice(0, 7)))].sort();
  out.meta.dernierMoisComplet = out.meta.dernierMoisChoisi && out.meta.moisChiffres.includes(out.meta.dernierMoisChoisi) ? out.meta.dernierMoisChoisi : out.meta.moisChiffres[out.meta.moisChiffres.length - 1];
  const parMois = mois.map(m => { const avant = U.sum(raw.documents.filter(d => d.date.slice(0, 7) === m), d => d.ht), apres = U.sum(docs.filter(d => d.date.slice(0, 7) === m), d => d.ht); return {m, avant, apres}; });
  return {raw:out, resume:{mois, parMois, nouveaux:nouveaux.length, clients:new Set(Object.values(agg).map(x => x.c.code)).size, lignes:lu.lignes.length, ignorees:lu.ignorees, avecAchat:lu.avecAchat, avecVendeur:lu.avecVendeur,
    ca:U.sum(docs, d => d.ht), marge:U.sum(docs, d => d.marge)}};
};

/* ---------------- Écran (Sauvegarde & import, mode en ligne) ---------------- */
let EN_COURS = null;   // {type:'os'|'compta', ...}
Cloud.carte = () => {
  const m = C.D.meta || {}, R = C.raw || {clients:[], documents:[]};
  const p = EN_COURS;
  return `<div class="card" style="border-top-color:var(--blue)">
    <div class="card-h"><div><div class="eyebrow">Données en ligne · en attendant CODIAL</div><h3>${U.icon('refresh')} Chiffres du CRM</h3></div>${m.publieLe ? UI.tag('Publiés le ' + U.fdate(m.publieLe.slice(0, 10)), 'green') : UI.tag('Aucun chiffre en ligne', 'orange')}</div>
    <div class="grid g4" style="margin-bottom:12px">
      <div><div class="hint">Clients</div><b style="font-size:18px">${U.num(R.clients.length)}</b></div>
      <div><div class="hint">Mois client chiffrés</div><b style="font-size:18px">${U.num(R.documents.length)}</b></div>
      <div><div class="hint">Sauvegarde GIVEDIS OS</div><b>${e(m.fichierOS || '—')}</b><div class="hint">${m.importOSLe ? 'importée le ' + U.fdate(m.importOSLe.slice(0, 10)) : ''}</div></div>
      <div><div class="hint">Mois venant de la compta</div><b>${(m.comptaMois || []).length ? e(U.monthLabel(m.comptaMois[0]) + ' → ' + U.monthLabel(m.comptaMois[m.comptaMois.length - 1])) : '—'}</b></div></div>
    ${(m.moisChiffres || []).length ? `<label class="row small" style="gap:8px;margin-bottom:12px"><b>Dernier mois complet</b> (référence des comparaisons « à date ») :
      <select class="inline" onchange="ACT.cloudMois(this.value)">${(m.moisChiffres || []).slice().reverse().slice(0, 12).map(x => `<option value="${x}" ${x === m.dernierMoisComplet ? 'selected' : ''}>${U.monthLabel(x)}</option>`).join('')}</select></label>` : ''}
    <div class="grid g3">
      <div><h4 style="margin:0 0 6px">1 · Sauvegarde GIVEDIS OS</h4><p class="small" style="margin-top:0">Met à jour les clients, le CA et la marge par client et par mois. Les visites ne sont pas touchées. Les mois venant de la compta sont conservés.</p>
        <label class="btn" style="cursor:pointer">${U.icon('upload')} Importer la sauvegarde<input type="file" accept=".json" style="display:none" onchange="ACT.cloudOS(this.files[0])"></label></div>
      <div><h4 style="margin:0 0 6px">2 · Import compta annuel</h4><p class="small" style="margin-top:0">Fichier de la compta (Excel) : tous les clients, CA et achats. Pour chacun de ses mois, il remplace les chiffres de toute la société.</p>
        <label class="btn" style="cursor:pointer">${U.icon('upload')} Importer le fichier compta<input type="file" accept=".xlsx,.xls,.csv" style="display:none" onchange="ACT.cloudCompta(this.files[0])"></label></div>
      <div><h4 style="margin:0 0 6px">3 · Reprise de l'historique</h4><p class="small" style="margin-top:0">Une seule fois : visites jusqu'au ${U.fdate(FIN_HISTO)}, relances, objectifs, règles de prime, chiffres officiels, réunions… depuis la sauvegarde GIVEDIS OS.</p>
        ${m.repriseFaite ? `<div class="hint">${U.icon('check')} Faite le ${U.fdate(m.repriseFaite.slice(0, 10))}</div>` : `<label class="btn ghost" style="cursor:pointer">${U.icon('upload')} Reprendre l'historique<input type="file" accept=".json" style="display:none" onchange="ACT.cloudReprise(this.files[0])"></label>`}</div>
    </div>
    <div id="cloudMsg" style="margin-top:12px">${p ? apercu(p) : ''}</div></div>`;
};
const apercu = p => {
  if(p.type === 'os'){ const r = p.raw; return `<div class="note blue"><b>Aperçu — ${e(p.fichier)}</b><br>${U.num(r.clients.length)} clients · ${U.num(r.documents.length)} mois client chiffrés · CA ${U.eur(U.sum(r.documents.filter(d => d.date.startsWith(U.curYear())), d => d.ht))} sur ${U.curYear()}${Object.keys(p.remap).length ? ` · ${Object.keys(p.remap).length} codes client rattachés aux fiches existantes` : ''}.
    <div class="row" style="margin-top:8px"><button class="btn" onclick="ACT.cloudPublier()">${U.icon('check')} Publier ces chiffres</button><button class="btn ghost" onclick="ACT.cloudAnnuler()">Annuler</button></div></div>`; }
  const s = p.resume;
  return `<div class="note blue"><b>Aperçu — ${e(p.fichier)}</b> · ${U.num(s.lignes)} lignes lues${s.ignorees ? `, ${s.ignorees} ignorées` : ''} · ${U.num(s.clients)} clients dont ${s.nouveaux} nouveaux (rattachés au magasin) · ${s.avecAchat ? 'colonne Achat lue' : '<b>pas de colonne Achat</b> : marge au taux moyen'} · ${s.avecVendeur ? 'colonne Commercial lue' : 'pas de colonne Commercial : chiffre au propriétaire du client'}
    <table class="t" style="margin:8px 0"><thead><tr><th>Mois</th><th class="num">CA actuel</th><th class="num">CA du fichier</th><th class="num">Écart</th></tr></thead><tbody>${s.parMois.map(x => `<tr><td>${U.monthLabel(x.m)}</td><td class="num mute">${U.eur(x.avant)}</td><td class="num"><b>${U.eur(x.apres)}</b></td><td class="num">${x.apres - x.avant >= 0 ? '+' : ''}${U.eur(x.apres - x.avant)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td>Total</td><td></td><td class="num">${U.eur(s.ca)}</td><td class="num">marge ${U.eur(s.marge)} (${U.pct(s.ca ? s.marge / s.ca * 100 : 0)})</td></tr></tfoot></table>
    <div class="row"><button class="btn" onclick="ACT.cloudPublier()">${U.icon('check')} Publier ces chiffres</button><button class="btn ghost" onclick="ACT.cloudAnnuler()">Annuler</button></div></div>`;
};
const msg = h => { const b = document.getElementById('cloudMsg'); if(b) b.innerHTML = h; };
const prog = t => (i, n) => msg(`<div class="note blue">${e(t)}… ${i} / ${n}</div>`);
ACT.cloudOS = async f => { if(!f) return; msg('<div class="note blue">Lecture de la sauvegarde…</div>');
  try { const r = await Cloud.preparerOS(f); EN_COURS = {type:'os', fichier:f.name, raw:r.raw, remap:r.remap}; msg(apercu(EN_COURS)); } catch(err){ msg(`<div class="note orange">${e(err.message)}</div>`); } };
ACT.cloudCompta = async f => { if(!f) return; msg('<div class="note blue">Lecture du fichier compta…</div>');
  try { const lu = await Cloud.lireCompta(f), r = Cloud.appliquerCompta(lu, C.raw); EN_COURS = {type:'compta', fichier:f.name, raw:r.raw, resume:r.resume}; msg(apercu(EN_COURS)); } catch(err){ msg(`<div class="note orange">${e(err.message)}</div>`); } };
ACT.cloudAnnuler = () => { EN_COURS = null; App.render(); };
ACT.cloudPublier = async () => {
  if(!EN_COURS) return;
  try { await Cloud.publier(EN_COURS.raw, prog('Publication')); C.raw = EN_COURS.raw; EN_COURS = null; C.rebuild(); U.toast('Chiffres publiés : tout le monde voit les mêmes données.', 'ok'); App.refreshNav(); App.render(); }
  catch(err){ msg(`<div class="note orange">Publication impossible : ${e(err.message)}</div>`); }
};
ACT.cloudReprise = async f => {
  if(!f) return;
  try {
    const texte = await lireTexte(f), J = JSON.parse(texte); GOS.check(J);
    if(!C.raw || !C.raw.clients.length) throw new Error('Importez d\'abord la sauvegarde GIVEDIS OS (étape 1) pour que les visites soient rattachées aux clients.');
    /* Rattachement des fiches GIVEDIS OS aux codes client du CRM, par le nom */
    const tmp = GOS.convertir(J, {}), parNom = {}; C.raw.clients.forEach(c => { if(c.nomKey) parNom[c.nomKey] = c.code; });
    const vers = {}; tmp.clients.forEach(c => vers[c.code] = parNom[c.nomKey] || c.code);
    Object.keys(GOS.ficheVersGroupe || {}).forEach(k => GOS.ficheVersGroupe[k] = vers[GOS.ficheVersGroupe[k]] || GOS.ficheVersGroupe[k]);
    U.confirm(`Reprendre l'historique de « ${e(f.name)} » ? Les visites jusqu'au ${U.fdate(FIN_HISTO)}, les relances ouvertes, les objectifs, les règles de prime, les chiffres officiels et les réunions remplacent ce qui est en ligne. À faire une seule fois, avant que l'équipe commence à saisir.`, async () => {
      try { const r = await Cloud.reprise(J, prog('Reprise'));
        C.raw.meta.repriseFaite = new Date().toISOString(); await db().doc('codial/meta').set({repriseFaite:C.raw.meta.repriseFaite}, {merge:true});
        await S.init(); C.rebuild(); U.toast(`Historique repris : ${r.visites} visites, ${r.relances} relances.`, 'ok'); App.refreshNav(); App.render(); }
      catch(err){ msg(`<div class="note orange">Reprise impossible : ${e(err.message)}</div>`); }
    }, 'Reprendre');
  } catch(err){ msg(`<div class="note orange">${e(err.message)}</div>`); }
};
ACT.cloudMois = async mk => { C.raw.meta.dernierMoisComplet = mk; C.raw.meta.dernierMoisChoisi = mk; await db().doc('codial/meta').set({dernierMoisComplet:mk, dernierMoisChoisi:mk}, {merge:true}); C.rebuild(); App.render(); };

/* =====================================================================
   SAUVEGARDE MENSUELLE (saisies) — en ligne + ordinateur + Google Drive
   Rappel à l'administrateur à partir du 1er vendredi du mois, à chaque
   ouverture, tant que la sauvegarde du mois n'est pas faite.
   En ligne : crm_sauvegardes/{AAAA-MM} (+ parts/{i}), 12 dernières gardées.
   ===================================================================== */
const SAUV = 'crm_sauvegardes', GARDER = 12, PART = 800000;
const DRIVE_DOSSIER = 'GIVEDIS CRM - Sauvegardes';
Cloud.premierVendredi = mk => { const d = new Date(mk + '-01T12:00:00'); while(d.getDay() !== 5) d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); };
Cloud.sauvegardes = null;
Cloud.listerSauvegardes = async () => {
  if(!Cloud.actif() || !A.isAdmin()) return [];
  const s = await db().collection(SAUV).get();
  Cloud.sauvegardes = s.docs.map(d => Object.assign({id:d.id}, d.data())).sort((a, b) => b.id.localeCompare(a.id));
  return Cloud.sauvegardes;
};
Cloud.rappelDu = () => {
  if(!Cloud.actif() || !A.isAdmin() || !Cloud.sauvegardes) return false;
  const mk = U.curMk();
  return U.todayIso() >= Cloud.premierVendredi(mk) && !Cloud.sauvegardes.some(x => x.id === mk);
};
/* Jeton Google Drive (accès limité aux fichiers créés par le CRM) — demandé au clic */
const jetonDrive = async () => {
  const p = new firebase.auth.GoogleAuthProvider();
  p.addScope('https://www.googleapis.com/auth/drive.file');
  p.setCustomParameters({login_hint:CONFIG.ADMIN_EMAIL});
  const u = firebase.auth().currentUser;
  const r = await u.reauthenticateWithPopup(p);
  return r.credential && r.credential.accessToken;
};
const drive = async (jeton, url, opts={}) => { const r = await fetch(url, Object.assign({}, opts, {headers:Object.assign({Authorization:'Bearer ' + jeton}, opts.headers || {})})); if(!r.ok) throw new Error('Google Drive : ' + r.status + ' ' + (await r.text()).slice(0, 160)); return r.json(); };
const versDrive = async (jeton, nom, texte) => {
  const q = encodeURIComponent(`name='${DRIVE_DOSSIER}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
  const l = await drive(jeton, 'https://www.googleapis.com/drive/v3/files?q=' + q + '&fields=files(id)');
  let dossier = l.files && l.files[0] && l.files[0].id;
  if(!dossier) dossier = (await drive(jeton, 'https://www.googleapis.com/drive/v3/files?fields=id', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({name:DRIVE_DOSSIER, mimeType:'application/vnd.google-apps.folder'})})).id;
  const b = 'gcrm' + Date.now(), corps = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name:nom, parents:[dossier], mimeType:'application/json'})}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${texte}\r\n--${b}--`;
  return drive(jeton, 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink', {method:'POST', headers:{'Content-Type':'multipart/related; boundary=' + b}, body:corps});
};
Cloud.sauvegarder = async () => {
  if(!A.isAdmin()) throw new Error('Réservé à l\'administrateur.');
  const res = {drive:null, driveErr:null};
  /* 1. Google Drive : l'autorisation doit être demandée tout de suite après le clic */
  let jeton = null;
  try { jeton = await jetonDrive(); } catch(err){ res.driveErr = err.code === 'auth/popup-closed-by-user' ? 'fenêtre Google fermée' : (err.message || String(err)); }
  /* 2. Contenu : toutes les saisies + la liste des comptes (sans mot de passe) */
  const comptes = (await A.list()).map(u => { const x = Object.assign({}, u); delete x.hash; return x; });
  const mk = U.curMk(), le = new Date().toISOString();
  const texte = JSON.stringify({app:'GIVEDIS CRM', type:'sauvegarde mensuelle', mois:mk, exportedAt:le, par:A.current.nom, comptes, data:S.d});
  const nom = 'givedis-crm-sauvegarde-' + U.todayIso() + '.json';
  /* 3. En ligne, en morceaux (limite de 1 Mo par document) */
  const parts = []; for(let i = 0; i < texte.length; i += PART) parts.push(texte.slice(i, i + PART));
  const ref = db().collection(SAUV).doc(mk);
  const anc = await ref.collection('parts').get();
  const ops = anc.docs.map(d => ({ref:d.ref, del:true}));
  parts.forEach((t, i) => ops.push({ref:ref.collection('parts').doc(String(i).padStart(3, '0')), data:{t}}));
  await ecrireLot(ops);
  const info = {le, par:A.current.nom, nbParts:parts.length, taille:texte.length, visites:S.d.visites.length, relances:S.d.relances.length, notes:S.d.notes.length, fichier:nom};
  /* 4. Copie Google Drive */
  if(jeton){ try { res.drive = await versDrive(jeton, nom, texte); info.drive = res.drive.webViewLink || res.drive.id; } catch(err){ res.driveErr = err.message; } }
  await ref.set(info);
  /* 5. Ordinateur */
  U.download(nom, texte, 'application/json');
  /* 6. On garde les 12 dernières */
  const toutes = await Cloud.listerSauvegardes();
  for(const x of toutes.slice(GARDER)){ const p = await db().collection(SAUV).doc(x.id).collection('parts').get(); await ecrireLot(p.docs.map(d => ({ref:d.ref, del:true})).concat([{ref:db().collection(SAUV).doc(x.id), del:true}])); }
  await Cloud.listerSauvegardes();
  return Object.assign(res, info);
};
Cloud.restaurer = async id => {
  const p = await db().collection(SAUV).doc(id).collection('parts').get();
  const texte = p.docs.sort((a, b) => a.id.localeCompare(b.id)).map(d => d.data().t).join('');
  const o = JSON.parse(texte);
  await S.importJSON(o);
  return o;
};
ACT.sauvegarder = async () => {
  U.toast('Sauvegarde en cours…');
  try {
    const r = await Cloud.sauvegarder();
    U.toast(`Sauvegarde du mois faite : en ligne, sur ton ordinateur${r.drive ? ' et sur Google Drive' : ''}.`, 'ok');
    if(r.driveErr) U.toast('Copie Google Drive non faite : ' + e(r.driveErr), 'bad');
    App.refreshNav(); App.render();
  } catch(err){ U.toast('Sauvegarde impossible : ' + e(err.message), 'bad'); }
};
ACT.restaurerSauv = id => U.confirm(`Restaurer la sauvegarde ${e(id)} ? Toutes les saisies actuelles (visites, relances, notes, objectifs, règles…) seront remplacées par celles de cette sauvegarde.`, async () => {
  try { U.toast('Restauration en cours…'); await Cloud.restaurer(id); U.toast('Sauvegarde restaurée.', 'ok'); App.refreshNav(); App.render(); }
  catch(err){ U.toast('Restauration impossible : ' + e(err.message), 'bad'); }
}, 'Restaurer');
Cloud.carteSauvegardes = () => {
  const l = Cloud.sauvegardes || [], mk = U.curMk(), fait = l.some(x => x.id === mk);
  return `<div class="card" style="border-top-color:${fait ? 'var(--green)' : 'var(--orange)'}"><div class="card-h"><div><div class="eyebrow">Chaque 1er vendredi du mois · en ligne + ordinateur + Google Drive (${e(CONFIG.ADMIN_EMAIL)})</div><h3>${U.icon('save')} Sauvegarde mensuelle des saisies</h3></div>
      ${fait ? UI.tag('Faite ce mois-ci', 'green') : UI.tag(U.todayIso() >= Cloud.premierVendredi(mk) ? 'À faire' : 'Prochaine le ' + U.fdate(Cloud.premierVendredi(mk)), 'orange')}</div>
    <p class="small" style="margin-top:0">Enregistre toutes les saisies (visites, relances, notes, objectifs, règles de prime, chiffres officiels, réunions, clôtures, portefeuilles, transferts) et la liste des comptes. Les 12 dernières restent en ligne. Les chiffres (CA, marge) se reconstruisent depuis la sauvegarde GIVEDIS OS ou le fichier compta.</p>
    <button class="btn" onclick="ACT.sauvegarder()">${U.icon('save')} Faire la sauvegarde ${fait ? 'de nouveau' : 'du mois'}</button>
    ${l.length ? `<table class="t" style="margin-top:12px"><thead><tr><th>Mois</th><th>Faite le</th><th>Par</th><th class="num">Visites</th><th>Google Drive</th><th></th></tr></thead><tbody>${l.map(x => `<tr><td><b>${U.monthLabel(x.id)}</b></td><td>${U.fdate((x.le || '').slice(0, 10))} ${(x.le || '').slice(11, 16)}</td><td>${e(x.par || '')}</td><td class="num">${U.num(x.visites || 0)}</td>
      <td>${x.drive ? (String(x.drive).startsWith('http') ? `<a href="${e(x.drive)}" target="_blank" rel="noopener">ouvrir</a>` : UI.tag('copiée', 'green')) : '<span class="mute">—</span>'}</td><td class="num"><button class="btn ghost sm" onclick="ACT.restaurerSauv('${x.id}')">Restaurer</button></td></tr>`).join('')}</tbody></table>` : '<p class="hint" style="margin-top:10px">Aucune sauvegarde en ligne pour l\'instant.</p>'}</div>`;
};
})();
