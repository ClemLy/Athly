# 0003. Politique de release

- Date : 2026-12-17
- Statut : acceptée
- Issue : #147

## Contexte

`main` est la branche de production. Depuis la bascule, `main` a reçu `develop` deux fois : la mise en production (#130) et les scripts de sauvegarde avec la recette (#141). La v2.0.0-rc.1 est la seule pré-version publiée. Chaque fusion demande des vérifications sur la production (CI, essais réels) et une mise à jour du journal. Le projet n'est pas terminé : plusieurs blocs restent à faire avant la sortie officielle.

## Options

| Option | Avantages | Inconvénients | Coût | Risque |
|---|---|---|---|---|
| A. Fusionner dans `main` à chaque correction | la production suit `develop` | une vérification de production par correction, des pré-versions sans valeur de jalon | élevé | une fusion sans essai réel |
| B. Fusionner pour un défaut touchant la production ou en fin de bloc | peu de fusions, chacune vérifiée | un correctif non urgent attend la fin du bloc | faible | `develop` s'éloigne de `main` |
| C. Fusionner seulement aux jalons | un seul rythme | un défaut en production peut attendre des semaines | faible | défaut non corrigé |

## Décision

Option B.

- `main` reçoit `develop` seulement pour un défaut qui touche la production, ou en fin d'un bloc de la V2.
- Un tag rc est posé seulement à un jalon (M1 le 30/04/2027, M2 le 07/07/2027, M3 le 13/08/2027) ou en fin de bloc.
- La v2.0.0 sort à la sortie officielle, suivie dans #154. Elle est précédée du passage de la version dans `app.json`, `package.json` et les lockfiles, du CHANGELOG (#59), du changement d'API dans `eas.json` et du nettoyage de la base de production.
- Une pré-version est publiée comme pré-version et n'est jamais la dernière version.

## Conséquences

- Une correction non urgente reste sur `develop` jusqu'à la fin du bloc en cours. Les issues correspondantes restent ouvertes tant que l'essai réel sur la production n'est pas fait.
- Avant chaque fusion dans `main`, je vérifie la CI de `develop`, l'absence de conflit et les fichiers de configuration ou de dépendances modifiés.
- Un défaut en production se corrige sur une branche issue de `develop`, puis suit la même fusion, sans attendre la fin du bloc.
- Le risque de l'option B est l'écart entre `develop` et `main`. Je le limite en gardant les blocs courts et en consignant dans le journal ce que `main` n'a pas encore.
