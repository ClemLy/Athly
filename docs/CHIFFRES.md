# Chiffres du projet

Issue : #77. Relevés le 2026-12-22, comptes du code et durées de conservation le 2026-12-23. Les autres documents reprennent ces valeurs. Quand le code change, relancer la commande puis corriger ce tableau et les documents qui citent le chiffre.

Les commandes se lancent depuis la racine du dépôt, dépendances installées.

## Code et catalogues

Commande : `node front/scripts/chiffres.js`

| Chiffre | Valeur |
|---|---|
| Modèles Mongoose, donc collections | 11 |
| Contrôleurs | 16 |
| Fichiers de routes | 16 |
| Services du back | 13 |
| Validateurs Joi | 9 |
| Contextes React | 9 |
| Exercices du catalogue | 444 |
| Trophées locaux, sans Souverain Absolu | 40 |
| Trophées du serveur | 20 |
| Titres | 17 |
| Rituels | 5 |
| Chapitres du tutoriel | 8 |
| Niveau maximal | 200 |
| XP du niveau 1 | 140 |
| XP du niveau 10 | 1604 |
| XP du niveau 11 | 1792 |
| XP du niveau 100 | 84990 |
| XP du niveau 200 | 1718380 |

Le total de 61 trophées est la somme des 40 locaux, des 20 du serveur et de Souverain Absolu.

## Règles

| Règle | Valeur | Commande |
|---|---|---|
| Modèles de quêtes | 20 | `grep -c "check: (l" front/src/services/quest.service.js` |
| XP d'une quête, bonus des trois | 500, 1000 | `grep -nE "(QUEST\|BONUS)_XP +=" front/src/services/quest.service.js` |
| Multiplicateurs de streak | 1 à 7 | `grep -n -A9 "STREAK_MILESTONES = " front/src/services/stats.service.js` |
| Minutes par coffre, niveau minimal | 120, 11 | `grep -nE "^const (CHEST\|MIN_LEVEL)" back/services/workout.service.js` |
| Chances par rareté d'un coffre | 60, 25, 12, 3 % | `grep -nE "weight\|rarity" back/services/chest.service.js` |
| Bonus Multi | 15, 25, 35, 50 % | `grep -rnE "15.*25.*35.*50" back/models back/controllers` |
| Filleuls récompensés par parrain | 10 | `grep -n "MAX_REWARDED_REFERRALS =" back/services/referral.service.js` |
| Signalements par jour et par compte | 5 | `grep -n "MAX_REPORTS_PER_DAY =" back/controllers/moderation.controller.js` |
| Fichiers de dessins, deux par mouvement | 176 | `ls front/public/exercices/*.webp \| wc -l` |
| Limites de requêtes, par 15 minutes | 300, 20 | `grep -nE "windowMs\|limit:" back/middleware/rateLimit.middleware.js` |
| Durées de conservation, en jours | 30, 90, 30, 7, 183 | `grep -n "const DAYS" back/services/purge.service.js` |

## Tests

Le nombre de tests change à chaque lot. Il est donné, avec sa date et sa commande, dans le [journal des preuves](certification/journal-des-preuves.md).

| Mesure | Commande |
|---|---|
| Suites et tests du back | `cd back && npm test` |
| Suites, tests et couverture du front | `cd front && npm run test:coverage` |
| Test de fumée | `cd e2e && npm run build && npm test` |
| Versions des dépendances | `npm ls --depth=0`, dans `back/`, `front/` ou `e2e/` |
