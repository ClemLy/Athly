# Couverture des tests du front (#66), 2026-12-22

Commande : `cd front && npm run test:coverage`

## Périmètre

Mesuré : `src/api`, `src/constants`, `src/data`, `src/services` et `src/utils`, soit le code sans interface. Les écrans, les composants, les contextes et les hooks n'ont pas de test unitaire et ne sont pas comptés : ces chiffres ne sont pas la couverture de toute l'application.

## Résultat

| | Instructions | Branches | Fonctions | Lignes |
|---|---|---|---|---|
| Avant, commit 7d247ef | 49,93 % | 44,21 % | 46,73 % | 51,44 % |
| Après | 89,03 % | 77,09 % | 89,24 % | 92,19 % |
| Objectif | 85 % | 70 % | 85 % | 85 % |

La mesure de départ utilise la même commande Jest et le même périmètre, passés en options.

| Dossier | Instructions | Branches | Fonctions | Lignes |
|---|---|---|---|---|
| api | 91,05 % | 75,67 % | 85,18 % | 92,30 % |
| constants | 50,00 % | 31,08 % | 61,11 % | 56,45 % |
| data | 88,06 % | 73,94 % | 91,69 % | 90,74 % |
| services | 92,23 % | 79,77 % | 90,82 % | 94,99 % |
| utils | 85,82 % | 85,71 % | 82,00 % | 89,90 % |

45 suites, 609 tests passés. Avant : 32 suites, 341 tests.

L'objectif est écrit dans `front/jest.config.js` : la commande échoue en dessous, et la CI lance cette commande.

## Défauts trouvés

- Trophée « Discipline de Fer » : cinq semaines de suite n'étaient pas reconnues entre la semaine 9 et la semaine 10, à cause d'un tri alphabétique.
- Carte d'activité annuelle : un jour apparaissait deux fois au passage à l'heure d'hiver, et les suivants étaient décalés.
- Agrégat par mois : un 31, un mois pouvait manquer. Cette fonction n'est pas utilisée par un écran.

Les trois sont corrigés et couverts par un test.

## Peu couvert

`constants/exerciseFilters.js` et la partie IndexedDB de `utils/bigStorage.js`.
