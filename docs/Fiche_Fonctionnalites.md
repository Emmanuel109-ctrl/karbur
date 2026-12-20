# Plateforme mobile de gestion des disponibilités et des réservations de produits pétroliers

**Fiche fonctionnelle — version 1.1** — 20 décembre 2026 — document de travail du groupe

## 1. Le projet

Permettre à un automobiliste de trouver une station proche, de connaître la disponibilité réelle des produits, de réserver et payer une quantité de carburant à un prix bloqué, puis de la retirer sur place sans rien payer de plus.

Trois interfaces, une seule API : application mobile client, application mobile agent de station, tableau de bord web administrateur.

## 2. Les acteurs

| Acteur | Support | Rôle |
|---|---|---|
| Client | Mobile | Cherche une station, réserve, paie, retire |
| Agent de station | Mobile | Met à jour la disponibilité, valide les retraits |
| Administrateur | Web | Gère le réseau, les comptes, les litiges |
| Système | Tâche planifiée | Expire les réservations, libère les quantités, notifie |

## 3. Application mobile — Client

**Compte.** Connexion par téléphone et mot de passe, ou par code OTP ; création d'un compte **client** ou **agent de station**. L'agent choisit dès l'inscription la station à laquelle il est rattaché ; ce lien est ensuite rappelé dans son espace et dans le tableau de bord administrateur.

**Carte et zone.** Position du client, stations en marqueurs, liste triée par distance. La zone de recherche est visible sur la carte (cercle) et modifiable : 10, 30, 60 ou 100 km autour de la position, ou toutes les stations. Si la position est indisponible (géolocalisation refusée ou hors couverture), la recherche s'appuie sur Douala ; si la zone choisie ne contient aucune station, l'application affiche automatiquement toutes les stations avec leur distance et recadre la carte, sans blocage.

**Recherche par nom.** La barre de recherche interroge le serveur par nom de station (ou ville, quartier, marque, adresse), toutes zones confondues, et recentre la carte sur les résultats. Un client pressé peut ainsi trouver une station même éloignée de sa position immédiate, puis réserver, payer et se présenter sur place.

**Filtres.** Produit, disponibilité effective (carburant réservable), appliqués sur les résultats de la zone ou de la recherche ; états vides distincts selon que la recherche ne renvoie rien ou que les filtres sont trop restrictifs.

**Fiche station.** Produits et prix au litre, disponibilité par produit avec heure de mise à jour, horaires, services, favori, signalement d'une information erronée.

**Itinéraire.** Tracé sur la carte, distance et durée, ouverture dans Google Maps ou Waze.

**Réservation.** Choix du produit et de la quantité, prix figé, montant calculé, créneau d'arrivée, contrôle de la quantité disponible, récapitulatif, acceptation des conditions, QR code de retrait, annulation avant la date limite.

**Paiement.** Mobile Money (simulé en version 1, architecture prête pour un prestataire réel), montant strictement égal à la réservation, reçu dans l'application.

**Après-vente.** Mes réservations, notifications de confirmation, d'expiration et de retrait, historique, wallet (crédit), favoris avec alerte de rupture, assistance.

## 4. Application mobile — Agent de station

- Connexion liée à une station : le rattachement est acquis dès l'inscription, avant toute connexion.
- Mise à jour de la disponibilité, du prix et de la quantité réservable, horodatée.
- Validation du retrait par scan du QR code, avec contrôle du montant et de la quantité.
- Refus motivé d'une réservation, historique des opérations, statistiques simples.

## 5. Tableau de bord web — Administrateur

- Gestion des stations, des agents, des produits et des prix.
- Liste des agents avec la station à laquelle chacun est rattaché, en complément du formulaire de création.
- Suivi des réservations, des transactions, du wallet et des demandes de remboursement.
- Traitement des signalements, journal d'audit, export CSV.
- Tableau de bord : réservations, volumes, chiffre d'affaires, taux de non-présentation.
- Interface claire et compacte : teintes anthracite douces (le noir pur est réservé aux petites touches), textes plus petits, barre latérale et connexion sur fond clair.

## 6. L'API

L'API est le socle du projet : elle contient les règles et alimente les trois interfaces. Elle se démontre seule, avec Swagger et Postman, sans passer par l'application.

| Domaine | Contenu |
|---|---|
| Authentification | Comptes, OTP, jetons, rôles |
| Stations | Recherche, fiche, produits |
| Disponibilité | Mise à jour par l'agent |
| Réservations | Création, annulation, retrait |
| Paiements | Initiation, webhook, reçu |
| Wallet | Solde, crédit, demande de remboursement |
| Administration | Gestion, statistiques, audit |

## 7. Règles clés

| Règle | Application |
|---|---|
| Montant bloqué | Produit, quantité, prix et montant sont figés à la réservation. Aucun autre montant n'est accepté. |
| Paiement | Effectué à la réservation, avant le retrait. |
| Disponibilité | Déclarée par l'agent de station, horodatée à chaque mise à jour. |
| Expiration | Réservation non retirée à l'heure d'arrivée plus 30 minutes : expirée, quantité libérée. |
| Non-présentation | Pénalité de 10 % du montant (minimum 500, maximum 3 000 FCFA) versée à la station ; le reste est crédité au wallet. |
| Wallet | Crédit utilisable pour réserver, valable 30 jours. Pas de retrait automatique ; remboursement manuel par l'administrateur. |
| Anti-abus | Deux réservations actives au maximum par client, suivi des non-présentations. |
| Recherche et zone | Zone en rayon autour de la position (10 à 100 km) ou sans limite ; recherche par nom toutes zones ; repli automatique sur toutes les stations si la zone est vide. |
| Compte agent | Rôle `AGENT` et station active obligatoires à l'inscription ; le même rattachement s'applique aux agents créés par l'administrateur. |
| Lisibilité | Interface sobre noir et blanc, noir adouci en anthracite ; aucun jargon technique ni règle métier affiché côté client. |

## 8. Hors périmètre de la version 1

Paiement réel en production, retrait automatique vers Mobile Money, capteurs de cuve, navigation vocale, version iOS si le temps manque, multi-pays.

## 9. Découpage en lots

| Lot | Contenu |
|---|---|
| 1 | Socle : API, base de données, authentification, rôles, jeu de données |
| 2 | Carte, stations, disponibilité, mode agent |
| 3 | Réservation, paiement simulé, QR code, expiration, wallet |
| 4 | Tableau de bord web, notifications, tests, documentation |

## 10. À valider par le groupe

- Taux et plafonds de la pénalité.
- Délai de grâce après l'heure d'arrivée (30 minutes proposées).
- Nom du projet et identité visuelle.
- Android uniquement ou Android et iOS.
- Répartition des lots entre les membres.
