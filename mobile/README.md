# Application mobile Stations Carburant

Application Flutter réunissant deux modes selon le rôle du compte connecté :

- **Page d'accueil publique** : carrousel de photos de stations au Bénin (défilement
  automatique, légendes, crédit photo), présentation du service et boutons
  « Se connecter » / « Créer un compte ». Visible avant connexion, elle réapparaît
  après déconnexion.
- **Client** : carte des stations avec zone visible et réglable (rayon ou toutes
  stations), repli automatique si la zone est vide, recherche serveur par nom toutes
  zones, filtres, fiche station, réservation, paiement Mobile Money simulé, QR code de
  retrait, historique, portefeuille, alertes, favoris, signalement.
- **Agent de station** : disponibilité, prix et stock réservable des produits de la
  station, liste des réservations, validation du retrait par scan du QR code, refus
  d'une réservation, statistiques de la station.
- **Inscription** : choix du type de compte (client ou agent de station) ; pour un
  agent, sélection obligatoire de la station de rattachement dans la liste fournie par
  l'API (`GET /auth/stations`).

L'interface est sobre noir et blanc, avec un noir anthracite adouci.

Un compte administrateur (super administrateur ou administrateur de station) connecté
sur mobile reçoit un message l'invitant à utiliser le tableau de bord web.

## Prérequis

- Flutter 3 (canal stable), Dart 3.12 ou plus
- L'API démarrée (voir `../api/README.md`)

## Lancer l'application

```bash
flutter pub get
```

**Émulateur Android** (l'adresse de l'API est détectée automatiquement) :

```bash
flutter run
```

**Appareil Android physique** : passer l'adresse IP locale de la machine qui héberge
l'API (même réseau Wi-Fi).

```bash
flutter run --dart-define=API_URL=http://192.168.1.20:3000/api/v1
```

**Navigateur web** :

```bash
flutter run -d chrome --dart-define=API_URL=http://localhost:3000/api/v1
flutter build web --release --dart-define=API_URL=http://localhost:3000/api/v1
```

Sur le web, la caméra du scanner passe par HTTPS ou `localhost` ; la saisie manuelle
du code de retrait reste disponible dans tous les cas.

## Comptes de démonstration

Mot de passe commun : `Passer123`. L'écran de connexion propose un appui sur chaque
compte pour le pré-remplir.

| Rôle | Téléphone | Mode |
|---|---|---|
| Client | `+22997000003` | Client |
| Cliente — Awa Soglo | `+22997000007` | Client |
| Agent — Station Cotonou Centre | `+22997000002` | Agent |
| Agent — Station Porto-Novo | `+22997000004` | Agent |

Réservations de démonstration : `RES-DEMO-0001`, code de retrait
`demo-qr-token-0001` (Station Cotonou Centre), et `RES-DEMO-0002` (Station
Porto-Novo). La saisie manuelle du code reste possible en cas d'absence de caméra.

Photos de la page d'accueil : Wikimedia Commons, auteur Alex Ahdn, licence CC BY-SA
4.0 (voir `assets/welcome/CREDITS.txt`).

## Organisation du code

```
lib/
  main.dart            point d'entrée, choix de l'interface selon le rôle
  theme.dart           thème noir et blanc (anthracite doux)
  utils.dart           formats (FCFA, dates), libellés, lecture du QR code
  models.dart          modèles de données
  api/api_client.dart  client HTTP, jeton de rafraîchissement, erreurs lisibles
  state/app_state.dart session, cache local, révision des réservations
  widgets/common.dart  composants partagés (boutons, cartes, badges, dialogues)
  screens/             écrans client, agent et authentification
    welcome_screen.dart  page d'accueil avec carrousel d'images
    map_screen.dart      zone, rayon, recherche par nom
    auth_screens.dart    connexion, inscription, OTP
```

## Autorisations Android

Le manifeste `android/app/src/main/AndroidManifest.xml` déclare Internet, la
localisation (carte) et la caméra (scan du QR code). Le trafic HTTP en clair est
autorisé pour le développement local ; en production, servir l'API en HTTPS et retirer
`usesCleartextTraffic`.

## Vérifications

```bash
dart analyze lib
flutter build web --release
```
