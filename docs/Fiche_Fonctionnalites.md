# Plateforme mobile de gestion des disponibilités et des réservations de produits pétroliers

**Fiche fonctionnelle — version 1.2** — 21 décembre 2026 — document de travail du groupe

## 1. Le projet

Permettre à un automobiliste de trouver une station proche, de connaître la disponibilité réelle des produits, de réserver et payer une quantité de carburant à un prix bloqué, puis de la retirer sur place sans rien payer de plus.

Trois interfaces, une seule API : application mobile client, application mobile agent de station, tableau de bord web administrateur.

## 2. Les acteurs

| Acteur | Support | Rôle |
|---|---|---|
| Client | Mobile | Cherche une station, réserve, paie, retire |
| Agent de station | Mobile | Met à jour la disponibilité, valide les retraits |
| Super administrateur | Web | Gère tout le réseau : stations, comptes, remboursements, audit |
| Administrateur de station | Web | Gère sa station, ses agents, ses clients, ses réservations |
| Système | Tâche planifiée | Expire les réservations, libère les quantités, notifie |

## 3. Application mobile — Client

**Page d'accueil.** Avant toute connexion, une page d'accueil présente le service : des photos de stations-service du Bénin défilent automatiquement en arrière-plan (trois images, légendes, crédit photo), accompagnées de trois arguments et de deux boutons, « Se connecter » et « Créer un compte ». La déconnexion ramène à cette page.

**Compte.** Connexion par téléphone et mot de passe, ou par code OTP ; création d'un compte **client** ou **agent de station**. L'agent choisit dès l'inscription la station à laquelle il est rattaché ; ce lien est ensuite rappelé dans son espace et dans le tableau de bord administrateur.

**Carte et zone.** Position du client, stations en marqueurs, liste triée par distance. La zone de recherche est visible sur la carte (cercle) et modifiable : 10, 30, 60 ou 100 km autour de la position, ou toutes les stations. Si la position est indisponible (géolocalisation refusée ou hors couverture), toutes les stations sont affichées avec leur distance, sans position par défaut arbitraire ; si la zone choisie ne contient aucune station, l'application affiche automatiquement toutes les stations avec leur distance et recadre la carte, sans blocage.

**Recherche par nom.** La barre de recherche interroge le serveur par nom de station (ou ville, quartier, marque, adresse), toutes zones confondues, et recentre la carte sur les résultats. Un client pressé peut ainsi trouver une station même éloignée de sa position immédiate, puis réserver, payer et se présenter sur place.

**Filtres.** Produit, disponibilité effective (carburant réservable), appliqués sur les résultats de la zone ou de la recherche ; états vides distincts selon que la recherche ne renvoie rien ou que les filtres sont trop restrictifs.

**Fiche station.** Produits et prix au litre, disponibilité par produit avec heure de mise à jour, horaires, services, favori, signalement d'une information erronée.

**Itinéraire.** Tracé sur la carte, distance et durée, ouverture dans Google Maps ou Waze.

**Réservation.** Choix du produit et de la quantité, prix figé, montant calculé, créneau d'arrivée, contrôle de la quantité disponible, récapitulatif, acceptation des conditions, QR code de retrait, annulation avant la date limite.

**Paiement.** Mobile Money (simulé en version 1, architecture prête pour un prestataire réel), montant strictement égal à la réservation, reçu dans l'application.

**Après-vente.** Mes réservations, notifications de confirmation, d'expiration et de retrait, historique, wallet (crédit), favoris avec alerte de rupture, assistance. Le profil permet de renseigner un nom, un e-mail et un véhicule (facultatif).

## 4. Application mobile — Agent de station

- Connexion liée à une station : le rattachement est acquis dès l'inscription, avant toute connexion.
- Mise à jour de la disponibilité, du prix et de la quantité réservable, horodatée.
- Validation du retrait par scan du QR code, avec contrôle du montant et de la quantité.
- Refus motivé d'une réservation, historique des opérations, statistiques simples.

## 5. Tableau de bord web — Administrateur

Le tableau de bord web s'adapte au rôle du compte connecté :

- **Super administrateur** : il pilote tout le réseau. Il gère les stations, les utilisateurs et clients, les agents, les produits et les prix ; lui seul crée les administrateurs de station, réinitialise un mot de passe, change un compte de station, traite les remboursements et consulte le journal d'audit.
- **Administrateur de station** : rattaché à une station, il ne voit que l'activité de sa station (indicateurs, clients ayant réservé chez lui, agents, réservations, transactions, produits et disponibilité). Il peut bloquer ou réactiver un client de sa station, sans pouvoir le créer ni réinitialiser son mot de passe.

Fonctions communes ou propres au super administrateur :

- Page **Utilisateurs & clients** : recherche, filtres par rôle et par statut, export CSV, fiche détaillée (portefeuille, réservations, total retiré, dernière activité, réservations récentes), création d'administrateurs de station et de clients, blocage et réactivation d'un compte.
- Liste des agents avec la station à laquelle chacun est rattaché, en complément du formulaire de création.
- Suivi des réservations, des transactions, du wallet et des demandes de remboursement (super administrateur).
- Traitement des signalements, journal d'audit, export CSV (super administrateur pour le journal d'audit).
- Tableau de bord : cartes d'indicateurs (réservations, retraits validés, non-présentations, pénalités, clients, stations actives) et panneau **« Période analysée »** en bas de page, accompagné d'un texte expliquant à quoi servent les dates : elles ne filtrent que les chiffres du tableau de bord.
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
| Cloisonnement des stations | Chaque administrateur de station ne lit et ne modifie que les données de sa station ; toute action hors de son périmètre est refusée. Le super administrateur couvre tout le réseau. |
| Compte bloqué | Un compte désactivé par un administrateur ne peut plus se connecter, et ses jetons en cours sont refusés dès la requête suivante. |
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
