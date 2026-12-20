# Rapport de projet — Plateforme Stations Carburant

**Version 1.1 — 20 décembre 2026 — document de travail du groupe**

Ce rapport présente le contexte du projet, le fonctionnement des applications,
l'architecture technique, les vérifications réalisées et le test de sécurité mené
avec l'outil Strix sur une copie jetable. Il est versionné dans le dépôt.

## 1. Contexte et objectif

Le projet consiste à concevoir et réaliser une plateforme mobile de gestion des
disponibilités et des réservations de produits pétroliers. Un automobiliste doit
pouvoir trouver une station, connaître la disponibilité réelle des produits,
réserver une quantité à un prix bloqué, payer par Mobile Money (simulé en version 1)
et retirer sa commande sur place avec un QR code. L'agent de station tient à jour la
disponibilité et valide les retraits. L'administrateur pilote le réseau depuis un
tableau de bord web.

Trois interfaces reposent sur une API unique :

| Interface | Technologie | Public |
|---|---|---|
| Application mobile | Flutter (Android, web) | Client et agent de station |
| Tableau de bord web | React 18, Vite 6, CSS sobre | Administrateur |
| API REST | NestJS 11, Prisma 6, SQLite en développement (PostgreSQL visé en production) | Les trois interfaces et les partenaires |

## 2. Organisation du groupe

Les membres sont à compléter avant le rendu.

### Groupe Frontend (application mobile et tableau de bord)

| Nom et prénom | Rôle | Périmètre |
|---|---|---|
| À compléter | Développement mobile | Écrans client et agent, carte, réservation, QR code |
| À compléter | Développement web | Tableau de bord administrateur |
| À compléter | Design et documentation | Thème sobre noir et blanc, guides |

### Groupe Backend (API et base de données)

| Nom et prénom | Rôle | Périmètre |
|---|---|---|
| À compléter | Développement API | Modules NestJS, règles métier, contrat OpenAPI |
| À compléter | Données et sécurité | Schéma Prisma, jeu de démonstration, contrôle des rôles |

## 3. Architecture générale

Le dépôt est séparé en deux livrables Git : le dépôt **frontend** (application
mobile, tableau de bord, documentation et présent rapport) et le dépôt **backend**
(API et base de données).

```mermaid
flowchart LR
    C[Client<br/>mobile Flutter] -->|HTTPS JSON<br/>/api/v1| API[API REST NestJS]
    A[Agent de station<br/>mobile Flutter] -->|HTTPS JSON<br/>/api/v1| API
    W[Administrateur<br/>tableau de bord React] -->|HTTPS JSON<br/>/api/v1| API
    P[Partenaire<br/>clé X-API-Key] -->|GET /public/stations| API
    API --> DB[(Base de données<br/>SQLite en dev<br/>PostgreSQL en prod)]
    API --> T[Planificateur<br/>expiration toutes les 30 s]
    API --> PAY[Prestataire Mobile Money<br/>simulé en version 1]
```

- **API unique** : toutes les règles métier (montants, quantités, expiration,
  pénalités) sont calculées côté serveur ; les clients n'en portent aucune.
- **Contrat d'abord** : le contrat `api/openapi.yaml` (OpenAPI 3.0.3) décrit
  37 chemins, 42 opérations et 42 schémas. Il est servi avec Swagger UI sur `/docs`.
- **Authentification** : jeton d'accès JWT d'une heure et jeton de renouvellement de
  trente jours ; contrôle des rôles (`CLIENT`, `AGENT`, `ADMIN`) et des ressources
  propres à chaque utilisateur.

## 4. Fonctionnement de l'application mobile

### 4.1 Inscription et rôles

L'écran d'accueil permet la connexion par téléphone et mot de passe ou par code OTP.
La création de compte propose deux types : **Client** ou **Agent de station**. Pour
un agent, le choix de la station de rattachement est obligatoire ; la liste des
stations actives est fournie par l'API (`GET /auth/stations`) et le compte créé est
lié à la station choisie (`role=AGENT`, `stationId`). L'agent retrouve ensuite cet
espace dès la connexion, et l'administrateur voit le rattachement dans son tableau
de bord.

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
- Si la position est indisponible ou hors couverture, la recherche s'appuie sur
  Douala. Si la zone choisie ne contient aucune station, l'application bascule
  automatiquement sur toutes les stations, affiche leurs distances et recadre la
  carte.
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
    G -->|Non| F[Zone autour de Douala]
    Z --> R{Résultats dans la zone ?}
    F --> R
    R -->|Oui| L[Stations triées par distance<br/>cercle visible sur la carte]
    R -->|Non| T[Toutes les stations<br/>message explicite et recentrage]
    L --> Q[Recherche par nom toutes zones]
    T --> Q
    Q -->|Résultats| S[Résultats de la recherche<br/>carte recentrée]
    Q -->|Aucun| V[Message « aucun résultat »<br/>bouton effacer]
```

### 4.3 Réservation, paiement et retrait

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
- portefeuille jamais négatif, remboursements traités manuellement par
  l'administrateur ;
- chaque réservation suit la trajectoire `PENDING_PAYMENT` → `CONFIRMED` →
  `COMPLETED`, avec les branches `CANCELLED`, `EXPIRED` et `FAILED`.

### 4.4 Mode agent de station

L'agent rattaché à une station consulte l'activité de sa station (à retirer, à
payer, retirées, expirées, montant des retraits validés), met à jour la
disponibilité, le prix et le stock réservable de chaque produit, retrouve les
réservations de sa station, valide un retrait par scan du QR code (ou saisie
manuelle du code) et peut refuser une réservation, ce qui la libère et crédite le
client.

## 5. Fonctionnement du tableau de bord administrateur

Le tableau de bord web est réservé aux comptes administrateur. Il comporte les
pages suivantes : **Tableau de bord** (indicateurs, dernières réservations,
remboursements en attente), **Stations** (création, modification, produits),
**Agents** (panneau « Agents et stations » et création d'un agent rattaché à une
station), **Réservations**, **Transactions**, **Remboursements** et **Journal
d'audit**, avec export CSV.

L'interface a été rendue plus compacte et plus claire : palette anthracite douce
(`#2e2e2e` et `#3a3a3a`) en remplacement du noir pur, barre latérale et écran de
connexion sur fond clair, textes et boutons réduits (corps 13 px, titres 20 px,
valeurs d'indicateurs 21 px). Le même principe d'adoucissement du noir est appliqué
à l'application mobile.

```mermaid
flowchart LR
    L[Connexion administrateur] --> D[Tableau de bord]
    D --> S[Stations]
    D --> AG[Agents]
    D --> R[Réservations]
    D --> T[Transactions]
    D --> RB[Remboursements]
    D --> AU[Journal d'audit]
    AG --> L2[Liste des agents<br/>avec station de rattachement]
    AG --> C2[Créer un agent]
    RB --> M1[Marquer traitée]
    RB --> M2[Refuser : montant restitué<br/>au portefeuille du client]
```

## 6. Évolutions de la version 1.1

| Demande | Mise en œuvre |
|---|---|
| Noir atténué | Palette anthracite douce dans le mobile et le tableau de bord ; le noir pur reste réservé aux petites touches (boutons primaires, badges, bandeau d'erreur) |
| Carte et zone | Cercle de zone visible, pastille de zone, rayon 10/30/60/100 km ou toutes les stations, repli automatique si la zone est vide, position par défaut sur Douala |
| Recherche par nom | Recherche serveur toutes zones (`GET /stations?q=...&radius=0`) avec recentrage de la carte |
| Inscription agent | Choix du type de compte et de la station obligatoire (`GET /auth/stations`, `POST /auth/register` avec `role` et `stationId`) |
| Espace admin plus simple et compact | Interface allégée, textes réduits, panneau « Agents et stations » |
| Test de sécurité | Installation et tentative d'exécution de Strix sur une copie jetable du projet (voir section 7) |

## 7. Test de sécurité avec Strix

### 7.1 Démarche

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

### 7.2 Résultat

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

### 7.3 Vérifications de sécurité déjà couvertes

En complément, les contrôles suivants sont en place et couverts par les tests de
bout en bout :

- mots de passe hachés, jetons JWT courts avec renouvellement, code OTP à durée et
  nombre d'essais limités ;
- contrôle des rôles sur chaque route protégée et vérification de l'appartenance
  des ressources (client, station de l'agent) ;
- en-tête `Idempotency-Key` obligatoire pour les réservations et paiements ;
- webhook de paiement signé (`X-Signature`) ;
- accès partenaire en lecture seule via `X-API-Key` ;
- format d'erreur unique sans divulgation de détail interne.

### 7.4 Préconisations

Pour réaliser l'analyse Strix complète : installer Docker, définir les variables
`STRIX_LLM` et `LLM_API_KEY`, recopier le projet dans un dossier jetable et lancer
`strix --target <copie>` (éventuellement avec `--scope-mode full`). Les résultats
devront être consignés à part sans jamais exécuter l'outil sur le dossier de travail.

## 8. Vérifications réalisées

| Vérification | Résultat |
|---|---|
| Compilation de l'API (`npm run build`) | Réussie |
| Contrat OpenAPI et collection Postman | 37 chemins, 42 opérations, 42 schémas, 42 requêtes |
| Analyse Flutter (`dart analyze lib`) | Aucune erreur |
| Build web mobile (`flutter build web --release`) | Réussi |
| Parcours mobile client (carte, réservation, paiement, retrait) | Réussi |
| Parcours mobile agent (station, produit, réservation, refus) | Réussi |
| Zone, repli hors couverture, recherche par nom, feuille de rayon | Réussi |
| Inscription agent avec sélecteur de station | Réussie, compte `AGENT` lié à la station |
| Parcours tableau de bord (connexion, pages, agents) | Réussi |
| Build et aperçu de production du tableau de bord | Réussi, aucune erreur console |
| Tentative Strix sur copie jetable | Non exécutée : Docker absent (voir section 7) |

## 9. Livrables

- **Dépôt frontend** : `mobile/` (application Flutter), `admin/` (tableau de bord
  React), `docs/` (fiche fonctionnelle, spécification API, guide d'utilisation,
  rapport), `README.md`.
- **Dépôt backend** : `api/` (source NestJS, schéma Prisma, jeu de démonstration,
  contrat OpenAPI, collection Postman, scripts de vérification) et le présent
  rapport.
- **Comptes de démonstration** (mot de passe `Passer123`) : administrateur
  `+237690000001`, agent Bonaberi `+237690000002`, agent Akwa `+237690000004`,
  client `+237690000003`.

## 10. Limites et perspectives

- Paiement Mobile Money simulé en version 1 ; architecture prête pour un prestataire
  réel.
- Base SQLite en développement ; passage à PostgreSQL documenté.
- Analyse Strix à rejouer dans un environnement disposant de Docker et d'une clé de
  modèle de langage.
- Liste des membres des groupes à compléter avant le rendu.
