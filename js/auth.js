/* =====================================================================
   GIVEDIS CRM — Comptes et droits (2 niveaux)
   ---------------------------------------------------------------------
   Niveau 1 — RUBRIQUES : ce que la personne voit (menu, onglets de la
              fiche client) + ce qu'elle peut modifier (saisies).
   Niveau 2 — PÉRIMÈTRE : quelles données elle voit (tous les clients,
              ses clients, ou ceux d'une liste de commerciaux) + option
              « voir les marges et prix d'achat ».
   En mode démo : comptes stockés sur ce poste (mots de passe hachés).
   En production : Firebase Authentication + profils dans Firestore,
   droits revérifiés côté serveur par firestore.rules.
   ===================================================================== */
(function(){
'use strict';
const A = window.A = {};

A.GROUPES = [
  {id:'pilotage', label:'Pilotage'},
  {id:'codial', label:'CODIAL'},
  {id:'performance', label:'Performance'},
  {id:'donnees', label:'Données'},
  {id:'admin', label:'Administration'}
];
A.RUBRIQUES = [
  {id:'dashboard',   g:'pilotage', label:'Tableau de bord', icon:'dashboard'},
  {id:'clients',     g:'pilotage', label:'Clients', icon:'store'},
  {id:'visites',     g:'pilotage', label:'Visites', icon:'map'},
  {id:'relances',    g:'pilotage', label:'Relances & dormants', icon:'bell'},
  {id:'objectifs',   g:'pilotage', label:'Objectifs', icon:'target'},
  {id:'portefeuille',g:'pilotage', label:'Portefeuille commercial', icon:'layers'},
  {id:'analyse',     g:'pilotage', label:'Analyse', icon:'chart'},
  {id:'bilan',       g:'pilotage', label:'Bilan annuel', icon:'layers'},
  {id:'reunion',     g:'pilotage', label:'Réunion hebdomadaire', icon:'users'},
  {id:'graphiques',  g:'pilotage', label:'Graphiques', icon:'trendUp'},
  {id:'margeperdue', g:'pilotage', label:'Marge perdue', icon:'trendDown'},
  {id:'conges',      g:'pilotage', label:'Demandes de congé', icon:'calendar'},
  {id:'frais',       g:'pilotage', label:'Notes de frais', icon:'invoice'},
  {id:'compterendu', g:'pilotage', label:'Compte rendu mensuel', icon:'report'},
  {id:'devis',       g:'codial', label:'Devis', icon:'file', type:'DE'},
  {id:'commandes',   g:'codial', label:'Commandes', icon:'cart', type:'CC'},
  {id:'livraisons',  g:'codial', label:'Bons de livraison', icon:'truck', type:'BL'},
  {id:'factures',    g:'codial', label:'Factures & avoirs', icon:'invoice', type:'FA'},
  {id:'reglements',  g:'codial', label:'Règlements & encours', icon:'euro'},
  {id:'articles',    g:'codial', label:'Articles & stock', icon:'box'},
  {id:'prix',        g:'codial', label:'Historique des prix', icon:'tag'},
  {id:'achats',      g:'codial', label:'Achats fournisseurs', icon:'factory'},
  {id:'primes',      g:'performance', label:'Primes', icon:'award'},
  {id:'actifs',      g:'performance', label:'Clients actifs', icon:'check'},
  {id:'primemarge',  g:'performance', label:'Prime marge', icon:'coins'},
  {id:'simulateur',  g:'performance', label:'Simulateur de primes', icon:'sliders'},
  {id:'nouveaux',    g:'performance', label:'Nouveaux clients', icon:'sparkle'},
  {id:'rentabilite', g:'performance', label:'Rentabilité', icon:'coins'},
  {id:'officiels',   g:'performance', label:'Chiffres officiels', icon:'clipboard'},
  {id:'regles',      g:'performance', label:'Règles de prime', icon:'sliders'},
  {id:'portefeuilles',g:'donnees', label:'Portefeuilles par exercice', icon:'layers'},
  {id:'transferts',  g:'donnees', label:'Transferts de clients', icon:'refresh'},
  {id:'journal',     g:'donnees', label:'Historique des modifications', icon:'history'},
  {id:'utilisateurs',g:'admin', label:'Utilisateurs & droits', icon:'shield'},
  {id:'connexion',   g:'admin', label:'Connexion CODIAL', icon:'plug'},
  {id:'sauvegarde',  g:'admin', label:'Sauvegarde & import', icon:'save'}
];
A.EDITS = [
  {id:'objectifs',   label:'Saisir les objectifs'},
  {id:'visites',     label:'Saisir des visites'},
  {id:'relances',    label:'Créer et clôturer des relances'},
  {id:'notes',       label:'Écrire des notes sur les fiches client'},
  {id:'compterendu', label:'Commenter les comptes rendus'},
  {id:'officiels',   label:'Corriger les chiffres officiels'},
  {id:'regles',      label:'Modifier les règles de prime'},
  {id:'rentabilite', label:'Modifier les coûts (rentabilité)'},
  {id:'cloture',     label:'Clôturer les primes et éditer l\'état à verser'},
  {id:'reunion',     label:'Rédiger la réunion hebdomadaire'},
  {id:'motDirection',label:'Écrire le Mot de la Direction'},
  {id:'portefeuilles',label:'Préparer et valider les portefeuilles'},
  {id:'transferts',  label:'Transférer des clients'},
  {id:'conges',      label:'Demander des congés'},
  {id:'validerConges', label:'Valider ou refuser les demandes de congé'},
  {id:'frais',       label:'Saisir ses notes de frais'}
];
const ALL_R = A.RUBRIQUES.map(r => r.id), ALL_E = A.EDITS.map(e => e.id);
A.PRESETS = {
  admin:      {label:'Administrateur', rubriques:ALL_R, edits:ALL_E, perimetre:{mode:'tous', coms:[]}, voirMarges:true},
  direction:  {label:'Direction', rubriques:ALL_R.filter(r => !['utilisateurs','connexion','sauvegarde','journal'].includes(r)), edits:['motDirection','validerConges','conges'], perimetre:{mode:'tous', coms:[]}, voirMarges:true},
  commercial: {label:'Commercial', rubriques:['dashboard','clients','portefeuille','visites','relances','objectifs','analyse','margeperdue','conges','frais','actifs','reunion','devis','commandes','livraisons','factures','reglements','articles','prix','primes','nouveaux'], edits:['visites','relances','notes','conges','frais'], perimetre:{mode:'siens', coms:[]}, voirMarges:true},
  conges:     {label:'Congés uniquement', rubriques:['conges'], edits:['conges'], perimetre:{mode:'liste', coms:[]}, voirMarges:false},
  consultation:{label:'Consultation', rubriques:['dashboard','clients','devis','commandes','factures','articles'], edits:[], perimetre:{mode:'tous', coms:[]}, voirMarges:false}
};

A.current = null;
const LSU = 'gcrm_users', LSS = 'gcrm_session';
let USERS = [];

/* ---------------- Initialisation ---------------- */
A.init = async () => {
  if(CONFIG.SOURCE === 'firebase'){
    if(!window.firebase || !CONFIG.FIREBASE) throw new Error('Configuration Firebase manquante (js/config.js).');
    if(!firebase.apps.length) firebase.initializeApp(CONFIG.FIREBASE);
    /* Retour d'une connexion Google par redirection */
    try { const r = await firebase.auth().getRedirectResult(); if(r && r.user){ await profilOuAdmin(r.user); return A.current; } }
    catch(err){ A.redirectErr = err.message; }
    return new Promise(res => {
      const off = firebase.auth().onAuthStateChanged(async u => { off(); if(u){ try { await chargerProfil(u); } catch(e){ A.current = null; } } res(A.current); });
    });
  }
  try { USERS = JSON.parse(localStorage.getItem(LSU) || '[]'); } catch(e){ USERS = []; }
  if(!USERS.length) await seedDemo();
  /* Nouvelles rubriques ajoutées après coup : on les ouvre aux profils standard */
  let maj = false;
  const NOUV = {direction:{r:['portefeuille','bilan','reunion','graphiques','actifs','primemarge','simulateur','portefeuilles','transferts'], e:[]}, commercial:{r:['portefeuille','actifs','reunion'], e:[]}};
  USERS.forEach(u => { const n = NOUV[u.preset]; if(!n) return; u.vus = u.vus || [];
    n.r.forEach(r => { if(!u.vus.includes(r)){ if(!(u.rubriques || []).includes(r)) u.rubriques = (u.rubriques || []).concat(r); u.vus.push(r); maj = true; } });
    n.e.forEach(x => { if(!u.vus.includes('e:' + x)){ if(!(u.edits || []).includes(x)) u.edits = (u.edits || []).concat(x); u.vus.push('e:' + x); maj = true; } }); });
  if(maj) saveUsers();
  const sid = localStorage.getItem(LSS);
  A.current = USERS.find(u => u.id === sid && u.actif !== false) || null;
  return A.current;
};
async function seedDemo(){
  const mk = async (login, pass, nom, preset, commercial) => Object.assign({
    id: U.uid(), login, nom, preset, commercial: commercial || null, actif:true,
    hash: await U.sha256('gcrm:' + login + ':' + pass)
  }, JSON.parse(JSON.stringify(A.PRESETS[preset])), {label: undefined});
  USERS = [
    await mk('julien', 'givedis', 'Julien Grazioso', 'admin'),
    await mk('patron', 'patron', 'Direction GIVEDIS', 'direction'),
    await mk('clement', 'clement', 'Clément', 'commercial', 'CLE'),
    await mk('lorris', 'lorris', 'Lorris', 'commercial', 'LOR')
  ];
  saveUsers();
}
const saveUsers = () => localStorage.setItem(LSU, JSON.stringify(USERS));

async function chargerProfil(fbUser){
  const snap = await firebase.firestore().doc('users/' + fbUser.uid).get();
  if(!snap.exists) throw new Error('Profil introuvable');
  const p = snap.data();
  if(p.actif === false) throw new Error('Compte désactivé');
  A.current = Object.assign({id: fbUser.uid, login: fbUser.email}, p);
}

/* ---------------- Identifiants (mode en ligne) ----------------
   Un identifiant sans « @ » (ex. clement) correspond à une adresse technique, jamais utilisée pour
   écrire : logins/{identifiant} donne l'adresse en cours (elle change si le mot de passe est réinitialisé). */
const DOM_TECH = 'crm.givedis.invalid';
A.emailDe = async login => {
  login = String(login || '').trim().toLowerCase();
  if(login.includes('@')) return login;
  try { const s = await firebase.firestore().doc('logins/' + login).get(); if(s.exists && s.data().email) return s.data().email; } catch(err){}
  return login + '@' + DOM_TECH;
};
const estTech = email => String(email || '').endsWith('@' + DOM_TECH);
/* ---------------- Connexion ---------------- */
async function profilOuAdmin(user){
  try { await chargerProfil(user); }
  catch(err){
    /* Premier démarrage : le compte de l'administrateur (config.js) crée son propre profil */
    if(err.message === 'Profil introuvable' && String(user.email || '').toLowerCase() === String(CONFIG.ADMIN_EMAIL || '').toLowerCase()){
      await firebase.firestore().doc('users/' + user.uid).set(Object.assign({login:user.email, nom:CONFIG.ADMIN_NOM || 'Administrateur', preset:'admin', commercial:null, actif:true}, JSON.parse(JSON.stringify(A.PRESETS.admin)), {label:null}));
      await chargerProfil(user);
    } else { await firebase.auth().signOut(); throw new Error(err.message === 'Profil introuvable' ? 'Ce compte n\'a pas accès au CRM. Demandez l\'accès à l\'administrateur.' : err.message); }
  }
}
A.loginGoogle = async () => {
  const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({prompt:'select_account'});
  let cred;
  try { cred = await firebase.auth().signInWithPopup(p); }
  catch(err){
    /* Fenêtre bloquée (navigateur intégré, appli installée…) : connexion par redirection */
    if(['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(err.code)){ await firebase.auth().signInWithRedirect(p); return null; }
    throw err;
  }
  await profilOuAdmin(cred.user);
  return A.current;
};
A.login = async (login, pass) => {
  login = String(login || '').trim().toLowerCase();
  if(CONFIG.SOURCE === 'firebase'){
    const cred = await firebase.auth().signInWithEmailAndPassword(await A.emailDe(login), pass);
    await profilOuAdmin(cred.user);
    return A.current;
  }
  const u = USERS.find(x => x.login === login);
  if(!u || u.actif === false) throw new Error('Identifiant ou mot de passe incorrect.');
  if(await U.sha256('gcrm:' + login + ':' + pass) !== u.hash) throw new Error('Identifiant ou mot de passe incorrect.');
  A.current = u; localStorage.setItem(LSS, u.id);
  return u;
};
A.logout = async () => {
  if(CONFIG.SOURCE === 'firebase') await firebase.auth().signOut();
  localStorage.removeItem(LSS); A.current = null;
  location.hash = ''; location.reload();
};

/* ---------------- Droits ---------------- */
A.isAdmin = () => !!A.current && A.current.preset === 'admin';
A.absent = r => !!(window.C && C.D && C.D.meta && (C.D.meta.absent || []).includes(r));
A.droit = r => !!A.current && (A.isAdmin() || (A.current.rubriques || []).includes(r)) && (r !== 'margeperdue' || A.marges());
A.can = r => A.droit(r) && !A.absent(r) && (r !== 'margeperdue' || A.marges());
/* Rubrique autorisée sur le compte mais en attente des données CODIAL : affichée grisée */
A.attente = r => A.droit(r) && A.absent(r);
A.sansLignes = () => !!(window.C && C.D && C.D.meta && C.D.meta.sansLignes);
A.canEdit = e => !!A.current && (A.isAdmin() || (A.current.edits || []).includes(e));
A.marges = () => !!A.current && (A.isAdmin() || A.current.voirMarges !== false);
A.coms = () => {
  const u = A.current; if(!u || A.isAdmin()) return null;
  const p = u.perimetre || {mode:'tous'};
  if(p.mode === 'siens') return u.commercial ? [u.commercial] : [];
  if(p.mode === 'liste') return p.coms || [];
  return null;
};
A.scope = () => ({coms: A.coms(), achats: A.can('achats')});
A.monCommercial = () => A.current && A.current.commercial;
/* Un commercial ne voit et ne modifie que ce qui est dans son périmètre */
A.inScope = com => { const c = A.coms(); return !c || c.includes(com); };

/* ---------------- Gestion des comptes (administrateur) ---------------- */
A.list = async () => {
  if(CONFIG.SOURCE === 'firebase'){
    const s = await firebase.firestore().collection('users').get();
    return s.docs.map(d => Object.assign({id:d.id}, d.data()));
  }
  return USERS.map(u => Object.assign({}, u));
};
const PROFIL_KEYS = ['nom','preset','commercial','rubriques','edits','perimetre','voirMarges','actif', 'personne'];
A.save = async (u, password) => {
  if(!A.isAdmin()) throw new Error('Réservé à l\'administrateur.');
  const login = String(u.login || '').trim().toLowerCase();
  if(!login) throw new Error('Identifiant obligatoire.');
  const profil = {}; PROFIL_KEYS.forEach(k => profil[k] = u[k] === undefined ? null : u[k]);
  if(CONFIG.SOURCE === 'firebase'){
    const db = firebase.firestore();
    let id = u.id;
    if(!id){
      if(!password || password.length < 6) throw new Error('Mot de passe de 6 caractères minimum.');
      /* Création sur une 2e instance pour ne pas déconnecter l'administrateur */
      const email = login.includes('@') ? login : login + '@' + DOM_TECH;
      const sec = firebase.apps.find(a => a.name === 'creation') || firebase.initializeApp(CONFIG.FIREBASE, 'creation');
      const cred = await sec.auth().createUserWithEmailAndPassword(email, password);
      id = cred.user.uid; await sec.auth().signOut();
      if(!login.includes('@')) await db.doc('logins/' + login).set({email});
      profil.email = email;
    }
    profil.login = login;
    await db.doc('users/' + id).set(profil, {merge:true});
    return id;
  }
  if(USERS.some(x => x.login === login && x.id !== u.id)) throw new Error('Cet identifiant existe déjà.');
  let x = USERS.find(y => y.id === u.id);
  if(!x){ if(!password) throw new Error('Mot de passe obligatoire.'); x = {id:U.uid()}; USERS.push(x); }
  Object.assign(x, profil, {login});
  if(password) x.hash = await U.sha256('gcrm:' + login + ':' + password);
  if(A.current && x.id === A.current.id) Object.assign(A.current, x);
  saveUsers(); return x.id;
};
A.remove = async id => {
  if(!A.isAdmin()) throw new Error('Réservé à l\'administrateur.');
  if(A.current && id === A.current.id) throw new Error('Vous ne pouvez pas supprimer votre propre compte.');
  if(CONFIG.SOURCE === 'firebase'){ await firebase.firestore().doc('users/' + id).set({actif:false}, {merge:true}); return; }
  USERS = USERS.filter(u => u.id !== id); saveUsers();
};
A.resetPassword = async (u, password) => {
  if(CONFIG.SOURCE === 'firebase'){
    const email = u.email || (u.login.includes('@') ? u.login : await A.emailDe(u.login));
    if(!estTech(email)){ await firebase.auth().sendPasswordResetEmail(email); return 'mail'; }
    /* Identifiant sans adresse réelle : nouveau compte technique, même identifiant, même profil */
    if(!password || password.length < 6) throw new Error('Mot de passe de 6 caractères minimum.');
    const db = firebase.firestore(), n = (+(email.match(/\.(\d+)@/) || [0, 1])[1]) + 1, neu = u.login + '.' + n + '@' + DOM_TECH;
    const sec = firebase.apps.find(a => a.name === 'creation') || firebase.initializeApp(CONFIG.FIREBASE, 'creation');
    const cred = await sec.auth().createUserWithEmailAndPassword(neu, password); await sec.auth().signOut();
    const snap = await db.doc('users/' + u.id).get();
    await db.doc('users/' + cred.user.uid).set(Object.assign({}, snap.data(), {email:neu, actif:true}));
    await db.doc('users/' + u.id).set({actif:false, remplacePar:cred.user.uid}, {merge:true});
    await db.doc('logins/' + u.login).set({email:neu});
    return 'ok';
  }
  const x = USERS.find(y => y.id === u.id); if(!x) return;
  x.hash = await U.sha256('gcrm:' + x.login + ':' + password); saveUsers(); return 'ok';
};
A.changeOwnPassword = async (oldP, newP) => {
  if(CONFIG.SOURCE === 'firebase'){
    const u = firebase.auth().currentUser;
    await u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email, oldP));
    await u.updatePassword(newP); return;
  }
  const x = USERS.find(y => y.id === A.current.id);
  if(await U.sha256('gcrm:' + x.login + ':' + oldP) !== x.hash) throw new Error('Mot de passe actuel incorrect.');
  x.hash = await U.sha256('gcrm:' + x.login + ':' + newP); saveUsers();
};
})();
