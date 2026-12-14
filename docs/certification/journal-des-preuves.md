# Journal des preuves

## 2026-12-14 : mise en place du suivi (#55)

J'ai créé 16 étiquettes, 4 jalons et les issues #55 à #78 (24). Elles sont rangées dans le projet privé "Athly - Pilotage".
J'ai ajouté les modèles d'issues et de PR dans `.github/` et le modèle de décision dans `docs/decisions/`.

Preuves :
- [Issues](https://github.com/ClemLy/Athly/issues) : `gh issue list --state all`
- [Jalons](https://github.com/ClemLy/Athly/milestones) : `gh api repos/ClemLy/Athly/milestones`
- [Étiquettes](https://github.com/ClemLy/Athly/labels) : `gh label list`
- [Projet](https://github.com/users/ClemLy/projects/1) : `gh project view 1 --owner ClemLy`

## 2026-12-14 : backlog des fonctionnalités et planning (#79 à #88)

J'ai relu le code pour lister ce qui manque à l'application : 3 anomalies (#79 à #81), 5 évolutions (#82 à #86) et 11 idées à valider avec les utilisateurs référents.
Les jalons sont fixés au 14/02 (M0), 30/04 (M1), 30/06 (M2) et 13/08/2027 (M3), suivis dans #87.

Preuves : [issues](https://github.com/ClemLy/Athly/issues), [jalons](https://github.com/ClemLy/Athly/milestones), [#87](https://github.com/ClemLy/Athly/issues/87).

## 2026-12-14 : périmètre du planning (#87)

J'ai sorti #77, #79, #82, #83 et #85 du planning et réduit #76 à un test de fumée. L'échéance de M2 est fixée au 07/07/2027.

Preuves : [#87](https://github.com/ClemLy/Athly/issues/87), [#76](https://github.com/ClemLy/Athly/issues/76), [jalons](https://github.com/ClemLy/Athly/milestones).

## 2026-12-14 : mise à jour des dépendances (#57)

J'ai mis à jour les dépendances du back et du front, et adapté la préparation des tests du back aux nouvelles versions.

`npm audit --omit=dev` après mise à jour : aucune alerte dans le back, aucune alerte critique ni haute dans le front.

Tests (`npm test`) : back 536 sur 536 sous Node 24 et Node 20, front 250 sur 250. Lint du back et build de la PWA sans erreur. La CI reste à vérifier après le push.

Preuve : [#57](https://github.com/ClemLy/Athly/issues/57).
