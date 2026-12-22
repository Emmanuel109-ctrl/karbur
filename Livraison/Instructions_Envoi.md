# Instructions d'envoi - Karbur

## Contenu du dossier

| Fichier | Rôle |
|---|---|
| `Karbur_Rapport.pdf` | Rapport de projet final (page de garde, diagrammes et captures) - pièce jointe principale |
| `Karbur_Rapport.docx` | Version éditable du rapport |
| `Karbur_Fiche_Fonctionnalites.pdf` / `.docx` | Fiche fonctionnelle |
| `Karbur_Guide_Utilisation.pdf` / `.docx` | Guide d'utilisation |
| `Karbur_Specification_API.pdf` / `.docx` | Spécification de l'API |
| `Lettre_Envoi.eml` | Courriel pré-rempli (objet, corps, quatre PDF en pièces jointes) |
| `Lettre_Envoi.txt` | Même courriel en texte brut, à copier-coller |
| `Karbur_Depot_Git.zip` | Archive propre du dépôt Git unique (avec `.git`, sans dépendances ni bases locales) |

## Envoi du courriel

1. Ouvrir `Lettre_Envoi.eml` dans un client de messagerie (Thunderbird, Outlook,
   Courrier Windows). Le message s'ouvre comme brouillon (`X-Unsent: 1`).
2. Remplacer `professeur@exemple.com` par l'adresse réelle du destinataire.
3. Compléter l'expéditeur (adresse du groupe ou du responsable) et relire le corps
   du message.
4. Vérifier que les quatre pièces jointes PDF sont présentes.
5. Pour le dépôt Git : le joindre à l'e-mail si sa taille le permet, sinon le
   déposer sur un espace de partage (Google Drive, WeTransfer, OneDrive) ou une clé
   USB, et coller le lien dans le message.
6. Envoyer.

Le fichier `Lettre_Envoi.txt` permet de recréer le message si le client de
messagerie ne reconnaît pas le format `.eml`.

## Vérification du dépôt dans l'archive

Décompresser `Karbur_Depot_Git.zip`, ouvrir un terminal dans le dossier
`Karbur/` puis lancer :

```bash
git log --oneline --graph -8
git status
```

Le dépôt doit être propre et l'historique doit montrer les commits du projet. Les
commandes d'installation et de lancement figurent dans `README.md` et `api/README.md`.
