# Karbur

**Le plein, sans attente.**

Karbur est une plateforme mobile de gestion des disponibilités et des
réservations de produits pétroliers. Un client trouve une station-service proche,
consulte la disponibilité réelle des produits, réserve une quantité à un prix
bloqué, paie par Mobile Money (simulé en version 1.3) et retire sa commande sur
place avec un QR code. L'agent de station tient à jour la disponibilité, le prix
et le stock réservable, puis valide les retraits. Un super administrateur pilote
tout le réseau depuis un tableau de bord web, et chaque station peut disposer de
son propre administrateur, limité à l'activité de sa station.

## Nouveautés de la version 1.3

- **Identité Karbur** : nom, logo « goutte et repère de station », palette sauge
  et vert profond (`#284F41`, `#6F9B86`, fond sombre `#1B3329`), icônes Android
  et web, écran de démarrage et documents.
- **Page d'accueil publique soignée**, commune à tous les espaces, mobile et web :
  belles photographies de stations du Bénin sans crédit visible, accroche « Le
  plein, sans attente. », présentation du service et des engins, bouton **Se
  connecter** puis poursuite du parcours. Sur le web, elle précède l'écran de
  connexion du tableau de bord.
- **Engins du client** : sept types (`MOTO`, `TRICYCLE`, `VOITURE`, `PICKUP`,
  `CAMION`, `JERRICAN`, `AUTRE`) et une description libre, renseignés à
  l'inscription ou dans le profil. À la réservation, le type est obligatoire et
  l'engin du profil est repris par défaut ; l'engin est copié sur la réservation
  et affiché dans le mobile, le tableau de bord et les exports.
- **Création des agents réservée à l'administrateur de station** :
  l'inscription publique (mobile ou API) ne crée que des comptes `CLIENT` (refus
  `403 AGENT_SELF_REGISTRATION_DISABLED` pour tout autre rôle) ; `POST
  /admin/agents` est réservé aux `STATION_ADMIN`. Le super administrateur
  consulte les agents en lecture seule dans « Utilisateurs » et « Agents ».
- **Tableau de bord réorganisé** : cinq cartes de même taille sur une seule ligne,
  « Stations actives » déplacée dans le bandeau (« Réseau Karbur · N stations
  actives »), panneau « Demandes de remboursement » affiché uniquement s'il y a
  des demandes en attente, colonne **Engin**, grand vide en bas de page supprimé.
- **Dépôt Git unique** : l'API, l'application mobile, le tableau de bord et la
  documentation sont réunis dans ce dépôt ; l'historique de l'API y a été fusionné.
- **Rapport v1.3** avec les noms réels des membres, les diagrammes (cas
  d'utilisation, architecture, modèle de données, parcours de réservation, comptes
  et droits, inscription client et engin) et les captures d'écran.

## Structure du dépôt

```text
TP_Stations_Carburant/
├── api/        API REST NestJS + Prisma, contrat OpenAPI, Swagger, Postman, tests
├── mobile/     Application Flutter : accueil public, client, agent de station, engins
├── admin/      Tableau de bord web React (Vite) : landing publique et administration
├── docs/       Fiche, spécification API, guide, diagrammes, captures, générateurs
├── Livraison/  Rapport final PDF/DOCX, lettre d'envoi et archive propre
├── README.md   Ce fichier
└── RAPPORT.md  Rapport de projet (décliné en .docx et .pdf)
```

| Composant | Technologie | Emplacement |
|---|---|---|
| API | NestJS 11, Prisma 6, SQLite en développement (PostgreSQL visé en production) | `api/` |
| Mobile | Flutter (Android, web), `flutter_map`, `geolocator`, `qr_flutter`, `mobile_scanner` | `mobile/` |
| Administration | React 18, Vite 6, CSS monochrome sans bibliothèque de composants | `admin/` |

## Démarrage rapide

Prérequis : Node.js 20 ou plus, Flutter 3 (canal stable) pour l'application
mobile. L'API doit être démarrée avant le mobile et l'administration.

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

La commande `npm run seed` dans `api/` réinitialise le jeu de démonstration.

### 2. Application mobile

```bash
cd mobile
flutter pub get
flutter run                                        # appareil ou émulateur Android
flutter run -d chrome --dart-define=API_URL=http://localhost:3000/api/v1
```

Par défaut, l'application vise `http://10.0.2.2:3000/api/v1` sur émulateur Android
et `http://localhost:3000/api/v1` sur le web. Pour un appareil physique, passer
l'adresse IP locale de la machine :
`--dart-define=API_URL=http://192.168.1.20:3000/api/v1`.

Pour servir le build web en local :

```bash
flutter build web --release
python -m http.server 8080 --directory build/web   # http://localhost:8080
```

### 3. Tableau de bord administrateur

```bash
cd admin
npm install
npm run dev          # http://localhost:5173, proxy /api vers http://localhost:3000
```

Le tableau de bord s'ouvre sur la page d'accueil publique Karbur : cliquer sur
**Se connecter** pour accéder à l'écran de connexion puis à l'espace
d'administration. Pour un déploiement statique : `npm run build`, puis servir
`dist/` avec la variable `VITE_API_URL` pointant vers l'API. Voir
`admin/README.md`.

## Comptes de démonstration

Mot de passe commun : `Passer123`. Sur l'écran de connexion mobile, un appui sur
un compte le pré-remplit.

| Rôle | Téléphone | Engin / station | Interface |
|---|---|---|---|
| Super administrateur | `+22997000001` | Réseau | Tableau de bord web (tout le réseau) |
| Administrateur de station | `+22997000005` | Station Cotonou Centre | Tableau de bord web (sa station) |
| Administrateur de station | `+22997000006` | Station Porto-Novo | Tableau de bord web (sa station) |
| Agent | `+22997000002` | Station Cotonou Centre | Application mobile, mode agent |
| Agent | `+22997000004` | Station Porto-Novo | Application mobile, mode agent |
| Client | `+22997000003` | Voiture - Toyota Corolla | Application mobile, mode client |
| Cliente — Awa Soglo | `+22997000007` | Moto - Zémidjan | Application mobile, mode client |

Jeu de démonstration : six stations (Cotonou Centre, Akpakpa, Fidjrossè, Calavi,
Porto-Novo, Bohicon) et trois produits (Essence, Gasoil, Gaz domestique).

Deux réservations payées sont fournies : `RES-DEMO-0001` (Client Demo, Station
Cotonou Centre, Essence 10 L, 7 300 FCFA, engin Voiture - Toyota Corolla, jeton
QR `demo-qr-token-0001`) et `RES-DEMO-0002` (Awa Soglo, Station Porto-Novo, Gasoil
15 L, 10 650 FCFA, engin Moto - Zémidjan, déjà retirée), valables deux heures
après l'initialisation de la base.

## Parcours de démonstration conseillé

1. **Accueil public** : ouvrir l'application mobile ou le tableau de bord web,
   découvrir la page d'accueil Karbur et cliquer sur **Se connecter**.
2. **Client** (mobile) : se connecter, consulter la carte et une fiche station,
   vérifier l'engin dans le profil, réserver une quantité (l'engin du profil est
   repris par défaut), payer par Mobile Money simulé, présenter le QR code.
3. **Agent** (mobile) : se connecter avec le compte de la station concernée,
   mettre à jour la disponibilité, le prix ou le stock, retrouver la réservation
   avec son engin et valider le retrait par scan du QR code ou saisie manuelle.
4. **Super administrateur** (web) : tableau de bord à cinq cartes, création d'une
   station et de ses produits, gestion des utilisateurs et clients (création
   d'administrateurs de station et de clients avec engin, blocage, réactivation,
   réinitialisation de mot de passe), agents en lecture seule, réservations,
   transactions, remboursements, journal d'audit, export CSV.
5. **Administrateur de station** (web) : tableau de bord et listes limités à sa
   station, gestion des produits, clients de la station, création d'un agent de
   sa station, réservations et transactions.

## Vérifications

```bash
# API (serveur démarré)
cd api
node scripts/smoke.mjs            # parcours complet de bout en bout
node scripts/vehicules-test.mjs   # 18 contrôles : engins, inscription client, agents
node scripts/test-expiry.mjs      # expiration, pénalité et crédit (environ 40 s)
npm run seed                      # remet les données de démonstration à zéro

# Mobile
cd mobile
dart analyze lib
flutter build web --release

# Administration
cd admin
npm run build
```

Contrat OpenAPI : 38 chemins, 45 opérations, 46 schémas. Collection Postman :
12 dossiers, 45 requêtes.

## Documentation

| Document | Contenu |
|---|---|
| `RAPPORT.md` (`.docx`, `.pdf`) | Rapport de projet v1.3 : contexte, membres du groupe 7, architecture, diagrammes, fonctionnement, captures, test Strix, vérifications, livrables |
| `docs/Fiche_Fonctionnalites.md` (`.docx`, `.pdf`) | Fiche fonctionnelle de Karbur |
| `docs/Specification_API.md` (`.docx`, `.pdf`) | Spécification de l'API REST (rôles, engins, endpoints, règles) |
| `docs/Guide_Utilisation.md` (`.docx`, `.pdf`) | Prise en main des trois interfaces |
| `docs/diagrammes/` | Diagrammes SVG et PNG : cas d'utilisation, architecture, modèle de données, parcours de réservation, comptes et droits, inscription client et engin |
| `docs/captures/` | Captures d'écran de la version 1.3 (accueil mobile et web, inscription, profil, réservation, agent, tableaux de bord, utilisateurs, agents) |
| `docs/logo-karbur.png` | Logo Karbur |
| `docs/md2docx.py` | Générateur Markdown vers DOCX (utilisé pour le rapport et les documents) |
| `docs/tools/` | Générateur de l'identité visuelle (icônes, logo, écran de démarrage) |
| `api/openapi.yaml` | Contrat OpenAPI 3.0.3, servi sur `/docs` |
| `api/postman_collection.json` | Collection Postman générée depuis le contrat |
| `api/README.md` | Installation, scripts et règles appliquées par l'API |
| `admin/README.md` | Installation et configuration du tableau de bord |
| `mobile/README.md` | Installation et organisation de l'application mobile |
| `Livraison/` | Rapport final PDF et DOCX, lettre d'envoi pré-remplie, archive propre du dépôt |
