# 0001. XP à la synchronisation de l'historique

- Date : 2026-12-14
- Statut : proposée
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

A et B ne sont pas implémentées.

## Décision



## Conséquences

