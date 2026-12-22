<!-- cover -->
logo: docs/logo-karbur.png
spacer: 4
title: Karbur
subtitle: Le plein, sans attente.
tagline: Rapport de projet — Groupe 7
section: Réalisé par
member: HOUNNOU Déo-Gratias — Front-end administration (React)
member: NACHIROU Rayane — Front-end application mobile (Flutter)
member: ADOUNSI Emmanuel — Coordination et back-end des rôles
member: MAHUGBE Obèdine — Base de données et cycle de vie des comptes
member: NOUHOEFLIN Franck — Back-end utilisateurs et authentification
spacer: 12
meta: Décembre 2026 — Bénin
<!-- /cover -->

## 1. Contexte et objectif

**Karbur** est une plateforme mobile de gestion des disponibilités et des réservations de produits pétroliers. Sa promesse : « Le plein, sans attente. » Le client trouve une station-service proche, consulte la disponibilité réelle des produits, réserve une quantité à un prix bloqué, paie par Mobile Money (simulé dans le cadre du projet) puis retire sa commande avec un QR code. L'agent de station tient à jour la disponibilité, le prix et le stock, et valide les retraits.

Le réseau est piloté depuis un tableau de bord web. Le **super administrateur** enregistre les stations, crée les administrateurs de station et suit les commissions Karbur ; chaque **administrateur de station** gère l'activité de sa station, ses agents, ses clients et leurs remboursements. Le projet est réuni dans un dépôt Git unique contenant l'API, l'application mobile, le tableau de bord et la documentation.

## 2. Organisation du groupe

| Nom et prénom | Rôle | Périmètre |
|---|---|---|
| HOUNNOU Déo-Gratias | Front-end administration | Tableau de bord React : tableau de bord, stations et commissions, utilisateurs, agents, réservations, remboursements, landing publique |
| NACHIROU Rayane | Front-end session usager | Application Flutter : accueil public, carte et réservation, engins, profil, espace agent |
| ADOUNSI Emmanuel | Coordination et back-end des rôles | Pilotage, modèle multi-tenant, cloisonnement par station, revue des livrables |
| MAHUGBE Obèdine | Base de données et cycle de vie du compte | Schéma Prisma, engins, jeu de démonstration, inscription et gestion des comptes |
| NOUHOEFLIN Franck | Back-end utilisateurs et authentification | API NestJS : authentification, jetons, comptes, contrat OpenAPI, scripts de vérification |

## 3. Architecture générale

Le dépôt unique `TP_Stations_Carburant/` regroupe l'API, l'application mobile, le tableau de bord, la documentation et le rapport :

```text
TP_Stations_Carburant/
├── api/        API REST NestJS, schéma Prisma, seed, contrat OpenAPI, Postman, tests
├── mobile/     Application Flutter (client, agent, accueil public, engins)
├── admin/      Tableau de bord React (landing publique, connexion, espaces admin)
├── docs/       Fiche, spécification API, guide, diagrammes, captures et logo
├── Livraison/  Rapport PDF et DOCX, lettre d'envoi et archive du dépôt
├── README.md   Installation, comptes de démonstration, parcours conseillé
└── RAPPORT.md  Présent rapport (décliné en .docx et .pdf)
```

![Architecture générale de Karbur : interfaces, API REST, base de données et services externes](docs/diagrammes/architecture.png)

### 3.1 Stack technique

| Composant | Technologies | Emplacement |
|---|---|---|
| API | NestJS 11, Prisma 6, SQLite en développement (PostgreSQL visé en production), Swagger UI | `api/` |
| Mobile | Flutter, Provider, `http`, `flutter_map`, `geolocator`, `url_launcher`, `qr_flutter`, `mobile_scanner` | `mobile/` |
| Administration | React 18, Vite 6, CSS sobre sans bibliothèque de composants | `admin/` |
| Identité visuelle | Logo goutte et repère de station, palette sauge et vert profond | `docs/logo-karbur.png`, `docs/tools/generer_identite.py` |
| Diagrammes | Fichiers `.drawio` (diagrams.net) et exports monochromes SVG/PNG : cas d'utilisation, modèle de données, architecture, séquence de réservation, parcours de réservation | `docs/diagrammes/` |

### 3.2 Principes clés

- **API unique** : toutes les règles métier (montants, quantités, expiration, pénalités, commissions, portée des administrateurs, validation des engins) sont calculées côté serveur.
- **Contrat d'abord** : `api/openapi.yaml` décrit 38 chemins, 45 opérations et 46 schémas ; il est servi avec Swagger UI sur `/docs`. La collection Postman est générée depuis ce contrat.
- **Authentification et rôles** : jetons JWT d'accès et de renouvellement ; à chaque requête, le serveur relit le compte en base pour appliquer immédiatement un blocage ou un changement de rôle ou de station.
- **Cloisonnement par station** : un administrateur de station ne lit et n'écrit que sur sa station ; toute action hors périmètre est refusée (`403`).
- **Comptes maîtrisés** : l'inscription publique ne crée que des comptes `CLIENT` (`403 AGENT_SELF_REGISTRATION_DISABLED` sinon). Le super administrateur crée les administrateurs de station et les clients ; l'administrateur de station crée les agents de sa station.
- **Traçabilité** : les actions sensibles (stations, comptes, remboursements, réservations, paiements) sont inscrites au journal d'audit avec leur auteur.

### 3.3 Modèle de données

| Entité | Rôle |
|---|---|
| `User` | Compte : rôle, téléphone, station de rattachement éventuelle, engin (`vehicleType`, `vehicleLabel`), état actif |
| `Station` | Station-service : nom, marque, adresse, ville, coordonnées, horaires, **taux de commission Karbur**, état |
| `Product`, `StationProduct` | Produit vendu et, pour chaque station, son prix, sa disponibilité et son stock réservable |
| `Reservation` | Réservation : référence, quantité, prix figé, montant, **commission et revenu net station**, statut, créneau, QR, **copie de l'engin** |
| `Payment` | Paiement Mobile Money d'une réservation, avec clé d'idempotence |
| `Wallet`, `WalletTransaction` | Portefeuille du client et mouvements (crédits, débits, remboursements) |
| `RefundRequest` | Demande de remboursement du portefeuille, traitée par l'administrateur de station ou le super administrateur |
| `Favorite`, `Report`, `Device`, `OtpCode`, `AuditLog` | Favoris, signalements, appareils, codes à usage unique et journal d'audit |

L'engin est porté par le compte (`User`) et copié sur la réservation à sa création. Si le client ne le précise pas lors de la réservation, le serveur reprend celui de son profil.

![Modèle de données Karbur : classes, champs d'engin, commissions et relations](docs/diagrammes/modele-donnees.png)

### 3.4 Diagramme de cas d'utilisation

![Diagramme de cas d'utilisation de Karbur](docs/diagrammes/cas-utilisation.png)

Toutes les actions, à l'exception de l'inscription, sont précédées du cas **« S'authentifier »**, relié aux quatre acteurs et inclus (`« include »`) dans chaque cas d'utilisation métier : sans jeton valide, aucune action n'est possible sur la plateforme.

- **Client** : s'inscrire (compte client uniquement, engin facultatif), gérer son engin et son profil, consulter les stations, réserver, payer par Mobile Money, présenter son QR code, demander un remboursement.
- **Agent de station** : mettre à jour la disponibilité, le prix et le stock ; consulter les réservations et transactions de la station ; valider un retrait ou refuser une réservation.
- **Administrateur de station** : gérer les agents et les clients de sa station, traiter les remboursements de ses clients, consulter l'activité et les statistiques de sa station.
- **Super administrateur** : enregistrer les stations et fixer leur taux de commission, créer les administrateurs de station, gérer tous les comptes, traiter tous les remboursements du réseau, consulter les statistiques du réseau et le journal d'audit.

### 3.5 Diagramme de séquence

Le diagramme de séquence ci-dessous rappelle le fonctionnement d'une réservation, de la recherche de la station jusqu'au retrait, avec les branches de paiement non confirmé et d'expiration.

![Diagramme de séquence : réservation, paiement, retrait et expiration dans Karbur](docs/diagrammes/sequence-reservation.png)

### 3.6 Comptes et droits

| Rôle | Création | Droits principaux |
|---|---|---|
| Client (`CLIENT`) | Auto-inscription publique avec engin facultatif, ou création par le super administrateur | Réserver, payer, présenter son QR code, gérer son portefeuille et son engin, demander un remboursement |
| Agent (`AGENT`) | **Uniquement par l'administrateur de sa station** | Mettre à jour disponibilité, prix et stock de sa station ; valider ou refuser un retrait |
| Administrateur de station (`STATION_ADMIN`) | **Uniquement par le super administrateur**, avec station obligatoire | Gérer les produits, les agents et les clients de sa station ; traiter les remboursements de ses clients ; suivre le chiffre d'affaires et le revenu net de sa station |
| Super administrateur (`ADMIN`) | Compte initial du réseau | Enregistrer les stations et leur taux de commission, créer les administrateurs de station et les clients, traiter tous les remboursements, superviser le réseau et l'audit ; ne crée pas d'agent |

## 4. Fonctionnalités

### 4.1 Application mobile client

Au lancement, l'application affiche une page d'accueil publique Karbur (logo, badge « Bénin », accroche « Le plein, sans attente. », trois arguments, boutons « Se connecter » et « Créer un compte ») illustrée par des photos de stations-service du Bénin, sans crédit photo visible. L'inscription crée uniquement un compte client, avec un engin principal facultatif.

Une fois connecté, le client accède à la carte des stations autour de sa position (zone de 10, 30, 60 ou 100 km, ou toutes les stations), à la recherche par nom, aux filtres par produit et disponibilité, puis à la fiche de la station. La réservation reprend l'engin du profil par défaut ; le client peut le changer pour la réservation. Après paiement, un QR code de retrait est généré. Le portefeuille permet de demander un remboursement.

![Page d'accueil publique Karbur sur mobile](docs/captures/accueil-mobile.png)

![Espace client Karbur : carte des stations, zone de 60 km et disponibilités](docs/captures/carte-client.png)

![Réservation Karbur : engin du profil repris par défaut](docs/captures/reservation-engin.png)

![Détail d'une réservation : QR code de retrait et engin concerné](docs/captures/reservation-detail.png)

### 4.2 Application mobile agent

L'agent rattaché à une station consulte l'activité de sa station (à retirer, à payer, retirées, expirées, montant des retraits validés), met à jour la disponibilité, le prix et le stock réservable de chaque produit, retrouve les réservations de sa station avec l'engin concerné, valide un retrait par scan du QR code (ou saisie manuelle) et peut refuser une réservation, ce qui libère la quantité et crédite le client.

![Espace agent de station Karbur : activité, produits et disponibilité](docs/captures/agent-station.png)

### 4.3 Tableau de bord administrateur

Le tableau de bord web s'ouvre sur la même page d'accueil publique Karbur que le mobile ; le bouton « Se connecter » mène à l'espace du compte.

- **Super administrateur** : navigation Tableau de bord, Stations, Utilisateurs, Agents, Réservations, Transactions, Remboursements et Journal d'audit. Son chiffre d'affaires est constitué des **commissions Karbur perçues** sur les retraits validés. Le tableau de bord affiche cinq cartes (commissions perçues, volume des stations, réservations, clients, non-présentations), la répartition des encaissements et le **chiffre d'affaires par station** (taux, retraits, chiffre d'affaires, commission Karbur, revenu net station, pénalités). Il enregistre les stations et fixe leur taux de commission ; les administrateurs de station et les clients sont créés depuis « Utilisateurs ». La page Agents reste en lecture seule pour lui.
- **Administrateur de station** : navigation Tableau de bord, Ma station, Clients, Agents, Réservations, Transactions et Remboursements. Il suit le chiffre d'affaires de sa station, le revenu net après commission, les réservations, les clients de la station et les non-présentations. Il crée les agents de sa station, gère ses clients et traite les demandes de remboursement de ses clients. Il ne voit ni les autres stations, ni le journal d'audit, et ne peut pas modifier le taux de commission fixé par le super administrateur.

L'enregistrement d'une station se fait depuis **Stations → « + Enregistrer une station »**, avec le taux de commission Karbur (entre 0 et 50 %, 5 % par défaut). Chaque carte de station affiche « Commission Karbur : X % ».

![Tableau de bord du super administrateur : commissions Karbur et chiffre d'affaires par station](docs/captures/admin-tableau-de-bord.png)

![Tableau de bord de l'administrateur de station : chiffre d'affaires et revenu net](docs/captures/admin-station.png)

![Enregistrement d'une station et de son taux de commission par le super administrateur](docs/captures/admin-station-enregistrer.png)

![Remboursements des clients de la station gérés par l'administrateur de station](docs/captures/admin-remboursements-station.png)

### 4.4 Engins du client

Le client décrit son engin par un **type** (liste fermée) et une **description libre** (marque, modèle, couleur, plaque). Le libellé composé est « Type - description » (par exemple « Voiture - Toyota Corolla »).

| Code API | Libellé affiché | Exemple |
|---|---|---|
| `MOTO` | Moto | Zémidjan, deux-roues |
| `TRICYCLE` | Tricycle | Tricycle motorisé |
| `VOITURE` | Voiture | Citadine, berline |
| `PICKUP` | Pick-up | Pick-up, 4x4 |
| `CAMION` | Camion | Camion, poids lourd |
| `JERRICAN` | Jerricans | Jerricans et bidons |
| `AUTRE` | Autre engin | Autre cas |

L'engin est renseigné à l'inscription ou dans le profil (« Modifier mes informations »), précisé lors de la réservation, copié sur la réservation et affiché sur le mobile comme sur le tableau de bord.

### 4.5 Commissions et remboursements

- Chaque station porte un **taux de commission Karbur** (`commissionRate`, 0 à 50 %, 5 % par défaut), fixé par le super administrateur seul.
- À la création d'une réservation, le serveur enregistre le taux et calcule la commission et le revenu net de la station (`commissionAmount`, `stationNetAmount`). Un changement de taux ultérieur ne modifie pas les réservations déjà créées.
- La commission n'est acquise qu'au **retrait validé** (`COMPLETED`). Les pénalités des réservations expirées (`EXPIRED`) restent entièrement acquises à la station. Le chiffre d'affaires du super administrateur est la somme des commissions ; celui de l'administrateur de station est le chiffre d'affaires de sa station, dont est déduite la commission Karbur.
- **Remboursements** : le client demande un remboursement depuis son portefeuille ; le montant est immédiatement réservé sur son solde. L'administrateur de station voit et traite les demandes des clients ayant réservé dans sa station ; le super administrateur voit et traite celles de tout le réseau. Lorsqu'une demande est marquée **traitée**, le transfert Mobile Money est considéré comme effectué ; lorsqu'elle est **refusée**, le montant est automatiquement restitué sur le portefeuille du client. Toute tentative hors périmètre est refusée (`403`).

### 4.6 Page d'accueil publique web

![Page d'accueil publique Karbur sur le web](docs/captures/accueil-web-hero.png)

## 5. Parcours d'une réservation

![Parcours d'une réservation Karbur, du choix de la station au retrait ou à l'expiration](docs/diagrammes/parcours-reservation.png)

Le prix unitaire est figé à la création de la réservation ; le paiement porte sur le montant exact calculé par le serveur ; la quantité est décrémentée de façon atomique ; un client peut avoir au plus deux réservations actives. Chaque réservation suit la trajectoire `PENDING_PAYMENT` → `CONFIRMED` → `COMPLETED`, avec les branches `CANCELLED`, `EXPIRED` et `FAILED`.

## 6. Vérifications réalisées

| Vérification | Résultat |
|---|---|
| Compilation de l'API (`npm run build`) et du tableau de bord (`npm run build`) | Réussies |
| Contrat OpenAPI et collection Postman | 38 chemins, 45 opérations, 46 schémas ; 12 dossiers, 45 requêtes |
| Analyse statique Flutter (`dart analyze lib`) et build web (`flutter build web --release`) | Aucune erreur ; build réussi |
| Tests API `scripts/smoke.mjs`, `scripts/vehicules-test.mjs`, `scripts/test-expiry.mjs` | Tous les contrôles passent |
| Tests API `scripts/commissions-test.mjs` | 34 contrôles : commissions réseau, station et par station, taux, refus `403`, commission figée |
| Tests API `scripts/refunds-test.mjs` | 17 contrôles : portée par station, refus `403` hors périmètre, refus et restitution, traitement, audit |
| Contrôles de bout en bout du tableau de bord (navigateur headless) | Accueil public, connexion, tableaux de bord super administrateur et administrateur de station, enregistrement d'une station avec commission, rôles, remboursements de la station ; aucune erreur console |
| Contrôles de bout en bout de l'application mobile (navigateur headless) | Accueil Karbur, inscription client et engins, connexion, carte et zone, profil, réservations avec QR code, réservation avec engin du profil, espace agent ; aucune erreur applicative |

## 7. Livrables et lancement

- **Dépôt Git unique** : `api/`, `mobile/`, `admin/`, `docs/`, `README.md`, `RAPPORT.md`, `RAPPORT.docx`, `RAPPORT.pdf`.
- **Documentation** : `docs/Fiche_Fonctionnalites`, `docs/Guide_Utilisation`, `docs/Specification_API` (en `.md`, `.docx` et `.pdf`) ; diagrammes éditables dans diagrams.net (`docs/diagrammes/*.drawio`) et leurs exports monochromes ; captures dans `docs/captures/`.
- **Dossier `Livraison/`** : rapport final PDF et DOCX, lettre d'envoi (`Lettre_Envoi.eml`) et archive propre du dépôt.

### Comptes de démonstration

Mot de passe commun : `Passer123`.

| Rôle | Téléphone | Engin / station | Usage |
|---|---|---|---|
| Super administrateur | `+22997000001` | Réseau | Tableau de bord web, tout le réseau |
| Administrateur de station | `+22997000005` | Station Cotonou Centre | Tableau de bord web, sa station, ses agents et les remboursements de ses clients |
| Administrateur de station | `+22997000006` | Station Porto-Novo | Tableau de bord web, sa station, ses agents et les remboursements de ses clients |
| Agent | `+22997000002` | Station Cotonou Centre | Application mobile, mode agent |
| Agent | `+22997000004` | Station Porto-Novo | Application mobile, mode agent |
| Client | `+22997000003` | Voiture - Toyota Corolla | Application mobile, mode client |
| Cliente — Awa Soglo | `+22997000007` | Moto - Zémidjan | Application mobile, mode client |

La commande `npm run seed` dans `api/` régénère la base et les réservations de démonstration. Lancement local : API sur `http://localhost:3000/api/v1` (Swagger sur `/docs`), tableau de bord sur `http://localhost:5173`, application mobile sur `http://localhost:8080` après `flutter build web --release`.

## 8. Limites et perspectives

- Paiement Mobile Money simulé (fournisseur `MOCK` validé immédiatement) ; l'architecture est prête pour un prestataire réel via le webhook signé.
- Envoi de SMS non branché : en développement, le code OTP est renvoyé par l'API pour les tests ; les notifications push ne sont pas activées.
- Base SQLite en développement ; le passage à PostgreSQL est documenté.
- Un administrateur de station ne voit que les clients ayant déjà réservé chez lui ; l'engin est unique par client (modifiable pour chaque réservation).
- Les tuiles de carte OpenStreetMap nécessitent une connexion Internet ; hors ligne, la carte conserve les marqueurs et la liste des stations.
- Pistes : changement de mot de passe obligatoire à la première connexion, plusieurs engins par client, SMS et notifications push réels, prestataire Mobile Money et transferts automatiques de remboursement, déploiement PostgreSQL en ligne.

## 9. Conclusion

Karbur réunit une application mobile client et agent, un tableau de bord web pour le super administrateur et les administrateurs de station, et une API unique qui porte les règles métier : prix figé, engins, commissions, pénalités, cloisonnement par station et remboursements. L'ensemble des parcours a été vérifié de bout en bout, les diagrammes sont fournis au format diagrams.net et le rapport, les captures essentielles et les documents d'accompagnement sont réunis dans un dépôt Git unique prêt à être remis.
