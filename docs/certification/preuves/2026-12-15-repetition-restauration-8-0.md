# Répétition de la restauration avec MongoDB 8.0.40 (#64)

Date : 2026-12-15. Données fictives, serveur local. Ce n'est pas l'essai avec une archive de production.

## Conditions

Serveur `mongod` 8.0.40 installé avec `brew install mongodb/brew/mongodb-community@8.0`, lancé à la main sur 127.0.0.1, sans `brew services`. `mongodump` et `mongorestore` 100.16.1, `mongosh` 2.14.4. Base source : un compte fictif, 12 séances sauvegardées, un jeton de notification fictif. Archive d'essai dans `~/AthlySauvegardes`, hors du dépôt. Commandes de [la procédure](../../exploitation/sauvegarde-mongodb.md).

## Résultats

- `mongodump` : 3 collections, 25 documents.
- `mongorestore` : 25 documents restaurés, 0 échec.
- `comptes.js` à la source et après restauration : mêmes documents et mêmes index (`diff` sans sortie).
- `neutraliser.js` : 1 jeton effacé, 0 restant.
- `db.version()` sur la base restaurée : 8.0.40.
- `node scripts/xp-restauration.js` avec `MONGO_COPIE_URI` sur la copie : compte à 3804 XP, historique de 2784 XP. Après récupération : 3684 dans les quatre cas. L'écart de -120 est la dernière séance comptée deux fois, retirée du plancher.

Les serveurs d'essai sont arrêtés et leurs dossiers de données supprimés. L'archive d'essai est conservée.

## Script de sauvegarde

`zsh back/scripts/mongo/sauvegarde-production.sh`, essayé sur le serveur local 8.0.40 (base fictive, URI sans nom de base, nom demandé) :

- sauvegarde réussie, `shasum -a 256 -c` : OK ;
- dossier en 700, archive, empreinte et `comptes-source.txt` en 600 ;
- résumé : comptes, taille de l'archive, `mongodump` réussi, cinq lignes de comptage ;
- identifiants faux : arrêt, message sans identifiants ni hôte ;
- hôte injoignable : arrêt, hôte remplacé par `<masqué>` ;
- dossier de destination dans le dépôt : refusé ;
- base sans collection `users` : refusé.

Non essayé : un échec de `mongodump` après un comptage réussi.

Options du script : `athly` proposé quand l'URI n'a pas de nom de base ; comptage des documents de la base `test` sans archive ; `SAUVEGARDE_BASE_SUPPLEMENTAIRE=test` archive une seconde base. Essayées sur le serveur local avec des données fictives : deux archives, deux empreintes vérifiées, un nom de base invalide refusé.

## Restauration de l'archive réelle

Même serveur 8.0.40, lié à 127.0.0.1, dossier de données jetable. Aucun contenu personnel n'est reproduit ici.

- `shasum -a 256 -c` : OK.
- `mongorestore --dryRun` : 9 collections trouvées, avec leurs métadonnées.
- `mongorestore` vers `athly_restore` : 108 documents restaurés, 0 échec. Durée mesurée sur une seconde restauration identique : 0,65 s.
- `neutraliser.js` : 1 jeton de notification effacé, 0 restant. Le script d'XP coupe l'envoi d'emails.
- `comptes.js` sur la copie comparé au résumé de la sauvegarde : documents et index identiques pour les 9 collections.
- `node scripts/xp-restauration.js` : le compte indiqué n'existe pas dans la copie. Je l'ai lancé sur le seul compte qui a un historique sauvegardé : XP inchangée dans les quatre cas, écart final 0.
- Simulations de réparation du plancher : l'option 1 ne concerne aucun compte. L'option 2 compare la copie à elle-même, car cette archive ne précède pas la correction : son résultat n'est pas exploitable.

La base et le dossier de données locaux sont supprimés. L'archive est conservée.
