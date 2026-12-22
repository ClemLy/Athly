# 0001. XP à la synchronisation de l'historique

- Date : 2026-12-15
- Statut : règle de calcul remplacée le 2026-12-22 par la [décision 0004](0004-xp-nouveaux-gains-et-plancher.md)
- Issue : #109

## Contexte

À la synchronisation, le serveur remplace l'XP du compte par la somme des entrées d'historique sauvegardées. Un envoi incomplet la fait baisser. `xpFloor` désigne l'XP acquise avant la sauvegarde du compte. Le code la calcule une seule fois, à la première récupération ou au premier recalcul : XP du compte à cet instant, moins la somme des XP de séance ajoutées par le serveur depuis le 2026-07-10 (`ensureXpFloor`). C'est une estimation.

Ce calcul retranche trop. L'application envoyait son total avant que le serveur ajoute l'XP de la séance, et le serveur gardait le maximum : l'ajout précédent était absorbé à chaque synchronisation. En général, seul le dernier ajout reste compté deux fois.

Les mesures sont dans [la répétition du 2026-12-14](../certification/preuves/2026-12-14-repetition-restauration.md).

## Options

| Option | Avantages | Inconvénients | Coût | Risque |
|---|---|---|---|---|
| A. Ne jamais faire baisser (maximum entre l'XP actuelle et la somme) | aucune baisse, pas d'estimation | le double comptage reste, supprimer une séance ne retire plus d'XP | faible | règle figée pour tous les comptes |
| B. Maximum entre la somme et `xpFloor`, avec `xpFloor` = XP du compte moins le dernier ajout | couvre un historique incomplet, retire le double comptage, les suppressions restent prises en compte | supprimer une séance ancienne ne descend pas sous `xpFloor` | faible | estimation inexacte pour certains comptes |
| C. Ne rien changer | aucun travail | perte d'XP avec un historique incomplet | nul | réclamations |

## Exemple

Historique réel : 12 séances (2784 XP) et 6 quêtes (900 XP), soit 3684. Compte affiché : 3804, avec 120 XP comptées deux fois.

| Cas | Code actuel (mesuré) | A (calculé) | B (calculé) |
|---|---|---|---|
| historique complet | 3684 | 3804 | 3684 |
| moitié des séances envoyée | 2784 | 3804 | 3684 |
| nouvel appareil | 2784 | 3804 | 3684 |

Après la correction du plancher, la valeur attendue avec B est 3684 dans les trois cas. Les tests du back couvrent ces cas.

## Décision

Option B. L'XP du compte vaut le maximum entre la somme de l'historique sauvegardé et `xpFloor`, puis le plafond d'ancienneté s'applique au résultat.

`xpFloor` est calculé une fois : XP du compte à cet instant, moins l'XP du dernier ajout du serveur (séance terminée la plus récente depuis le 2026-07-10, avec la règle de durée de l'ancien code). Les ajouts précédents ne sont plus retranchés.

L'application n'applique plus de seuil sur l'écart : l'entrée de complément est créée dès que `xpFloor` dépasse la somme de l'historique.

## Conséquences

- Un historique incomplet ou un nouvel appareil ne fait plus baisser l'XP sous `xpFloor`.
- La dernière séance n'est plus comptée deux fois dans `xpFloor`.
- Supprimer une séance fait baisser l'XP jusqu'à `xpFloor`, pas en dessous. Supprimer une séance ancienne ne retire donc rien tant que la somme reste sous `xpFloor`.
- L'entrée de complément est de type `item_bonus` : elle n'entre ni dans le nombre de séances, ni dans les séries, ni dans les totaux de séries ou de volume.
- Un `xpFloor` déjà enregistré n'est pas recalculé. Les téléphones qui ont déjà fini la récupération gardent l'ancienne valeur tant que l'état local n'est pas réinitialisé.

Limite : `xpFloor` reste une estimation. L'écart possible est de l'ordre d'une séance.

## Entrées de test (#114)

Statut : décidé le 2026-12-15, option 2 retenue (voir plus bas). Issue de suivi : #124.

Les outils de test de l'application créent des entrées d'historique aux libellés exacts `[DEBUG:XP]`, `[DEBUG:SESSION]`, `[DEBUG:REPS]` et `[DEBUG:STREAK]`. Elles étaient sauvegardées avec le compte et comptées dans la somme de l'historique.

Règles appliquées avec #114 :

- L'application ne les envoie plus et ne les reprend plus à la récupération. Elles restent dans le stockage local de l'appareil, sans compter dans l'XP affichée.
- Le serveur ignore celles qu'un ancien client envoie, ne les renvoie pas et les exclut de la somme de l'historique.
- L'application ne les affiche ni dans l'historique, ni dans les séries, ni dans les totaux de séances.

Effet sur un compte qui en a déjà de sauvegardées :

- La somme de l'historique baisse de leur XP au prochain recalcul, ou au passage du script de nettoyage.
- `xpFloor` n'est pas modifié. Si `xpFloor` dépasse la nouvelle somme, l'XP du compte reste à `xpFloor` : ni l'XP ni le niveau ne baissent, et l'XP des entrées de test reste comptée par le plancher. Sinon l'XP baisse jusqu'à la somme.
- Le nombre de séances et les séries baissent du nombre d'entrées retirées.
- L'XP affichée par l'application ne compte plus ces entrées, sur l'appareil qui les a créées comme sur un nouvel appareil : elle égale l'XP du compte côté serveur.
- Tant que la somme de l'historique reste sous `xpFloor`, l'XP du compte reste à `xpFloor` : une nouvelle séance n'augmente pas l'XP avant que la somme le dépasse. Si `xpFloor` contient de l'XP de test, il en va de même pour cette part.

Deux options étaient à trancher pour l'XP des comptes concernés :

| Option | Avantages | Inconvénients |
|---|---|---|
| 1. Conserver le niveau acquis : ne pas toucher `xpFloor` | aucune baisse visible d'XP ni de niveau | l'XP des entrées de test reste comptée par le plancher |
| 2. Recalculer : retrancher l'XP des entrées nettoyées de `xpFloor` (sans descendre sous zéro) | l'XP ne vient que de séances réelles | l'XP peut baisser et un niveau peut être perdu ; une écriture sur le compte en plus du nettoyage |

### Décision : option 2

L'option 2 est retenue. Elle s'applique au seul compte qui a des entrées de test sauvegardées, une fois, au moment de la bascule, sur la copie restaurée de la base. Le script `nettoyer-entrees-debug.js` avec `OPTION_XP=2` retranche l'XP des entrées nettoyées de `xpFloor`, sans descendre sous zéro. L'XP du compte devient le maximum entre la somme des vraies séances et le nouveau plancher, sans dépasser l'XP actuelle. Le niveau et le rang suivent. C'est la valeur que le serveur calcule à la synchronisation suivante : elle ne change plus ensuite.

Raisons :

- un seul compte est concerné, il n'y a aucune perte pour un utilisateur tiers ;
- l'historique et le niveau de ce compte reposent ensuite sur de vraies séances ;
- l'option 1 laisserait de l'XP de test dans le plancher de façon permanente.

L'XP et le niveau de ce compte peuvent baisser. Cette baisse est acceptée.

Le plancher est un mécanisme de migration : il protège l'XP acquise avant la sauvegarde du compte. Il ne sert pas à conserver de l'XP de test. L'option 2 ne crée pas de règle générale et ne s'applique à aucun autre compte sans nouvelle décision.

Sans `OPTION_XP`, le script marque les entrées sans toucher à `xpFloor` ni à l'XP du compte.

