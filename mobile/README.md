# Application mobile Stations Carburant

Application Flutter réunissant deux modes selon le rôle du compte connecté :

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

Un compte administrateur connecté sur mobile reçoit un message l'invitant à utiliser
le tableau de bord web.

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
| Client | `+237690000003` | Client |
| Agent — Station Bonaberi | `+237690000002` | Agent |
| Agent — Station Akwa | `+237690000004` | Agent |

Réservation de démonstration : `RES-DEMO-0001`, code de retrait
`demo-qr-token-0001` (saisie manuelle possible en cas d'absence de caméra).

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
  screens/             écrans client, agent et authentification (dont map_screen.dart : zone, rayon, recherche par nom)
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
