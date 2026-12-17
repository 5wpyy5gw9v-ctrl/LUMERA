# Mettre la boutique en ligne (GitHub + Firebase)

## 1. Firebase (base de données partagée)
1. https://console.firebase.google.com > Ajouter un projet. Restez sur le plan gratuit « Spark ».
2. Firestore Database > Créer une base > mode production.
3. Firestore > Règles : collez le contenu de `firestore.rules`, puis Publier.
4. Authentication > Commencer > E-mail/Mot de passe : activer.
5. Authentication > Users > Ajouter un utilisateur (votre e-mail + un mot de passe fort). Copiez son UID.
6. Firestore > Données > Démarrer une collection `admins`, ID du document = cet UID,
   un champ quelconque (ex. `role` = `admin`).
7. Paramètres du projet > Vos applications > Web (</>) > copiez la configuration
   dans `js/firebase-config.js`. Cette configuration peut être publique ; la sécurité vient des règles.

## 2. GitHub puis hébergement
1. Créez un dépôt et envoyez-y le contenu du dossier `boutique` (Add file > Upload files).
2. Hébergez avec Netlify ou Cloudflare Pages : « importer depuis GitHub », sans commande de build.
   GitHub Pages n'est pas prévu pour les boutiques en ligne (voir ses conditions).

## 3. Premier lancement
Ouvrez `/login.html`, connectez-vous : les 3 premiers articles sont créés.
Si vous aviez déjà saisi des articles en local : exportez (Paramètres > Exporter) depuis
l'ancienne version, puis importez le fichier dans la version en ligne.

## Différences en ligne
- Le stock est retiré quand vous **confirmez** la commande.
- « Articles populaires » affiche, pour les visiteurs, les articles que vous mettez en avant.
- Les prix d'une commande viennent du navigateur du client : vérifiez le total avant de confirmer.
- Le plan gratuit a des quotas journaliers ; les photos comptent dans l'espace de stockage.
