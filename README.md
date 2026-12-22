# Stations Carburant

Plateforme mobile de gestion des disponibilités et des réservations de produits
pétroliers.

Un client consulte les stations proches, voit la disponibilité réelle des produits,
réserve une quantité à un prix bloqué, paie par Mobile Money (simulé en version 1)
et retire sa commande sur place avec un QR code. L'agent de station tient à jour la
disponibilité et valide les retraits. Un super administrateur pilote tout le réseau
depuis un tableau de bord web, et chaque station peut disposer de son propre
administrateur, limité à l'activité de sa station.

## Fonctionnalités clés

- **Page d'accueil mobile** : carrousel de photos de stations au Bénin en arrière-plan
  (défilement automatique, légendes, crédit photo), présentation du service et accès
  à la connexion ou à la création de compte.
- **Administration multi-tenant** : un super administrateur gère tout le réseau
  (stations, comptes, remboursements, journal d'audit) ; un administrateur de station
  ne voit que sa station, ses agents, ses clients, ses réservations et ses
  transactions. Un compte peut être bloqué ou réactivé à tout moment.
- **Gestion des utilisateurs et clients** : liste filtrable (rôle, statut, recherche),
  fiche détaillée avec activité et réservations récentes, création d'administrateurs
  de station et de clients, export CSV.
- **Carte par zone** : stations affichées dans un rayon visible autour de la position
  (10, 30, 60 ou 100 km) ou sans limite ; si la zone est vide ou la position hors
  couverture, l'application bascule automatiquement sur toutes les stations.
- **Recherche par nom** : barre de recherche serveur sur le nom de station, la ville,
  le quartier ou l'adresse, toutes zones confondues, avec recentrage de la carte.
- **Inscription agent clarifiée** : le compte est créé comme client ou agent de
  station ; l'agent choisit sa station de rattachement dès l'inscription (obligatoire).
- **Tableau de bord administrateur** : indicateurs sur une période analysée choisie en
  bas de page (un texte explique à quoi servent les dates), liste des agents avec leur
  station, interface claire et compacte, accents anthracite doux.
- **Sobriété noir et blanc** : noir adouci en anthracite dans les interfaces mobiles
  et web, textes réduits côté administration.

## Structure du dépôt

```
TP_Stations_Carburant/
├── api/        API REST NestJS + Prisma (contrat OpenAPI, Swagger, Postman, tests)
├── mobile/     Application Flutter : modes client et agent de station
├── admin/      Tableau de bord web React (Vite)
└── docs/       Fiche fonctionnelle, spécification de l'API, guide d'utilisation
```

| Composant | Technologie | Emplacement |
|---|---|---|
| API | NestJS 11, Prisma 6, SQLite en développement (PostgreSQL visé en production) | `api/` |
| Mobile | Flutter (Android, web), `flutter_map`, `geolocator`, `qr_flutter`, `mobile_scanner` | `mobile/` |
| Administration | React 18, Vite 6, CSS monochrome | `admin/` |

## Démarrage rapide

Prérequis : Node.js 20 ou plus, Flutter 3 (canal stable) pour l'application mobile.
L'API doit être démarrée avant le mobile et l'administration.

### 1. API

```bash
cd api
npm install
npm run setup        # client Prisma, base SQLite et données de démonstration
npm run build
npm start            # http://localhost:3000/api/v1
```

- Swagger UI : http://localhost:3000/docs
- Santé : http://localhost:3000/api/v1/health
- Détails, scripts et contrat : `api/README.md`

### 2. Application mobile

```bash
cd mobile
flutter pub get
flutter run                                        # appareil ou émulateur Android
flutter run -d chrome --dart-define=API_URL=http://localhost:3000/api/v1
```

Par défaut, l'application vise `http://10.0.2.2:3000/api/v1` sur émulateur Android
(la machine hôte vue depuis l'émulateur) et `http://localhost:3000/api/v1` sur le web.
Pour un appareil physique, passer l'adresse IP locale de la machine :
`--dart-define=API_URL=http://192.168.1.20:3000/api/v1`.

### 3. Tableau de bord administrateur

```bash
cd admin
npm install
npm run dev          # http://localhost:5173, proxy /api vers http://localhost:3000
```

Pour un déploiement statique : `npm run build`, puis servir `dist/` avec la variable
`VITE_API_URL` pointant vers l'API (par exemple `https://api.exemple.bj/api/v1`).
Voir `admin/README.md`.

## Comptes de démonstration

Mot de passe commun : `Passer123`. Sur l'écran de connexion mobile, un appui sur un
compte le pré-remplit.

| Rôle | Téléphone | Interface |
|---|---|---|
| Super administrateur | `+22997000001` | Tableau de bord web (tout le réseau) |
| Administrateur — Station Cotonou Centre | `+22997000005` | Tableau de bord web (sa station) |
| Administrateur — Station Porto-Novo | `+22997000006` | Tableau de bord web (sa station) |
| Agent — Station Cotonou Centre | `+22997000002` | Application mobile, mode agent |
| Agent — Station Porto-Novo | `+22997000004` | Application mobile, mode agent |
| Client | `+22997000003` | Application mobile, mode client |
| Cliente — Awa Soglo (Porto-Novo) | `+22997000007` | Application mobile, mode client |

Deux réservations payées sont fournies pour la démonstration du retrait : `RES-DEMO-0001`
(jeton QR `demo-qr-token-0001`, Station Cotonou Centre) et `RES-DEMO-0002` (Station
Porto-Novo), valables deux heures après l'initialisation de la base. La commande
`npm run seed` dans `api/` régénère ce jeu de données.

## Parcours de démonstration conseillé

1. **Client** (mobile) : découvrir la page d'accueil, se connecter, consulter la carte
   et la fiche d'une station, réserver une quantité, payer par Mobile Money simulé,
   présenter le QR code.
2. **Agent** (mobile) : se connecter avec le compte de la station concernée, mettre à
   jour la disponibilité, le prix ou le stock, retrouver la réservation et valider le
   retrait par scan du QR code (ou saisie manuelle du code).
3. **Super administrateur** (web) : tableau de bord et période analysée, création d'une
   station et de ses produits, gestion des utilisateurs et clients (création
   d'administrateurs de station et de clients, blocage, réactivation, réinitialisation
   de mot de passe), agents, réservations, transactions, remboursements, journal
   d'audit, export CSV.
4. **Administrateur de station** (web) : même tableau de bord restreint à sa station
   (indicateurs, clients de la station, agents, réservations, transactions, produits de
   sa station).

## Vérifications

```bash
# API (serveur démarré)
cd api
node scripts/smoke.mjs         # parcours complet de bout en bout
node scripts/test-expiry.mjs   # expiration, pénalité et crédit (environ 40 s)
npm run seed                   # remet les données de démonstration à zéro

# Mobile
cd mobile
dart analyze lib
flutter build web --release

# Administration
cd admin
npm run build
```

## Documentation

| Document | Contenu |
|---|---|
| `RAPPORT.md` | Rapport de projet : contexte, membres (à compléter), fonctionnement des applications, diagrammes, synthèse du test Strix |
| `docs/Fiche_Fonctionnalites.md` (`.docx`, `.pdf`) | Fiche fonctionnelle du projet |
| `docs/Specification_API.md` (`.docx`, `.pdf`) | Spécification de l'API REST |
| `docs/Guide_Utilisation.md` (`.docx`, `.pdf`) | Prise en main des trois interfaces |
| `docs/captures/` | Captures d'écran de la version 1.2 (accueil mobile, carte, agent, tableaux de bord, utilisateurs) |
| `api/openapi.yaml` | Contrat OpenAPI 3.0.3, servi sur `/docs` |
| `api/postman_collection.json` | Collection Postman générée depuis le contrat |
| `api/README.md` | Installation, scripts et règles appliquées par l'API |
| `admin/README.md` | Installation et configuration du tableau de bord |
