# API Karbur

API REST de **Karbur**, la plateforme de gestion des disponibilités et des
réservations de produits pétroliers. Elle alimente l'application mobile client,
l'application mobile agent de station et le tableau de bord web administrateur.

Stack : **NestJS 11**, **Prisma 6**, **SQLite** en développement (base locale
`prisma/dev.db`), **PostgreSQL** visé en production. Paiement Mobile Money
**simulé** derrière une interface unique.

L'API vit dans le dépôt Git unique du projet, dans le dossier `api/`.

## Démarrage rapide

Prérequis : Node.js 20 ou plus.

```bash
npm install
npm run setup        # prisma generate + création de la base + jeu de données de démo
npm run start:dev    # ou : npm run build && npm start
```

- API : http://localhost:3000/api/v1
- Documentation interactive (Swagger UI) : http://localhost:3000/docs
- Santé : http://localhost:3000/api/v1/health

La configuration se fait dans `.env` (copier `.env.example` si besoin).

## Comptes de démonstration

Mot de passe commun : `Passer123`.

| Rôle | Téléphone | Engin / station | Usage |
|---|---|---|---|
| Super administrateur | `+22997000001` | Réseau | Tableau de bord web, tout le réseau |
| Administrateur de station | `+22997000005` | Station Cotonou Centre | Tableau de bord web, sa station et ses agents |
| Administrateur de station | `+22997000006` | Station Porto-Novo | Tableau de bord web, sa station, ses agents et les remboursements de ses clients |
| Agent | `+22997000002` | Station Cotonou Centre | Disponibilité et validation des retraits |
| Agent | `+22997000004` | Station Porto-Novo | Idem, autre station |
| Client | `+22997000003` | Voiture - Toyota Corolla | Application mobile |
| Cliente — Awa Soglo | `+22997000007` | Moto - Zémidjan | Application mobile |

Deux réservations déjà payées sont fournies pour la démo du retrait :
`RES-DEMO-0001` (Client Demo, Station Cotonou Centre, Essence 10 L, 7 300 FCFA,
engin Voiture - Toyota Corolla, jeton QR `demo-qr-token-0001`) et
`RES-DEMO-0002` (Awa Soglo, Station Porto-Novo, Gasoil 15 L, 10 650 FCFA, engin
Moto - Zémidjan, déjà retirée), valables deux heures après l'initialisation de la
base.

## Scripts

| Commande | Effet |
|---|---|
| `npm run setup` | Génère le client Prisma, crée la base et injecte les données de démo |
| `npm run start:dev` | Serveur en mode développement (rechargement automatique) |
| `npm run build` / `npm start` | Compilation puis exécution du serveur |
| `npm run seed` | Réinitialise complètement les données de démonstration |
| `npm run prisma:generate` | Régénère le client Prisma après modification du schéma |

Le dossier `scripts/` contient les vérifications de bout en bout, API démarrée :

```bash
node scripts/smoke.mjs          # parcours complet (réservation, paiement, retrait, wallet, admin)
node scripts/vehicules-test.mjs # 18 contrôles : engins, inscription client seule, création des agents
node scripts/test-expiry.mjs    # expiration automatique, pénalité et crédit (environ 40 s)
node scripts/commissions-test.mjs # 34 contrôles : commissions, taux, cloisonnement des chiffres
node scripts/refunds-test.mjs   # 17 contrôles : remboursements par station
```

`vehicules-test.mjs` crée des comptes et des réservations de test : relancer
`npm run seed` après son exécution pour retrouver le jeu de démonstration.

## Règles appliquées par le serveur

- **Montant verrouillé** : le montant du paiement n'est jamais lu depuis la
  requête, il est repris de la réservation. Un champ `amount` envoyé par le client
  est ignoré.
- **Prix figé** : le prix unitaire est copié dans la réservation à sa création.
- **Quantité disponible** : décrémentation atomique dans une transaction ; refus
  `422 INSUFFICIENT_QUANTITY` ou `422 PRODUCT_UNAVAILABLE` sinon.
- **Expiration** : tâche planifiée toutes les 30 secondes. Une réservation payée
  non retirée à l'heure d'arrivée plus 30 minutes passe en `EXPIRED` ; une
  réservation non payée passe en `FAILED`. Dans les deux cas la quantité est
  libérée.
- **Non-présentation** : pénalité de 10 % du montant, minimum 500 et maximum
  3 000 FCFA, tracée sur la réservation pour la station ; le reste est crédité au
  portefeuille du client (`CREDIT_NO_SHOW`).
- **Portefeuille** : jamais négatif. Les demandes de remboursement débitent le
  portefeuille et sont traitées manuellement par l'administrateur de station
  (clients ayant réservé dans sa station) ou par le super administrateur (tout le
  réseau) ; aucun transfert automatique vers Mobile Money. Un rejet restitue le
  montant.
- **Commissions Karbur** : `commissionRate` par station (0 à 50 %, 5 % par défaut),
  modifiable uniquement par le super administrateur (`403` pour un
  administrateur de station). La commission et le revenu net sont enregistrés sur
  la réservation à sa création ; la commission n'est acquise qu'au retrait validé,
  les pénalités d'expiration restent acquises à la station.
- **Anti-abus** : deux réservations actives au maximum par client.
- **Rôles et cloisonnement** : rôles `CLIENT`, `AGENT`, `STATION_ADMIN` et
  `ADMIN`. Un administrateur de station ne lit et ne modifie que les données de sa
  station (stations, agents, clients, réservations, transactions, remboursements
  de ses clients, statistiques) ; le journal d'audit, la création de station et le
  taux de commission sont réservés au super administrateur. Toute action hors
  périmètre renvoie `403`.
- **Inscription publique** : `POST /auth/register` ne crée que des comptes
  `CLIENT` (avec engin facultatif). Le champ `role` est facultatif et vaut
  `CLIENT` par défaut ; toute autre valeur est refusée avec
  `403 AGENT_SELF_REGISTRATION_DISABLED`. L'ancienne route `GET /auth/stations` a
  été retirée (`404`).
- **Création des agents** : `POST /admin/agents` est réservé aux `STATION_ADMIN`
  (la station de l'agent est celle de l'administrateur) ; tout autre rôle, y
  compris `ADMIN`, reçoit `403`. `GET /admin/agents` expose la station et l'engin.
- **Gestion des utilisateurs** : `GET /admin/users` (recherche, filtres `role`,
  `status`, `stationId`), `GET /admin/users/{userId}` (fiche avec engin,
  portefeuille, réservations et total retiré), `POST /admin/users` (client avec
  engin facultatif ou administrateur de station avec station obligatoire,
  téléphone unique, mot de passe par défaut `Passer123`),
  `PATCH /admin/users/{userId}` (identité, engin, `isActive`, mot de passe,
  station). Un compte désactivé est refusé dès la requête suivante
  (`403 ACCOUNT_DISABLED`), y compris avec un jeton encore valide. L'auto-
  désactivation et celle du dernier super administrateur sont refusées.
- **Engins** : champs `vehicleType` et `vehicleLabel` sur le compte et copie sur
  la réservation. Types acceptés : `MOTO`, `TRICYCLE`, `VOITURE`, `PICKUP`,
  `CAMION`, `JERRICAN`, `AUTRE` ; tout autre type est refusé (`400`). À la
  réservation, le type est facultatif côté API : s'il est omis, le serveur
  reprend l'engin du profil.
- **Recherche et zone** : `GET /stations` accepte `radius` en km (0 ou `all` =
  sans limite de distance, tri par distance conservé) et `q` (nom, ville,
  quartier, marque, adresse), toutes zones confondues.
- **Idempotence** : en-tête `Idempotency-Key` sur la création de réservation et
  de paiement ; un rejeu renvoie la même ressource.
- **Trajectoire** : `PENDING_PAYMENT` → `CONFIRMED` → `COMPLETED`, avec les
  branches `CANCELLED`, `EXPIRED`, `FAILED`.

## Structure

```text
api/
  src/
    auth/           comptes, OTP, jetons JWT, profil et engin
    stations/       recherche, fiche, produits, disponibilité, endpoint public
    reservations/   création avec engin, annulation, retrait, tâche d'expiration
    payments/       paiement Mobile Money simulé, webhook signé
    wallet/         solde, mouvements, demandes de remboursement
    engagement/     favoris, signalements, appareils de notification
    admin/          stations, agents, utilisateurs, supervision, statistiques, audit
    common/         gardes JWT et rôles, filtre d'erreurs, pagination, mappeurs, véhicules
    prisma/         service Prisma et journal d'audit
  prisma/
    schema.prisma   modèle de données (dont vehicleType et vehicleLabel)
    seed.ts         jeu de données de démonstration
  scripts/          smoke.mjs, vehicules-test.mjs, test-expiry.mjs, commissions-test.mjs, refunds-test.mjs
  openapi.yaml      contrat OpenAPI 3.0.3 servi sur /docs
  postman_collection.json
  generate_postman.py
```

## Contrat OpenAPI et Postman

| Fichier | Rôle |
|---|---|
| `openapi.yaml` | Contrat OpenAPI 3.0.3 : 38 chemins, 45 opérations, 46 schémas |
| `postman_collection.json` | Collection Postman v2.1 générée depuis le contrat : 12 dossiers, 45 requêtes |
| `generate_postman.py` | Régénère la collection après modification du contrat |

Importer la collection dans Postman, vérifier `baseUrl`
(`http://localhost:3000/api/v1`), puis lancer `Authentification > Se connecter` :
le jeton et les identifiants `stationId`, `productId`, `reservationId`,
`paymentId` sont mémorisés automatiquement au fil des requêtes.

Pour régénérer la collection :

```bash
python generate_postman.py openapi.yaml postman_collection.json
```

## Passage à PostgreSQL

1. Dans `prisma/schema.prisma`, remplacer `provider = "sqlite"` par
   `provider = "postgresql"`.
2. Mettre `DATABASE_URL="postgresql://utilisateur:motdepasse@localhost:5432/karbur"`
   dans `.env`.
3. Lancer `npx prisma db push` puis `npm run seed`.
