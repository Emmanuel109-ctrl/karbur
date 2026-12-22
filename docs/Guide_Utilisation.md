# Guide d'utilisation — Karbur

Ce guide décrit les trois interfaces de la plateforme : application mobile
(espaces client et agent) et tableau de bord administrateur. Les comptes de
démonstration et le mot de passe commun (`Passer123`) sont rappelés dans le
`README.md` à la racine du dépôt.

## 1. Page d'accueil publique

Au lancement de l'application mobile comme à l'ouverture du tableau de bord web,
la page d'accueil publique **Karbur** s'affiche avant toute connexion. Elle porte
le logo et l'accroche « Le plein, sans attente. » et présente le service en trois
points : stations proches et disponibilités à jour, prix affichés à l'avance et
paiement Mobile Money, retrait rapide avec un QR code.

- **Mobile** : trois photographies de stations-service du Bénin défilent
  automatiquement en arrière-plan, avec une légende et des indicateurs cliquables.
  Aucun crédit photo n'est affiché. Les boutons **Se connecter** et **Créer un
  compte** ouvrent les écrans correspondants ; le retour y ramène également,
  comme la déconnexion.
- **Web** : la page présente le héros photographique, le parcours client en trois
  étapes, le service, la section « Chaque engin a sa place sur Karbur » et les
  espaces client, agent et administrateur. Le bouton **Se connecter** ouvre
  l'écran de connexion Karbur, qui comporte un bouton de retour à l'accueil.

## 2. Application mobile — Client

### Se connecter ou créer un compte

L'écran de connexion accepte le numéro de téléphone et le mot de passe, ou un
code reçu par SMS (code OTP). Pour une démonstration, un appui sur un compte
affiché en bas de l'écran pré-remplit le numéro ; le bouton **Se connecter**
ouvre ensuite la session.

Le bouton **Créer un compte** ouvre le formulaire « Rejoignez Karbur ». Il crée
uniquement un **compte client** : nom complet, téléphone, mot de passe, puis un
bloc facultatif **« Votre engin principal »**. Aucun choix de rôle ni de station
n'est proposé ; les comptes agents et administrateurs sont créés par
l'administration de leur station. Un compte administrateur qui se connecte sur
mobile reçoit un message l'invitant à utiliser le tableau de bord web.

### Renseigner ou modifier son engin

Le bloc « Votre engin principal » permet de choisir un type parmi **Moto**,
**Tricycle**, **Voiture**, **Pick-up**, **Camion**, **Jerricans** et **Autre
engin**, et de saisir une description libre (marque, modèle, plaque). Cet engin
est facultatif à l'inscription.

Dans l'onglet **Profil**, l'engin est affiché sous la forme « Voiture - Toyota
Corolla » ou « Moto - Zémidjan ». Le bouton **Modifier mes informations** ouvre
le formulaire « Votre engin » : on peut changer le type, la description ou
retirer l'engin. Le bouton **Se déconnecter** demande une confirmation puis
ramène à la page d'accueil publique.

### Carte, zone et recherche

L'onglet **Carte** affiche les stations autour de la position du client, la liste
triée par distance et le cercle de la zone visible sur la carte. La pastille de
zone indique le rayon actif (« Zone : 60 km autour de vous » par défaut). Un appui
dessus ouvre le choix : 10, 30, 60 ou 100 km autour de la position, ou **Toutes
les stations** sans limite. Si la géolocalisation est refusée, toutes les stations
sont affichées avec leur distance. Si la zone choisie ne contient aucune station,
l'application affiche automatiquement toutes les stations et recadre la carte.

La barre de recherche interroge le serveur par nom de station (ou ville, quartier,
marque, adresse), toutes zones confondues, et recentre la carte sur les résultats.
Le bouton de filtres restreint par produit, prix maximal et horaires ; les états
vides distinguent une recherche sans résultat d'un filtre trop restrictif.

### Fiche station, réservation et paiement

Un appui sur une station ou un marqueur ouvre sa fiche : adresse, horaires,
services et, pour chaque produit, prix au litre, disponibilité et heure de mise à
jour. La fiche donne accès à l'itinéraire (Google Maps ou Waze), à l'appel de la
station, aux favoris et au signalement d'une information erronée.

1. Sur la fiche, appuyer sur **Réserver** pour un produit disponible.
2. Indiquer la quantité et le créneau de retrait. Dans le bloc **« Engin
   concerné »**, le type d'engin est obligatoire ; l'engin du profil est repris
   par défaut. Le client peut choisir un autre type pour cette réservation et
   préciser une description (facultative).
3. Vérifier le récapitulatif : le prix unitaire est figé et l'engin retenu est
   rappelé. Appuyer sur **Réserver et payer**.
4. Choisir l'opérateur Mobile Money et confirmer. Le paiement est
   simulé et validé immédiatement, sans débit réel.
5. La réservation confirmée s'affiche avec son QR code de retrait, l'engin
   concerné et l'échéance (heure de retrait choisie, prolongée de 30 minutes).

Un client peut détenir au plus deux réservations actives.

### Retrait, annulation, expiration

Présenter le QR code à l'agent de la station, qui valide le retrait. Une
réservation confirmée peut être annulée avant son échéance : le montant est
intégralement crédité sur le portefeuille. Une réservation non retirée dans le
délai de grâce expire : une pénalité de non-présentation de 10 % du montant
(minimum 500, maximum 3 000 FCFA) est acquise à la station et le reste est crédité
sur le portefeuille.

### Portefeuille, alertes, réservations, profil

- **Réservations** : liste filtrable (toutes, à payer, confirmées, historique) ;
  chaque ligne et chaque fiche rappellent l'engin.
- **Portefeuille** : solde, mouvements et demande de remboursement vers un numéro
  Mobile Money (montant minimum 500 FCFA, débité dès la demande). Le super
  administrateur effectue le transfert puis traite la demande ; en cas de refus,
  le montant est restitué au portefeuille.
- **Alertes** : activité récente des réservations et du portefeuille.
- **Profil** : informations du compte, engin, favoris et déconnexion.

## 3. Application mobile — Agent de station

Le compte agent est créé par l'administrateur de sa station, qui choisit la
station de rattachement. L'agent se connecte ensuite sur l'application mobile.

### Ma station

L'onglet **Station** présente l'activité (à retirer, à payer, retirées, expirées,
montant des retraits validés) et les produits de la station. Pour chaque produit :

- l'interrupteur « Disponible à la réservation » déclare le produit disponible ou
  non ;
- le bouton « Modifier » permet d'ajuster le prix au litre et le stock réservable.

Chaque modification est horodatée. Les réservations déjà payées conservent le prix
figé à leur création.

### Réservations et retrait

L'onglet **Réservations** liste les réservations de la station, filtrables par
état. Chaque réservation affiche l'engin concerné (par exemple « Engin : Moto -
Zémidjan »). La fiche d'une réservation confirmée propose :

- **Scanner le QR et valider le retrait** : ouvre l'onglet Scanner, lit le QR
  code du client et confirme le retrait ;
- **Refuser la réservation** : annule la réservation, libère la quantité et
  crédite le client sur son portefeuille.

L'onglet **Scanner** accepte aussi la saisie manuelle du code de retrait lorsque
la caméra n'est pas disponible. Seule une réservation confirmée et non expirée
peut être validée.

## 4. Tableau de bord administrateur

Ouvrir le tableau de bord web, puis cliquer sur **Se connecter** depuis la page
d'accueil Karbur. Deux profils existent : le **super administrateur** (tout le
réseau) et l'**administrateur de station** (sa station uniquement). Le rôle et la
station éventuelle sont rappelés en bas de la barre latérale.

### Super administrateur

- **Tableau de bord** : cinq cartes de même taille sur une ligne (commissions
  perçues, volume des stations, réservations, clients, non-présentations). Le
  chiffre d'affaires du super administrateur est constitué des commissions Karbur.
  Le panneau **Chiffre d'affaires par station** détaille le taux, les retraits, le
  chiffre d'affaires, la commission, le revenu net et les pénalités de chaque
  station. Le panneau **Demandes de remboursement** n'apparaît que s'il existe des
  demandes en attente. Le panneau **Période analysée**, en bas de page, permet de choisir
  une date de début et une date de fin puis d'appliquer : seuls les chiffres du
  tableau de bord sont filtrés ; les listes de réservations restent les plus
  récentes. Sans date choisie, les indicateurs couvrent toute l'activité.
- **Stations** : recherche, bouton **+ Enregistrer une station** (nom, adresse,
  coordonnées, horaires, services, taux de commission Karbur entre 0 et 50 %,
  5 % par défaut), modification et activation ; gestion des produits (prix,
  disponibilité, stock réservable). Chaque carte affiche « Commission Karbur : X % ».
- **Utilisateurs** : recherche par nom, téléphone ou e-mail, filtres par rôle et
  par statut, export CSV. Le bouton **Nouvel utilisateur** crée un **client**
  (avec engin facultatif) ou un **administrateur de station** (station obligatoire,
  mot de passe par défaut `Passer123`). Chaque fiche affiche l'engin éventuel, le
  portefeuille, les réservations, le total retiré et la dernière activité. On peut
  bloquer ou réactiver un compte, réinitialiser son mot de passe et changer la
  station d'un agent ou d'un administrateur de station.
- **Agents** : liste de tous les agents avec leur téléphone, leur état, leur
  station et leur engin. La page est en **lecture seule** pour le super
  administrateur : la création d'un agent est réservée à l'administrateur de sa
  station.
- **Réservations** : filtres par statut et par station, colonne Engin, fiche
  détaillée, export CSV.
- **Transactions** : paiements Mobile Money sur une période, export CSV.
- **Remboursements** : demandes en attente de tout le réseau. Après avoir effectué
  le transfert Mobile Money vers le numéro indiqué, marquer la demande comme
  traitée ; en cas de refus, la refuser : le montant est restitué au portefeuille
  du client.
- **Journal d'audit** : historique des actions sensibles (création de station,
  d'agent, de compte, blocage, remboursement, réservations, paiements), export
  CSV.

### Administrateur de station

La navigation est limitée à sa station : **Tableau de bord** (chiffre d'affaires
de la station, revenu net après commission Karbur, réservations, clients de la
station, non-présentations, réservations récentes avec engin et commission,
période analysée), **Ma station** (fiche avec taux de commission en lecture seule
et produits : prix, disponibilité, stock réservable), **Clients** (clients ayant
réservé dans la station : recherche, fiche, réservations récentes avec engin,
blocage et réactivation), **Agents** (agents de la station et formulaire de
**création d'un agent rattaché à sa station**), **Réservations**, **Transactions**
et **Remboursements** (demandes des clients ayant réservé dans la station :
marquer comme traitée après le transfert Mobile Money ou refuser, ce qui restitue
le montant au portefeuille du client). Le journal d'audit, la création de station
et la modification du taux de commission ne sont pas accessibles à ce profil.

Créer un agent : ouvrir **Agents**, remplir le formulaire (nom, téléphone, mot de
passe facultatif — `Passer123` par défaut), valider. Les identifiants s'affichent
une seule fois, à transmettre à l'agent. L'agent peut ensuite se connecter sur
l'application mobile avec le mode agent.

### Apparence

L'interface du tableau de bord est claire et compacte : textes et boutons plus
petits, barre latérale et écran de connexion sur fond clair, accents anthracite
doux au lieu du noir pur dans les widgets d'administration. Le logo et le nom
Karbur remplacent l'ancienne identité.
