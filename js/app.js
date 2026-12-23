/* =====================================================================
   GIVEDIS CRM — Démarrage, navigation, recherche globale
   ===================================================================== */
(function(){
'use strict';
const App = window.App = {};
window.VIEWS = window.VIEWS || {};
const e = U.esc;
App.route = {page:'', params:[]};

/* ---------------- Démarrage ---------------- */
App.boot = async () => {
  document.getElementById('gsIcon').outerHTML = U.icon('search');
  document.querySelector('.burger').innerHTML = U.icon('menu');
  try {
    await CONFIG.chargerFirebase();
    if(CONFIG.SOURCE === 'firebase' && firebase.apps && !firebase.apps.length && CONFIG.FIREBASE){ firebase.initializeApp(CONFIG.FIREBASE); try { await firebase.firestore().enablePersistence({synchronizeTabs:true}); } catch(err){} }
    if(CONFIG.SOURCE !== 'firebase'){
      if(GOS.active()){ try { C.raw = await GOS.charger(); } catch(err){ console.error(err); C.raw = null; } if(!C.raw) await GOS.desactiver(); }
      if(!C.raw) C.raw = CODIAL_DEMO.generate();
    }
    const u = await A.init();
    if(u) await App.start(); else App.showLogin(A.redirectErr);
  } catch(err){ console.error(err); App.showLogin(err.message); }
};
App.showLogin = (msg) => {
  document.getElementById('app').classList.remove('on');
  document.getElementById('login').classList.add('on');
  document.getElementById('lgErr').textContent = msg || '';
  document.getElementById('lgDemo').innerHTML = CONFIG.SOURCE === 'firebase' ? 'Connectez-vous avec votre identifiant (ou votre adresse e-mail). Mot de passe oublié : demandez à l\'administrateur.'
    : `<b>Mode démonstration</b> — données CODIAL fictives.<br>Comptes d'essai : <code>julien</code> / <code>givedis</code> (administrateur) · <code>patron</code> / <code>patron</code> · <code>clement</code> / <code>clement</code> · <code>lorris</code> / <code>lorris</code>`;
  const f = document.getElementById('loginForm');
  f.onsubmit = async ev => {
    ev.preventDefault();
    const btn = f.querySelector('button'); btn.disabled = true;
    try { await A.login(document.getElementById('lgUser').value, document.getElementById('lgPass').value); await App.start(); }
    catch(err){ document.getElementById('lgErr').textContent = /auth\//.test(err.code || '') ? 'Identifiant ou mot de passe incorrect.' : err.message; }
    btn.disabled = false;
  };
  if(CONFIG.SOURCE === 'firebase' && !document.getElementById('lgGoogle')) f.insertAdjacentHTML('afterend', `<button type="button" id="lgGoogle" class="btn ghost" style="width:100%;justify-content:center;margin-top:10px" onclick="App.google()"><svg viewBox="0 0 48 48" width="18" height="18"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg> Se connecter avec Google</button>`);
  setTimeout(() => document.getElementById('lgUser').focus(), 50);
};
App.google = async () => {
  const err = document.getElementById('lgErr'); err.textContent = '';
  try { if(await A.loginGoogle()) await App.start(); }
  catch(x){ err.textContent = x.code === 'auth/popup-closed-by-user' ? '' : x.code === 'auth/unauthorized-domain' ? 'Ce site n\'est pas encore autorisé pour la connexion Google.' : (x.message || String(x)); }
};
/* (ancien démarrage par mot de passe, conservé sans lien) */
App.premierAdmin = async () => {
  const em = document.getElementById('lgUser').value.trim().toLowerCase(), pw = document.getElementById('lgPass').value, err = document.getElementById('lgErr');
  if(em !== String(CONFIG.ADMIN_EMAIL).toLowerCase()){ err.textContent = 'Saisissez l\'adresse de l\'administrateur (' + CONFIG.ADMIN_EMAIL + ') et choisissez un mot de passe, puis cliquez de nouveau.'; return; }
  if(!pw || pw.length < 8){ err.textContent = 'Choisissez un mot de passe d\'au moins 8 caractères.'; return; }
  try { await firebase.auth().createUserWithEmailAndPassword(em, pw); await firebase.auth().signOut(); await A.login(em, pw); await App.start(); }
  catch(x){ err.textContent = x.code === 'auth/email-already-in-use' ? 'Ce compte existe déjà : connectez-vous normalement.' : (x.message || String(x)); }
};
App.start = async () => {
  document.getElementById('login').classList.remove('on');
  document.getElementById('view').innerHTML = `<div class="empty">${U.icon('refresh')}<p>Chargement des données CODIAL…</p></div>`;
  document.getElementById('app').classList.add('on');
  if(A.current.preset === 'conges'){
    /* Compte « Congés uniquement » : aucune donnée commerciale n'est chargée */
    S.d = S.blank();
    C.raw = {meta:{source:CONFIG.SOURCE, sansLignes:true, absent:[]}, commerciaux:[], familles:[], fournisseurs:[], articles:[], clients:[], documents:[], reglements:[], achats:[]};
    C.rebuild();
    if(window.Conges) await Conges.charger();
  } else {
  await S.init();                 /* saisies d'abord : portefeuilles et transferts fixent les propriétaires */
  if(window.Conges) await Conges.charger();
  if(window.Frais && A.can('frais')) await Frais.charger();
  await C.load(A.scope());
  }
  if(window.Cloud && Cloud.actif() && A.isAdmin()){ try { await Cloud.listerSauvegardes(); } catch(err){ console.warn(err); } }
  App.renderShell();
  window.addEventListener('hashchange', App.render);
  App.render();
};

/* ---------------- Habillage ---------------- */
App.renderShell = () => {
  const u = A.current;
  const nRel = M.relances().filter(r => !r.faite && r.date <= U.todayIso()).length;
  document.getElementById('nav').innerHTML = A.GROUPES.map(g => {
    const items = A.RUBRIQUES.filter(r => r.g === g.id && A.droit(r.id));
    if(!items.length) return '';
    return `<div class="nav-g">${g.label}</div>` + items.map(r => A.attente(r.id)
      ? `<a href="#/${r.id}" data-r="${r.id}" class="off" title="${UI.CODIAL_TXT}">${U.icon(r.icon)}<span>${r.label}</span><span class="lk">${U.icon('lock')}</span></a>`
      : `<a href="#/${r.id}" data-r="${r.id}">${U.icon(r.icon)}<span>${r.label}</span>${r.id === 'relances' && nRel ? `<span class="cnt">${nRel}</span>` : ''}${r.id === 'conges' && window.Conges && (Conges.aTraiter() + Conges.nouvellesReponses().length) ? `<span class="cnt">${Conges.aTraiter() + Conges.nouvellesReponses().length}</span>` : ''}</a>`).join('');
  }).join('');
  const tb = document.getElementById('teamBand');
  if(tb) tb.innerHTML = `<img class="lg" src="assets/logo-givedis.png" alt="GIVEDIS"><div class="faces">${(CONFIG.EQUIPE || []).map(([k, n]) => `<figure title="${e(n)}"><img src="assets/avatars/${k}.jpg" alt="${e(n)}"><figcaption>${e(n)}</figcaption></figure>`).join('')}</div>`;
  const fab = document.getElementById('fab'); if(fab){ fab.innerHTML = U.icon('plus') + 'Visite'; fab.classList.toggle('on', A.can('visites') && A.canEdit('visites')); }
  const ini = (u.nom || u.login).split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase();
  const prof = (A.PRESETS[u.preset] || {}).label || 'Profil personnalisé';
  document.getElementById('sideFoot').innerHTML = `<div class="who">${UI.avatar(u, !u.personne && (CONFIG.AVATARS[u.commercial] || CONFIG.AVATARS[u.preset] || []).length > 1 ? 28 : 34)}<div style="min-width:0"><div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${e(u.nom || u.login)}</div><div class="role">${e(prof)}${u.commercial ? ' · ' + e(C.nomCom(u.commercial)) : ''}</div></div>
    <button title="Mon compte" onclick="location.hash='#/compte'">${U.icon('user')}</button><button title="Se déconnecter" onclick="A.logout()">${U.icon('logout')}</button></div>`;
  const m = C.D.meta || {};
  document.getElementById('syncInfo').innerHTML = `<span class="dot ${m.source === 'firebase' ? 'ok' : ''}"></span>${m.source === 'demo' ? 'CODIAL : données de démonstration' : m.source === 'givedis-os' ? 'Test : données GIVEDIS OS' : m.sansLignes ? (m.publieLe ? 'Chiffres compta publiés le ' + U.fdate(m.publieLe.slice(0, 10)) : 'Aucun chiffre en ligne') : 'CODIAL synchronisé le ' + U.fdate((m.derniereSynchro || '').slice(0, 10)) + ' à ' + (m.derniereSynchro || '').slice(11, 16)}`;
  const band = document.getElementById('demoBand');
  if(m.source === 'givedis-os'){ band.style.display = 'flex'; band.innerHTML = `${U.icon('alert')}<span><b>Mode test — données GIVEDIS OS</b> (sauvegarde ${U.esc(m.fichier || '')}). Chiffres par client et par mois uniquement : devis, commandes, factures détaillées, articles, prix, règlements et achats arriveront avec CODIAL. Rien n'est modifié dans GIVEDIS OS. ${A.can('sauvegarde') ? '<a href="#/sauvegarde">Gérer le mode test</a>' : ''}</span>`; }
  else if(window.Cloud && Cloud.rappelDu()){ band.style.display = 'flex'; band.innerHTML = `${U.icon('alert')}<span><b>Sauvegarde mensuelle à faire.</b> Le premier vendredi du mois (${U.fdate(Cloud.premierVendredi(U.curMk()))}) est passé : enregistre les saisies en ligne, sur ton ordinateur et sur Google Drive.</span><button class="btn sm" style="margin-left:auto" onclick="ACT.sauvegarder()">${U.icon('save')} Faire la sauvegarde</button>`; }
  else if(m.source === 'demo'){ band.style.display = 'flex'; band.innerHTML = `${U.icon('alert')}<span><b>Mode démonstration.</b> Les données CODIAL sont fictives ; les saisies sont enregistrées sur ce poste uniquement. Tout passera en réel au branchement de CODIAL.</span>`; }
  else { band.style.display = 'none'; band.innerHTML = ''; }
};
App.firstAllowed = () => (A.RUBRIQUES.find(r => A.can(r.id)) || {id:'compte'}).id;

/* ---------------- Rendu de page ---------------- */
App.render = () => {
  if(!A.current) return;
  if(window.M && M.resetCache) M.resetCache();
  const parts = (location.hash.replace(/^#\/?/, '') || '').split('/').map(decodeURIComponent);
  let page = parts[0] || App.firstAllowed();
  const params = parts.slice(1);
  const allowed = page === 'compte' || (page === 'client' ? A.can('clients') : A.can(page));
  const v = VIEWS[page];
  App.route = {page, params};
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.r === page || (page === 'client' && a.dataset.r === 'clients')));
  document.getElementById('side').classList.remove('open');
  const box = document.getElementById('view');
  if(v && !allowed && A.attente(page)){
    const r = A.RUBRIQUES.find(x => x.id === page) || {label:page};
    setTitle('En attente de CODIAL', r.label);
    box.innerHTML = App.pageCodial(page, r.label);
    App._last = location.hash; return;
  }
  if(!v || !allowed){
    setTitle('Accès', 'Page non disponible');
    box.innerHTML = `<div class="card">${U.empty(v ? 'Cette rubrique n\'est pas ouverte sur votre compte. Demandez l\'accès à l\'administrateur.' : 'Page introuvable.', 'lock')}</div>`;
    return;
  }
  const y = window.scrollY, same = App._last === location.hash;
  try {
    const out = v.render(params);
    setTitle(typeof v.eyebrow === 'function' ? v.eyebrow(params) : v.eyebrow, typeof v.title === 'function' ? v.title(params) : v.title);
    box.innerHTML = out;
    if(v.after) v.after(params);
  } catch(err){ console.error(err); box.innerHTML = `<div class="card note orange">Erreur d'affichage : ${e(err.message)}</div>`; }
  if(same) window.scrollTo(0, y); else window.scrollTo(0, 0);
  App._last = location.hash;
};
const CODIAL_INFO = {
  devis:['Tous les devis CODIAL : en cours, acceptés, refusés, avec relance automatique des devis sans réponse et taux de transformation par commercial.', 'Devis (en-têtes et lignes), statut, dates, montants, commercial.'],
  commandes:['Les commandes clients en cours et passées, leur état de livraison et le reste à livrer.', 'Commandes clients (en-têtes et lignes), statut, date de livraison prévue.'],
  livraisons:['Les bons de livraison, les reliquats et les livraisons en attente de facturation.', 'Bons de livraison et lignes livrées.'],
  factures:['Toutes les factures et avoirs, avec le CA net facturé, la marge réelle par pièce et les motifs d\'avoir.', 'Factures, avoirs et leurs lignes (article, quantité, prix, remise, coût).'],
  reglements:['Les règlements reçus, l\'encours par client, les factures échues et les retards de paiement.', 'Règlements, échéances, modes de paiement.'],
  articles:['Le catalogue articles : familles, fournisseurs, prix de vente, stock et alertes de rupture.', 'Articles, familles, fournisseurs, tarifs et stocks.'],
  prix:['L\'historique des prix pratiqués par article et par client, pour repérer les écarts de remise.', 'Lignes de factures et devis (prix net, remise) dans le temps.'],
  achats:['Les achats fournisseurs : volumes par fournisseur et par famille, évolution des prix d\'achat.', 'Commandes et factures fournisseurs.']
};
App.pageCodial = (page, label) => { const i = CODIAL_INFO[page] || ['Cette rubrique utilise des données de CODIAL.', 'Données CODIAL.'];
  return `<div class="card off" style="opacity:1;filter:none"><div class="card-h"><div><div class="eyebrow">${U.icon('lock')} ${UI.CODIAL_TXT}</div><h3>${e(label)}</h3></div></div>
    <p>${i[0]}</p><p class="small"><b>Données attendues :</b> ${i[1]}</p>
    <p class="hint">La rubrique s'activera automatiquement dès que CODIAL sera branché. Les chiffres actuels viennent de la compta (CA et marge par client et par mois), qui ne contient pas ce détail.</p></div>`; };
function setTitle(eb, t){ document.getElementById('pgEyebrow').textContent = eb || ''; document.getElementById('pgTitle').textContent = t || ''; document.title = (t ? t + ' · ' : '') + 'GIVEDIS CRM'; }
App.go = h => { location.hash = h; };
App.refreshNav = () => App.renderShell();

/* ---------------- Recherche globale ---------------- */
function gsearch(){
  const inp = document.getElementById('gs'), res = document.getElementById('gsRes');
  let sel = -1;
  const run = () => {
    const q = U.norm(inp.value); if(q.length < 2){ res.classList.remove('on'); return; }
    const D = C.D, out = [];
    if(A.can('clients')){
      const cl = D.clients.filter(c => U.norm(c.nom + ' ' + c.code + ' ' + c.ville + ' ' + c.contact).includes(q)).slice(0, 7);
      if(cl.length) out.push(`<div class="gs-h">Clients</div>` + cl.map(c => `<a href="#/client/${c.code}">${U.icon('store')}<span>${e(c.nom)}</span><small>${e(c.ville)} · ${e(c.code)}</small></a>`).join(''));
    }
    const docs = D.documents.filter(d => {
      const r = {DE:'devis', CC:'commandes', BL:'livraisons', FA:'factures', AV:'factures'}[d.type];
      return A.can(r) && (U.norm(d.num).includes(q) || U.norm(d.ref || '').includes(q));
    }).slice(-6).reverse();
    if(docs.length) out.push(`<div class="gs-h">Documents</div>` + docs.map(d => `<a href="javascript:void 0" onclick="UI.openDoc('${d.num}')">${U.icon(C.TYPES[d.type].icon)}<span class="mono">${e(d.num)}</span> <span>${e(C.nomClient(d.client))}</span><small>${U.eur(d.ht)}</small></a>`).join(''));
    if(A.can('articles')){
      const ar = D.articles.filter(a => U.norm(a.ref + ' ' + a.designation + ' ' + a.marque).includes(q)).slice(0, 6);
      if(ar.length) out.push(`<div class="gs-h">Articles</div>` + ar.map(a => `<a href="#/articles/${a.ref}">${U.icon('box')}<span>${e(a.designation)}</span><small class="mono">${e(a.ref)}</small></a>`).join(''));
    }
    res.innerHTML = out.join('') || `<div class="gs-h">Aucun résultat</div>`;
    res.classList.add('on'); sel = -1;
  };
  inp.addEventListener('input', run);
  inp.addEventListener('focus', run);
  inp.addEventListener('keydown', ev => {
    const items = [...res.querySelectorAll('a')];
    if(ev.key === 'ArrowDown' || ev.key === 'ArrowUp'){ ev.preventDefault(); sel = U.clamp(sel + (ev.key === 'ArrowDown' ? 1 : -1), 0, items.length - 1); items.forEach((a, i) => a.classList.toggle('sel', i === sel)); }
    if(ev.key === 'Enter' && items[Math.max(0, sel)]){ items[Math.max(0, sel)].click(); res.classList.remove('on'); inp.blur(); }
    if(ev.key === 'Escape'){ res.classList.remove('on'); inp.blur(); }
  });
  document.addEventListener('click', ev => { if(!ev.target.closest('.gsearch')) res.classList.remove('on'); });
  res.addEventListener('click', () => { res.classList.remove('on'); inp.value = ''; });
}
document.addEventListener('keydown', ev => { if(ev.key === 'Escape') U.closeModal(); if(ev.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName)){ ev.preventDefault(); document.getElementById('gs').focus(); } });

/* ---------------- Mon compte ---------------- */
VIEWS.compte = {
  eyebrow:'Mon compte', title:() => A.current.nom || A.current.login,
  render(){
    const u = A.current, p = u.perimetre || {};
    const rubs = A.RUBRIQUES.filter(r => A.can(r.id)).map(r => r.label);
    return `<div class="grid g2">
      <div class="card"><div class="row" style="gap:14px;margin-bottom:12px">${UI.avatar(u, 56)}<h3 style="margin:0">Mes accès</h3></div>
        <dl class="dl-grid"><dt>Identifiant</dt><dd>${e(u.login)}</dd><dt>Profil</dt><dd>${e((A.PRESETS[u.preset] || {}).label || 'Personnalisé')}</dd>
        <dt>Périmètre</dt><dd>${A.isAdmin() || p.mode === 'tous' ? 'Tous les clients' : p.mode === 'siens' ? 'Mes clients (' + e(C.nomCom(u.commercial)) + ')' : 'Clients de : ' + (p.coms || []).map(C.nomCom).join(', ')}</dd>
        <dt>Marges et prix d'achat</dt><dd>${A.marges() ? 'Visibles' : 'Masqués'}</dd></dl>
        <div class="chk-g">Rubriques ouvertes</div><p class="small" style="margin:0">${rubs.map(e).join(' · ')}</p>
        <div class="chk-g">Saisies autorisées</div><p class="small" style="margin:0">${A.EDITS.filter(x => A.canEdit(x.id)).map(x => e(x.label)).join(' · ') || 'Consultation uniquement'}</p>
      </div>
      <div class="card"><h3 style="margin-bottom:12px">Changer mon mot de passe</h3>
        <label class="f"><span>Mot de passe actuel</span><input type="password" id="pw0"></label>
        <label class="f"><span>Nouveau mot de passe</span><input type="password" id="pw1"></label>
        <label class="f"><span>Confirmer</span><input type="password" id="pw2"></label>
        <button class="btn" onclick="App.changePw()">${U.icon('lock')} Enregistrer</button>
      </div></div>`;
  }
};
App.changePw = async () => {
  const a = document.getElementById('pw0').value, b = document.getElementById('pw1').value, c = document.getElementById('pw2').value;
  if(b.length < 6) return U.toast('6 caractères minimum.', 'bad');
  if(b !== c) return U.toast('Les deux mots de passe ne correspondent pas.', 'bad');
  try { await A.changeOwnPassword(a, b); U.toast('Mot de passe modifié.', 'ok'); App.render(); } catch(err){ U.toast(e(err.message), 'bad'); }
};

document.addEventListener('DOMContentLoaded', () => { gsearch(); App.boot(); });
})();
