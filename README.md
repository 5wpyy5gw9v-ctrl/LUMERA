# Boutique LUMERA

## Lancer le projet
1. Décompressez `boutique.zip` (ne lancez pas le site depuis l'intérieur du zip).
2. Double-cliquez sur `index.html` (Chrome, Edge ou Firefox). Aucune installation.

Option serveur local, recommandée : dans le dossier `boutique`, lancez `python -m http.server 8000`
puis ouvrez http://localhost:8000. Choisissez une méthode et gardez-la : chacune a ses propres données.

## Espace administrateur
Lien « Espace administrateur » en bas de page, ou `login.html`.
Identifiant : `admin` — Mot de passe : `admin123` (modifiable dans Paramètres).

## Premiers réglages
1. **Produits** : saisissez les prix des 3 articles (sans prix, ils ne peuvent pas être commandés).
2. **Produits > Modifier** : retirez l'image provisoire avec × et importez votre photo.
   Autre méthode : copiez vos photos dans `images/produits/` sous les noms
   `cadre-ayat-al-kursi.jpg`, `tasse-coeur.jpg`, `ensemble-rose.jpg`.
3. **Stock** : un champ vide signifie « stock non suivi » (toujours disponible).
4. **Paramètres** : nom de la boutique, téléphone, e-mail, adresse, réseaux sociaux.
   Seules les informations renseignées sont affichées.

## Règles de gestion
- Chiffre d'affaires : commandes Confirmées, En préparation et Livrées.
- Annuler une commande remet les articles en stock.
- Aucun frais de livraison ni paiement en ligne : la commande est confirmée par téléphone.

## Limites de cette version (important avant une mise en ligne)
- Les données sont stockées **dans le navigateur de chaque appareil**. Une commande passée sur le
  téléphone d'un client n'arrive PAS dans votre tableau de bord, et vos articles ajoutés ne sont pas
  visibles chez les visiteurs. Un backend (Firebase ou autre) est nécessaire pour vendre en ligne.
- La connexion administrateur est une démonstration, **non sécurisée**.
- Effacer les données du navigateur efface la boutique : utilisez Paramètres > Exporter.

## Organisation
    index / boutique / produit / panier / commande / login / admin (.html)
    css/  style.css, admin.css, responsive.css
    js/   storage.js  (données : LocalStorage + IndexedDB pour les photos)
          products.js, cart.js, orders.js
          app.js (interface publique), admin.js (dashboard)
    images/

## Passer à Firebase plus tard
Réécrire `js/storage.js` avec les mêmes méthodes (`list`, `get`, `put`, `remove`, `images.save`...),
déjà asynchrones, et remplacer `Auth` dans `js/admin.js` par une authentification serveur.
Il faudra aussi que la création de commande (total, stock, numéro) soit faite côté serveur,
avec des règles d'accès protégeant les données des clients.
