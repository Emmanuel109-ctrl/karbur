# Spécification API — API Stations Carburant

**Version 1.2.0** — 21 décembre 2026 — document de travail du groupe

Fichiers de référence : `api/openapi.yaml` (contrat OpenAPI 3.0.3) et `api/postman_collection.json` (collection de test générée depuis le contrat).

## 1. Objet

L'API est le socle unique de la plateforme. Elle contient les règles métier et alimente les trois interfaces : application mobile client, application mobile agent de station et tableau de bord web administrateur. Elle se démontre seule, sans l'application, avec Swagger UI ou Postman.

## 2. Principes

- API REST, échanges en JSON UTF-8, préfixe `/api/v1`.
- Approche API-first : le contrat OpenAPI est figé avant le développement.
- Aucune règle métier dans les clients : montants, quantités, expiration et pénalités sont calculés par le serveur.
- Sans état : chaque requête porte un jeton JWT.
- Montants en entiers, exprimés en francs CFA ; dates au format ISO 8601 en UTC.

## 3. Rôles et sécurité

| Accès | Portée |
|---|---|
| Public | Inscription (client ou agent avec station obligatoire), connexion, OTP, liste des stations à l'inscription, renouvellement du jeton, santé du service, webhook signé |
| Client | Stations, réservations, paiements, wallet, favoris, signalements, appareils |
| Agent de station | Tout le rôle client, plus la mise à jour de la disponibilité et la validation des retraits, limités à sa station |
| Administrateur de station (`STATION_ADMIN`) | Endpoints `/admin/*` limités à sa station : stations (lecture et modification de la sienne, produits), agents, réservations, transactions, statistiques, utilisateurs (clients de sa station uniquement : lecture, blocage et réactivation). Refus `403` sur les remboursements, le journal d'audit, la création de station et toute ressource d'une autre station |
| Super administrateur (`ADMIN`) | Ensemble des endpoints `/admin/*` sur tout le réseau : stations, agents, utilisateurs et clients (création, blocage/réactivation, réinitialisation de mot de passe, changement de station), réservations, transactions, remboursements, statistiques, audit |
| Partenaire | `/public/stations` en lecture seule, avec une clé d'API dans l'en-tête `X-API-Key` |

Le jeton d'accès est un JWT signé, valable une heure ; le jeton de renouvellement vaut trente jours. Le code OTP comporte six chiffres, valable cinq minutes, avec cinq tentatives au maximum. Les mots de passe sont hachés. Le webhook de paiement est authentifié par une signature dans l'en-tête `X-Signature`. À chaque requête protégée, le serveur relit le compte en base : un compte désactivé (`isActive=false`) est refusé immédiatement (`403 ACCOUNT_DISABLED`), y compris avec un jeton encore valide, et ne peut plus se connecter, demander un OTP ni renouveler ses jetons.

## 4. Conventions

| Code HTTP | Signification |
|---|---|
| 200, 201, 202, 204 | Succès, création, acceptation, suppression |
| 400 | Requête invalide |
| 401, 403 | Authentification requise, droits insuffisants |
| 404 | Ressource introuvable |
| 409 | Conflit avec l'état de la ressource |
| 422 | Données valides mais règle métier non respectée |
| 429 | Trop de requêtes |

Format d'erreur unique :

```json
{
  "code": "RESERVATION_EXPIRED",
  "message": "La réservation a expiré.",
  "details": []
}
```

- Pagination : paramètres `page` et `limit` (20 par défaut, 100 au maximum), réponse `{ "data": [...], "meta": { "page", "limit", "total", "totalPages" } }`.
- Idempotence : en-tête `Idempotency-Key` obligatoire sur la création d'une réservation et d'un paiement. Une même clé rejouée renvoie la même réponse, sans double débit.
- Mise à jour partielle : `PATCH` accepte uniquement les champs à modifier.

## 5. Endpoints

| Domaine | Méthode et chemin | Usage |
|---|---|---|
| Authentification | `POST /auth/register` | Créer un compte client ou agent (`role`, `stationId` obligatoire pour `AGENT`) |
| | `GET /auth/stations` | Stations actives proposées à l'inscription d'un agent |
| | `POST /auth/login` | Connexion par téléphone et mot de passe |
| | `POST /auth/otp/request` | Demander un code OTP |
| | `POST /auth/otp/verify` | Valider le code et ouvrir une session |
| | `POST /auth/refresh` | Renouveler les jetons |
| | `GET /me`, `PATCH /me` | Consulter et modifier son profil |
| Stations | `GET /stations` | Stations proches, filtres, recherche par nom ; `radius=0` ou `all` = toutes zones |
| | `GET /stations/{stationId}` | Fiche station |
| | `GET /stations/{stationId}/products` | Produits, prix et disponibilité |
| Disponibilité | `PUT /stations/{stationId}/products/{productId}` | Mise à jour par l'agent |
| Réservations | `POST /reservations` | Créer une réservation |
| | `GET /reservations`, `GET /reservations/{reservationId}` | Lister, consulter |
| | `POST /reservations/{reservationId}/cancel` | Annuler avant la date limite |
| | `GET /reservations/{reservationId}/qr` | QR code de retrait |
| | `POST /reservations/{reservationId}/validate` | Validation du retrait par l'agent |
| Paiements | `POST /payments` | Initier le paiement Mobile Money |
| | `GET /payments/{paymentId}` | Statut d'un paiement |
| | `POST /payments/webhook` | Notification du prestataire |
| Wallet | `GET /wallet`, `GET /wallet/transactions` | Solde et mouvements |
| | `POST /wallet/refund-requests` | Demander le remboursement du crédit |
| Favoris | `GET /favorites`, `POST /favorites`, `DELETE /favorites/{stationId}` | Stations favorites |
| Signalements | `POST /reports` | Signaler une information erronée |
| Notifications | `POST /devices` | Enregistrer un appareil |
| Administration | `GET /admin/stations`, `POST /admin/stations`, `PATCH /admin/stations/{stationId}` | Gestion des stations (création réservée au super administrateur ; l'administrateur de station ne voit et ne modifie que la sienne) |
| | `POST /admin/agents`, `GET /admin/agents` | Créer un agent, lister les agents avec leur station |
| | `GET /admin/users` | Lister les comptes et clients (recherche `q`, filtres `role`, `status`, `stationId`) ; l'administrateur de station ne voit que les clients ayant réservé chez lui |
| | `POST /admin/users` | Créer un client ou un administrateur de station (`role`, `stationId` obligatoire pour `STATION_ADMIN`), super administrateur uniquement |
| | `GET /admin/users/{userId}` | Fiche détaillée : portefeuille, réservations, total retiré, dernière activité, réservations récentes |
| | `PATCH /admin/users/{userId}` | Modifier, bloquer ou réactiver un compte (`isActive`), réinitialiser le mot de passe, changer de station (les deux derniers points sont réservés au super administrateur) |
| | `GET /admin/reservations`, `GET /admin/transactions` | Supervision |
| | `GET /admin/refund-requests`, `PATCH /admin/refund-requests/{refundRequestId}` | Remboursements manuels (super administrateur) |
| | `GET /admin/stats`, `GET /admin/audit` | Statistiques et journal d'audit (audit réservé au super administrateur) |
| Public | `GET /public/stations` | Stations publiées pour partenaires |
| Système | `GET /health` | État du service |

Total : 39 chemins, 46 opérations, 46 schémas.

## 6. Parcours type

1. `POST /reservations` avec `stationId`, `productId`, `quantityLiters` et `pickupAt`. Le serveur fige le prix unitaire, calcule le montant total, vérifie la quantité disponible et crée la réservation au statut `PENDING_PAYMENT`.
2. `POST /payments` avec `reservationId`, `phoneNumber` et `provider`. Le montant n'est pas transmis par le client : le serveur impose celui de la réservation.
3. Le prestataire appelle `POST /payments/webhook`. Le paiement passe à `SUCCEEDED` et la réservation à `CONFIRMED`, ou à `FAILED` et la quantité est libérée.
4. `GET /reservations/{reservationId}/qr` fournit un jeton signé et à durée de vie courte.
5. L'agent appelle `POST /reservations/{reservationId}/validate` avec le jeton. Le serveur contrôle le montant, la quantité et la date limite, puis passe la réservation à `COMPLETED`.
6. Si la date limite est dépassée, la tâche planifiée passe la réservation à `EXPIRED`, libère la quantité, verse la pénalité à la station et crédite le reste au wallet du client.

## 7. Règles portées par l'API

| Règle | Application côté serveur |
|---|---|
| Montant bloqué | `POST /payments` ignore tout montant envoyé et reprend celui de la réservation |
| Prix figé | Le prix unitaire est copié dans la réservation à sa création |
| Quantité disponible | Décrémentation atomique dans une transaction SQL, refus en `422` si insuffisante |
| Expiration | Tâche planifiée toutes les trente secondes : `EXPIRED` si la réservation payée n'est pas retirée, `FAILED` si elle n'est pas payée, libération de la quantité dans les deux cas |
| Non-présentation | Pénalité de 10 % du montant, minimum 500 et maximum 3 000 FCFA, versée à la station ; le reste est crédité au wallet |
| Wallet | Solde jamais négatif, écritures comptables internes, aucun appel de remboursement automatique |
| Anti-abus | Deux réservations actives au maximum par client, suivi des non-présentations |
| Recherche et zone | `GET /stations` accepte un rayon (10 à 100 km) ou `radius=0`/`all` sans limite, et recherche `q` sur nom, ville, quartier, marque ou adresse, toutes zones confondues |
| Compte agent | `POST /auth/register` avec `role=AGENT` exige un `stationId` d'une station active (`400 STATION_REQUIRED` ou `STATION_NOT_FOUND`) ; `GET /admin/agents` expose `stationName` |
| Cloisonnement des stations | Pour un compte `STATION_ADMIN`, toutes les requêtes `/admin/*` sont filtrées sur son `stationId` : listes, indicateurs, fiche utilisateur, création d'agent (station imposée) et modification de station. Toute tentative sur une autre station renvoie `403` |
| Comptes | Téléphone unique (`409 PHONE_ALREADY_USED`), mot de passe par défaut `Passer123` à la création par l'administrateur, auto-désactivation et désactivation du dernier super administrateur refusées (`400 INVALID_ACTION`) |
| Traçabilité | Chaque mise à jour de disponibilité, de prix ou de statut est horodatée et attribuée à son auteur |
| Idempotence | Clé unique sur les réservations et les paiements, webhook rejouable sans effet double |

## 8. Mise en œuvre et exploitation

- Stack : Node.js avec NestJS, Prisma et SQLite en développement (PostgreSQL visé en production), documentation Swagger servie sur `/docs`.
- Configuration par variables d'environnement : port, URL de la base, secret JWT, clés du prestataire de paiement, clé API publique.
- Démarrage local : `npm install`, `npm run setup` (base et jeu de données de démonstration), puis `npm run start:dev`.
- Journalisation structurée et journal d'audit consultable par l'administrateur.
- Tests : scripts de bout en bout sur le parcours réservation, paiement, retrait, expiration et pénalité (`scripts/smoke.mjs`, `scripts/test-expiry.mjs`), et contrôles automatisés du cloisonnement entre rôles et stations.

## 9. Livrables

Code source de l'API dans `api/`, contrat `openapi.yaml`, collection Postman, Swagger UI, README d'installation, scripts de vérification de bout en bout, jeu de données de démonstration, URL de démonstration.

## 10. Hors périmètre de la version 1

Transfert automatique vers Mobile Money, multi-devises, webhooks sortants pour les partenaires, GraphQL, temps réel par WebSocket (les notifications passent par le service de messages push), quotas de requêtes avancés.
