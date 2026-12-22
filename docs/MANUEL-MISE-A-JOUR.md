# Manuel de mise à jour

Issue : #78. Pour la personne qui maintient une installation d'Athly. L'installation elle-même est dans le [manuel de déploiement](MANUEL-DEPLOIEMENT.md).

## Livrer une nouvelle version

Render et Vercel construisent à partir de `main` : une fusion dans `main` met en ligne l'API et la PWA.

1. Partir d'une branche issue de `develop`, faire la modification et ses tests.
2. Ouvrir une PR vers `develop`. La CI doit être verte.
3. Jouer sur l'environnement de recette les cas concernés du [cahier de recettes](recette/cahier-de-recettes.md).
4. Mettre à jour le [CHANGELOG](../CHANGELOG.md).
5. Lire les points à vérifier avant la fusion : variables à créer, données à sauvegarder, déploiement à noter pour un retour arrière.
6. Fusionner `develop` dans `main`, puis faire les contrôles après livraison.

Le détail de chaque étape est dans [deploiement-correctifs.md](exploitation/deploiement-correctifs.md). Le moment de la fusion suit la [décision 0003](decisions/0003-politique-de-release.md).

## Ce qui arrive chez l'utilisateur

- Le service worker voit la nouvelle version à l'ouverture de l'application ou à son retour au premier plan.
- Une fenêtre propose « Mettre à jour ». Elle ne s'ouvre jamais pendant une séance ni sur l'écran de fin.
- « Plus tard » la ferme jusqu'au prochain lancement. La mise à jour reste proposée dans Réglages, « Rechercher une mise à jour ».
- Une application fermée puis rouverte démarre sur la nouvelle version.

Une ancienne PWA peut donc rester ouverte après la livraison. L'API doit accepter les requêtes de la version précédente.

## Mettre à jour les dépendances

1. Une branche par lot de dépendances, jamais avec une autre modification.
2. Voir ce qui change :
   ```bash
   npm outdated
   npm audit --omit=dev --audit-level=high
   ```
3. Back : `npm install <paquet>@<version>`, puis `npm run lint && npm test`.
4. Front : les paquets Expo et React Native vont ensemble. Utiliser `npx expo install --check`, qui propose les versions compatibles avec la version d'Expo. Ne pas les monter un par un.
5. Ne pas utiliser `npm audit fix --force` : la commande peut changer une version majeure sans le dire.
6. Relire le fichier de verrouillage, lancer les tests et `npm run build:web`, puis ouvrir la PWA construite.

Changer de version de Node demande la même valeur partout : `.nvmrc`, `engines` des deux `package.json`, la CI et la variable `NODE_VERSION` de Render. Contrôler aussi la version choisie dans les réglages de Vercel.

## Mettre à jour les données

- Un champ facultatif ajouté ne demande rien.
- Un champ supprimé, renommé ou dont le sens change demande un script, essayé sur une copie. Exemple : [migration-parrainage.md](exploitation/migration-parrainage.md).
- Faire une [sauvegarde](exploitation/sauvegarde-mongodb.md) avant tout script qui écrit.

## Changer un secret

| Secret | Effet du changement |
|---|---|
| `JWT_SECRET` | tous les utilisateurs doivent se reconnecter |
| Mot de passe de la base | mettre `MONGO_URI` à jour et redéployer avant de supprimer l'ancien utilisateur |
| Clé SMTP | plus aucun courrier tant que `SMTP_PASS` n'est pas remplacée |

## Revenir en arrière

Suivre « Décider un retour arrière » dans [deploiement-correctifs.md](exploitation/deploiement-correctifs.md). La procédure est écrite, elle n'a pas encore été essayée.
