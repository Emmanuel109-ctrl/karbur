# Rapport de projet — Karbur

**Version 1.3 — 22 décembre 2026 — document de travail du groupe 7**

Ce rapport présente le contexte du projet, l'organisation de l'équipe, le
fonctionnement des applications, l'architecture technique, les évolutions de la
version 1.3, les vérifications réalisées et le test de sécurité mené avec l'outil
Strix sur une copie jetable. Il est versionné dans le dépôt unique du projet.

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

**Karbur** est une plateforme mobile de gestion des disponibilités et des
réservations de produits pétroliers, dont la promesse tient en une phrase :
« Le plein, sans attente. » Un automobiliste trouve une station-service proche,
connaît la disponibilité réelle des produits, réserve une quantité à un prix
bloqué, paie par Mobile Money (simulé en version 1.3) et retire sa commande sur
place avec un QR code. L'agent de station tient à jour la disponibilité, le prix
et le stock réservable, puis valide les retraits. Un super administrateur pilote
l'ensemble du réseau depuis un tableau de bord web, et chaque station peut avoir
son propre administrateur, qui ne voit que l'activité de sa station.

La version 1.3 apporte l'identité **Karbur** (logo goutte et repère de station,
palette sauge et vert profond), une page d'accueil publique soignée commune au
mobile et au web, les **engins du client** (de l'inscription au retrait), la
création des agents réservée à l'administrateur de station et un tableau de bord
réorganisé. Le dépôt est désormais **unique** : API, application mobile,
tableau de bord et documentation vivent dans le même dépôt Git.

Le jeu de démonstration couvre le Bénin : six stations (Cotonou Centre, Akpakpa,
Fidjrossè, Calavi, Porto-Novo, Bohicon), trois produits (Essence, Gasoil, Gaz
domestique), sept comptes et deux réservations. Les deux clients de démonstration
portent un engin : **Voiture - Toyota Corolla** pour Client Demo et
**Moto - Zémidjan** pour Awa Soglo.

Trois interfaces reposent sur une API unique :

| Interface | Technologie | Public |
|---|---|---|
| Application mobile | Flutter (Android, web) | Client, agent de station (les administrateurs sont renvoyés vers le web) |
| Tableau de bord web | React 18, Vite 6, CSS sobre | Super administrateur et administrateur de station |
| API REST | NestJS 11, Prisma 6, SQLite en développement (PostgreSQL visé en production) | Les trois interfaces et les partenaires |

## 2. Organisation du groupe

Le projet a été mené par le **groupe 7**, réparti en deux groupes de travail
complémentaires. Chaque membre a contribué au code, aux tests et à la
documentation de son périmètre.

### Groupe Frontend (application mobile et tableau de bord)

| Nom et prénom | Rôle | Périmètre |
|---|---|---|
| HOUNNOU Déo-Gratias | Front-end administration | Tableau de bord React : tableau de bord à cinq cartes, pages Utilisateurs, Agents et Réservations avec la colonne Engin, landing publique web Karbur |
| NACHIROU Rayane | Front-end session usager | Application Flutter : page d'accueil publique Karbur, carte et réservation, engins du profil et de la réservation, espace agent |

### Groupe Backend, données et pilotage (API et base de données)

| Nom et prénom | Rôle | Périmètre |
|---|---|---|
| ADOUNSI Emmanuel | Coordination et back-end des rôles | Pilotage du projet, modèle multi-tenant et rôles, cloisonnement par station, revue des livrables |
| MAHUGBE Obèdine | Base de données et cycle de vie du compte | Schéma Prisma, champs et types d'engins, jeu de démonstration, inscription et gestion des comptes |
| NOUHOEFLIN Franck | Back-end utilisateurs et authentification | API NestJS : authentification, jetons, comptes et engins, contrat OpenAPI, scripts de vérification |

## 3. Architecture générale

Le projet tient dans **un dépôt Git unique** (`TP_Stations_Carburant/`) qui
regroupe l'API, l'application mobile, le tableau de bord, la documentation et le
présent rapport. L'historique de l'API a été conservé et fusionné dans le dépôt
racine (fusion de type *subtree*), afin que le professeur reçoive un seul dépôt
et un seul historique de commits.

```text
TP_Stations_Carburant/
├── api/        API REST NestJS, schéma Prisma, seed, contrat OpenAPI, Postman, tests
├── mobile/     Application Flutter (client, agent, page d'accueil publique, engins)
├── admin/      Tableau de bord React (landing publique, connexion, espace admin)
├── docs/       Fiche, spécification API, guide, diagrammes et captures
├── Livraison/  Rapport final PDF et DOCX, lettre d'envoi et archives
├── README.md   Installation, comptes de démonstration, parcours conseillé
└── RAPPORT.md  Présent rapport (décliné en .docx et .pdf)
```

![Architecture générale de Karbur : interfaces, API REST, base de données et acteurs externes](docs/diagrammes/architecture.png)

### 3.1 Stack technique

| Composant | Technologies | Emplacement |
|---|---|---|
| API | NestJS 11, Prisma 6, SQLite (PostgreSQL visé en production), Swagger UI | `api/` |
| Mobile | Flutter, Provider, `http`, `shared_preferences`, `flutter_map`, `latlong2`, `geolocator`, `url_launcher`, `qr_flutter`, `mobile_scanner`, `intl` | `mobile/` |
| Administration | React 18, Vite 6, CSS monochrome sans bibliothèque de composants | `admin/` |
| Identité visuelle | Logo goutte et repère de station, icônes Android et web générées (Python/PIL) | `docs/tools/generer_identite.py`, `docs/logo-karbur.png` |
| Documentation | Markdown, génération DOCX (python-docx) et PDF, diagrammes SVG/PNG | `docs/`, `RAPPORT.md` |

### 3.2 Principes

- **API unique** : toutes les règles métier (montants, quantités, expiration,
  pénalités, portée des administrateurs, validation des engins) sont calculées
  côté serveur ; les clients n'en portent aucune.
- **Contrat d'abord** : le contrat `api/openapi.yaml` (OpenAPI 3.0.3) décrit
  **38 chemins, 45 opérations et 46 schémas**. Il est servi avec Swagger UI sur
  `/docs` ; la collection Postman `api/postman_collection.json` est générée depuis
  ce contrat (12 dossiers, **45 requêtes**).
- **Authentification** : jeton d'accès JWT d'une heure et jeton de renouvellement
  de trente jours ; contrôle des rôles (`CLIENT`, `AGENT`, `STATION_ADMIN`,
  `ADMIN`) et des ressources propres à chaque utilisateur. Le serveur relit le
  compte en base à chaque requête : un compte bloqué perd immédiatement l'accès,
  même avec un jeton encore valide, et un changement de rôle ou de station
  s'applique aussitôt.
- **Cloisonnement par station** : chaque administrateur de station est rattaché à
  une seule station ; toutes ses lectures et écritures sont filtrées côté serveur
  sur cette station. Toute action hors périmètre est refusée (`403`).
- **Création des comptes maîtrisée** : l'inscription publique (mobile ou API) ne
  crée que des comptes `CLIENT` ; un rôle autre que `CLIENT` est refusé avec
  l'erreur `403 AGENT_SELF_REGISTRATION_DISABLED`. L'ancienne route
  `GET /auth/stations`, qui servait à choisir sa station à l'inscription d'un
  agent, a été retirée (réponse `404`). Seul l'administrateur de station crée les
  agents de sa station (`POST /admin/agents`), le super administrateur créant les
  administrateurs de station et les clients.
- **Traçabilité** : les actions sensibles (création de station, d'agent, de
  compte, blocage, remboursement, réservation, paiement) sont inscrites au journal
  d'audit avec leur auteur.

### 3.3 Modèle de données

| Entité | Rôle |
|---|---|
| `User` | Compte : rôle, téléphone, station de rattachement éventuelle, **engin (vehicleType, vehicleLabel)**, état actif, portefeuille |
| `Station` | Station-service : nom, marque, adresse, ville, quartier, coordonnées, horaires, services, état |
| `Product` | Produit vendu : code, nom, unité, prix courant |
| `StationProduct` | Prix, disponibilité et stock réservable d'un produit dans une station |
| `Reservation` | Réservation : référence, quantité, prix unitaire figé, montant, statut, créneau, échéance, QR, pénalité, **copie de l'engin (vehicleType, vehicleLabel)** |
| `Payment` | Paiement Mobile Money d'une réservation, avec clé d'idempotence |
| `Wallet`, `WalletTransaction` | Portefeuille du client et mouvements (crédits, débits) |
| `RefundRequest` | Demande de remboursement manuel examinée par le super administrateur |
| `Favorite`, `Report`, `Device`, `OtpCode` | Favoris, signalements, appareils de notification, codes à usage unique |
| `AuditLog` | Journal des actions sensibles avec auteur et détails |

Les champs d'engin sont portés par le compte (`User`) et copiés sur la
réservation au moment de sa création (*snapshot*). Si le client ne précise pas
d'engin lors de la réservation, le serveur reprend celui de son profil.

![Modèle de données Karbur : entités Prisma, champs d'engin et relations](docs/diagrammes/modele-donnees.png)

### 3.4 Diagramme de cas d'utilisation

![Diagramme de cas d'utilisation de Karbur](docs/diagrammes/cas-utilisation.png)

Le diagramme ci-dessus présente les acteurs humains (client, agent de station,
administrateur de station, super administrateur) et leurs actions dans le
système Karbur, ainsi que les acteurs secondaires (prestataire Mobile Money,
partenaires, planificateur interne).

Lecture des cas principaux :

- **Client** : s'inscrire (compte client uniquement, avec engin facultatif), se
  connecter, renseigner son engin dans son profil, consulter les stations et
  disponibilités, réserver un carburant, payer par Mobile Money, présenter son
  QR code de retrait, demander un remboursement.
- **Agent de station** : mettre à jour la disponibilité, le prix et le stock,
  consulter les réservations de sa station, valider un retrait par scan du QR
  code, refuser une réservation.
- **Administrateur de station** : consulter l'activité de sa station, gérer les
  produits de sa station, **créer les agents de sa station**, bloquer ou réactiver
  un client de sa station.
- **Super administrateur** : gérer les stations du réseau, créer les
  administrateurs de station, créer et gérer tous les comptes, réinitialiser un
  mot de passe, traiter les remboursements, consulter le journal d'audit, les
  statistiques et les agents du réseau.

### 3.5 Comptes et droits

Un compte porte un rôle unique. Les comptes agents et administrateurs ne se
créent jamais par auto-inscription publique.

![Création des comptes et droits dans Karbur](docs/diagrammes/comptes-et-droits.png)

| Rôle | Création | Droits principaux |
|---|---|---|
| Client (`CLIENT`) | Auto-inscription publique (mobile ou API) avec engin facultatif, ou création par le super administrateur | Réserver, payer, présenter son QR code, gérer son portefeuille, renseigner son engin |
| Agent (`AGENT`) | **Uniquement par l'administrateur de sa station** (application mobile, mode agent) | Mettre à jour disponibilité, prix et stock de sa station, valider ou refuser un retrait |
| Administrateur de station (`STATION_ADMIN`) | **Uniquement par le super administrateur** (tableau de bord web), avec station obligatoire | Gérer les produits et les agents de sa station, bloquer ou réactiver ses clients, consulter l'activité de sa station uniquement |
| Super administrateur (`ADMIN`) | Compte initial du réseau | Gérer tout le réseau, créer les administrateurs de station et les clients, traiter les remboursements, consulter l'audit et les statistiques ; ne crée pas d'agent |

## 4. Fonctionnement de l'application mobile

### 4.1 Page d'accueil publique Karbur

Au lancement, l'application affiche une **page d'accueil publique** entièrement
repensée pour Karbur : logo goutte et repère de station, badge « Bénin »,
accroche « Le plein, sans attente. », présentation en trois points (stations
proches et disponibilités à jour, prix affichés à l'avance, retrait par QR code)
et deux boutons, **« Se connecter »** et **« Créer un compte »**. Trois photos
réelles de stations-service du Bénin défilent en arrière-plan (changement toutes
les six secondes, effet de zoom lent, dégradé vert profond pour la lisibilité,
indicateurs cliquables et légende). Aucun crédit photo n'est affiché dans
l'interface ; les crédits restent consignés dans
`mobile/assets/welcome/CREDITS.txt`. Un retour depuis la connexion ou
l'inscription, comme la déconnexion, ramène à cette page.

![Page d'accueil publique Karbur sur mobile](docs/captures/accueil-mobile.png)

### 4.2 Connexion et inscription

L'écran de connexion reprend le logo et le nom Karbur, avec la promesse « Le
carburant, réservé et retiré sans attente ». Il accepte le téléphone et le mot
de passe, ou un code OTP reçu par SMS. La création de compte est désormais
réservée aux **clients** : le formulaire « Rejoignez Karbur » ne propose plus de
choix de rôle ni de station. Il comporte le nom complet, le téléphone, le mot de
passe, puis un bloc facultatif **« Votre engin principal »** (type d'engin et
description libre). Un message explique que les comptes agents et administrateurs
sont créés par l'administration de leur station. Un compte administrateur qui se
connecte sur mobile reçoit un message l'invitant à utiliser le tableau de bord
web.

![Inscription d'un client Karbur avec engin facultatif](docs/captures/inscription-mobile.png)

Un compte agent est créé par l'administrateur de sa station, depuis l'espace
« Agents » du tableau de bord ou de l'application en mode agent : le nouvel agent
reçoit ses identifiants et se connecte ensuite sur l'application mobile.

### 4.3 Carte, zone et recherche par nom

- La carte affiche les stations autour de la position du client, la liste triée
  par distance et le cercle de la zone de recherche.
- Une pastille indique la zone active (« Zone : 60 km autour de vous » par
  défaut). Le choix du rayon propose 10, 30, 60 ou 100 km autour de la position,
  ou « Toutes les stations » sans limite.
- Si la position est indisponible ou hors couverture, toutes les stations sont
  affichées avec leur distance. Si la zone choisie ne contient aucune station,
  l'application bascule automatiquement sur toutes les stations, affiche leurs
  distances et recadre la carte.
- La barre de recherche interroge le serveur par nom de station (ou ville,
  quartier, marque, adresse), toutes zones confondues, puis recentre la carte sur
  les résultats.
- Les filtres (produit, disponibilité, prix, horaires) s'appliquent aux résultats
  et les états vides distinguent une recherche sans résultat d'un filtre trop
  restrictif.

![Carte client Karbur : zone de 60 km, stations et disponibilités](docs/captures/carte-client.png)

### 4.4 Fiche station, réservation, paiement et retrait

La fiche d'une station présente l'adresse, les horaires, les services et, pour
chaque produit, le prix au litre, la disponibilité et l'heure de mise à jour.
Elle donne accès à l'itinéraire, à l'appel de la station, aux favoris et au
signalement d'une information erronée.

Lors d'une réservation, le client choisit la quantité et le créneau de retrait,
puis précise le bloc **« Engin concerné »** : le type est obligatoire pour
valider (le libellé reste facultatif) et le type du profil est proposé par
défaut. Le récapitulatif affiche l'engin retenu sous la forme
« Voiture - Toyota Corolla ». Le client paie ensuite par Mobile Money (simulé en
version 1.3) et présente son QR code à l'agent.

![Réservation Karbur : engin du profil repris par défaut](docs/captures/reservation-engin.png)

![Détail d'une réservation Karbur : QR code de retrait et engin concerné](docs/captures/reservation-detail.png)

![Parcours d'une réservation Karbur, de la recherche de la station au retrait](docs/diagrammes/parcours-reservation.png)

Règles principales appliquées par le serveur :

- prix unitaire figé à la création de la réservation ;
- paiement du montant exact de la réservation, sans montant transmis par le client ;
- quantité décrémentée de façon atomique ;
- deux réservations actives au maximum par client ;
- portefeuille jamais négatif, crédité en cas d'annulation ou de refus par
  l'agent, et alimenté par le reste du montant en cas de non-présentation ; les
  demandes de remboursement vers Mobile Money sont traitées manuellement par le
  super administrateur (en cas de refus, le montant est restitué au portefeuille) ;
- chaque réservation suit la trajectoire `PENDING_PAYMENT` → `CONFIRMED` →
  `COMPLETED`, avec les branches `CANCELLED`, `EXPIRED` et `FAILED`.

### 4.5 Les engins du client

Le client décrit son engin avec deux champs : le **type d'engin** (liste fermée)
et une **description libre** (marque, modèle, couleur, plaque). Les sept types
reconnus par la plateforme sont les suivants :

| Code API | Libellé affiché | Exemple d'usage |
|---|---|---|
| `MOTO` | Moto | Zémidjan, deux-roues |
| `TRICYCLE` | Tricycle | Tricycle motorisé |
| `VOITURE` | Voiture | Citadine, berline |
| `PICKUP` | Pick-up | Pick-up, 4x4 |
| `CAMION` | Camion | Camion, poids lourd |
| `JERRICAN` | Jerricans | Jerricans et bidons |
| `AUTRE` | Autre engin | Autre cas |

Le libellé composé est construit par une fonction commune aux deux clients :
« Type - description » (par exemple « Moto - Zémidjan » ou « Voiture - Toyota
Corolla »), ou « Non renseigné » si le type manque.

- **Inscription** : l'engin principal est facultatif mais proposé dès la création
  du compte (type et description).
- **Profil** : la fiche affiche l'engin (« Engin : Voiture - Toyota Corolla ») et
  le bouton « Modifier mes informations » ouvre le formulaire « Votre engin »
  pour changer le type, la description ou retirer l'engin. L'ancien champ texte
  libre « véhicule » est remplacé par ces deux champs.
- **Réservation** : le formulaire reprend l'engin du profil par défaut ; le client
  peut le changer pour cette réservation (autre véhicule, jerricans, etc.) avec
  une description libre. Le serveur enregistre une copie de l'engin sur la
  réservation ; si aucun engin n'est envoyé, il reprend celui du profil.
- **Affichages** : mobile (récapitulatif de paiement, liste et détail des
  réservations, écran de succès agent, bon de scan) ; web (tableau de bord,
  réservations, fiche utilisateur, export CSV des utilisateurs et des
  réservations).

![Engin du client dans son profil Karbur](docs/captures/profil-engin.png)

![Inscription d'un client et utilisation de son engin dans Karbur](docs/diagrammes/inscription-client-engin.png)

### 4.6 Mode agent de station

L'agent rattaché à une station consulte l'activité de sa station (à retirer, à
payer, retirées, expirées, montant des retraits validés), met à jour la
disponibilité, le prix et le stock réservable de chaque produit, retrouve les
réservations de sa station (avec la mention « Engin : ... »), valide un retrait
par scan du QR code (ou saisie manuelle du code) et peut refuser une réservation,
ce qui la libère et crédite le client sur son portefeuille. Chaque modification
est horodatée ; les réservations déjà payées conservent le prix figé à leur
création.

![Espace agent de station Karbur : activité, produits et disponibilité](docs/captures/agent-station.png)

## 5. Fonctionnement du tableau de bord administrateur

### 5.1 Page d'accueil publique web et connexion

Le tableau de bord s'ouvre désormais sur la **page d'accueil publique Karbur**,
commune à tous les espaces : navigation collante avec le logo Karbur, héros avec
photos de stations du Bénin (sans crédit visible), accroche « Le plein, sans
attente. », carte du parcours client en trois étapes, présentation du service,
section « Comment ça marche », section « Chaque engin a sa place sur Karbur »
(illustrations des engins), présentation des espaces client, agent et
administrateur, appel à l'action et pied de page « Karbur — version 1.3.0 ». Le
bouton **« Se connecter »** mène à l'écran de connexion Karbur, qui propose un
retour vers l'accueil ; après connexion, l'administrateur retrouve son espace.

![Page d'accueil publique Karbur sur le web](docs/captures/accueil-web-hero.png)

![Page d'accueil publique Karbur sur mobile web](docs/captures/accueil-web-mobile.png)

![Écran de connexion Karbur du tableau de bord](docs/captures/connexion-admin.png)

### 5.2 Deux profils

- **Super administrateur** (`ADMIN`) : il voit tout le réseau. Navigation :
  Tableau de bord, Stations, Utilisateurs, Agents, Réservations, Transactions,
  Remboursements et Journal d'audit. Il crée les stations, les administrateurs de
  station et les clients, réinitialise un mot de passe, change le compte de
  station d'un agent ou d'un administrateur, traite les remboursements et
  consulte le journal d'audit. Sur la page **Agents**, il consulte la liste de
  tous les agents avec leur station, sans formulaire de création : cette
  création est réservée aux administrateurs de station.
- **Administrateur de station** (`STATION_ADMIN`) : rattaché à une station, il ne
  voit que son activité. Navigation : Tableau de bord, Ma station, Clients,
  Agents, Réservations et Transactions. Toutes les lectures et écritures sont
  filtrées côté serveur sur sa station (y compris les statistiques et les
  listes). Il peut bloquer ou réactiver un client ayant réservé chez lui, sans
  pouvoir le créer ni réinitialiser son mot de passe. Les remboursements et le
  journal d'audit ne lui sont pas accessibles. Il est le seul, avec les
  administrateurs de station, à pouvoir créer les agents de sa station.

| Page | Super administrateur | Administrateur de station |
|---|---|---|
| Tableau de bord | 5 cartes sur une ligne : retraits validés, réservations, clients, non-présentations, pénalités perçues ; bandeau « Réseau Karbur · N stations actives » ; dernières réservations avec la colonne Engin ; panneau Remboursements affiché seulement s'il y a des demandes en attente ; période analysée en bas | 5 cartes sur une ligne : retraits validés, réservations, clients de la station, non-présentations, pénalités perçues ; dernières réservations de la station avec la colonne Engin ; période analysée en bas |
| Stations / Ma station | Liste et recherche, création, modification, activation ; produits de chaque station | Fiche de sa station (lecture seule) et gestion des produits (prix, disponibilité, stock réservable) |
| Utilisateurs / Clients | Tous les comptes : recherche, filtres rôle et statut, export CSV, fiche détaillée, création (administrateur de station ou client avec engin), blocage/réactivation, réinitialisation du mot de passe, changement de station ; colonne Engin | Clients ayant réservé dans la station : recherche, fiche, réservations récentes avec engin, blocage/réactivation |
| Agents | Tous les agents avec leur station, avec engin ; lecture seule (pas de création) | Agents de la station ; création d'un agent rattaché à la station (formulaire et encadré explicatif) |
| Réservations | Tout le réseau, filtres statut et station, colonne Engin, fiche détaillée, export CSV | Réservations de la station uniquement, avec la colonne Engin |
| Transactions | Paiements sur une période, export CSV | Transactions de la station uniquement |
| Remboursements | Demandes en attente, traitement manuel (traiter ou refuser) | Non accessible |
| Journal d'audit | Historique des actions sensibles, export CSV | Non accessible |

### 5.3 Tableau de bord réorganisé

Le tableau de bord a été repris pour être lisible d'un coup d'œil :

- **cinq cartes de même taille sur une même ligne** : retraits validés,
  réservations, clients, non-présentations, pénalités perçues ;
- la carte « Stations actives » a été retirée ; l'information est rappelée dans
  le bandeau de bienvenue, sous la forme « Réseau Karbur · N stations actives » ;
- le panneau **« Demandes de remboursement »** n'est plus affiché lorsqu'il est
  vide : il n'apparaît que si des demandes sont en attente (`pendingTotal > 0`) ;
- la hauteur minimale forcée des panneaux a été supprimée, ce qui élimine le
  grand vide en bas de page ;
- la colonne **Engin** figure dans les dernières réservations, et le panneau
  « Période analysée » reste placé en bas de page avec son texte explicatif.

![Tableau de bord du super administrateur Karbur : cinq cartes sur une ligne](docs/captures/admin-tableau-de-bord.png)

![Tableau de bord de l'administrateur de station Karbur](docs/captures/admin-station.png)

### 5.4 Création des comptes

Le super administrateur ouvre **Utilisateurs**, clique sur **Nouvel
utilisateur** et choisit le rôle **Administrateur de station** (station de
rattachement obligatoire) ou **Client** (avec engin facultatif). Le téléphone
doit être unique ; à défaut de mot de passe, `Passer123` est appliqué. La fiche
créée affiche les identifiants à transmettre. Chaque compte peut ensuite être
bloqué, réactivé ou modifié ; un client peut être créé avec son engin.

![Page Utilisateurs Karbur : recherche, filtres, rôles et colonne Engin](docs/captures/admin-utilisateurs.png)

![Fiche d'un client Karbur avec son engin](docs/captures/admin-utilisateur-engin.png)

![Page Agents Karbur pour le super administrateur : lecture seule](docs/captures/admin-agents.png)

![Page Agents Karbur pour l'administrateur de station : création d'un agent](docs/captures/admin-agents-station.png)

![Réservations Karbur : colonne Engin et filtres par statut](docs/captures/admin-reservations.png)

![Clients de la station Karbur](docs/captures/admin-clients-station.png)

La page **Agents** s'adapte au rôle : pour le super administrateur, elle est en
lecture seule (liste des agents du réseau et de leur station) ; pour
l'administrateur de station, elle affiche le formulaire de création d'un agent
de sa station, avec un encadré rappelant que seuls les administrateurs de
station créent leurs agents. Côté API, `POST /admin/agents` renvoie `403` si
l'acteur n'est pas `STATION_ADMIN`.

### 5.5 Période analysée

Les indicateurs (réservations, retraits validés, non-présentations, pénalités,
clients) sont présentés en cartes. Le filtre de dates se trouve en bas de page
dans un panneau **« Période analysée »** accompagné d'un texte qui explique son
rôle : il ne filtre que les chiffres du tableau de bord ; sans date choisie, les
indicateurs couvrent toute l'activité depuis la création de la plateforme ; les
listes de réservations restent les plus récentes quelle que soit la période.

### 5.6 Apparence et identité Karbur

L'interface reprend l'identité Karbur (vert profond `#284F41`, sauge `#6F9B86`,
fond sombre `#1B3329`) avec un noir adouci en anthracite pour les widgets
d'administration : **aucun noir pur** dans les cartes, panneaux et tableaux. Les
textes et boutons restent compacts, la barre latérale porte le logo Karbur et le
rôle du compte, et l'écran de connexion est sur fond clair avec le logo.

## 6. Évolutions par version

### 6.1 Version 1.3 (22 décembre 2026)

| Demande | Mise en œuvre |
|---|---|
| Identité Karbur | Nouveau nom et logo « Karbur » (goutte et repère de station, palette sauge et vert profond), accroche « Le plein, sans attente. » ; logo dans l'administration, le mobile, la landing, les documents, les icônes Android et web générées |
| Page d'accueil publique soignée, commune à tous les espaces | Landing web `admin/src/pages/LandingPage.jsx` et page d'accueil mobile Flutter : belles images de stations du Bénin, sections de présentation, engins, espaces, bouton « Se connecter » puis poursuite du parcours (connexion puis tableau de bord ou application) ; aucun crédit photo visible |
| Engins du client | Sept types (`MOTO`, `TRICYCLE`, `VOITURE`, `PICKUP`, `CAMION`, `JERRICAN`, `AUTRE`) et description libre ; renseignés à l'inscription ou dans le profil ; type précisé à la réservation ; repli sur l'engin du profil ; copie sur la réservation ; affichage mobile et web, export CSV |
| Agents créés par l'administrateur de station | Inscription publique limitée aux clients (`403 AGENT_SELF_REGISTRATION_DISABLED` sinon) ; `POST /admin/agents` réservé aux `STATION_ADMIN` ; route `/auth/stations` retirée ; page Agents en lecture seule pour le super administrateur, formulaire de création pour l'administrateur de station |
| Tableau de bord admin | Cinq cartes de même taille sur une ligne ; « Stations actives » déplacée dans le bandeau (« Réseau Karbur · N stations actives ») ; panneau Remboursements masqué s'il est vide ; colonne Engin ; suppression de la hauteur minimale et du grand vide en bas |
| Dépôt unique | Fusion du dépôt de l'API dans le dépôt racine (subtree), historique conservé, `.gitignore` nettoyé ; un seul dépôt Git, des commits pour chaque lot |
| Documentation et rapport | Rapport v1.3 avec noms réels des membres, diagrammes de cas d'utilisation et autres schémas, captures v1.3 ; fiche, guide, spécification API et README mis à jour ; livraison PDF/DOCX |

### 6.2 Version 1.2 (22 décembre 2026)

| Demande | Mise en œuvre |
|---|---|
| Un administrateur par station | Rôle `STATION_ADMIN` rattaché à une station ; routes d'administration filtrées côté serveur ; super administrateur (`ADMIN`) sur tout le réseau |
| Gestion des utilisateurs et clients | Page « Utilisateurs & clients » (recherche, filtres, export CSV, fiche détaillée, création, blocage/réactivation, réinitialisation de mot de passe), routes `/admin/users` ; comptes inactifs bloqués dès la requête suivante |
| Page d'accueil mobile | Première version : carrousel de photos de stations au Bénin, présentation et boutons de connexion ou de création de compte |
| Tableau de bord réorganisé | Filtre de dates déplacé en bas dans « Période analysée » avec texte explicatif ; cartes et panneaux adaptés au rôle |
| Jeu de démonstration | Six stations, trois produits, deux réservations, sept comptes |
| Documentation | Rapport, README, fiches et guides en version 1.2 |

### 6.3 Version 1.1 (20 décembre 2026)

| Demande | Mise en œuvre |
|---|---|
| Noir atténué | Palette anthracite douce dans le mobile et le tableau de bord |
| Carte et zone | Cercle de zone visible, pastille de zone, rayon 10/30/60/100 km ou toutes les stations, repli automatique si la zone est vide |
| Recherche par nom | Recherche serveur toutes zones (`GET /stations?q=...&radius=0`) avec recentrage de la carte |
| Inscription agent | Première version avec choix du type de compte et de la station (remplacée en 1.3 par la création par l'administrateur de station) |
| Espace admin plus simple et compact | Interface allégée, textes réduits, panneau « Agents et stations » |
| Test de sécurité | Installation et tentative d'exécution de Strix sur une copie jetable (voir section 8) |

### 6.4 Version 1.0 (socle initial)

API REST NestJS et base Prisma (authentification, stations, disponibilité,
réservations, paiement simulé, portefeuille, favoris, signalements, notification,
administration, audit), application Flutter client et agent, tableau de bord
React, contrat OpenAPI, collection Postman et documentation de départ.

## 7. Captures d'écran

Les captures de la version 1.3 sont regroupées dans `docs/captures/` et
illustrent les sections précédentes. Elles ont été prises sur l'application
mobile au format 430 × 900, sur la landing web en 1440 × 920 (et 390 × 844 pour
la version mobile) et sur le tableau de bord en 1440 × 920.

| Capture | Section | Contenu |
|---|---|---|
| `accueil-mobile.png` | 4.1 | Page d'accueil publique Karbur (mobile) |
| `inscription-mobile.png` | 4.2 | Inscription client avec engin facultatif |
| `carte-client.png` | 4.3 | Carte client : zone de 60 km, stations et disponibilités |
| `reservation-engin.png` | 4.4 | Réservation : engin du profil repris par défaut |
| `reservation-detail.png` | 4.4 | Détail d'une réservation : QR code et engin |
| `profil-engin.png` | 4.5 | Profil : modification de l'engin |
| `agent-station.png` | 4.6 | Espace agent : activité et produits de la station |
| `accueil-web-hero.png` | 5.1 | Landing web Karbur (héros) |
| `accueil-web-mobile.png` | 5.1 | Landing web Karbur sur mobile |
| `accueil-web.png` | 5.1 | Landing web Karbur en pleine page |
| `accueil-web-mobile.png` (mobile) | 5.1 | landing sur mobile |
| `connexion-admin.png` | 5.1 | Écran de connexion Karbur |
| `admin-tableau-de-bord.png` | 5.3 | Tableau de bord super administrateur (5 cartes) |
| `admin-station.png` | 5.3 | Tableau de bord administrateur de station |
| `admin-utilisateurs.png` | 5.4 | Utilisateurs et clients (colonne Engin) |
| `admin-utilisateur-engin.png` | 5.4 | Fiche client avec engin |
| `admin-agents.png` | 5.4 | Agents du réseau (super administrateur, lecture seule) |
| `admin-agents-station.png` | 5.4 | Agents de la station (formulaire de création) |
| `admin-reservations.png` | 5.4 | Réservations du réseau (colonne Engin) |
| `admin-clients-station.png` | 5.4 | Clients de la station |

## 8. Test de sécurité avec Strix

### 8.1 Démarche

Strix est un outil d'analyse de sécurité multi-agents. La démarche suivie a été la
suivante :

1. Installation de l'outil dans un environnement Python virtuel temporaire, hors
   du dossier de travail : `python -m venv strix-venv` puis
   `pip install strix-agent`.
2. Copie complète du projet dans un dossier jetable hors du dossier de travail
   (sans les dossiers de dépendances ni les bases locales).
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
- refus de toute auto-inscription avec un rôle autre que `CLIENT`
  (`403 AGENT_SELF_REGISTRATION_DISABLED`) et création des agents réservée à
  l'administrateur de station (`403` pour les autres rôles) ;
- validation stricte des types d'engins (liste fermée, refus `400` d'un type
  inconnu) et nettoyage des libellés ;
- en-tête `Idempotency-Key` obligatoire pour les réservations et paiements ;
- webhook de paiement signé (`X-Signature`) ;
- accès partenaire en lecture seule via `X-API-Key` ;
- format d'erreur unique sans divulgation de détail interne.

### 8.4 Préconisations

Pour réaliser l'analyse Strix complète : installer Docker, définir les variables
`STRIX_LLM` et `LLM_API_KEY`, recopier le projet dans un dossier jetable et lancer
`strix --target <copie>` (éventuellement avec `--scope-mode full`). Les résultats
devront être consignés à part sans jamais exécuter l'outil sur le dossier de
travail.

## 9. Vérifications réalisées

Toutes les vérifications ci-dessous ont été passées sur la version 1.3 :

| Vérification | Résultat |
|---|---|
| Compilation de l'API (`npm run build`) | Réussie |
| Contrat OpenAPI et collection Postman | 38 chemins, 45 opérations, 46 schémas ; 12 dossiers, 45 requêtes |
| Analyse statique Flutter (`dart analyze lib`) | Aucune erreur ni avertissement |
| Build web mobile (`flutter build web --release`) | Réussi |
| Build du tableau de bord (`npm run build`) | Réussi, aucune erreur console |
| Tests API `scripts/smoke.mjs` | Tous les tests passent |
| Tests API `scripts/vehicules-test.mjs` | 18 contrôles réussis : inscription client avec engin, refus d'auto-inscription agent ou administrateur (`403 AGENT_SELF_REGISTRATION_DISABLED`), type d'engin invalide refusé (`400`), ancienne route `/auth/stations` absente (`404`), repli sur l'engin du profil, copie de l'engin sur la réservation, engin dans `/admin/users`, création et modification d'utilisateurs avec engin, refus `403` du super administrateur sur `POST /admin/agents`, création d'un agent par l'administrateur de station, engin dans `/admin/reservations` |
| Tests API `scripts/test-expiry.mjs` (expiration, pénalité, crédit) | Tous les tests passent |
| Contrôle de bout en bout de la landing et du tableau de bord (navigateur headless) | Réussi : accueil public desktop et mobile sans débordement, titre, accroche, logo et bouton « Se connecter », photos chargées sans crédit visible, section des engins, carrousel cliquable, écran de connexion Karbur avec retour à l'accueil, cinq cartes sur une ligne, aucun panneau de remboursement vide, colonne Engin, fiche de Awa Soglo avec « Moto - Zémidjan », formulaire de création (rôles Administrateur de station et Client, champs d'engin), page Agents en lecture seule pour le super administrateur, formulaire de création pour l'administrateur de station, pages de la station ; aucune erreur console |
| Contrôle de bout en bout de l'application mobile (navigateur headless, 29 contrôles) | Réussi : accueil Karbur (marque, accroche, trois arguments, absence de crédit visible, carrousel automatique), inscription client avec engin facultatif et les sept types d'engins, absence de choix de rôle, connexion, carte et zone, profil avec engin et formulaire de modification, liste et détail des réservations avec QR code et engin, réservation avec engin du profil repris par défaut, déconnexion avec confirmation et retour à l'accueil, espace agent et réservation avec engin ; aucune erreur applicative en console (seules les tuiles OpenStreetMap échouent hors ligne) |
| Cloisonnement multi-tenant (portée des administrateurs de station, refus `403` hors périmètre) | Réussi (contrôles automatisés sur l'API) |
| Tentative Strix sur copie jetable | Non exécutée : Docker absent (voir section 8) |

## 10. Livrables

- **Dépôt Git unique** `TP_Stations_Carburant/` (branche `main`, version 1.3.0) :
  - `mobile/` : application Flutter (client, agent, page d'accueil publique
    Karbur, engins), `pubspec.yaml` en version `1.3.0+3`, icônes et écran de
    démarrage Karbur ;
  - `admin/` : tableau de bord React (landing publique, connexion, super
    administrateur et administrateur de station), en version `1.3.0` ;
  - `api/` : API NestJS, schéma Prisma, jeu de démonstration, contrat OpenAPI,
    collection Postman, scripts de vérification, en version `1.3.0` ;
  - `docs/` : fiche fonctionnelle, spécification de l'API, guide d'utilisation
    (en `.md`, `.docx` et `.pdf`), diagrammes (`docs/diagrammes/`), captures
    (`docs/captures/`), générateur `md2docx.py`, logo et scripts d'identité ;
  - `RAPPORT.md`, `RAPPORT.docx`, `RAPPORT.pdf` (présent rapport) et `README.md`
    (installation, comptes de démonstration, parcours conseillé).
- **Dossier `Livraison/`** : rapport final PDF et DOCX, lettre d'envoi
  (`Lettre_Envoi.eml`, prête à compléter avec l'adresse du destinataire) et
  archive propre du dépôt (sans dépendances, fichiers générés ni base locale).

### Comptes de démonstration

Mot de passe commun : `Passer123`.

| Rôle | Téléphone | Engin / station | Usage |
|---|---|---|---|
| Super administrateur | `+22997000001` | Réseau | Tableau de bord web, tout le réseau |
| Administrateur de station | `+22997000005` | Station Cotonou Centre | Tableau de bord web, sa station et ses agents |
| Administrateur de station | `+22997000006` | Station Porto-Novo | Tableau de bord web, sa station et ses agents |
| Agent | `+22997000002` | Station Cotonou Centre | Application mobile, mode agent |
| Agent | `+22997000004` | Station Porto-Novo | Application mobile, mode agent |
| Client | `+22997000003` | Voiture - Toyota Corolla | Application mobile, mode client |
| Cliente — Awa Soglo | `+22997000007` | Moto - Zémidjan | Application mobile, mode client |

### Réservations de démonstration

- `RES-DEMO-0001` : Client Demo, Station Cotonou Centre, Essence 10 L,
  7 300 FCFA, engin Voiture - Toyota Corolla, jeton QR `demo-qr-token-0001` ;
- `RES-DEMO-0002` : Awa Soglo, Station Porto-Novo, Gasoil 15 L, 10 650 FCFA,
  engin Moto - Zémidjan, déjà retirée.

La commande `npm run seed` dans `api/` régénère la base et les créneaux. Les
réservations de démonstration restent valables deux heures après
l'initialisation.

### Lancement local

- API : `http://localhost:3000/api/v1` (Swagger UI sur `http://localhost:3000/docs`) ;
- tableau de bord : `http://localhost:5173` ;
- application mobile : `http://localhost:8080` après `flutter build web --release`.

## 11. Limites et perspectives

Limites de la version 1.3 :

- paiement Mobile Money simulé (fournisseur `MOCK` validé immédiatement) ;
  l'architecture est prête pour un prestataire réel via le webhook signé ;
- envoi de SMS non branché : en développement, le code OTP est renvoyé dans la
  réponse de l'API pour permettre les tests ; les notifications restent
  consultables dans l'application, l'envoi push n'est pas activé ;
- base SQLite en développement ; le passage à PostgreSQL est documenté ;
- analyse Strix à rejouer dans un environnement disposant de Docker et d'une clé
  de modèle de langage ;
- un administrateur de station ne voit que les clients ayant déjà réservé chez lui
  (un client n'étant pas rattaché à une station à l'inscription) ;
- l'engin est décrit par un type et une description libre ; un client ne
  mémorise qu'un seul engin principal (il peut le changer pour chaque
  réservation) ;
- les tuiles de carte OpenStreetMap nécessitent une connexion Internet ; hors
  ligne, la carte affiche la grille et conserve les marqueurs et la liste.

Pistes envisagées pour la suite :

- changement de mot de passe obligatoire à la première connexion des comptes
  créés par un administrateur (mot de passe par défaut) ;
- plusieurs engins enregistrés dans le profil, avec sélection au moment de la
  réservation ;
- envoi réel des SMS (OTP) et des notifications push ;
- branchement d'un prestataire Mobile Money réel et transfert automatique des
  remboursements ;
- passage à PostgreSQL et déploiement en ligne ;
- analyse de sécurité Strix complète avec Docker.

## 12. Conclusion

La version 1.3 livre une plateforme complète, cohérente et identifiable : le
client trouve une station autour de lui, renseigne son engin, réserve au prix
affiché, paie et retire avec un QR code ; l'agent tient à jour sa station et
valide les retraits ; l'administrateur de station gère son activité et crée ses
propres agents ; le super administrateur pilote tout le réseau depuis un tableau
de bord réorganisé autour de cinq indicateurs. Les règles métier sont portées
par l'API, le cloisonnement des stations et la création des comptes sont vérifiés
côté serveur, et l'ensemble des parcours a été contrôlé de bout en bout. Le
rapport, les diagrammes, les captures et les documents d'accompagnement sont
réunis dans un dépôt Git unique, prêt à être remis.
