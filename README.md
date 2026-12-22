# API Stations Carburant

API REST de la plateforme de gestion des disponibilites et reservations de produits
petroliers. Elle alimente l'application mobile client, l'application mobile agent de
station et le tableau de bord web administrateur.

Stack : **NestJS 11**, **Prisma 6**, **SQLite** en developpement (zero installation,
base locale `prisma/dev.db`), **PostgreSQL** vise en production. Paiement Mobile Money
**simule** en version 1 derriere une interface unique.

## Demarrage rapide

Prerequis : Node.js 20 ou plus.

```bash
npm install
npm run setup        # prisma generate + creation de la base + jeu de donnees de demo
npm run start:dev    # ou : npm run build && npm start
```

- API : http://localhost:3000/api/v1
- Documentation interactive (Swagger UI) : http://localhost:3000/docs

La configuration se fait dans `.env` (copier `.env.example` si besoin).

## Comptes de demonstration

Mot de passe commun : `Passer123`

| Role | Telephone | Usage |
|---|---|---|
| Super administrateur | `+22997000001` | Tableau de bord web, tout le reseau |
| Administrateur (Station Cotonou Centre) | `+22997000005` | Tableau de bord web, sa station uniquement |
| Administrateur (Station Porto-Novo) | `+22997000006` | Tableau de bord web, sa station uniquement |
| Agent (Station Cotonou Centre) | `+22997000002` | Disponibilite et validation des retraits |
| Agent (Station Porto-Novo) | `+22997000004` | Idem, autre station |
| Client | `+22997000003` | Application mobile |
| Cliente (Awa Soglo) | `+22997000007` | Application mobile |

Deux reservations deja payees sont fournies pour la demo du retrait :
`RES-DEMO-0001` (jeton QR `demo-qr-token-0001`, Station Cotonou Centre) et
`RES-DEMO-0002` (Station Porto-Novo), valables deux heures apres l'initialisation de
la base.

## Scripts

| Commande | Effet |
|---|---|
| `npm run setup` | Genere le client Prisma, cree la base et injecte les donnees de demo |
| `npm run start:dev` | Serveur en mode developpement (rechargement automatique) |
| `npm run build` / `npm start` | Compilation puis execution du serveur |
| `npm run seed` | Reinitialise completement les donnees de demonstration |
| `npm run prisma:generate` | Regenere le client Prisma apres modification du schema |

Le dossier `scripts/` contient deux verifications de bout en bout, API demarree :

```bash
node scripts/smoke.mjs        # parcours complet (reservation, paiement, retrait, wallet, admin)
node scripts/test-expiry.mjs  # expiration automatique, penalite et credit (environ 40 s)
```

## Regles appliquees par le serveur

- **Montant verrouille** : le montant du paiement n'est jamais lu depuis la requete, il
  est repris de la reservation. Un champ `amount` envoye par le client est ignore.
- **Prix fige** : le prix unitaire est copie dans la reservation a sa creation.
- **Quantite disponible** : decrementation atomique dans une transaction ; refus
  `422 INSUFFICIENT_QUANTITY` ou `422 PRODUCT_UNAVAILABLE` sinon.
- **Expiration** : tache planifiee toutes les 30 secondes. Une reservation payee non
  retiree a l'heure d'arrivee plus 30 minutes passe en `EXPIRED` ; une reservation non
  payee passe en `FAILED`. Dans les deux cas la quantite est liberee.
- **Non-presentation** : penalite de 10 % du montant, minimum 500 et maximum 3 000 FCFA,
  tracee sur la reservation pour la station ; le reste est credite au wallet du client
  (`CREDIT_NO_SHOW`).
- **Wallet** : jamais negatif. Les demandes de remboursement debitent le wallet et sont
  traitees manuellement par l'administrateur (aucun transfert automatique vers Mobile
  Money). Un rejet restitue le montant.
- **Anti-abus** : deux reservations actives au maximum par client.
- **Comptes et cloisonnement** : roles `CLIENT`, `AGENT`, `STATION_ADMIN` et `ADMIN`.
  Un administrateur de station ne lit et ne modifie que les donnees de sa station
  (stations, agents, clients, reservations, transactions, statistiques) ; les
  remboursements, le journal d'audit et la creation de station sont reserves au super
  administrateur. Toute action hors perimetre renvoie `403`.
- **Gestion des utilisateurs** : `GET /admin/users` (recherche, filtres `role`,
  `status`, `stationId`), `GET /admin/users/{userId}` (fiche avec portefeuille,
  reservations et total retire), `POST /admin/users` (client ou administrateur de
  station, telephone unique, mot de passe par defaut `Passer123`),
  `PATCH /admin/users/{userId}` (identite, `isActive`, mot de passe, station). Un
  compte desactive est refuse des la requete suivante (`403 ACCOUNT_DISABLED`), y
  compris avec un jeton encore valide, et ne peut plus se connecter, demander un OTP
  ni renouveler ses jetons. L'auto-desactivation et celle du dernier super
  administrateur sont refusees.
- **Inscription agent** : `POST /auth/register` accepte `role` (`CLIENT` par defaut ou
  `AGENT`) ; en `AGENT`, `stationId` est obligatoire et doit designer une station
  active (`400 STATION_REQUIRED` ou `STATION_NOT_FOUND`). `GET /auth/stations` liste
  les stations actives pour le formulaire d'inscription. `GET /admin/agents` retourne
  les agents avec leur `stationName`.
- **Recherche et zone** : `GET /stations` accepte `radius` en km (0 ou `all` = sans
  limite de distance, tri par distance conserve) et `q` (nom, ville, quartier, marque,
  adresse), toutes zones confondues.
- **Idempotence** : en-tete `Idempotency-Key` sur la creation de reservation et de
  paiement ; un rejeu renvoie la meme ressource.
- **Trajectoire** : `PENDING_PAYMENT` -> `CONFIRMED` -> `COMPLETED`, avec les branches
  `CANCELLED`, `EXPIRED`, `FAILED`.

## Structure

```
api/
  src/
    auth/           comptes, OTP, jetons JWT, profil
    stations/       recherche, fiche, produits, disponibilite, endpoint public
    reservations/   creation, annulation, retrait, tache d'expiration
    payments/       paiement Mobile Money simule, webhook signe
    wallet/         solde, mouvements, demandes de remboursement
    engagement/     favoris, signalements, appareils de notification
    admin/          gestion des stations, agents, utilisateurs, supervision, statistiques, audit
    common/         gardes JWT et roles, filtre d'erreurs, pagination, mappeurs
    prisma/         service Prisma et journal d'audit
  prisma/
    schema.prisma   modele de donnees
    seed.ts         jeu de donnees de demonstration
  scripts/          tests de bout en bout (smoke, expiration)
  openapi.yaml      contrat OpenAPI 3.0.3 servi sur /docs
  postman_collection.json
  generate_postman.py
```

## Contrat OpenAPI et Postman

| Fichier | Role |
|---|---|
| `openapi.yaml` | Contrat OpenAPI 3.0.3 : 39 chemins, 46 operations, 46 schemas |
| `postman_collection.json` | Collection Postman v2.1 generee depuis le contrat |
| `generate_postman.py` | Regenere la collection apres modification du contrat |

Importer la collection dans Postman, verifier `baseUrl`
(`http://localhost:3000/api/v1`), puis lancer `Authentification > Se connecter` : le
jeton et les identifiants `stationId`, `productId`, `reservationId`, `paymentId` sont
memorises automatiquement au fil des requetes.

Pour regenerer la collection :

```bash
python generate_postman.py openapi.yaml postman_collection.json
```

## Passage a PostgreSQL

1. Dans `prisma/schema.prisma`, remplacer `provider = "sqlite"` par `provider = "postgresql"`.
2. Mettre `DATABASE_URL="postgresql://utilisateur:motdepasse@localhost:5432/stations"` dans `.env`.
3. Lancer `npx prisma db push` puis `npm run seed`.
