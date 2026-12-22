# 0004. Les nouveaux gains s'ajoutent au plancher d'XP

- Date : 2026-12-22
- Statut : acceptée, remplace la règle de calcul de la [décision 0001](0001-xp-a-la-synchronisation.md)
- Issue : #221 (liée à #109, #124, #190)

## Contexte

La décision 0001 fixe l'XP du compte au maximum entre la somme de l'historique et `xpFloor`, l'XP acquise avant la sauvegarde du compte. Quand la somme est sous `xpFloor`, une nouvelle séance ne rapporte rien tant que l'écart n'est pas comblé.

Constaté le 2026-12-22 sur un compte dont les séances passées sont à 0 XP : l'écran de fin annonce +0 XP, un niveau est fêté et l'historique affiche 52 XP pour la même séance. L'XP monte à l'envoi de la séance, puis redescend quand l'entrée de complément est réduite à la synchronisation suivante. C'est le cas décrit dans #124.

La règle protège l'XP passée, mais elle fait payer cet écart aux séances à venir. Un joueur s'entraîne sans progresser, et trois endroits de l'application donnent trois réponses.

## Options

| Option | Avantages | Inconvénients | Coût | Risque |
|---|---|---|---|---|
| A. Garder 0001 et afficher partout le gain net | aucun changement de calcul | une séance peut ne rien rapporter pendant longtemps | faible | incompréhension |
| B. Le plancher couvre le passé, les nouveaux gains s'y ajoutent | une séance rapporte toujours son XP, une seule valeur partout | l'XP comprise dans le plancher reste acquise, même si elle est surestimée | moyen | calcul à garder identique côté API et côté application |

## Décision

Option B.

XP du compte = max(`xpFloor`, somme des entrées couvertes) + somme des nouveaux gains, puis plafond d'ancienneté.

- Un nouveau gain (séance, quête, rituel, bonus) est enregistré avec `aboveFloor: true`. Les entrées déjà enregistrées n'ont pas cette marque : elles restent couvertes par le plancher et ne sont pas recréditées.
- `xpFloorAt` garde la date de calcul d'un nouveau plancher. Un gain antérieur à cette date est couvert, car le plancher peut déjà le contenir.
- Une séance reconstruite par le serveur ne compte pas quand la vraie séance est dans l'historique.
- L'entrée de complément « XP déjà gagnée sur ton compte » ne sert plus qu'à l'affichage. L'API l'ignore dans son calcul.
- L'API renvoie le plancher avec l'historique. L'application met à jour la copie qu'elle garde.

Le calcul est dans `back/utils/accountXp.js` et `front/src/utils/accountXp.js`. Les deux sont testés sur les mêmes cas, `back/tests/fixtures/xpDuCompte.json`.

## Exemple

Plancher à 135, huit séances à 0 XP, puis une séance de 40 XP. Mesuré sur un build local, avec une API locale et une base en mémoire.

| Moment | Règle 0001 | Règle 0004 |
|---|---|---|
| Écran de fin | +0 | +40 |
| Historique | +40 | +40 |
| XP du compte après l'envoi | 175 | 175 |
| XP du compte après la synchronisation suivante | 135 | 175 |

## Ce qui reste de la décision 0001

- Le calcul de `xpFloor` et la correction du double comptage.
- La protection contre un historique incomplet ou un nouvel appareil.
- La suppression : retirer une séance couverte ne descend pas sous le plancher. Retirer un nouveau gain enlève exactement ce gain.
- Le traitement des entrées de test et l'option 2 de leur nettoyage.

La limite de deux séances avec XP par jour, la règle des séances courtes et le plafond d'ancienneté ne changent pas.

## Conséquences

- Aucune migration : les champs ajoutés sont facultatifs et les comptes existants gardent leur XP. Avec les six profils de comptes testés, l'ancienne et la nouvelle règle donnent la même valeur au moment du passage.
- Exception : un compte dont la dernière séance a été envoyée, mais pas encore suivie d'une synchronisation, montre une XP provisoire. Elle revient au plancher, comme avec l'ancienne règle. `controle-regle-xp.js` compte ces comptes avant la livraison.
- Une ancienne version de l'application envoie des séances sans marque : leur XP reste couverte par le plancher et l'XP du compte ne bouge pas.
- Si l'application et l'API reviennent toutes les deux à la version précédente, les gains marqués sont de nouveau absorbés par le plancher. Les marques restent dans l'historique.
- Toute modification du calcul doit être faite des deux côtés, avec un cas ajouté au fichier commun.
