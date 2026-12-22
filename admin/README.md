# Tableau de bord administrateur

Interface web de supervision de la plateforme : stations, utilisateurs et clients,
agents, réservations, transactions, remboursements, statistiques et journal d'audit.
Deux profils : le **super administrateur** (tout le réseau) et l'**administrateur de
station** (sa station uniquement, avec un cloisonnement strict côté API).

Stack : React 18, Vite 6, CSS sobre noir et blanc avec accents anthracite doux
(`--black: #2e2e2e`, `--ink: #3a3a3a`) et interface claire et compacte, sans routeur
(navigation par état).

## Installation

Prérequis : Node.js 20 ou plus et l'API démarrée sur `http://localhost:3000`.

```bash
npm install
npm run dev          # http://localhost:5173
```

En développement, Vite redirige `/api` vers `http://localhost:3000`.

## Production

```bash
npm run build        # génère dist/
npm run preview      # http://localhost:4173
```

L'application interroge `/api/v1` par défaut. Pour pointer vers une autre API au
moment de la compilation :

```bash
VITE_API_URL=https://api.exemple.bj/api/v1 npm run build
```

Le serveur qui héberge `dist/` doit servir `index.html` pour toute URL inconnue, et
l'API doit autoriser l'origine du tableau de bord (CORS).

## Connexion

Réservée aux comptes administrateur. Comptes de démonstration (mot de passe
`Passer123`) : super administrateur `+22997000001`, administrateur de la Station
Cotonou Centre `+22997000005`, administrateur de la Station Porto-Novo
`+22997000006`. Un compte client ou agent est refusé avec un message clair. Le rôle
et la station éventuelle sont affichés dans la barre latérale, et la navigation
s'adapte au profil.

## Fonctionnalités

| Page | Contenu |
|---|---|
| Tableau de bord | Cartes d'indicateurs (retraits validés, réservations, clients, non-présentations, pénalités, stations actives), dernières réservations, remboursements en attente (super administrateur), panneau « Période analysée » en bas avec texte explicatif |
| Stations | Liste et recherche, création (super administrateur), modification, activation ; gestion des produits de chaque station (prix, disponibilité, stock réservable) |
| Utilisateurs / Clients | Recherche, filtres par rôle et par statut, export CSV, fiche détaillée (portefeuille, réservations, total retiré, dernière activité), création d'administrateurs de station et de clients, blocage/réactivation. Pour l'administrateur de station : uniquement les clients ayant réservé chez lui, sans création ni réinitialisation de mot de passe |
| Agents | Panneau « Agents et stations » : liste des agents avec téléphone, état et station de rattachement ; création d'un compte agent rattaché à une station, identifiants affichés une seule fois |
| Réservations | Filtres par statut et par station, détail complet, export CSV |
| Transactions | Paiements Mobile Money sur une période, export CSV |
| Remboursements | Demandes en attente, traitement manuel : marquer comme traitée ou refuser (le montant est alors restitué au portefeuille du client). Super administrateur uniquement |
| Journal d'audit | Historique des actions sensibles, export CSV. Super administrateur uniquement |

Les exports CSV utilisent le point-virgule et l'encodage UTF-8 avec BOM (ouverture
directe dans un tableur francophone).

## Apparence

- Palette anthracite douce : `--black: #2e2e2e`, `--ink: #3a3a3a`, fonds clairs
  (`--sidebar: #efefed`, `--bg: #f5f5f3`, `--soft: #f1f1ef`). Le noir pur est réservé
  aux petites touches (boutons primaires, badges pleins, bandeau d'erreur).
- Écran de connexion clair, barre latérale compacte alignée en haut.
- Typographie resserrée : corps 13 px, titres de page 20 px, valeurs d'indicateurs
  21 px, boutons et champs 34 px de hauteur.
- Page **Agents** : liste « Agents et stations » (rafraîchissement, état vide, mise à
  jour après création) en complément du formulaire de création.
- Page **Utilisateurs & clients** : tableau lisible, actions alignées (Voir, Bloquer
  ou Réactiver), fiche détaillée en modale. Le bouton de blocage est masqué pour son
  propre compte.

## Structure

```
admin/
  index.html
  vite.config.js
  src/
    main.jsx          point d'entrée
    App.jsx           session, navigation selon le rôle, page courante
    api.js            client HTTP, jetons, renouvellement automatique
    format.js         formats (FCFA, dates), libellés, export CSV
    components.jsx    composants partagés (modale, badges, pagination…)
    illustrations.jsx illustrations des panneaux
    styles.css        feuille de style monochrome
    pages/            une page par section (dont UsersPage.jsx)
```
