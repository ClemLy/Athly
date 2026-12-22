# 0005. Les quêtes sortent de la limite de deux séances par jour

- Date : 2026-12-22
- Statut : acceptée, complète la [décision 0004](0004-xp-nouveaux-gains-et-plancher.md)
- Issue : #224

## Contexte

Deux séances par jour rapportent de l'XP. La récompense de quête suivait la même limite. La séance est enregistrée avant sa récompense : une quête validée à la deuxième séance du jour était marquée comme faite, mais rapportait 0 XP.

Trois quêtes sont proposées par jour, à 500 XP chacune, avec 1000 XP de bonus quand les trois sont faites.

## Options

| Option | Avantages | Inconvénients | Coût | Risque |
|---|---|---|---|---|
| A. Garder la limite et l'écrire dans l'application | aucun changement de calcul | une quête faite ne rapporte rien selon l'ordre des séances | faible | incompréhension |
| B. Sortir les quêtes de la limite, une récompense par quête et par jour | une quête faite rapporte toujours son XP | une journée à trois séances peut encore rapporter de l'XP | faible | une quête payée deux fois, écarté par l'identifiant |

## Décision

Option B.

- La limite de deux séances ne s'applique qu'aux séances. Une récompense de quête ne prend pas la place d'une séance.
- Une quête rapporte son XP une fois par jour. Le bonus des trois quêtes suit la même règle.
- L'entrée d'historique a pour identifiant `quest-<jour>-<quête>`. Deux appareils qui valident la même quête écrivent la même entrée : la synchronisation n'en garde qu'une.
- Le maximum des quêtes est de 2500 XP par jour.
- L'écran de fin affiche l'XP enregistrée. Si seules les quêtes rapportent, il l'écrit.

## Conséquences

- Les récompenses passées à 0 XP ne sont pas recalculées.
- Une récompense enregistrée avant la mise à jour a un ancien identifiant. Le jour du passage, une quête déjà récompensée reste marquée comme faite sur l'appareil et n'est pas repayée. Un second appareil peut la payer une fois de plus ce jour-là.
- Le calcul de l'XP du compte ne change pas : une récompense est un nouveau gain au sens de la décision 0004.
