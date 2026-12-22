# Rapport de projet — Plateforme Stations Carburant

**Version 1.2 — 22 décembre 2026 — document de travail du groupe**

Ce rapport présente le contexte du projet, le fonctionnement des applications,
l'architecture technique, les vérifications réalisées et le test de sécurité mené
avec l'outil Strix sur une copie jetable. Il est versionné dans le dépôt.

## Sommaire

1. Contexte et objectif
2. Organisation du groupe
3. Architecture générale
4. Fonctionnement de l'application mobile
5. Fonctionnement du tableau de bord administrateur
6. Évolutions par version
7. Captures d'écran
8. Test de sécurité avec Strix
9. Vérifications réalisées
10. Livrables
11. Limites et perspectives
12. Conclusion

## 1. Contexte et objectif

Le projet consiste à concevoir et réaliser une plateforme mobile de gestion des
disponibilités et des réservations de produits pétroliers. Un automobiliste doit
pouvoir trouver une station, connaître la disponibilité réelle des produits,
réserver une quantité à un prix bloqué, payer par Mobile Money (simulé en version 1)
et retirer sa commande sur place avec un QR code. L'agent de station tient à jour la
disponibilité et valide les retraits. Un super administrateur pilote l'ensemble du
réseau depuis un tableau de bord web, et chaque station peut avoir son propre
administrateur, qui ne voit que l'activité de sa station.

Le jeu de démonstration couvre le Bénin : six stations (Cotonou Centre, Akpakpa,
Fidjrossè, Calavi, Porto-Novo, Bohicon), trois produits (Essence, Gasoil, Gaz
domestique), sept comptes et deux réservations.

Trois interfaces reposent sur une API unique :

| Interface | Technologie | Public |
|---|---|---|
| Application mobile | Flutter (Android, web) | Client, agent de station (et renvoi des administrateurs vers le web) |
| Tableau de bord web | React 18, Vite 6, CSS sobre | Super administrateur et administrateur de station |
| API REST | NestJS 11, Prisma 6, SQLite en développement (PostgreSQL visé en production) | Les trois interfaces et les partenaires |

## 2. Organisation du groupe

Les noms et prénoms seront complétés dès leur transmission par le groupe.

### Groupe Frontend (application mobile et tableau de bord)

| Nom et prénom | Rôle | Périmètre |
|---|---|---|
| À compléter | Développement mobile | Écrans client et agent, page d'accueil, carte, réservation, QR code |
| À compléter | Développement web | Tableau de bord administrateur, gestion des utilisateurs |
| À compléter | Design et documentation | Thème sobre noir et blanc, guides, fiches et rapport |

### Groupe Backend (API et base de données)

| Nom et prénom | Rôle | Périmètre |
|---|---|---|
| À compléter | Développement API | Modules NestJS, règles métier, contrat OpenAPI |
| À compléter | Données et sécurité | Schéma Prisma, cloisonnement par station, jeu de démonstration, contrôles des rôles |

## 3. Architecture générale

Le dépôt est séparé en deux livrables Git : le dépôt **frontend** (application
mobile, tableau de bord, documentation, captures et présent rapport) et le dépôt
**backend** (API et base de données).

```mermaid
flowchart LR
    C[Client<br/>mobile Flutter] -->|HTTPS JSON<br/>/api/v1| API[API REST NestJS]
    A[Agent de station<br/>mobile Flutter] -->|HTTPS JSON<br/>/api/v1| API
    W[Super administrateur<br/>tableau de bord React] -->|HTTPS JSON<br/>/api/v1| API
    W2[Administrateur de station<br/>tableau de bord React] -->|HTTPS JSON<br/>/api/v1| API
    P[Partenaire<br/>clé X-API-Key] -->|GET /public/stations| API
    API --> DB[(Base de données<br/>SQLite en dev<br/>PostgreSQL en prod)]
    API --> T[Planificateur<br/>expiration toutes les 30 s]
    API --> PAY[Prestataire Mobile Money<br/>simulé en version 1]
```

### 3.1 Stack technique

| Composant | Technologies | Emplacement |
|---|---|---|
| API | NestJS 11, Prisma 6, SQLite (PostgreSQL visé en production), Swagger UI | `api/` |
| Mobile | Flutter, Provider, `http`, `shared_preferences`, `flutter_map`, `latlong2`, `geolocator`, `url_launcher`, `qr_flutter`, `mobile_scanner`, `intl` | `mobile/` |
| Administration | React 18, Vite 6, CSS monochrome sans bibliothèque de composants | `admin/` |
| Documentation | Markdown, génération DOCX (python-docx) et PDF | `docs/`, `RAPPORT.md` |

### 3.2 Principes

- **API unique** : toutes les règles métier (montants, quantités, expiration,
  pénalités, portée des administrateurs) sont calculées côté serveur ; les clients
  n'en portent aucune.
- **Contrat d'abord** : le contrat `api/openapi.yaml` (OpenAPI 3.0.3) décrit
  39 chemins, 46 opérations et 46 schémas. Il est servi avec Swagger UI sur `/docs` ;
  la collection Postman `api/postman_collection.json` est générée depuis ce contrat
  (46 requêtes).
- **Authentification** : jeton d'accès JWT d'une heure et jeton de renouvellement de
  trente jours ; contrôle des rôles (`CLIENT`, `AGENT`, `STATION_ADMIN`, `ADMIN`) et
  des ressources propres à chaque utilisateur. Le serveur relit le compte en base à
  chaque requête : un compte bloqué perd immédiatement l'accès, même avec un jeton
  encore valide, et un changement de rôle ou de station s'applique aussitôt.
- **Cloisonnement par station** : chaque administrateur de station est rattaché à une
  seule station ; toutes ses lectures et écritures sont filtrées côté serveur sur
  cette station. Toute action hors périmètre est refusée.
- **Traçabilité** : les actions sensibles (création de station, d'agent, de compte,
  blocage, remboursement, réservation, paiement) sont inscrites au journal d'audit
  avec leur auteur.

### 3.3 Modèle de données

| Entité | Rôle |
|---|---|
| `User` | Compte : rôle, téléphone, station de rattachement éventuelle, véhicule (facultatif), état actif, portefeuille |
| `Station` | Station-service : nom, marque, adresse, ville, quartier, coordonnées, horaires, services, état |
| `Product` | Produit vendu : code, nom, unité, prix courant |
| `StationProduct` | Prix, disponibilité et stock réservable d'un produit dans une station |
| `Reservation` | Réservation : référence, quantité, prix unitaire figé, montant, statut, créneau, échéance, QR, pénalité |
| `Payment` | Paiement Mobile Money d'une réservation, avec clé d'idempotence |
| `Wallet`, `WalletTransaction` | Portefeuille du client et mouvements (crédits, débits) |
| `RefundRequest` | Demande de remboursement manuel examinée par le super administrateur |
| `Favorite`, `Report`, `Device`, `OtpCode` | Favoris, signalements, appareils de notification, codes à usage unique |
| `AuditLog` | Journal des actions sensibles avec auteur et détails |

## 4. Fonctionnement de l'application mobile

### 4.1 Page d'accueil, connexion et inscription

Au lancement, l'application affiche une **page d'accueil publique** : trois photos
réelles de stations-service du Bénin défilent automatiquement en arrière-plan
(changement toutes les six secondes, effet de zoom lent, dégradé de lisibilité,
indicateurs cliquables, légende et crédit photo). Elle présente le service en trois
points et propose deux boutons : « Se connecter » et « Créer un compte ». Un retour
ramène à cette page, et la déconnexion y revient également.

Photos : Wikimedia Commons, auteur Alex Ahdn, licence CC BY-SA 4.0 (crédit affiché
sur la page et repris dans `mobile/assets/welcome/CREDITS.txt`).

L'écran de connexion accepte le téléphone et le mot de passe, ou un code OTP reçu
par SMS. La création de compte propose deux types : **Client** ou **Agent de
station**. Pour un agent, le choix de la station de rattachement est obligatoire ;
la liste des stations actives est fournie par l'API (`GET /auth/stations`) et le
compte créé est lié à la station choisie (`role=AGENT`, `stationId`). L'agent
retrouve ensuite cet espace dès la connexion. Un compte administrateur (super
administrateur ou administrateur de station) qui se connecte sur mobile reçoit un
message l'invitant à utiliser le tableau de bord web.

Les comptes administrateur de station ne se créent pas depuis le mobile : ils sont
créés par le super administrateur depuis le tableau de bord web (voir 5.2).

```mermaid
sequenceDiagram
    participant U as Utilisateur mobile
    participant M as Application Flutter
    participant A as API NestJS
    U->>M: Créer un compte
    M->>A: GET /auth/stations
    A-->>M: Stations actives
    U->>M: Type « Agent de station » et station choisie
    M->>A: POST /auth/register (role=AGENT, stationId)
    A->>A: Vérifie la station active
    A-->>M: Compte créé (role=AGENT, stationId)
    M-->>U: Espace agent — Ma station
```

### 4.2 Carte, zone et recherche par nom

- La carte affiche les stations autour de la position du client, la liste triée par
  distance et le cercle de la zone de recherche.
- Une pastille indique la zone active (« Zone : 60 km autour de vous » par défaut).
  Le choix du rayon propose 10, 30, 60 ou 100 km autour de la position, ou
  « Toutes les stations » sans limite.
- Si la position est indisponible ou hors couverture, toutes les stations sont
  affichées avec leur distance (aucune position par défaut arbitraire). Si la zone
  choisie ne contient aucune station, l'application bascule automatiquement sur
  toutes les stations, affiche leurs distances et recadre la carte.
- La barre de recherche interroge le serveur par nom de station (ou ville, quartier,
  marque, adresse), toutes zones confondues, puis recentre la carte sur les
  résultats.
- Les filtres (produit, disponibilité, prix, horaires) s'appliquent aux résultats et
  les états vides distinguent une recherche sans résultat d'un filtre trop
  restrictif.

```mermaid
flowchart TD
    D[Ouverture de la carte] --> G{Position disponible ?}
    G -->|Oui| Z[Zone autour de la position<br/>60 km par défaut]
    G -->|Non| F[Toutes les stations<br/>aucune position requise]
    Z --> R{Résultats dans la zone ?}
    F --> R
    R -->|Oui| L[Stations triées par distance<br/>cercle visible sur la carte]
    R -->|Non| T[Toutes les stations<br/>message explicite et recentrage]
    L --> Q[Recherche par nom toutes zones]
    T --> Q
    Q -->|Résultats| S[Résultats de la recherche<br/>carte recentrée]
    Q -->|Aucun| V[Message « aucun résultat »<br/>bouton effacer]
```

### 4.3 Fiche station, réservation, paiement et retrait

La fiche d'une station présente l'adresse, les horaires, les services et, pour
chaque produit, le prix au litre, la disponibilité et l'heure de mise à jour. Elle
donne accès à l'itinéraire, à l'appel de la station, aux favoris et au signalement
d'une information erronée. Le client choisit ensuite la quantité et le créneau de
retrait, vérifie le récapitulatif puis paie par Mobile Money (simulé en version 1).

```mermaid
sequenceDiagram
    participant C as Client (mobile)
    participant A as API NestJS
    participant P as Paiement Mobile Money (simulé)
    participant G as Agent (mobile)
    C->>A: POST /reservations (Idempotency-Key)
    A->>A: Fige le prix, calcule le montant, vérifie la quantité
    A-->>C: Réservation PENDING_PAYMENT
    C->>A: POST /payments (Idempotency-Key)
    A->>P: Initiation du paiement
    P->>A: POST /payments/webhook (signé)
    A->>A: Réservation CONFIRMED, quantité décrémentée
    A-->>C: QR code de retrait
    G->>A: POST /reservations/{id}/validate (jeton QR)
    A->>A: Contrôle montant, quantité et date limite
    A-->>G: Réservation COMPLETED
    Note over A: Toutes les 30 s : une réservation payée non retirée<br/>après l'heure d'arrivée + 30 min passe en EXPIRED ;<br/>pénalité de 10 % (500 à 3 000 FCFA) à la station,<br/>le reste est crédité au portefeuille du client.
```

Règles principales appliquées par le serveur :

- prix unitaire figé à la création de la réservation ;
- paiement du montant exact de la réservation, sans montant transmis par le client ;
- quantité décrémentée de façon atomique ;
- deux réservations actives au maximum par client ;
- portefeuille jamais négatif, crédité en cas d'annulation ou de refus par l'agent,
  et alimenté par le reste du montant en cas de non-présentation ; les demandes de
  remboursement vers Mobile Money sont traitées manuellement par le super
  administrateur (en cas de refus, le montant est restitué au portefeuille) ;
- chaque réservation suit la trajectoire `PENDING_PAYMENT` → `CONFIRMED` →
  `COMPLETED`, avec les branches `CANCELLED`, `EXPIRED` et `FAILED`.

Le profil du client permet de renseigner un véhicule (champ facultatif, texte
libre) en plus du nom et de l'e-mail. Le type d'engin n'est pas encore demandé à
l'inscription ni lors de la réservation : cette piste est étudiée en perspective
(voir section 11).

### 4.4 Mode agent de station

L'agent rattaché à une station consulte l'activité de sa station (à retirer, à
payer, retirées, expirées, montant des retraits validés), met à jour la
disponibilité, le prix et le stock réservable de chaque produit, retrouve les
réservations de sa station, valide un retrait par scan du QR code (ou saisie
manuelle du code) et peut refuser une réservation, ce qui la libère et crédite le
client sur son portefeuille. Chaque modification est horodatée ; les réservations
déjà payées conservent le prix figé à leur création.

### 4.5 Gestion des comptes et des accès

| Rôle | Création | Qui peut créer ou modifier |
|---|---|---|
| Client | Inscription mobile (auto-inscription) ou création par le super administrateur | Super administrateur pour la création, la réinitialisation du mot de passe et le blocage ; l'administrateur de station peut bloquer ou réactiver les clients ayant réservé chez lui |
| Agent de station | Inscription mobile avec station obligatoire, ou création par un administrateur | Super administrateur sur tout le réseau ; administrateur de station pour sa propre station |
| Administrateur de station | **Création par le super administrateur uniquement**, depuis le tableau de bord web, avec station obligatoire | Super administrateur (changement de station, blocage, réinitialisation du mot de passe) |
| Super administrateur | Compte initial du jeu de démonstration | Ne peut pas se désactiver lui-même ; le dernier super administrateur actif ne peut pas être désactivé |

Un compte bloqué (`isActive=false`) est refusé dès la requête suivante, quelle que
soit la validité de son jeton : il ne peut plus se connecter, demander un code OTP
ni renouveler sa session. La réactivation rétablit immédiatement l'accès.

```mermaid
sequenceDiagram
    participant SA as Super administrateur (web)
    participant W as Tableau de bord React
    participant A as API NestJS
    participant DB as Base de données
    participant AN as Administrateur de station (web)
    SA->>W: Utilisateurs → Nouvel utilisateur
    SA->>W: Rôle « Administrateur de station », station, nom, téléphone
    W->>A: POST /admin/users (role=STATION_ADMIN, stationId)
    A->>A: Contrôle du rôle ADMIN et de la station
    A->>DB: Création du compte (mot de passe par défaut Passer123)
    A->>DB: Journal d'audit STATION_ADMIN_CREATE
    A-->>W: Compte créé
    W-->>SA: Identifiants à transmettre
    AN->>A: POST /auth/login (téléphone, mot de passe)
    A-->>AN: Jeton avec stationId ; l'API limite ensuite /admin/* à cette station
```

## 5. Fonctionnement du tableau de bord administrateur

Le tableau de bord web est réservé aux comptes administrateur et s'adapte au rôle.
Le rôle et la station éventuelle sont rappelés en bas de la barre latérale.

### 5.1 Deux profils

- **Super administrateur** (`ADMIN`) : il voit tout le réseau. Navigation : Tableau de
  bord, Stations, Utilisateurs, Agents, Réservations, Transactions, Remboursements et
  Journal d'audit. Lui seul crée les stations, les administrateurs de station, les
  agents et les clients, réinitialise un mot de passe, change le compte de station
  d'un agent ou d'un administrateur, traite les remboursements et consulte le
  journal d'audit.
- **Administrateur de station** (`STATION_ADMIN`) : rattaché à une station, il ne voit
  que son activité. Navigation : Tableau de bord, Ma station, Clients, Agents,
  Réservations et Transactions. Toutes les lectures et écritures sont filtrées côté
  serveur sur sa station (y compris les statistiques et les listes) ; il peut bloquer
  ou réactiver un client ayant réservé chez lui, sans pouvoir le créer ni
  réinitialiser son mot de passe. Les remboursements et le journal d'audit ne lui
  sont pas accessibles.

| Page | Super administrateur | Administrateur de station |
|---|---|---|
| Tableau de bord | 6 cartes : retraits validés, réservations, clients, non-présentations, pénalités perçues, stations actives ; dernières réservations ; demandes de remboursement ; période analysée | 5 cartes : retraits validés, réservations, clients de la station, non-présentations, pénalités perçues ; dernières réservations de la station ; période analysée |
| Stations / Ma station | Liste et recherche, création, modification, activation ; produits de chaque station | Fiche de sa station (lecture seule) et gestion des produits (prix, disponibilité, stock réservable) |
| Utilisateurs / Clients | Tous les comptes : recherche, filtres rôle et statut, export CSV, fiche détaillée, création, blocage/réactivation, réinitialisation du mot de passe, changement de station | Clients ayant réservé dans la station : recherche, fiche, réservations récentes, blocage/réactivation |
| Agents | Tous les agents avec leur station ; création d'un agent sur tout le réseau | Agents de la station ; création d'un agent rattaché à la station |
| Réservations | Tout le réseau, filtres statut et station, fiche détaillée, export CSV | Réservations de la station uniquement |
| Transactions | Paiements sur une période, export CSV | Transactions de la station uniquement |
| Remboursements | Demandes en attente, traitement manuel (traiter ou refuser) | Non accessible |
| Journal d'audit | Historique des actions sensibles, export CSV | Non accessible |

### 5.2 Création d'un administrateur de station

Le super administrateur ouvre **Utilisateurs**, clique sur **Nouvel utilisateur**,
choisit le rôle **Administrateur de station**, sélectionne la station de
rattachement (obligatoire), saisit le nom complet, le téléphone et éventuellement un
mot de passe (par défaut `Passer123`). Le téléphone doit être unique. La fiche créée
affiche les identifiants à transmettre à l'administrateur, qui se connecte ensuite
sur le tableau de bord web avec son téléphone et ce mot de passe. Dans le jeu de
démonstration, deux administrateurs de station sont déjà fournis :
`+22997000005` (Station Cotonou Centre) et `+22997000006` (Station Porto-Novo).

### 5.3 Période analysée et tableau de bord

Les indicateurs (réservations, retraits validés, non-présentations, pénalités,
clients, stations actives) sont présentés en cartes. Le filtre de dates a été déplacé
en bas de page dans un panneau **« Période analysée »** accompagné d'un texte qui
explique son rôle : il ne filtre que les chiffres du tableau de bord ; sans date
choisie, les indicateurs couvrent toute l'activité depuis la création de la
plateforme ; les listes de réservations restent les plus récentes quelle que soit la
période.

### 5.4 Apparence

L'interface a été rendue plus compacte et plus claire : palette anthracite douce
(`#2e2e2e` et `#3a3a3a`) en remplacement du noir pur, barre latérale et écran de
connexion sur fond clair, textes et boutons réduits (corps 13 px, titres 20 px,
valeurs d'indicateurs 21 px). Le même principe d'adoucissement du noir est appliqué
à l'application mobile.

```mermaid
flowchart LR
    L[Connexion administrateur] --> R{Rôle du compte}
    R -->|Super administrateur| D[Tableau de bord réseau]
    R -->|Administrateur de station| D2[Tableau de bord de la station]
    D --> S[Stations]
    D --> U[Utilisateurs]
    D --> AG[Agents]
    D --> R2[Réservations]
    D --> T[Transactions]
    D --> RB[Remboursements]
    D --> AU[Journal d'audit]
    D2 --> S2[Ma station]
    D2 --> U2[Clients de la station]
    D2 --> AG2[Agents de la station]
    D2 --> R3[Réservations de la station]
    D2 --> T2[Transactions de la station]
    U --> C1[Créer un client<br/>ou un administrateur de station]
    U --> C2[Bloquer / réactiver<br/>rétablir un mot de passe]
    U2 --> C3[Bloquer / réactiver<br/>un client de la station]
    RB --> M1[Marquer traitée]
    RB --> M2[Refuser : montant restitué<br/>au portefeuille du client]
```

## 6. Évolutions par version

### 6.1 Version 1.2 (22 décembre 2026)

| Demande | Mise en œuvre |
|---|---|
| Un administrateur par station | Rôle `STATION_ADMIN` rattaché à une station ; toutes les routes d'administration sont filtrées côté serveur sur la station du compte. Un super administrateur (`ADMIN`) gère tout le réseau et crée les administrateurs de station |
| Gestion des utilisateurs et clients | Page « Utilisateurs & clients » (recherche, filtres, export CSV, fiche détaillée, création, blocage/réactivation, réinitialisation de mot de passe réservée au super administrateur) ; routes `GET/POST /admin/users` et `GET/PATCH /admin/users/{userId}` ; comptes inactifs bloqués dès la requête suivante |
| Page d'accueil mobile | `WelcomeScreen` : carrousel de photos réelles de stations au Bénin (Wikimedia Commons, CC BY-SA 4.0), défilement automatique, légendes, crédit photo, boutons « Se connecter » et « Créer un compte » ; retour à l'accueil après déconnexion |
| Tableau de bord réorganisé | Filtre de dates déplacé en bas dans le panneau « Période analysée » avec texte explicatif ; tiret devant le sur-titre retiré ; cartes et panneaux adaptés au rôle |
| Jeu de démonstration | Six stations au Bénin (Cotonou Centre, Akpakpa, Fidjrossè, Calavi, Porto-Novo, Bohicon), trois produits, deux réservations de démonstration, sept comptes |
| Documentation | Rapport, README, fiches et guides mis à jour (versions 1.2), captures d'écran ajoutées, contrat OpenAPI et collection Postman complétés |

### 6.2 Version 1.1 (20 décembre 2026)

| Demande | Mise en œuvre |
|---|---|
| Noir atténué | Palette anthracite douce dans le mobile et le tableau de bord ; le noir pur reste réservé aux petites touches (boutons primaires, badges, bandeau d'erreur) |
| Carte et zone | Cercle de zone visible, pastille de zone, rayon 10/30/60/100 km ou toutes les stations, repli automatique si la zone est vide |
| Recherche par nom | Recherche serveur toutes zones (`GET /stations?q=...&radius=0`) avec recentrage de la carte |
| Inscription agent | Choix du type de compte et de la station obligatoire (`GET /auth/stations`, `POST /auth/register` avec `role` et `stationId`) |
| Espace admin plus simple et compact | Interface allégée, textes réduits, panneau « Agents et stations » |
| Test de sécurité | Installation et tentative d'exécution de Strix sur une copie jetable du projet (voir section 8) |

### 6.3 Version 1.0 (socle initial)

API REST NestJS et base Prisma (authentification, stations, disponibilité,
réservations, paiement simulé, portefeuille, favoris, signalements, notification,
administration, audit), application Flutter client et agent, tableau de bord React,
contrat OpenAPI, collection Postman et documentation de départ.

## 7. Captures d'écran

Les captures ci-dessous proviennent des parcours de vérification de la version 1.2
(application mobile au format 430 × 900 et tableau de bord en 1440 × 960).

![Page d'accueil mobile](docs/captures/accueil-mobile.png)

*Page d'accueil : carrousel de photos, présentation et boutons de connexion.*

![Carte client](docs/captures/carte-client.png)

*Carte client : zone de 60 km autour de la position, distances et disponibilités.*

![Espace agent](docs/captures/agent-station.png)

*Espace agent : activité de la station et produits avec prix, disponibilité et stock.*

![Tableau de bord super administrateur](docs/captures/admin-tableau-de-bord.png)

*Tableau de bord du super administrateur : cartes, dernières réservations, période analysée en bas.*

![Gestion des utilisateurs](docs/captures/admin-utilisateurs.png)

*Page Utilisateurs & clients : recherche, filtres, rôles, statut et actions par compte.*

![Tableau de bord administrateur de station](docs/captures/admin-station.png)

*Administrateur de station : mêmes principes, limités à l'activité de la station.*

## 8. Test de sécurité avec Strix

### 8.1 Démarche

Strix est un outil d'analyse de sécurité multi-agents. La démarche suivie a été la
suivante :

1. Installation de l'outil dans un environnement Python virtuel temporaire, hors du
   dossier de travail : `python -m venv strix-venv` puis
   `pip install strix-agent` (version 1.8.0 installée).
2. Copie complète du projet dans un dossier jetable hors du dossier de travail
   (182 fichiers, 1,7 Mo, sans les dossiers de dépendances ni les bases locales).
3. Lancement de l'outil uniquement sur cette copie :

   ```bash
   strix --target <dossier-de-copie> -n
   ```

### 8.2 Résultat

L'exécution s'arrête immédiatement avec le code de sortie 1 et le message :

```
DOCKER NOT INSTALLED
The 'docker' CLI was not found in your PATH.
Please install Docker and ensure that the 'docker' command is available.
```

L'analyse de sécurité n'a donc pas pu être exécutée dans cet environnement. Les
limites matérielles et logicielles relevées sont les suivantes :

| Prérequis de Strix | État sur le poste de test |
|---|---|
| Docker (conteneur d'exécution isolé) | Absent |
| Clé de modèle de langage (`STRIX_LLM`, `LLM_API_KEY`) | Non configurée |
| Droits d'installation d'outils système | Non disponibles |

Le dossier de travail n'a pas été exposé à l'outil ; seule la copie jetable a été
ciblée.

### 8.3 Vérifications de sécurité déjà couvertes

En complément, les contrôles suivants sont en place et couverts par les tests de
bout en bout :

- mots de passe hachés, jetons JWT courts avec renouvellement, code OTP à durée et
  nombre d'essais limités ;
- contrôle des rôles sur chaque route protégée et vérification de l'appartenance
  des ressources (client, station de l'agent, station de l'administrateur de
  station) ; relecture du compte en base à chaque requête pour appliquer
  immédiatement un blocage ;
- en-tête `Idempotency-Key` obligatoire pour les réservations et paiements ;
- webhook de paiement signé (`X-Signature`) ;
- accès partenaire en lecture seule via `X-API-Key` ;
- format d'erreur unique sans divulgation de détail interne.

### 8.4 Préconisations

Pour réaliser l'analyse Strix complète : installer Docker, définir les variables
`STRIX_LLM` et `LLM_API_KEY`, recopier le projet dans un dossier jetable et lancer
`strix --target <copie>` (éventuellement avec `--scope-mode full`). Les résultats
devront être consignés à part sans jamais exécuter l'outil sur le dossier de travail.

## 9. Vérifications réalisées

Toutes les vérifications ci-dessous ont été passées sur la version 1.2 :

| Vérification | Résultat |
|---|---|
| Compilation de l'API (`npm run build`) | Réussie |
| Contrat OpenAPI et collection Postman | 39 chemins, 46 opérations, 46 schémas, 46 requêtes |
| Analyse statique Flutter (`dart analyze lib`) | Aucune erreur ni avertissement (9 remarques de style de niveau information) |
| Build web mobile (`flutter build web --release`) | Réussi |
| Tests API `scripts/smoke.mjs` | Tous les tests passent |
| Tests API `scripts/test-expiry.mjs` (expiration, pénalité, crédit) | Tous les tests passent |
| Page d'accueil mobile (présentation, carrousel automatique, boutons, inscription, retour) | Réussie, aucune erreur console |
| Parcours mobile client (carte, zone, réservation, paiement, fiche, favoris, notifications, profil) | Réussi, aucune erreur console |
| Parcours mobile agent (station, modification produit, réservations, refus, crédit client) | Réussi, aucune erreur console |
| Inscription agent avec sélecteur de station | Réussie, compte `AGENT` lié à la station choisie |
| Cloisonnement multi-tenant (portée des administrateurs de station, refus `403` hors périmètre) | Réussi (41 contrôles automatisés sur l'API) |
| Gestion des utilisateurs (création d'administrateur de station et de client, doublon refusé, blocage, jeton refusé, réactivation) | Réussie |
| Tableau de bord (connexion des deux profils, navigation, cartes, période analysée, pages Utilisateurs et Agents) | Réussi, aucune erreur console (23 contrôles) |
| Build et aperçu de production du tableau de bord (`npm run build`) | Réussi, aucune erreur console |
| Tentative Strix sur copie jetable | Non exécutée : Docker absent (voir section 8) |

## 10. Livrables

- **Dépôt frontend** (`TP_Stations_Carburant`) :
  - `mobile/` : application Flutter (client, agent, page d'accueil avec photos,
    thème sobre), `pubspec.yaml` en version `1.2.0+2` ;
  - `admin/` : tableau de bord React (super administrateur et administrateur de
    station), en version `1.2.0` ;
  - `docs/` : fiche fonctionnelle, spécification de l'API, guide d'utilisation (en
    `.md`, `.docx` et `.pdf`), script de génération `md2docx.py` et captures
    d'écran (`docs/captures/`) ;
  - `RAPPORT.md` (présent rapport) et `README.md` (installation, comptes de
    démonstration, parcours conseillé).
- **Dépôt backend** (`api/`) :
  - code source NestJS (`src/`), schéma Prisma (`prisma/schema.prisma`), jeu de
    données de démonstration (`prisma/seed.ts`), scripts de vérification
    (`scripts/smoke.mjs`, `scripts/test-expiry.mjs`) ;
  - contrat OpenAPI `openapi.yaml`, collection Postman `postman_collection.json`,
    générateur `generate_postman.py`, `README.md` ; version `1.2.0`.
- **Comptes de démonstration** (mot de passe `Passer123`) :

  | Rôle | Téléphone | Usage |
  |---|---|---|
  | Super administrateur | `+22997000001` | Tableau de bord web, tout le réseau |
  | Administrateur — Station Cotonou Centre | `+22997000005` | Tableau de bord web, sa station |
  | Administrateur — Station Porto-Novo | `+22997000006` | Tableau de bord web, sa station |
  | Agent — Station Cotonou Centre | `+22997000002` | Application mobile, mode agent |
  | Agent — Station Porto-Novo | `+22997000004` | Application mobile, mode agent |
  | Client | `+22997000003` | Application mobile, mode client |
  | Cliente — Awa Soglo | `+22997000007` | Application mobile, mode client |

- **Réservations de démonstration** : `RES-DEMO-0001` (Station Cotonou Centre,
  Essence 10 L, 7 300 FCFA, jeton QR `demo-qr-token-0001`) et `RES-DEMO-0002`
  (Station Porto-Novo, Gasoil 15 L, 10 650 FCFA, déjà retirée). La commande
  `npm run seed` dans `api/` régénère la base et rafraîchit les créneaux.
- **Lancement local** : API sur `http://localhost:3000/api/v1` (Swagger sur
  `/docs`), tableau de bord sur `http://localhost:5173`, application mobile sur
  `http://localhost:8080` après `flutter build web --release`.

## 11. Limites et perspectives

Limites de la version 1.2 :

- paiement Mobile Money simulé (fournisseur `MOCK` validé immédiatement) ;
  l'architecture est prête pour un prestataire réel via le webhook signé ;
- envoi de SMS non branché : en développement, le code OTP est renvoyé dans la
  réponse de l'API pour permettre les tests ; les notifications sont consultables
  dans l'application, l'envoi push n'est pas activé ;
- base SQLite en développement ; le passage à PostgreSQL est documenté ;
- analyse Strix à rejouer dans un environnement disposant de Docker et d'une clé de
  modèle de langage ;
- un administrateur de station ne voit que les clients ayant déjà réservé chez lui
  (un client n'étant pas rattaché à une station à l'inscription) ;
- liste des membres des groupes à compléter avant le rendu.

Pistes envisagées pour la suite :

- **Engins et véhicules du client** : demander dès l'inscription ou dans le profil
  le ou les engins du client (moto, tricycle, voiture, pick-up, camion, jerricans)
  et, lors de la réservation, préciser l'engin concerné. L'information serait
  enregistrée sur la réservation, puis affichée à l'agent (préparation des
  contenants, contrôle de cohérence avec la quantité) et dans la fiche de
  réservation du tableau de bord. Le champ facultatif « véhicule » existe déjà dans
  le profil ; il resterait à le structurer (liste d'engins, type) et à l'ajouter au
  parcours de réservation ;
- changement de mot de passe obligatoire à la première connexion des comptes
  créés par un administrateur (mot de passe par défaut) ;
- envoi réel des SMS (OTP) et des notifications push ;
- branchement d'un prestataire Mobile Money réel et transfert automatique des
  remboursements ;
- passage à PostgreSQL et déploiement en ligne ;
- analyse de sécurité Strix complète avec Docker.

## 12. Conclusion

La version 1.2 livre une plateforme complète et cohérente : le client trouve une
station autour de lui, réserve au prix affiché, paie et retire avec un QR code ;
l'agent tient à jour sa station et valide les retraits ; le super administrateur
pilote tout le réseau et crée les administrateurs de chaque station, qui disposent
d'un espace limité à leur activité. Les règles métier sont portées par l'API, le
cloisonnement des stations est vérifié côté serveur et l'ensemble des parcours a
été contrôlé de bout en bout.
