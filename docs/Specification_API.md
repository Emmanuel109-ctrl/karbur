# Spécification API — API Karbur

Fichiers de référence : `api/openapi.yaml` (contrat OpenAPI 3.0.3) et
`api/postman_collection.json` (collection de test générée depuis le contrat).

## 1. Objet

L'API REST **Karbur** est le socle unique de la plateforme. Elle contient les
règles métier (montants, quantités, expiration, pénalités, commissions,
remboursements, portée des administrateurs, validation des engins) et alimente les trois interfaces :
application mobile client, application mobile agent de station et tableau de bord
web administrateur. Elle se démontre seule, sans l'application, avec Swagger UI
(`/docs`) ou Postman.

## 2. Principes

- API REST, échanges JSON UTF-8, préfixe `/api/v1`.
- Approche API-first : le contrat OpenAPI est figé avant le développement.
- Aucune règle métier dans les clients : montants, quantités, expiration et
  pénalités sont calculés par le serveur.
- Sans état : chaque requête protégée porte un jeton JWT.
- Montants en entiers, exprimés en francs CFA ; dates au format ISO 8601 en UTC.
- Contrat : **38 chemins, 45 opérations, 46 schémas**.

## 3. Rôles et sécurité

| Accès | Portée |
|---|---|
| Public | Inscription **client uniquement**, connexion, OTP, renouvellement du jeton, santé du service, webhook signé, stations partenaires |
| Client (`CLIENT`) | Profil et engin, stations, réservations, paiements, portefeuille, favoris, signalements, appareils |
| Agent de station (`AGENT`) | Tout le rôle client, plus la mise à jour de la disponibilité et la validation ou le refus des retraits, limités à sa station |
| Administrateur de station (`STATION_ADMIN`) | Endpoints `/admin/*` limités à sa station : lecture de sa station et gestion de ses produits, **création et liste des agents de sa station**, réservations, transactions, statistiques (chiffre d'affaires, commission, revenu net), clients ayant réservé chez lui (lecture, blocage, réactivation), **remboursements de ses clients** (liste et traitement). Refus `403` sur le journal d'audit, la création de station, le taux de commission, la création de clients et toute ressource d'une autre station |
| Super administrateur (`ADMIN`) | Ensemble des endpoints `/admin/*` sur tout le réseau : stations (enregistrement et taux de commission), agents (liste en lecture seule), utilisateurs et clients (création, blocage/réactivation, réinitialisation de mot de passe, changement de station), réservations, transactions, remboursements, statistiques réseau (commissions perçues, chiffre d'affaires par station), audit |
| Partenaire | `GET /public/stations` en lecture seule, avec une clé d'API dans l'en-tête `X-API-Key` |

Le jeton d'accès est un JWT signé, valable une heure ; le jeton de renouvellement
vaut trente jours. Le code OTP comporte six chiffres, valable cinq minutes, avec
cinq tentatives au maximum. Les mots de passe sont hachés. Le webhook de paiement
est authentifié par une signature dans l'en-tête `X-Signature`. À chaque requête
protégée, le serveur relit le compte en base : un compte désactivé
(`isActive=false`) est refusé immédiatement (`403 ACCOUNT_DISABLED`), y compris
avec un jeton encore valide, et ne peut plus se connecter, demander un OTP ni
renouveler ses jetons. Un changement de rôle ou de station s'applique dès la
requête suivante.

### 3.1 Création des comptes

- `POST /auth/register` crée **uniquement** un compte `CLIENT`. Le champ `role`
  est facultatif et vaut `CLIENT` par défaut ; toute autre valeur est refusée par
  `403 AGENT_SELF_REGISTRATION_DISABLED`. Aucune station n'est demandée.
- L'ancienne route publique `GET /auth/stations` (choix de la station à
  l'inscription d'un agent) a été retirée : elle répond `404`.
- `POST /admin/agents` est réservé aux `STATION_ADMIN` ; tout autre rôle, y
  compris le super administrateur, reçoit `403`. La station de l'agent est imposée
  par celle de l'administrateur.
- `POST /admin/users` (super administrateur) crée un client ou un administrateur
  de station (`stationId` obligatoire pour `STATION_ADMIN`).

## 4. Engins du client

Le compte (`User`) porte deux champs facultatifs : `vehicleType` (liste fermée)
et `vehicleLabel` (description libre : marque, modèle, couleur, plaque).

| Code `vehicleType` | Libellé affiché |
|---|---|
| `MOTO` | Moto |
| `TRICYCLE` | Tricycle |
| `VOITURE` | Voiture |
| `PICKUP` | Pick-up |
| `CAMION` | Camion |
| `JERRICAN` | Jerricans |
| `AUTRE` | Autre engin |

Règles :

- un type hors liste est refusé (`400`) ; le libellé est nettoyé et limité en
  longueur ;
- l'engin est facultatif à l'inscription (`POST /auth/register`) et modifiable
  dans le profil (`PATCH /me` ou `PATCH /admin/users/{userId}`) ; `vehicleType`
  seul efface la description, un type nul retire l'engin ;
- `POST /reservations` accepte `vehicleType` et `vehicleLabel` pour préciser
  l'engin concerné ; si `vehicleType` est omis, le serveur reprend l'engin du
  profil ;
- l'engin retenu est copié sur la réservation (`vehicleType`, `vehicleLabel`) ;
- les réponses exposent l'engin du compte et de la réservation : `GET /me`,
  `GET /admin/users`, `GET /admin/users/{userId}`, `GET /admin/agents`,
  `GET /reservations`, `GET /reservations/{reservationId}`,
  `GET /admin/reservations`.

## 5. Commissions et remboursements

- Chaque station porte `commissionRate` (0 à 50, 5 par défaut), modifiable
  uniquement par le super administrateur (`PATCH /admin/stations/{stationId}` par
  un `STATION_ADMIN` renvoie `403`).
- À la création d'une réservation, le serveur enregistre `commissionRate`,
  `commissionAmount = arrondi(totalAmount × taux / 100)` et
  `stationNetAmount = totalAmount − commissionAmount`. La commission n'est acquise
  qu'au retrait validé (`COMPLETED`) ; les réservations `EXPIRED` conservent leur
  pénalité au profit de la station.
- `GET /admin/stats` renvoie `scope` (`NETWORK` ou `STATION`), `revenue`,
  `commission`, `stationNet`, `commissionRate`, `penalties`, `noShowRate`,
  `activeStations`, `clients` et, pour le super administrateur,
  `stationBreakdown` (une ligne par station).
- `GET /admin/refund-requests` et `PATCH /admin/refund-requests/{refundRequestId}` :
  le super administrateur voit et traite toutes les demandes ; l'administrateur de
  station voit et traite uniquement celles des clients ayant réservé dans sa
  station (`403` hors périmètre). Un refus restitue le montant sur le portefeuille
  du client ; un traitement clôture la demande après transfert Mobile Money.

## 6. Conventions

| Code HTTP | Signification |
|---|---|
| 200, 201, 202, 204 | Succès, création, acceptation, suppression |
| 400 | Requête invalide (dont type d'engin inconnu) |
| 401, 403 | Authentification requise, droits insuffisants |
| 404 | Ressource introuvable |
| 409 | Conflit avec l'état de la ressource |
| 422 | Données valides mais règle métier non respectée |
| 429 | Trop de requêtes |

Format d'erreur unique :

```json
{
  "code": "AGENT_SELF_REGISTRATION_DISABLED",
  "message": "L'inscription publique est réservée aux comptes clients.",
  "details": []
}
```

- Pagination : paramètres `page` et `limit` (20 par défaut, 100 au maximum),
  réponse `{ "data": [...], "meta": { "page", "limit", "total", "totalPages" } }`.
- Idempotence : en-tête `Idempotency-Key` obligatoire sur la création d'une
  réservation et d'un paiement. Une même clé rejouée renvoie la même réponse,
  sans double débit.
- Mise à jour partielle : `PATCH` accepte uniquement les champs à modifier.

## 7. Endpoints

| Domaine | Méthode et chemin | Usage |
|---|---|---|
| Authentification | `POST /auth/register` | Créer un compte **client** avec engin facultatif (`403` si `role` ≠ `CLIENT`) |
| | `POST /auth/login` | Connexion par téléphone et mot de passe |
| | `POST /auth/otp/request` | Demander un code OTP |
| | `POST /auth/otp/verify` | Valider le code et ouvrir une session |
| | `POST /auth/refresh` | Renouveler les jetons |
| | `GET /me`, `PATCH /me` | Consulter et modifier son profil, dont l'engin |
| Stations | `GET /stations` | Stations proches, filtres, recherche par nom ; `radius=0` ou `all` = toutes zones |
| | `GET /stations/{stationId}` | Fiche station |
| | `GET /stations/{stationId}/products` | Produits, prix et disponibilité |
| Disponibilité | `PUT /stations/{stationId}/products/{productId}` | Mise à jour par l'agent (ou l'administrateur de sa station) |
| Réservations | `POST /reservations` | Créer une réservation avec engin (repli sur l'engin du profil) |
| | `GET /reservations`, `GET /reservations/{reservationId}` | Lister, consulter (engin inclus) |
| | `POST /reservations/{reservationId}/cancel` | Annuler avant la date limite |
| | `GET /reservations/{reservationId}/qr` | QR code de retrait |
| | `POST /reservations/{reservationId}/validate` | Validation du retrait par l'agent |
| Paiements | `POST /payments` | Initier le paiement Mobile Money |
| | `GET /payments/{paymentId}` | Statut d'un paiement |
| | `POST /payments/webhook` | Notification du prestataire |
| Portefeuille | `GET /wallet`, `GET /wallet/transactions` | Solde et mouvements |
| | `POST /wallet/refund-requests` | Demander le remboursement du crédit |
| Favoris | `GET /favorites`, `POST /favorites`, `DELETE /favorites/{stationId}` | Stations favorites |
| Signalements | `POST /reports` | Signaler une information erronée |
| Notifications | `POST /devices` | Enregistrer un appareil |
| Administration | `GET /admin/stations`, `POST /admin/stations`, `PATCH /admin/stations/{stationId}` | Gestion des stations (création réservée au super administrateur ; l'administrateur de station ne voit et ne modifie que la sienne) |
| | `GET /admin/agents`, `POST /admin/agents` | Lister les agents avec leur station ; **créer un agent réservé à l'administrateur de station** (`403` pour les autres rôles) |
| | `GET /admin/users` | Lister les comptes et clients (recherche `q`, filtres `role`, `status`, `stationId`) avec leur engin ; l'administrateur de station ne voit que les clients ayant réservé chez lui |
| | `POST /admin/users` | Créer un client (avec engin facultatif) ou un administrateur de station (`stationId` obligatoire), super administrateur uniquement |
| | `GET /admin/users/{userId}` | Fiche détaillée : engin, portefeuille, réservations, total retiré, dernière activité, réservations récentes |
| | `PATCH /admin/users/{userId}` | Modifier l'identité ou l'engin, bloquer ou réactiver (`isActive`), réinitialiser le mot de passe, changer de station (les deux derniers points sont réservés au super administrateur) |
| | `GET /admin/reservations`, `GET /admin/transactions` | Supervision (réservations avec engin) |
| | `GET /admin/refund-requests`, `PATCH /admin/refund-requests/{refundRequestId}` | Remboursements manuels : toutes les demandes pour le super administrateur, demandes des clients de sa station pour l'administrateur de station |
| | `GET /admin/stats`, `GET /admin/audit` | Statistiques (commissions, chiffre d'affaires par station) et journal d'audit (réservé au super administrateur) |
| Public | `GET /public/stations` | Stations publiées pour partenaires |
| Système | `GET /health` | État du service |

Total : 38 chemins, 45 opérations, 46 schémas.

## 8. Parcours type

1. `POST /auth/register` avec nom, téléphone, mot de passe et, éventuellement,
   `vehicleType` et `vehicleLabel`.
2. `POST /reservations` avec `stationId`, `productId`, `quantityLiters`,
   `pickupAt` et, éventuellement, l'engin concerné. Le serveur fige le prix
   unitaire, calcule le montant total, vérifie la quantité disponible, copie
   l'engin (celui de la requête ou, à défaut, celui du profil), enregistre la
   commission et le revenu net de la station, puis crée la réservation au statut
   `PENDING_PAYMENT`.
3. `POST /payments` avec `reservationId`, `phoneNumber` et `provider`. Le montant
   n'est pas transmis par le client : le serveur impose celui de la réservation.
4. Le prestataire appelle `POST /payments/webhook`. Le paiement passe à
   `SUCCEEDED` et la réservation à `CONFIRMED`, ou à `FAILED` et la quantité est
   libérée.
5. `GET /reservations/{reservationId}/qr` fournit un jeton signé et à durée de vie
   courte.
6. L'agent appelle `POST /reservations/{reservationId}/validate` avec le jeton. Le
   serveur contrôle le montant, la quantité et la date limite, passe la réservation
   à `COMPLETED` et acquiert la commission Karbur pour le réseau ; le reste
   constitue le revenu net de la station.
7. Si la date limite est dépassée, la tâche planifiée passe la réservation à
   `EXPIRED`, libère la quantité, verse la pénalité à la station et crédite le
   reste au portefeuille du client.

## 9. Règles portées par l'API

| Règle | Application côté serveur |
|---|---|
| Montant bloqué | `POST /payments` ignore tout montant envoyé et reprend celui de la réservation |
| Prix figé | Le prix unitaire est copié dans la réservation à sa création |
| Quantité disponible | Décrémentation atomique dans une transaction SQL, refus en `422` si insuffisante |
| Expiration | Tâche planifiée toutes les trente secondes : `EXPIRED` si la réservation payée n'est pas retirée, `FAILED` si elle n'est pas payée, libération de la quantité dans les deux cas |
| Non-présentation | Pénalité de 10 % du montant, minimum 500 et maximum 3 000 FCFA, versée à la station ; le reste est crédité au portefeuille |
| Portefeuille | Solde jamais négatif, écritures comptables internes, aucun remboursement automatique ; les demandes sont traitées par l'administrateur de station (clients de sa station) ou le super administrateur, un refus restitue le montant |
| Commissions | Taux `commissionRate` de 0 à 50 % (5 % par défaut) fixé par le super administrateur ; commission et revenu net figés sur la réservation ; commission acquise au retrait validé ; pénalités d'expiration acquises à la station |
| Anti-abus | Deux réservations actives au maximum par client, suivi des non-présentations |
| Recherche et zone | `GET /stations` accepte un rayon (10 à 100 km) ou `radius=0`/`all` sans limite, et une recherche `q` sur nom, ville, quartier, marque ou adresse, toutes zones confondues |
| Inscription publique | `POST /auth/register` ne crée que des `CLIENT` ; tout autre rôle est refusé en `403 AGENT_SELF_REGISTRATION_DISABLED` |
| Création des agents | `POST /admin/agents` réservé aux `STATION_ADMIN` (station imposée) ; `403` pour les autres rôles ; `GET /admin/agents` expose `stationName` et l'engin |
| Engins | `vehicleType` dans la liste fermée (sinon `400`), `vehicleLabel` nettoyé ; repli sur l'engin du profil à la réservation ; copie sur la réservation |
| Cloisonnement des stations | Pour un compte `STATION_ADMIN`, toutes les requêtes `/admin/*` sont filtrées sur son `stationId` : listes, indicateurs, fiche utilisateur, création d'agent (station imposée) et modification de station. Toute tentative sur une autre station renvoie `403` |
| Comptes | Téléphone unique (`409 PHONE_ALREADY_USED`), mot de passe par défaut `Passer123` à la création par l'administrateur, auto-désactivation et désactivation du dernier super administrateur refusées (`400 INVALID_ACTION`) |
| Traçabilité | Chaque mise à jour de disponibilité, de prix ou de statut est horodatée et attribuée à son auteur |
| Idempotence | Clé unique sur les réservations et les paiements, webhook rejouable sans effet double |

## 10. Mise en œuvre et exploitation

- Stack : Node.js avec NestJS, Prisma et SQLite en développement (PostgreSQL visé
  en production), documentation Swagger servie sur `/docs`.
- Configuration par variables d'environnement : port, URL de la base, secret JWT,
  clés du prestataire de paiement, clé API publique.
- Démarrage local : `npm install`, `npm run setup` (base et jeu de données de
  démonstration), puis `npm run start:dev`. La commande `npm run seed` réinitialise
  le jeu de démonstration.
- Journalisation structurée et journal d'audit consultable par le super
  administrateur.
- Tests : `scripts/smoke.mjs` (parcours complet), `scripts/vehicules-test.mjs`
  (18 contrôles : engins, inscription client seule, création des agents),
  `scripts/test-expiry.mjs` (expiration, pénalité et crédit),
  `scripts/commissions-test.mjs` (34 contrôles sur les commissions et le
  cloisonnement des chiffres) et `scripts/refunds-test.mjs` (17 contrôles sur les
  remboursements par station).

## 11. Livrables

Code source de l'API dans `api/` (dépôt Git unique à la racine), contrat
`openapi.yaml`, collection Postman, Swagger UI, README d'installation, scripts de
vérification de bout en bout, jeu de données de démonstration.

## 12. Hors périmètre

Transfert automatique vers Mobile Money, envoi réel des SMS et notifications push,
multi-devises, webhooks sortants pour les partenaires, GraphQL, temps réel par
WebSocket (les notifications passent par le service de messages push), quotas de
requêtes avancés.
