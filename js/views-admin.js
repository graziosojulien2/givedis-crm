/* =====================================================================
   GIVEDIS CRM — ADMINISTRATION
   Utilisateurs & droits · Connexion CODIAL · Sauvegarde & import
   ===================================================================== */
(function(){
'use strict';
const e = U.esc;
const V = window.VIEWS, ACT = window.ACT;

/* =================== UTILISATEURS & DROITS =================== */
let USERS_CACHE = null;
V.utilisateurs = {eyebrow:'Administration', title:'Utilisateurs & droits',
  render(){
    if(!USERS_CACHE){ A.list().then(l => { USERS_CACHE = l.filter(u => !u.remplacePar); App.render(); }); return U.empty('Chargement des comptes…', 'users'); }
    const l = USERS_CACHE;
    const peri = u => u.preset === 'admin' ? 'Tout' : !u.perimetre || u.perimetre.mode === 'tous' ? 'Tous les clients' : u.perimetre.mode === 'siens' ? 'Ses clients' + (u.commercial ? ' (' + C.nomCom(u.commercial) + ')' : ' — <span class="bad-t">aucun commercial lié</span>') : 'Clients de ' + (u.perimetre.coms || []).map(C.nomCom).join(', ');
    return `<div class="filters"><span class="hint">Chaque compte a un identifiant et un mot de passe. Vous choisissez ce qu'il voit (rubriques), ce qu'il peut saisir, et quelles données (périmètre).</span><span class="spacer"></span>
      <button class="btn orange" onclick="ACT.user()">${U.icon('plus')} Nouveau compte</button></div>
    <div class="card flush">${UI.table('users', l, [
      {key:'nom', label:'Nom', fmt:u => `<div class="row" style="gap:10px;flex-wrap:nowrap">${UI.avatar(u, 30)}<div><b>${e(u.nom || '')}</b>${u.id === A.current.id ? ' ' + UI.tag('vous', 'blue') : ''}<div class="hint mono">${e(u.login)}</div></div></div>`, get:u => u.nom},
      {key:'preset', label:'Profil', fmt:u => UI.tag((A.PRESETS[u.preset] || {}).label || 'Personnalisé', u.preset === 'admin' ? 'orange' : u.preset === 'direction' ? 'blue' : u.preset === 'commercial' ? 'green' : 'kraft'), get:u => u.preset},
      {key:'peri', label:'Périmètre', fmt:peri, get:u => (u.perimetre || {}).mode},
      {key:'rub', label:'Rubriques', num:true, fmt:u => u.preset === 'admin' ? 'toutes' : (u.rubriques || []).length + ' / ' + A.RUBRIQUES.length, get:u => (u.rubriques || []).length},
      {key:'mg', label:'Marges', fmt:u => u.preset === 'admin' || u.voirMarges !== false ? UI.tag('visibles', 'green') : UI.tag('masquées'), get:u => u.voirMarges ? 1 : 0},
      {key:'actif', label:'État', fmt:u => u.actif === false ? UI.tag('désactivé', 'red') : UI.tag('actif', 'green'), get:u => u.actif === false ? 0 : 1}
    ], {all:true, sort:'preset', dir:1, onclick:u => `ACT.user('${u.id}')`})}</div>
    <div class="card"><h3 style="margin-bottom:8px">Comment fonctionnent les droits</h3>
      <div class="grid g2"><div><div class="chk-g">Niveau 1 — Rubriques et saisies</div><p class="small" style="margin:0">Les rubriques cochées apparaissent dans le menu et dans les onglets de la fiche client. Les saisies cochées autorisent la modification (objectifs, visites, relances…). Une rubrique ouverte sans la saisie correspondante reste en consultation.</p></div>
      <div><div class="chk-g">Niveau 2 — Périmètre de données</div><p class="small" style="margin:0">« Ses clients » limite toutes les données (clients, documents CODIAL, visites, primes…) au commercial lié au compte. L'option « voir les marges » masque aussi les prix d'achat, coefficients et taux de marge partout.</p></div></div>
      ${CONFIG.SOURCE === 'firebase' ? '' : `<div class="note" style="margin-top:12px">En production, ces droits seront aussi vérifiés par le serveur (règles Firestore) : un compte ne pourra pas lire une donnée hors de ses droits, même en bidouillant la page.</div>`}</div>`;
  }
};
ACT.user = id => {
  const u = id ? USERS_CACHE.find(x => x.id === id) : Object.assign({login:'', nom:'', preset:'commercial', commercial:'', actif:true}, JSON.parse(JSON.stringify(A.PRESETS.commercial)));
  const coms = C.raw ? C.raw.commerciaux : C.D.commerciaux;
  const p = u.perimetre || {mode:'tous', coms:[]};
  const isFb = CONFIG.SOURCE === 'firebase';
  U.modal(`<h3>${id ? 'Modifier le compte' : 'Nouveau compte'}</h3>
    <div class="grid g2"><label class="f"><span>Nom affiché</span><input id="uNom" value="${e(u.nom || '')}" placeholder="Prénom Nom"></label>
      <label class="f"><span>${isFb ? 'Adresse e-mail (identifiant)' : 'Identifiant'}</span><input id="uLogin" value="${e(u.login || '')}" ${id && isFb ? 'disabled' : ''} placeholder="${isFb ? 'prenom.nom@givedis.fr' : 'prenom'}"></label></div>
    <div class="grid g2"><label class="f"><span>${id ? (isFb ? 'Mot de passe' : 'Nouveau mot de passe (laisser vide pour ne pas changer)') : 'Mot de passe (6 caractères min.)'}</span>${id && isFb && String(u.login).includes('@') ? `<button class="btn ghost" onclick="ACT.resetPw('${id}')">${U.icon('mail')} Envoyer un e-mail de réinitialisation</button>` : id && isFb ? `<div class="row" style="flex-wrap:nowrap"><input id="uPassR" type="text" autocomplete="new-password" placeholder="nouveau mot de passe"><button class="btn ghost" onclick="ACT.resetPw('${id}', document.getElementById('uPassR').value)">Changer</button></div>` : `<input id="uPass" type="text" autocomplete="new-password" placeholder="${id ? 'inchangé' : ''}">`}</label>
      <label class="f"><span>Personne (demandes de congé, avatar)</span><select id="uPers"><option value="">— Compte partagé / aucune —</option>${(CONFIG.PERSONNES || []).map(p => `<option value="${p[0]}" ${u.personne === p[0] ? 'selected' : ''}>${e(p[1])}</option>`).join('')}</select></label>
      <label class="f"><span>Commercial lié (pour « ses clients » et les primes)</span><select id="uCom"><option value="">— Aucun —</option>${coms.map(c => `<option value="${c.code}" ${u.commercial === c.code ? 'selected' : ''}>${e(c.nom)}</option>`).join('')}</select></label></div>
    <label class="f"><span>Profil de départ</span><select id="uPreset" onchange="ACT.applyPreset(this.value)">${Object.entries(A.PRESETS).map(([k, v]) => `<option value="${k}" ${u.preset === k ? 'selected' : ''}>${v.label}</option>`).join('')}<option value="perso" ${!A.PRESETS[u.preset] ? 'selected' : ''}>Personnalisé</option></select></label>
    <div id="uDroits" style="${u.preset === 'admin' ? 'opacity:.45;pointer-events:none' : ''}">
      <div class="chk-g">Niveau 1 — Rubriques visibles</div>
      ${A.GROUPES.map(g => `<div class="hint" style="margin:6px 0 2px;font-weight:600">${g.label}</div><div class="perm-grid">${A.RUBRIQUES.filter(r => r.g === g.id).map(r => `<label><input type="checkbox" class="uR" value="${r.id}" ${(u.rubriques || []).includes(r.id) ? 'checked' : ''} onchange="ACT.markPerso()"> ${r.label}</label>`).join('')}</div>`).join('')}
      <div class="chk-g">Saisies autorisées</div><div class="perm-grid">${A.EDITS.map(x => `<label><input type="checkbox" class="uE" value="${x.id}" ${(u.edits || []).includes(x.id) ? 'checked' : ''} onchange="ACT.markPerso()"> ${x.label}</label>`).join('')}</div>
      <div class="chk-g">Niveau 2 — Périmètre des données</div>
      <div class="perm-grid"><label><input type="radio" name="uP" value="tous" ${p.mode === 'tous' ? 'checked' : ''} onchange="ACT.markPerso()"> Tous les clients</label><label><input type="radio" name="uP" value="siens" ${p.mode === 'siens' ? 'checked' : ''} onchange="ACT.markPerso()"> Uniquement ses clients</label><label><input type="radio" name="uP" value="liste" ${p.mode === 'liste' ? 'checked' : ''} onchange="ACT.markPerso()"> Clients de certains commerciaux :</label></div>
      <div class="perm-grid" style="padding-left:22px">${coms.map(c => `<label><input type="checkbox" class="uPC" value="${c.code}" ${(p.coms || []).includes(c.code) ? 'checked' : ''}> ${e(c.nom)}</label>`).join('')}</div>
      <label class="row" style="gap:8px;margin-top:8px"><input type="checkbox" id="uMg" ${u.voirMarges !== false ? 'checked' : ''} onchange="ACT.markPerso()"> Voir les marges, prix d'achat et coefficients</label>
    </div>
    <label class="row" style="gap:8px;margin:12px 0"><input type="checkbox" id="uActif" ${u.actif !== false ? 'checked' : ''}> Compte actif</label>
    <div class="row between">${id && id !== A.current.id ? `<button class="btn ghost" onclick="ACT.delUser('${id}')">${U.icon('trash')} ${isFb ? 'Désactiver' : 'Supprimer'}</button>` : '<span></span>'}
      <span class="row"><button class="btn ghost" onclick="U.closeModal()">Annuler</button><button class="btn" onclick="ACT.saveUser('${id || ''}')">${U.icon('check')} Enregistrer</button></span></div>`, {wide:true});
};
ACT.applyPreset = k => {
  const box = document.getElementById('uDroits'); box.style.opacity = k === 'admin' ? .45 : 1; box.style.pointerEvents = k === 'admin' ? 'none' : '';
  const P = A.PRESETS[k]; if(!P) return;
  document.querySelectorAll('.uR').forEach(x => x.checked = P.rubriques.includes(x.value));
  document.querySelectorAll('.uE').forEach(x => x.checked = P.edits.includes(x.value));
  document.querySelectorAll('[name=uP]').forEach(x => x.checked = x.value === P.perimetre.mode);
  document.getElementById('uMg').checked = P.voirMarges;
};
ACT.markPerso = () => { const s = document.getElementById('uPreset'); if(s.value !== 'admin') s.value = 'perso'; };
ACT.saveUser = async id => {
  const g = x => document.getElementById(x);
  const old = id ? USERS_CACHE.find(x => x.id === id) : {};
  const preset = g('uPreset').value;
  const mode = (document.querySelector('[name=uP]:checked') || {}).value || 'tous';
  const u = Object.assign({}, old, {id: id || null, nom:g('uNom').value.trim(), login: g('uLogin').value.trim().toLowerCase(), preset,
    commercial: g('uCom').value || null, personne: g('uPers') ? (g('uPers').value || null) : (old.personne || null),
    rubriques:[...document.querySelectorAll('.uR:checked')].map(x => x.value), edits:[...document.querySelectorAll('.uE:checked')].map(x => x.value),
    perimetre:{mode, coms:[...document.querySelectorAll('.uPC:checked')].map(x => x.value)}, voirMarges:g('uMg').checked, actif:g('uActif').checked});
  if(!u.nom) return U.toast('Nom obligatoire.', 'bad');
  if(mode === 'siens' && !u.commercial && preset !== 'admin') return U.toast('« Ses clients » nécessite un commercial lié.', 'bad');
  if(id === A.current.id && preset !== 'admin') return U.toast('Vous ne pouvez pas retirer vos propres droits d\'administrateur.', 'bad');
  const pw = g('uPass') ? g('uPass').value : '';
  if(pw && pw.length < 6) return U.toast('Mot de passe : 6 caractères minimum.', 'bad');
  try { await A.save(u, pw); USERS_CACHE = null; U.closeModal(); U.toast('Compte enregistré.', 'ok'); App.render(); }
  catch(err){ U.toast(e(err.message), 'bad'); }
};
ACT.resetPw = async (id, pw) => { const u = USERS_CACHE.find(x => x.id === id); try { const r = await A.resetPassword(u, pw); U.toast(r === 'mail' ? 'E-mail de réinitialisation envoyé à ' + e(u.login) : 'Mot de passe changé.', 'ok'); if(r !== 'mail'){ USERS_CACHE = null; U.closeModal(); App.render(); } } catch(err){ U.toast(e(err.message), 'bad'); } };
ACT.delUser = id => U.confirm('Supprimer ce compte ? La personne ne pourra plus se connecter.', async () => { try { await A.remove(id); USERS_CACHE = null; U.closeModal(); App.render(); } catch(err){ U.toast(e(err.message), 'bad'); } }, 'Supprimer');

/* =================== CONNEXION CODIAL =================== */
V.connexion = {eyebrow:'Administration', title:'Connexion CODIAL', render(){
  const m = C.D.meta || {}, demo = m.source !== 'firebase', R = C.raw || C.D;
  const vol = [['Clients', R.clients.length], ['Articles', R.articles.length], ['Fournisseurs', R.fournisseurs.length], ['Devis', R.documents.filter(d => d.type === 'DE').length], ['Commandes', R.documents.filter(d => d.type === 'CC').length], ['Bons de livraison', R.documents.filter(d => d.type === 'BL').length], ['Factures', R.documents.filter(d => d.type === 'FA').length], ['Avoirs', R.documents.filter(d => d.type === 'AV').length], ['Règlements', R.reglements.length], ['Achats', R.achats.length]];
  const steps = [
    ['Accord de la direction GIVEDIS', 'Les données sortent de CODIAL vers le CRM, en lecture seule.', false],
    ['Export automatique dans CODIAL', 'Programmer chaque nuit l\'export des clients, articles, tarifs, documents de vente, règlements et achats (CSV ou Excel) dans un dossier du serveur.', false],
    ['Échantillon d\'export', 'Quelques fichiers réels pour caler la correspondance des colonnes (outil ci-dessous).', false],
    ['Projet Firebase', 'Créer ou réutiliser un projet, activer Authentication (e-mail / mot de passe) et Firestore, publier firestore.rules, renseigner js/config.js.', false],
    ['Script de synchronisation', 'Installé sur le serveur GIVEDIS : lit les exports, les convertit au format du CRM et les envoie dans Firestore.', false],
    ['Bascule', 'Passer SOURCE à « firebase », créer les comptes réels, importer les saisies de GIVEDIS OS.', false]
  ];
  return `<div class="grid g21">
    <div class="card"><div class="card-h"><h3>${U.icon('plug')} État de la connexion</h3>${demo ? UI.tag('Démonstration', 'yellow') : UI.tag('Connecté', 'green')}</div>
      ${demo ? `<div class="note orange" style="margin-bottom:14px">Le CRM tourne aujourd'hui sur des <b>données CODIAL fictives</b> mais réalistes, générées au format exact attendu. Tous les écrans sont prêts : au branchement, seule la « prise CODIAL » (js/codial.js) et le script de synchronisation entrent en jeu.</div>`
        : `<dl class="dl-grid" style="margin-bottom:14px"><dt>Dernière synchronisation</dt><dd>${U.fdate((m.derniereSynchro || '').slice(0, 10))} à ${(m.derniereSynchro || '').slice(11, 16)}</dd><dt>Historique depuis</dt><dd>${U.fdate(m.debut)}</dd></dl>`}
      <div class="grid g5">${vol.map(([l, n]) => `<div><div class="hint">${l}</div><b style="font-size:18px">${U.num(n)}</b></div>`).join('')}</div></div>
    <div class="card"><h3 style="margin-bottom:10px">Étapes du branchement</h3>
      ${steps.map((s, i) => `<div class="row" style="align-items:flex-start;gap:10px;margin-bottom:10px;flex-wrap:nowrap"><span class="avatar" style="width:26px;height:26px;font-size:13px;background:${s[2] ? 'var(--green)' : 'var(--steel-400)'}">${i + 1}</span><div><b>${s[0]}</b><div class="hint">${s[1]}</div></div></div>`).join('')}</div>
  </div>
  <div class="card"><div class="card-h"><div><div class="eyebrow">Préparer le branchement</div><h3>Lire un fichier d'export CODIAL</h3></div></div>
    <p class="small" style="margin-top:0">Déposez un export CODIAL (CSV) pour voir ses colonnes et ses premières lignes. Rien n'est envoyé ni enregistré : c'est seulement pour préparer la correspondance avec le CRM.</p>
    <input type="file" accept=".csv,.txt" onchange="ACT.previewCsv(this.files[0])" style="max-width:420px">
    <div id="csvPrev" style="margin-top:14px"></div></div>
  <div class="card"><h3 style="margin-bottom:10px">Données attendues par le CRM</h3>
    <div class="tbl-wrap"><table class="t"><thead><tr><th>Bloc</th><th>Champs principaux</th></tr></thead><tbody>
      <tr><td><b>Clients</b></td><td class="small">code, nom, catégorie, adresse, CP, ville, téléphone, e-mail, contact, SIRET, code commercial, date de création, mode de règlement, plafond d'encours, remises par famille, catégorie tarifaire</td></tr>
      <tr><td><b>Articles & tarifs</b></td><td class="small">référence, désignation, famille, marque, fournisseur, unité, tarifs datés (prix de vente, prix d'achat), stock, stock mini, emplacement, CMUP</td></tr>
      <tr><td><b>Documents de vente</b></td><td class="small">type (devis, commande, BL, facture, avoir), numéro, date, client, commercial, référence chantier, statut, document d'origine, échéance + lignes : référence, désignation, quantité, PU brut, remise, PU net, PA</td></tr>
      <tr><td><b>Règlements</b></td><td class="small">numéro, date, client, facture réglée, montant, mode</td></tr>
      <tr><td><b>Achats</b></td><td class="small">commandes, réceptions et factures fournisseurs : numéro, date, fournisseur, statut, lignes</td></tr>
    </tbody></table></div></div>`;
}};
ACT.previewCsv = f => {
  if(!f) return;
  const rd = new FileReader();
  rd.onload = () => {
    let txt = rd.result; if(txt.includes('�')){ const r2 = new FileReader(); r2.onload = () => show(r2.result); r2.readAsText(f, 'windows-1252'); return; }
    show(txt);
  };
  const show = txt => {
    const lines = txt.split(/\r?\n/).filter(l => l.trim()).slice(0, 12);
    const sep = [';', '\t', ',', '|'].map(s => [s, (lines[0].match(new RegExp('\\' + s, 'g')) || []).length]).sort((a, b) => b[1] - a[1])[0][0];
    const split = l => { const out = []; let cur = '', q = false; for(const ch of l){ if(ch === '"') q = !q; else if(ch === sep && !q){ out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
    const rows = lines.map(split), head = rows[0];
    document.getElementById('csvPrev').innerHTML = `<div class="hint" style="margin-bottom:8px">${e(f.name)} · séparateur « ${sep === '\t' ? 'tabulation' : sep} » · ${head.length} colonnes</div>
      <div class="tbl-wrap" style="border:1px solid var(--line);border-radius:6px;max-height:360px"><table class="t"><thead><tr>${head.map(h => `<th>${e(h)}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map(r => `<tr>${head.map((_, i) => `<td class="small">${e(r[i] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  };
  rd.readAsText(f, 'utf-8');
};

/* =================== SAUVEGARDE & IMPORT =================== */
V.sauvegarde = {eyebrow:'Administration', title:'Sauvegarde & import', after(){
    if(C.D.meta.source !== 'givedis-os' && CONFIG.SOURCE !== 'firebase') GOS.fichierPresent().then(f => { const el = document.getElementById('gosReprendre'); if(f && el) el.innerHTML = ` <button class="btn ghost" onclick="ACT.gosReprendre()">${U.icon('refresh')} Reprendre la sauvegarde du ${U.fdate((f.chargeLe || '').slice(0, 10))} (${e(f.nom)})</button>`; });
  }, render(){
  const d = S.d, m = C.D.meta || {}, test = m.source === 'givedis-os';
  const R = C.raw || C.D;
  const carteTest = CONFIG.SOURCE === 'firebase' ? '' : `<div class="card" style="border-top-color:var(--orange)">
    <div class="card-h"><div><div class="eyebrow">En attendant CODIAL</div><h3>${U.icon('refresh')} Tester avec les données GIVEDIS OS</h3></div>${test ? UI.tag('Mode test actif', 'orange') : UI.tag('Démonstration', '')}</div>
    ${test ? `<div class="grid g4" style="margin-bottom:14px">
        <div><div class="hint">Sauvegarde</div><b>${e(m.fichier || '')}</b><div class="hint">chargée le ${U.fdate((m.chargeLe || '').slice(0, 10))}</div></div>
        <div><div class="hint">Clients</div><b style="font-size:18px">${U.num(R.clients.length)}</b></div>
        <div><div class="hint">Mois client chiffrés</div><b style="font-size:18px">${U.num(R.documents.length)}</b></div>
        <div><div class="hint">Visites reprises</div><b style="font-size:18px">${U.num(d.visites.length)}</b></div></div>
      <label class="row small" style="gap:8px;margin-bottom:10px"><b>Dernier mois complet</b> (référence des comparaisons « à date », de l'atterrissage et des périodes) :
        <select class="inline" onchange="localStorage.setItem('gcrm_gos_mois', this.value); location.reload()">${(m.moisChiffres || []).slice().reverse().slice(0, 12).map(x => `<option value="${x}" ${x === m.dernierMoisComplet ? 'selected' : ''}>${U.monthLabel(x)}${x === m.moisPartiel ? ' (partiel)' : ''}</option>`).join('')}</select>
        ${m.moisPartiel ? `<span class="tag orange">${U.monthLabel(m.moisPartiel)} paraît incomplet : écarté par défaut</span>` : ''}</label>
      <p class="small" style="margin-top:0">Le CRM tourne sur ta sauvegarde GIVEDIS OS. Les saisies faites dans ce mode (objectifs, visites, notes…) restent séparées de la démo. Pour actualiser, charge une sauvegarde plus récente : les saisies seront reprises de nouveau depuis GIVEDIS OS.</p>
      <div class="row"><label class="btn ghost" style="cursor:pointer">${U.icon('upload')} Charger une sauvegarde plus récente<input type="file" accept=".json" style="display:none" onchange="ACT.gosCharger(this.files[0])"></label>
        <button class="btn ghost" onclick="ACT.gosQuitter()">${U.icon('arrowL')} Revenir aux données de démonstration</button>
        <button class="btn ghost" onclick="U.confirm('Supprimer de ce poste la sauvegarde GIVEDIS OS et les saisies du mode test ?', ACT.gosOublier, 'Supprimer')">${U.icon('trash')} Supprimer le fichier de ce poste</button></div>`
    : `<p class="small" style="margin-top:0">Charge la sauvegarde JSON de GIVEDIS OS (onglet <i>Sauvegarde</i> → télécharger) : le CRM bascule sur tes vrais clients, leur CA et leur marge mois par mois, l'historique compta, les visites, les objectifs et les primes. Le fichier reste sur ce poste ; GIVEDIS OS n'est pas modifié. Les rubriques qui demandent le détail CODIAL (devis, commandes, factures, articles, prix, règlements, achats) sont masquées pendant le test.</p>
      ${C.raw && GOS.fichierConnu ? '' : ''}<label class="btn" style="cursor:pointer">${U.icon('upload')} Charger la sauvegarde GIVEDIS OS<input type="file" accept=".json" style="display:none" onchange="ACT.gosCharger(this.files[0])"></label>
      <span id="gosReprendre"></span>`}
    <div id="gosMsg" style="margin-top:10px"></div></div>`;
  return (CONFIG.SOURCE === 'firebase' && A.isAdmin() ? Cloud.carteSauvegardes() + Cloud.carte() : '') + carteTest + `<div class="grid g3">
    <div class="card"><h3 style="margin-bottom:8px">${U.icon('download')} Sauvegarder les saisies</h3>
      <p class="small">Télécharge un fichier avec tout ce qui est saisi à la main : objectifs, ${d.visites.length} visites, ${d.relances.length} relances, ${d.notes.length} notes, règles de prime, corrections officielles, coûts, commentaires. Les données CODIAL n'y sont pas (elles restent dans CODIAL).</p>
      <button class="btn" onclick="U.download('givedis-crm-saisies-${U.todayIso()}.json', S.exportJSON(), 'application/json')">${U.icon('download')} Télécharger la sauvegarde</button></div>
    <div class="card"><h3 style="margin-bottom:8px">${U.icon('upload')} Restaurer une sauvegarde</h3>
      <p class="small">Remplace toutes les saisies actuelles par celles du fichier choisi.</p>
      <input type="file" accept=".json" onchange="ACT.restore(this.files[0])"></div>
    ${CONFIG.SOURCE === 'firebase' ? '' : `<div class="card" style="border-top:5px solid var(--orange)"><h3 style="margin-bottom:8px">${U.icon('refresh')} Reprendre GIVEDIS OS</h3>
      <p class="small">Importe la sauvegarde JSON de GIVEDIS OS (onglet <i>Sauvegarde</i> de l'ancienne appli) : objectifs, visites, relances, règles de prime, chiffres officiels et coûts de rentabilité. Les visites sont rattachées aux clients CODIAL par leur nom. GIVEDIS OS n'est pas modifié.</p>
      <input type="file" accept=".json" onchange="ACT.importOS(this.files[0])"><div id="osRes" style="margin-top:10px"></div></div>`}
  </div>
  ${CONFIG.SOURCE !== 'firebase' ? `<div class="card"><h3 style="margin-bottom:8px">Mode démonstration</h3><p class="small">Efface les saisies et les comptes de ce poste pour repartir des données d'exemple.</p>
    <button class="btn danger" onclick="U.confirm('Effacer toutes les saisies et les comptes de démonstration de ce poste ?', S.resetDemo, 'Réinitialiser')">${U.icon('trash')} Réinitialiser la démo</button></div>` : ''}`;
}};
ACT.gosCharger = f => {
  if(!f) return;
  const box = document.getElementById('gosMsg'); if(box) box.innerHTML = '<div class="note blue">Lecture de la sauvegarde…</div>';
  const r = new FileReader();
  r.onload = async () => {
    try { await GOS.activer(r.result, f.name); U.toast('Sauvegarde chargée : bascule sur les données GIVEDIS OS…', 'ok'); setTimeout(() => { location.hash = '#/dashboard'; location.reload(); }, 600); }
    catch(err){ if(box) box.innerHTML = `<div class="note orange">${e(err.message)}</div>`; }
  };
  r.readAsText(f, 'utf-8');
};
ACT.gosQuitter = async () => { await GOS.desactiver(); location.hash = '#/dashboard'; location.reload(); };
ACT.gosReprendre = () => { localStorage.setItem('gcrm_source', 'givedis-os'); location.hash = '#/dashboard'; location.reload(); };
ACT.gosOublier = async () => { await GOS.oublier(); location.hash = '#/dashboard'; location.reload(); };
const readJson = f => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => { try { ok(JSON.parse(r.result)); } catch(x){ ko(new Error('Fichier JSON illisible.')); } }; r.readAsText(f); });
ACT.restore = async f => { if(!f) return; try { const o = await readJson(f); U.confirm('Remplacer toutes les saisies actuelles par celles de ce fichier ?', async () => { await S.importJSON(o); U.toast('Sauvegarde restaurée.', 'ok'); App.refreshNav(); App.render(); }, 'Restaurer'); } catch(err){ U.toast(e(err.message), 'bad'); } };
ACT.importOS = async f => {
  if(!f) return;
  try {
    const o = await readJson(f); const r = S.importGivedisOS(o);
    if(CONFIG.SOURCE === 'firebase'){ for(const s of ['objectifs','primes','officiels','rentabilite','settings']) await S.save(s); for(const k of ['visites','relances']) for(const it of S.d[k].filter(x => x.source === 'GIVEDIS OS')) await S.put(k, it); }
    document.getElementById('osRes').innerHTML = `<div class="note blue">Import terminé : ${r.objectifs} objectifs, ${r.visites} visites${r.visitesSansClient ? ` (dont ${r.visitesSansClient} sans client CODIAL correspondant)` : ''}, ${r.relances} relances, ${r.officiels} chiffres officiels${r.regles ? ', règles de prime' : ''}.</div>`;
    App.refreshNav();
  } catch(err){ U.toast(e(err.message), 'bad'); }
};
})();
