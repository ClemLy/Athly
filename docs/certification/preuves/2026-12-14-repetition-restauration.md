# Répétition de la sauvegarde et de la restauration (#64)

Date : 2026-12-14. Données fictives, serveur local. Ce n'est pas l'essai avec une archive de production.

## Conditions

`mongodump` et `mongorestore` 100.16.1, `mongosh` 2.14.4, serveur 8.2.6 lancé à la main sur 127.0.0.1. Base source : un compte fictif, 12 séances.

J'ai suivi les commandes de [la procédure](../../exploitation/sauvegarde-mongodb.md).

## Résultats

- `mongorestore` : 13 documents restaurés, 0 échec, 0,6 s.
- `comptes.js` à la source et après restauration : mêmes comptes et mêmes index (`diff` sans sortie).
- `neutraliser.js` : 1 jeton fictif effacé, 0 restant. Il refuse une URI `mongodb+srv`.

## XP avant et après synchronisation

`node scripts/xp-restauration.js` dans `back/`, compte fictif en base mémoire.

| Cas | Avant | Après envoi | Après récupération | Écart final |
|---|---|---|---|---|
| a. historique complet | 3684 | 3684 | 3684 | 0 |
| b. moitié la plus récente des séances | 3684 | 1392 | 3684 | 0 |
| b bis. une entrée de 150 XP manquante | 3684 | 3534 | 3534 | -150 |
| c. nouvel appareil, sans historique | 3684 | 3684 | 3684 | 0 |

L'XP baisse dans b tant que la récupération n'a pas eu lieu, et reste plus basse dans b bis.

### Compte créé avec la version précédente

12 séances et 6 quêtes, soit 3684 XP dans l'historique. Le compte affiche 3804 : 120 XP comptées deux fois. Le serveur calcule `xpFloor` à 2364.

| Cas | Avant | Après récupération | Attendu |
|---|---|---|---|
| historique complet | 3804 | 3684 | 3684 |
| moitié la plus récente des séances | 3804 | 2784 | 3684 |
| nouvel appareil | 3804 | 2784 | 3684 |

`xpFloor` retranche les 1440 XP ajoutées par le serveur sur les 12 séances, alors que seule la dernière reste dans le total. Suite dans la décision 0001.
