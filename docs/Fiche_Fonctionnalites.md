# Karbur — fiche fonctionnelle

> Le plein, sans attente.

## 1. Le projet

**Karbur** permet à un automobiliste de trouver une station-service proche, de
connaître la disponibilité réelle des produits, de réserver et payer une quantité
de carburant à un prix bloqué, puis de retirer sa commande sur place avec un QR
code. Un agent de station tient à jour la disponibilité, le prix et le stock
réservable ; un administrateur de station pilote l'activité de sa station et crée
ses agents ; un super administrateur gère tout le réseau depuis le tableau de bord
web.

Trois interfaces reposent sur une seule API :

| Interface | Technologie | Public |
|---|---|---|
| Application mobile | Flutter (Android, web) | Client, agent de station |
| Tableau de bord web | React 18, Vite 6 | Super administrateur, administrateur de station |
| API REST | NestJS 11, Prisma 6, SQLite en développement (PostgreSQL visé en production) | Les interfaces et les partenaires |

## 2. Les acteurs

| Acteur | Support | Rôle |
|---|---|---|
| Client | Mobile, web public | S'inscrire, renseigner son engin, chercher une station, réserver, payer, retirer |
| Agent de station | Mobile | Mettre à jour la disponibilité, le prix et le stock, valider ou refuser un retrait |
| Administrateur de station | Tableau de bord web | Gérer sa station, ses produits, ses clients, **créer ses agents** et traiter les remboursements de ses clients |
| Super administrateur | Tableau de bord web | Gérer tout le réseau : enregistrement des stations et commissions, comptes, remboursements, audit |
| Système | Tâche planifiée | Expirer les réservations, libérer les quantités, appliquer la pénalité |

## 3. Identité et page d'accueil publique

La plateforme porte le nom **Karbur**, un logo « goutte et repère de station » et
une palette sauge et vert profond (`#284F41`, `#6F9B86`, fond sombre `#1B3329`).
Le logo et le nom sont présents sur le mobile, le tableau de bord, la page
d'accueil publique, les icônes Android et web, les documents et le rapport.

La **page d'accueil publique** est commune à tous les espaces (mobile et web). Elle
présente le service avec trois photographies de stations-service du Bénin, l'accroche
« Le plein, sans attente. » et trois arguments : stations proches et disponibilités
à jour, prix affichés à l'avance et paiement Mobile Money, retrait rapide avec un
QR code. Deux boutons sont proposés : **Se connecter** et **Créer un compte**.
Aucun crédit photo n'est affiché dans l'interface.

- **Mobile** : carrousel automatique de trois photos avec légendes, dégradé vert
  profond pour la lisibilité et indicateurs cliquables. La déconnexion et le
  retour depuis la connexion ou l'inscription ramènent à cette page.
- **Web** : landing soignée avec navigation collante, héros photographique, carte du
  parcours client en trois étapes, présentation du service, section « Chaque engin
  a sa place sur Karbur » et présentation des espaces client, agent et
  administrateur. Le bouton « Se connecter » ouvre l'écran de connexion, qui
  permet de revenir à l'accueil.

## 4. Application mobile — Client

**Compte.** Connexion par téléphone et mot de passe, ou par code OTP reçu par SMS
(simulé). L'inscription publique crée uniquement un compte **client** : elle ne
propose ni rôle agent ni station. Un message précise que les comptes agents et
administrateurs sont créés par l'administration de leur station.

**Engin principal.** Dès l'inscription, un bloc facultatif « Votre engin
principal » permet de choisir un type d'engin et une description libre (marque,
modèle, plaque). Le profil affiche l'engin et permet de le modifier ou de le
retirer. Les sept types reconnus sont : `MOTO` (Moto), `TRICYCLE` (Tricycle),
`VOITURE` (Voiture), `PICKUP` (Pick-up), `CAMION` (Camion), `JERRICAN`
(Jerricans) et `AUTRE` (Autre engin). L'affichage composé est de la forme
« Voiture - Toyota Corolla » ou « Moto - Zémidjan ».

**Carte et zone.** La carte affiche la position du client, les stations en
marqueurs et la liste triée par distance, avec le cercle de la zone de recherche.
La pastille de zone indique le rayon actif (« Zone : 60 km autour de vous » par
défaut) et ouvre le choix : 10, 30, 60 ou 100 km autour de la position, ou
« Toutes les stations ». Si la position est indisponible ou si la zone choisie ne
contient aucune station, l'application bascule sur toutes les stations avec leur
distance et recadre la carte.

**Recherche et filtres.** La barre de recherche interroge le serveur par nom de
station (ou ville, quartier, marque, adresse), toutes zones confondues, et recentre
la carte sur les résultats. Les filtres (produit, disponibilité, prix, horaires)
s'appliquent aux résultats ; les états vides distinguent une recherche sans
résultat d'un filtre trop restrictif.

**Fiche station.** Adresse, horaires, services, prix au litre, disponibilité et
heure de mise à jour par produit. Elle donne accès à l'itinéraire (Google Maps ou
Waze), à l'appel de la station, aux favoris et au signalement d'une information
erronée.

**Réservation.** Choix du produit, de la quantité et du créneau de retrait. Le
bloc **« Engin concerné »** reprend par défaut l'engin du profil ; le type d'engin
est obligatoire pour valider et la description reste facultative. Le client peut
changer d'engin pour cette réservation (autre véhicule, jerricans, etc.). Le
récapitulatif, le paiement, la liste et le détail des réservations, le QR code de
retrait et l'écran agent affichent l'engin retenu.

**Paiement et retrait.** Mobile Money simulé, montant strictement
égal à la réservation, QR code de retrait, annulation avant l'échéance.
L'expiration applique la pénalité de non-présentation et crédite le reste sur le
portefeuille. Le portefeuille permet de demander un remboursement manuel.

**Portefeuille, alertes, profil.** Solde et mouvements, activité récente,
informations du compte, engin, favoris, déconnexion avec confirmation.

## 5. Application mobile — Agent de station

Le compte agent est créé par l'administrateur de sa station, qui choisit la
station de rattachement. L'agent ne voit que sa station :

- activité (à retirer, à payer, retirées, expirées, montant des retraits validés) ;
- disponibilité, prix au litre et stock réservable de chaque produit, chaque
  modification étant horodatée ;
- réservations de la station, avec l'engin concerné ;
- validation d'un retrait par scan du QR code ou saisie manuelle du code ;
- refus motivé d'une réservation, qui libère la quantité et crédite le client.

## 6. Tableau de bord web — Administration

**Connexion.** L'accès au tableau de bord se fait par l'écran de connexion Karbur,
accessible depuis la page d'accueil publique ; un bouton permet de revenir à
l'accueil.

**Super administrateur (`ADMIN`).** Il pilote tout le réseau : stations, produits,
administrateurs de station, clients, agents (lecture seule), réservations,
transactions, remboursements et journal d'audit. Son chiffre d'affaires est
constitué des **commissions Karbur perçues** sur les retraits validés ; il
enregistre les stations et fixe leur taux de commission. Il crée les administrateurs de
station (station obligatoire) et les clients (avec engin facultatif), réinitialise
un mot de passe, change la station d'un agent ou d'un administrateur, bloque ou
réactive un compte. Il ne crée pas d'agent : cette action est réservée à
l'administrateur de station.

**Administrateur de station (`STATION_ADMIN`).** Rattaché à une station, il ne voit
que l'activité de sa station : tableau de bord, fiche de sa station et produits,
clients ayant réservé chez lui (avec engin), agents de sa station et création d'un
agent, réservations, transactions et **remboursements de ses clients**. Son
chiffre d'affaires est celui de sa station ; la commission Karbur en est déduite
pour donner le revenu net. Toutes les lectures et écritures sont filtrées côté
serveur ; le journal d'audit, la création de station et le taux de commission ne
lui sont pas accessibles.

**Tableau de bord réorganisé.**

- Super administrateur : cinq cartes (commissions perçues, volume des stations,
  réservations, clients, non-présentations), bande de répartition des encaissements
  et panneau **Chiffre d'affaires par station** (taux, retraits, chiffre d'affaires,
  commission Karbur, revenu net station, pénalités).
- Administrateur de station : cinq cartes (chiffre d'affaires, revenu net station,
  réservations, clients de la station, non-présentations) et rappel de la commission.
- La carte « Stations actives » est retirée : l'information figure dans le bandeau
  de bienvenue (« Réseau Karbur · N stations actives »).
- Le panneau **« Demandes de remboursement »** n'est affiché que s'il existe des
  demandes en attente ; un panneau vide n'apparaît plus.
- Les dernières réservations comportent les colonnes **Engin** et **Commission**.
- Le panneau **« Période analysée »**, en bas de page, explique que les dates ne
  filtrent que les chiffres du tableau de bord ; sans date, les indicateurs
  couvrent toute l'activité.

**Pages principales.**

| Page | Super administrateur | Administrateur de station |
|---|---|---|
| Tableau de bord | Cinq cartes (commissions perçues, volume, réservations, clients, non-présentations), chiffre d'affaires par station, réservations récentes avec engin et commission, remboursements conditionnels, période analysée | Cinq cartes de la station (chiffre d'affaires, revenu net, réservations, clients, non-présentations), réservations récentes avec engin, remboursements conditionnels, période analysée |
| Stations / Ma station | Liste, recherche, « Enregistrer une station » avec taux de commission, modification, activation, produits | Fiche de sa station (taux de commission en lecture seule), produits (prix, disponibilité, stock) |
| Utilisateurs / Clients | Tous les comptes : recherche, filtres rôle et statut, export CSV, fiche avec engin, création (administrateur de station ou client avec engin), blocage, réinitialisation, changement de station | Clients ayant réservé dans la station : recherche, fiche, réservations récentes, blocage et réactivation |
| Agents | Tous les agents avec leur station, en lecture seule | Agents de la station ; formulaire de création d'un agent rattaché à la station |
| Réservations | Tout le réseau, filtres statut et station, colonne Engin, fiche, export CSV | Réservations de la station, avec la colonne Engin |
| Transactions | Paiements sur une période, export CSV | Transactions de la station uniquement |
| Remboursements | Toutes les demandes du réseau : traitement manuel (traiter ou refuser) | Demandes des clients ayant réservé dans la station : traitement manuel (traiter ou refuser) |
| Journal d'audit | Actions sensibles, export CSV | Non accessible |

**Apparence.** Interface sobre noir et blanc, sans noir pur dans les widgets
d'administration (anthracite adouci), textes compacts et barre latérale portant le
logo Karbur et le rôle du compte.

## 7. L'API

L'API REST est le socle du projet : elle porte toutes les règles métier et alimente
les trois interfaces. Elle se démontre seule avec Swagger UI (`/docs`) et la
collection Postman.

| Domaine | Contenu |
|---|---|
| Authentification | Inscription client, connexion, OTP, jetons, profil et engin |
| Stations | Recherche, fiche, produits, disponibilité |
| Réservations | Création avec engin, annulation, retrait, QR code |
| Paiements | Initiation Mobile Money simulée, webhook signé |
| Portefeuille | Solde, mouvements, demandes de remboursement |
| Administration | Stations, agents, utilisateurs et clients, réservations, transactions, remboursements, statistiques, audit |
| Public | Stations partenaires en lecture seule |

Contrat OpenAPI 3.0.3 : **38 chemins, 45 opérations, 46 schémas**. Collection
Postman : 12 dossiers, **45 requêtes**.

## 8. Règles clés

| Règle | Application |
|---|---|
| Montant bloqué | Produit, quantité, prix et montant sont figés à la réservation ; le paiement reprend le montant de la réservation |
| Paiement | Effectué à la réservation, avant le retrait (Mobile Money simulé) |
| Disponibilité | Déclarée par l'agent de station, horodatée à chaque mise à jour |
| Expiration | Réservation non retirée à l'heure d'arrivée plus 30 minutes : expirée, quantité libérée |
| Non-présentation | Pénalité de 10 % du montant (minimum 500, maximum 3 000 FCFA) versée à la station ; le reste est crédité au portefeuille |
| Portefeuille | Jamais négatif, crédit utilisable pour réserver ; remboursement manuel traité par l'administrateur de station (clients de sa station) ou le super administrateur ; un refus restitue le montant |
| Commission Karbur | Taux de 0 à 50 % par station (5 % par défaut), fixé par le super administrateur ; commission et revenu net enregistrés sur la réservation à sa création ; commission acquise au retrait validé ; pénalités d'expiration acquises à la station |
| Anti-abus | Deux réservations actives au maximum par client |
| Recherche et zone | Rayon de 10 à 100 km ou toutes les stations ; recherche par nom toutes zones ; repli automatique sur toutes les stations |
| Inscription publique | Comptes `CLIENT` uniquement ; tout autre rôle refusé avec `403 AGENT_SELF_REGISTRATION_DISABLED` |
| Création des agents | Réservée à l'administrateur de station (`POST /admin/agents`) ; le super administrateur reçoit `403` |
| Engins | Types fermés (`MOTO`, `TRICYCLE`, `VOITURE`, `PICKUP`, `CAMION`, `JERRICAN`, `AUTRE`), description libre, copie sur la réservation, repli sur l'engin du profil |
| Cloisonnement des stations | L'administrateur de station ne lit et ne modifie que les données de sa station ; toute action hors périmètre renvoie `403` |
| Compte bloqué | Un compte désactivé perd l'accès dès la requête suivante, même avec un jeton encore valide |
| Lisibilité | Interface sobre noir et blanc, noir adouci en anthracite ; pas de jargon technique inutile dans l'interface |

## 9. Hors périmètre

Paiement Mobile Money réel, envoi réel des SMS et notifications push, retrait
automatique des remboursements, capteurs de cuve, navigation vocale, version iOS,
multi-devises, multi-pays.

## 10. Vérifications

- Compilation de l'API, analyse statique Flutter et builds web réussis.
- Tests API : `scripts/smoke.mjs`, `scripts/vehicules-test.mjs` (18 contrôles),
  `scripts/test-expiry.mjs`, `scripts/commissions-test.mjs` (34 contrôles) et
  `scripts/refunds-test.mjs` (17 contrôles).
- Contrôles de bout en bout du tableau de bord et de l'application mobile dans un
  navigateur headless (parcours client, agent, super administrateur et
  administrateur de station).
