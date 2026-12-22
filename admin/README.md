# Tableau de bord Karbur

Interface web de la plateforme **Karbur** (« Le plein, sans attente. ») : une
**page d'accueil publique** commune à tous les espaces, puis un espace
d'administration pour les stations, utilisateurs et clients, agents,
réservations, transactions, remboursements, statistiques et journal d'audit.
Deux profils : le **super administrateur** (tout le réseau) et l'**administrateur
de station** (sa station uniquement, avec un cloisonnement strict côté API).

Stack : React 18, Vite 6, CSS sobre sans bibliothèque de composants, sans routeur
(navigation par état). Identité Karbur (sauge `#6F9B86`, vert profond `#284F41`,
fond sombre `#1B3329`) et accents anthracite doux (`--black: #2e2e2e`,
`--ink: #3a3a3a`) sans noir pur dans les widgets d'administration.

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

## Page d'accueil publique et connexion

Le tableau de bord s'ouvre sur la **page d'accueil publique Karbur** (accroche
« Le plein, sans attente. », photographies de stations du Bénin sans crédit
visible, présentation du service et des engins, espaces client/agent/administrateur).
Le bouton **Se connecter** ouvre l'écran de connexion, qui comporte un retour vers
l'accueil.

La connexion est réservée aux comptes administrateur. Comptes de démonstration
(mot de passe `Passer123`) : super administrateur `+22997000001`, administrateurs
des stations Cotonou Centre `+22997000005` et Porto-Novo `+22997000006`. Un compte
client ou agent est refusé avec un message clair. Le rôle et la station éventuelle
sont affichés dans la barre latérale, et la navigation s'adapte au profil.

## Fonctionnalités

| Page | Contenu |
|---|---|
| Tableau de bord | Super administrateur : cinq cartes (commissions perçues, volume des stations, réservations, clients, non-présentations), répartition des encaissements, panneau **Chiffre d'affaires par station** (taux, retraits, chiffre d'affaires, commission Karbur, revenu net, pénalités). Administrateur de station : cinq cartes (chiffre d'affaires, revenu net, réservations, clients de la station, non-présentations). Bandeau « Réseau Karbur · N stations actives » ; dernières réservations avec colonnes **Engin** et **Commission** ; panneau « Demandes de remboursement » affiché uniquement s'il y a des demandes en attente ; panneau « Période analysée » en bas |
| Stations / Ma station | Liste et recherche, bouton **+ Enregistrer une station** avec taux de commission Karbur (0 à 50 %, super administrateur), modification, activation ; gestion des produits de chaque station (prix, disponibilité, stock réservable). Pour l'administrateur de station : taux en lecture seule |
| Utilisateurs / Clients | Recherche, filtres par rôle et par statut, export CSV, colonne Engin, fiche détaillée (engin, portefeuille, réservations, total retiré, dernière activité), création d'administrateurs de station et de clients (avec engin facultatif), blocage/réactivation. Pour l'administrateur de station : uniquement les clients ayant réservé chez lui, sans création ni réinitialisation de mot de passe |
| Agents | Super administrateur : liste de tous les agents avec téléphone, état, station et engin, **en lecture seule** (pas de création). Administrateur de station : agents de sa station et **formulaire de création** d'un agent rattaché à sa station (encadré explicatif, identifiants affichés une seule fois) |
| Réservations | Filtres par statut et par station, colonne **Engin**, détail complet, export CSV |
| Transactions | Paiements Mobile Money sur une période, export CSV |
| Remboursements | Demandes en attente, traitement manuel : marquer comme traitée ou refuser (le montant est alors restitué au portefeuille du client). Super administrateur : tout le réseau ; administrateur de station : demandes des clients ayant réservé dans sa station |
| Journal d'audit | Historique des actions sensibles, export CSV. Super administrateur uniquement |

Les exports CSV utilisent le point-virgule et l'encodage UTF-8 avec BOM (ouverture
directe dans un tableur francophone).

## Apparence

- Identité Karbur : palette sauge et vert profond, barre latérale avec le logo et le
  rôle du compte, boutons et accents vert profond.
- Widgets d'administration sans noir pur : anthracite doux (`--black: #2e2e2e`,
  `--ink: #3a3a3a`), fonds clairs (`--sidebar`, `--bg`, `--soft`).
- Landing publique sur fond vert profond avec photographies de stations du Bénin
  (aucun crédit visible) ; écran de connexion clair avec le logo Karbur.
- Typographie resserrée : corps 13 px, titres de page 20 px, valeurs d'indicateurs
  21 px, boutons et champs 34 px de hauteur.
- Page **Agents** : lecture seule pour le super administrateur, formulaire de
  création pour l'administrateur de station.
- Page **Utilisateurs / Clients** : tableau lisible avec colonne Engin, actions
  alignées (Voir, Bloquer ou Réactiver), fiche détaillée en modale. Le bouton de
  blocage est masqué pour son propre compte.

## Structure

```
admin/
  index.html
  vite.config.js
  src/
    main.jsx          point d'entrée
    App.jsx           session, navigation selon le rôle, page courante
    api.js            client HTTP, jetons, renouvellement automatique
    brand.jsx         identité Karbur (logo, icônes SVG)
    landing.css       styles de la page d'accueil publique
    format.js         formats (FCFA, dates), libellés, engins, export CSV
    components.jsx    composants partagés (modale, badges, pagination…)
    illustrations.jsx illustrations des panneaux
    styles.css        feuille de style de l'administration
    pages/            LandingPage.jsx, LoginPage.jsx et une page par section
  public/welcome/     photographies de la page d'accueil publique
```
