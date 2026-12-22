# Guide d'utilisation

Ce guide décrit les trois interfaces de la plateforme : application mobile client,
application mobile agent de station et tableau de bord administrateur. Les comptes de
démonstration et le mot de passe commun (`Passer123`) sont rappelés dans le
`README.md` à la racine du dépôt.

## 1. Application mobile — Client

### Page d'accueil

Au lancement, l'application affiche une page de présentation : des photos de stations
défilent automatiquement en arrière-plan, avec une légende et le crédit photo. Deux
boutons sont proposés : **Se connecter** et **Créer un compte**. Après la connexion,
le bouton retour de l'écran de connexion (ou de l'inscription) ramène à cette page ;
la déconnexion depuis le profil y conduit également.

### Se connecter ou créer un compte

L'écran de connexion propose la connexion par numéro de téléphone et mot de passe, ou
par code reçu par SMS (code OTP). Le bouton « Créer un compte » ouvre un formulaire
d'inscription (nom, téléphone, mot de passe) avec le choix du type de compte :
**Client** ou **Agent de station**. Pour un compte agent, la station de rattachement
est obligatoire : elle est choisie dans une liste déroulante et reste liée au compte.
Pour une démonstration, un appui sur un compte affiché en bas de l'écran pré-remplit
le numéro.

### Carte et stations

L'onglet **Carte** affiche les stations autour de la position du client, avec la liste
triée par distance et le cercle de la zone visible sur la carte. La pastille de zone
indique le rayon actif (« Zone : 60 km autour de vous » par défaut). Un appui dessus
ouvre le choix du rayon : 10, 30, 60 ou 100 km autour de la position, ou « Toutes les
stations » sans limite. Si la géolocalisation est refusée, toutes les stations sont
affichées avec leur distance. Si la zone choisie ne contient aucune station,
l'application affiche automatiquement toutes les stations avec leur distance et
recadre la carte.

La barre de recherche interroge le serveur par nom de station (ou ville, quartier,
marque, adresse), toutes zones confondues, et recentre la carte sur les résultats :
un client pressé peut ainsi trouver une station éloignée, puis réserver, payer et se
présenter sur place. Le bouton de filtres restreint par produit, prix maximal et
horaires ; les états vides distinguent une recherche sans résultat d'un filtre trop
restrictif.

### Fiche station

Un appui sur une station ou un marqueur ouvre sa fiche : adresse, horaires, services,
et pour chaque produit le prix au litre, la disponibilité et l'heure de mise à jour.
La fiche donne accès à l'itinéraire (Google Maps ou Waze), à l'appel de la station, à
la mise en favori et au signalement d'une information erronée.

### Réserver et payer

1. Sur la fiche, choisir « Réserver » pour un produit disponible.
2. Indiquer la quantité et le créneau de retrait, puis vérifier le récapitulatif : le
   prix unitaire est figé au moment de la réservation.
3. Appuyer sur « Réserver et payer », choisir l'opérateur Mobile Money et confirmer.
   En version 1, le paiement est simulé : il est validé immédiatement, sans débit réel.
4. La réservation confirmée s'affiche avec son QR code de retrait. Elle reste
   disponible jusqu'à l'heure de retrait choisie, prolongée de 30 minutes.

Un client peut détenir au plus deux réservations actives.

### Retrait, annulation, expiration

Présenter le QR code à l'agent de la station, qui valide le retrait. Une réservation
confirmée peut être annulée avant son échéance : le montant est intégralement crédité
sur le portefeuille. Une réservation non retirée dans le délai de grâce expire : une
pénalité de non-présentation de 10 % du montant (minimum 500, maximum 3 000 FCFA) est
acquise à la station, le reste est crédité sur le portefeuille.

### Portefeuille, alertes, profil

- **Portefeuille** : solde disponible, mouvements (crédits, demandes de remboursement),
  demande de remboursement vers un numéro Mobile Money (montant minimum 500 FCFA,
  débité dès la demande). L'administrateur effectue le transfert puis traite la
  demande ; en cas de refus, le montant est restitué.
- **Alertes** : activité récente des réservations et du portefeuille.
- **Profil** : informations du compte (nom, e-mail, véhicule facultatif), favoris,
  déconnexion.

## 2. Application mobile — Agent de station

Le compte agent est rattaché à une station.

### Ma station

L'onglet **Station** présente l'activité (à retirer, à payer, retirées, expirées,
montant des retraits validés) et les produits de la station. Pour chaque produit :

- l'interrupteur « Disponible à la réservation » déclare le produit disponible ou non ;
- le bouton « Modifier » permet d'ajuster le prix au litre et le stock réservable.

Chaque modification est horodatée. Les réservations déjà payées conservent le prix
figé à leur création.

### Réservations et retrait

L'onglet **Réservations** liste les réservations de la station, filtrables par état
(toutes, à retirer, à payer, terminées). La fiche d'une réservation confirmée propose :

- **Scanner le QR et valider le retrait** : ouvre l'onglet Scanner, lit le QR code du
  client et confirme le retrait ;
- **Refuser la réservation** : annule la réservation, libère la quantité et crédite le
  client sur son portefeuille.

L'onglet **Scanner** accepte aussi la saisie manuelle du code de retrait lorsque la
caméra n'est pas disponible. Seule une réservation confirmée, non expirée, peut être
validée.

## 3. Tableau de bord administrateur

Connexion avec un compte administrateur sur le tableau de bord web. Deux profils
existent : le **super administrateur** (tout le réseau) et l'**administrateur de
station** (sa station uniquement). Le rôle et la station éventuelle sont rappelés en
bas de la barre latérale.

### Super administrateur

- **Tableau de bord** : cartes d'indicateurs (retraits validés, réservations,
  clients, non-présentations, pénalités perçues, stations actives), dernières
  réservations et demandes de remboursement en attente. Le panneau **Période
  analysée**, placé en bas de la page, permet de choisir une date de début et une
  date de fin puis d'appliquer : seuls les chiffres du tableau de bord sont filtrés.
  Le texte affiché sous les dates rappelle ce fonctionnement ; sans date choisie, les
  indicateurs couvrent toute l'activité depuis la création de la plateforme.
- **Stations** : recherche, création, modification et activation d'une station ;
  gestion des produits de la station (prix, disponibilité, stock réservable).
- **Utilisateurs** : recherche par nom, téléphone ou e-mail, filtres par rôle et par
  statut, export CSV. Le bouton « Nouvel utilisateur » crée un client ou un
  administrateur de station (station obligatoire, mot de passe par défaut
  `Passer123`). Pour chaque compte : fiche détaillée (portefeuille, réservations,
  total retiré, dernière activité, réservations récentes), blocage ou réactivation,
  réinitialisation du mot de passe et changement de station pour un agent ou un
  administrateur de station.
- **Agents** : liste des agents avec leur téléphone, leur état et la station à
  laquelle ils sont rattachés ; création d'un compte agent lié à une station. Les
  identifiants sont affichés une seule fois, à transmettre à l'agent. Tout compte
  agent créé depuis le mobile apparaît également dans cette liste.
- **Réservations** : filtres par statut et par station, fiche détaillée, export CSV.
- **Transactions** : paiements Mobile Money sur une période, export CSV.
- **Remboursements** : liste des demandes. Après avoir effectué le transfert Mobile
  Money vers le numéro indiqué, marquer la demande comme traitée. En cas de refus,
  la refuser : le montant est automatiquement restitué au portefeuille du client.
- **Journal d'audit** : historique des actions sensibles (création de station,
  d'agent, de compte, blocage, traitement d'un remboursement, réservations,
  paiements), export CSV.

### Administrateur de station

La navigation est réduite à sa station : **Tableau de bord** (cartes de la station,
réservations récentes, période analysée), **Ma station** (fiche de la station et
produits : prix, disponibilité, stock réservable), **Clients** (clients ayant réservé
dans la station : recherche, fiche, réservations récentes, blocage et réactivation),
**Agents** (agents de la station, création d'un agent rattaché à sa station),
**Réservations** et **Transactions** (limitées à la station). Les remboursements, le
journal d'audit et la création de station ne sont pas accessibles à ce profil.

L'interface du tableau de bord est claire et compacte : textes et boutons plus petits,
barre latérale et écran de connexion sur fond clair, accents anthracite doux au lieu
du noir pur. La même sobriété noir et blanc est appliquée à l'application mobile.
