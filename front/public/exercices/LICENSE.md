# Dessins des exercices

Les fichiers `.webp` de ce dossier sont des versions modifiées des dessins du projet Everkinetic.

- Auteur : Everkinetic. Projet de données ouvertes basé sur everkinetic.com, créé par Greg Priday.
- Source : https://github.com/everkinetic/data, commit `446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6`.
- Licence : Creative Commons Attribution - Partage dans les Mêmes Conditions 4.0 International (CC BY-SA 4.0), https://creativecommons.org/licenses/by-sa/4.0/deed.fr.

## Modifications

- Conversion des fichiers SVG et PNG d'origine en WebP, 480 pixels sur le plus grand côté.
- Fond blanc, niveaux de gris, recadrage commun aux deux positions d'un mouvement.
- Alignement des deux positions quand le dessin d'origine était décalé.
- Ordre des deux positions inversé pour certains mouvements, pour commencer par la position de départ.

Les dessins modifiés sont distribués sous la même licence, CC BY-SA 4.0. Le reste du dépôt suit la licence indiquée dans le fichier LICENSE à la racine.

## Nom des fichiers

`<numéro>-<position>.webp` : le numéro est l'identifiant du mouvement chez Everkinetic, la position vaut 1 ou 2.
La correspondance avec les exercices d'Athly est dans `front/src/data/exerciseMedia.js`.
