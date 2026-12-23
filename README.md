# GIVEDIS CRM

CRM de pilotage commercial GIVEDIS, conçu pour être alimenté par l'ERP **CODIAL**.
C'est un programme indépendant : GIVEDIS OS n'est pas modifié.

## Ce qu'il contient

| Espace | Rubriques |
|---|---|
| **Pilotage** | Tableau de bord, Clients (fiche client complète), Visites, Relances & dormants, Objectifs, Analyse, Compte rendu mensuel |
| **CODIAL** (lecture seule) | Devis, Commandes, Bons de livraison, Factures & avoirs, Règlements & encours, Articles & stock, Historique des prix, Achats fournisseurs |
| **Performance** | Primes, Nouveaux clients, Rentabilité, Chiffres officiels, Règles de prime |
| **Administration** | Utilisateurs & droits, Connexion CODIAL, Sauvegarde & import (dont reprise de GIVEDIS OS) |

**Fiche client** : synthèse, devis, commandes, livraisons, factures et avoirs, règlements (balance âgée), articles achetés, historique des prix article par article, visites et relances, notes.

**Saisies manuelles** (jamais écrites dans CODIAL) : objectifs (annuels, mensuels, par client), visites, relances, notes, règles de prime, corrections de chiffres officiels, coûts de rentabilité, commentaires des comptes rendus.

**Droits à deux niveaux** : (1) rubriques visibles et saisies autorisées, (2) périmètre de données (tous les clients, ses clients, ou ceux de certains commerciaux), avec l'option « voir les marges et prix d'achat ».

## Mode démonstration (état actuel)

Ouvrir `index.html` via un serveur web (GitHub Pages, ou `python -m http.server` en local).
Les données CODIAL sont **fictives mais au format exact** attendu. Comptes d'essai :

| Identifiant | Mot de passe | Profil |
|---|---|---|
| `julien` | `givedis` | Administrateur |
| `patron` | `patron` | Direction |
| `clement` | `clement` | Commercial (ses clients) |
| `lorris` | `lorris` | Commercial (ses clients) |

En démo, comptes et saisies sont enregistrés dans le navigateur du poste.

## Structure

```
index.html              thème « quincaillerie » + coquille
assets/logo-givedis.png
js/config.js            mode démo / production (Firebase)
js/codial.js            ★ LA PRISE CODIAL — seul fichier qui sait d'où viennent les données
js/codial-demo.js       générateur de données fictives (inutile une fois CODIAL branché)
js/auth.js              comptes, rubriques, périmètre
js/store.js             saisies manuelles + import GIVEDIS OS
js/metier.js            règles métier (stats, objectifs, primes, rentabilité, dormants)
js/ui.js, js/views-*.js écrans
firestore.rules         droits vérifiés côté serveur
sync/                   script de synchronisation CODIAL → Firebase
```

## Branchement de CODIAL (dernière étape)

1. **Accord** de la direction GIVEDIS et du gestionnaire du serveur.
2. **Export automatique** dans CODIAL, chaque nuit, des fichiers listés dans `sync/config.json`.
3. **Échantillon** : caler les noms de fichiers/colonnes de `sync/config.json` sur un vrai export
   (l'écran *Connexion CODIAL* permet de lire un CSV pour voir ses colonnes).
   Vérifier aussi les libellés de types et de statuts de pièces CODIAL (`typesDocuments`, statuts « En cours », « Accepté »…).
4. **Firebase** : activer Authentication (e-mail / mot de passe) et Firestore, publier `firestore.rules`,
   renseigner `CONFIG.FIREBASE` et passer `SOURCE: 'firebase'` dans `js/config.js`.
   Créer le premier compte administrateur dans la console (Authentication), puis son profil
   `users/{uid}` avec `{nom, preset:'admin', actif:true}` ; les autres comptes se créent ensuite depuis le CRM.
5. **Synchronisation** sur le serveur GIVEDIS : `cd sync && npm install`, déposer `cle-service.json`
   (compte de service Firebase), tester avec `npm run controle` puis planifier `npm run sync` chaque nuit
   (Planificateur de tâches Windows).
6. **Reprise** des saisies de GIVEDIS OS : *Sauvegarde & import → Reprendre GIVEDIS OS*.

### Remarque sur les marges
En production, le périmètre (quels clients) est garanti par le serveur. Le masquage des marges et
prix d'achat est appliqué à l'affichage ; pour un cloisonnement strict côté serveur, le script de
synchronisation pourra produire une copie des documents sans prix d'achat pour les comptes concernés.
