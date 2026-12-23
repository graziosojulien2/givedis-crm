/* =====================================================================
   GIVEDIS CRM — Configuration
   ---------------------------------------------------------------------
   MODE DÉMO (par défaut) : données CODIAL fictives générées dans le
   navigateur, comptes et saisies enregistrés sur ce poste uniquement.

   MODE PRODUCTION : renseigner FIREBASE ci-dessous (console Firebase →
   Paramètres du projet → Vos applications → Config) et passer
   SOURCE à 'firebase'. Les comptes deviennent de vrais comptes
   (e-mail + mot de passe), les droits sont vérifiés côté serveur
   (fichier firestore.rules) et les données CODIAL sont lues dans
   Firestore, alimentées par le script de synchronisation.
   ===================================================================== */
window.CONFIG = {
  appName: 'GIVEDIS CRM',
  societe: 'GIVEDIS',

  /* 'demo' ou 'firebase' — en ligne (GitHub Pages) : Firebase ; ailleurs (aperçu, poste local) : démo */
  SOURCE: /github\.io$/.test(location.hostname) || /[?&]firebase=1/.test(location.search) ? 'firebase' : 'demo',

  /* Compte Google de l'administrateur : à sa première connexion « Se connecter avec Google », il crée son profil administrateur */
  ADMIN_EMAIL: 'kjnconsulting.lyon@gmail.com',
  ADMIN_NOM: 'Julien Grazioso',

  /* Projet Firebase « GIVEDIS CRM » (indépendant de GIVEDIS OS) — console Firebase → Paramètres du projet → Vos applications */
  FIREBASE: {
    apiKey: "AIzaSyAfb_IXAAwF5kCJbmTUEVQwr7uzcn0Itfc",
    authDomain: "givedis-crm.firebaseapp.com",
    projectId: "givedis-crm",
    storageBucket: "givedis-crm.firebasestorage.app",
    messagingSenderId: "559239667536",
    appId: "1:559239667536:web:62a7a291a9ba9f826bd655"
  }
};
/* Avatars (assets/avatars/*.jpg) : par portefeuille commercial, ou par profil */
window.CONFIG.AVATARS = {
  CLE: [['clement', 'Clément']],
  LOR: [['lorris', 'Lorris']],
  CPT: [['gregory', 'Grégory'], ['fabien', 'Fabien'], ['mehdi', 'Mehdi']],
  direction: [['nathalie', 'Nathalie'], ['cecilia', 'Cécilia'], ['fabien', 'Fabien']],
  admin: [['julien', 'Julien Grazioso']]
};
/* Demandes de congé : personnes (clé d'avatar, prénom, équipe). Chaque compte peut être rattaché à une personne. */
window.CONFIG.PERSONNES = [['clement', 'Clément', 'CLE'], ['lorris', 'Lorris', 'LOR'], ['gregory', 'Grégory', 'CPT'], ['fabien', 'Fabien', 'CPT'], ['mehdi', 'Mehdi', 'CPT'], ['nathalie', 'Nathalie', 'DIR'], ['cecilia', 'Cécilia', 'DIR'], ['pierre', 'Pierre', 'DIR']];
/* (ancien) équipe de direction */
window.CONFIG.CONGES_DIRECTION = [['nathalie', 'Nathalie'], ['cecilia', 'Cécilia'], ['pierre', 'Pierre']];
/* Bandeau d'équipe en haut de l'appli */
window.CONFIG.EQUIPE = [['lorris', 'Lorris'], ['clement', 'Clément'], ['gregory', 'Grégory'], ['fabien', 'Fabien'], ['mehdi', 'Mehdi'], ['pierre', 'Pierre'], ['nathalie', 'Nathalie'], ['cecilia', 'Cécilia']];
/* Bibliothèques Firebase chargées seulement en ligne */
window.CONFIG.chargerFirebase = () => CONFIG.SOURCE !== 'firebase' || window.firebase ? Promise.resolve() : ['app', 'auth', 'firestore'].reduce((p, m) => p.then(() => new Promise((ok, ko) => {
  const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/firebase@10.12.2/firebase-' + m + '-compat.js'; s.onload = ok; s.onerror = () => ko(new Error('Impossible de charger Firebase (connexion internet ?).')); document.head.appendChild(s);
})), Promise.resolve());
