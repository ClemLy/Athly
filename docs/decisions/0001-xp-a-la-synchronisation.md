# 0001. XP à la synchronisation de l'historique

- Date : 2026-12-14
- Statut : proposée
- Issue : #109

## Contexte

À la synchronisation, le serveur remplace l'XP du compte par la somme des entrées d'historique sauvegardées. Un envoi incomplet la fait baisser. `xpFloor` est l'XP acquise avant la sauvegarde du compte, sans le double comptage.

Les mesures sont dans [la répétition du 2026-12-14](../certification/preuves/2026-12-14-repetition-restauration.md).

## Options

| Option | Avantages | Inconvénients | Coût | Risque |
|---|---|---|---|---|
| A. Ne jamais faire baisser l'XP (maximum entre l'XP actuelle et la somme) | aucune baisse, règle simple | le double comptage n'est plus corrigé, supprimer une séance ne retire plus d'XP | faible | totaux faux conservés |
| B. Maximum entre la somme et `xpFloor` | couvre un envoi incomplet de l'historique d'avant la sauvegarde, garde la correction | supprimer une séance ancienne ne descend pas sous `xpFloor` | faible | `xpFloor` repose sur une estimation du double comptage |
| C. Ne rien changer | aucun travail | baisse temporaire, et définitive sous le seuil de l'application | nul | utilisateurs qui perdent de l'XP |

Aucune option n'a encore été implémentée ni mesurée.

## Décision



## Conséquences

