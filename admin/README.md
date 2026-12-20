# Tableau de bord administrateur

Interface web de supervision de la plateforme : stations, produits, agents,
réservations, transactions, remboursements, statistiques et journal d'audit.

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
VITE_API_URL=https://api.exemple.cm/api/v1 npm run build
```

Le serveur qui héberge `dist/` doit servir `index.html` pour toute URL inconnue, et
l'API doit autoriser l'origine du tableau de bord (CORS).

## Connexion

Réservée aux comptes administrateur. Compte de démonstration : `+237690000001`,
mot de passe `Passer123`. Un compte client ou agent est refusé avec un message clair.

## Fonctionnalités

| Page | Contenu |
|---|---|
| Tableau de bord | Indicateurs sur une période (réservations, retraits validés, chiffre d'affaires, non-présentations, pénalités, stations actives), dernières réservations, remboursements en attente |
| Stations | Liste et recherche, création, modification, activation ; gestion des produits de chaque station (prix, disponibilité, stock réservable) |
| Agents | Panneau « Agents et stations » : liste des agents avec téléphone, état et station de rattachement ; création d'un compte agent rattaché à une station, identifiants affichés une seule fois |
| Réservations | Filtres par statut et par station, détail complet, export CSV |
| Transactions | Paiements Mobile Money sur une période, export CSV |
| Remboursements | Demandes en attente, traitement manuel : marquer comme traitée ou refuser (le montant est alors restitué au portefeuille du client) |
| Journal d'audit | Historique des actions sensibles, export CSV |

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

## Structure

```
admin/
  index.html
  vite.config.js
  src/
    main.jsx          point d'entrée
    App.jsx           session, navigation, page courante
    api.js            client HTTP, jetons, renouvellement automatique
    format.js         formats (FCFA, dates), libellés, export CSV
    components.jsx    composants partagés (modale, badges, pagination…)
    styles.css        feuille de style monochrome
    pages/            une page par section
```
