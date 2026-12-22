# Instructions d'envoi — Karbur v1.3

## Contenu du dossier

| Fichier | Rôle |
|---|---|
| `Karbur_Rapport_v1.3.pdf` | Rapport de projet final (44 pages, diagrammes et captures) — pièce jointe principale |
| `Karbur_Rapport_v1.3.docx` | Version éditable du rapport |
| `Karbur_Fiche_Fonctionnalites_v1.3.pdf` / `.docx` | Fiche fonctionnelle |
| `Karbur_Guide_Utilisation_v1.3.pdf` / `.docx` | Guide d'utilisation |
| `Karbur_Specification_API_v1.3.pdf` / `.docx` | Spécification de l'API |
| `Lettre_Envoi.eml` | Courriel pré-rempli (objet, corps, quatre PDF en pièces jointes) |
| `Lettre_Envoi.txt` | Même courriel en texte brut, à copier-coller |
| `Karbur_Depot_Git_v1.3.zip` | Archive propre du dépôt Git unique (avec `.git`, sans dépendances ni bases locales) |

## Envoi du courriel

1. Ouvrir `Lettre_Envoi.eml` dans un client de messagerie (Thunderbird, Outlook,
   Courrier Windows). Le message s'ouvre comme brouillon (`X-Unsent: 1`).
2. Remplacer `professeur@exemple.com` par l'adresse réelle du destinataire.
3. Compléter l'expéditeur (adresse du groupe ou du responsable) et relire le corps
   du message.
4. Vérifier que les quatre pièces jointes PDF sont présentes.
5. Joindre `Karbur_Depot_Git_v1.3.zip` si la taille du message le permet (sinon,
   le déposer sur l'espace de partage ou la clé USB remise avec le rapport, et
   l'indiquer dans le message).
6. Envoyer.

Le fichier `Lettre_Envoi.txt` permet de recréer le message si le client de
messagerie ne reconnaît pas le format `.eml`.

## Vérification du dépôt dans l'archive

Décompresser `Karbur_Depot_Git_v1.3.zip`, ouvrir un terminal dans le dossier
`Karbur/` puis lancer :

```bash
git log --oneline --graph -8
git status
```

Le dépôt doit être propre et l'historique doit montrer la fusion du dépôt de
l'API dans le dépôt unique. Les commandes d'installation et de lancement figurent
dans `README.md` et `api/README.md`.
