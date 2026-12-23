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

## 2026-12-14 : audit des dépendances dans la CI (#56)

Sur `develop`, l'étape d'audit passe dans les deux jobs depuis la mise à jour de #57 (`gh run view 49303016710`).

J'ai aligné le front sur le seuil du back (`high`), planifié l'audit chaque lundi et fait tourner les deux jobs quand `ci.yml` change.

Vérifications en local :

- `npx npm@10 audit --omit=dev --audit-level=high` : code 0 dans le back et le front
- `actionlint .github/workflows/ci.yml` : aucune erreur
- `npm test` : front 250 sur 250, back 536 sur 536 au second passage. Au premier, un test a dépassé le délai de 30 s (#88)

La CI passe sur `develop` après la fusion ([exécution](https://github.com/ClemLy/Athly/actions/runs/49311982973)). Reste à vérifier : l'exécution planifiée depuis `main`.

Preuve : [#56](https://github.com/ClemLy/Athly/issues/56).

## 2026-12-14 : configuration de Dependabot (#58)

J'ai ajouté `.github/dependabot.yml` : npm pour `back/` et `front/`, actions GitHub, chaque lundi à 08h00 UTC, PR vers `develop`. Les mises à jour mineures et les correctifs sont groupés par dossier, les majeures restent séparées, 5 PR ouvertes au maximum. `react`, `react-dom` et `react-native` sont ignorés. Pour les autres paquets dont le SDK Expo fixe la version, seuls les correctifs sont proposés.

Vérifications en local :

- validation avec le schéma `https://json.schemastore.org/dependabot-2.0.json` (bibliothèque Python `jsonschema`) : aucune erreur
- `gh label list` : les étiquettes du fichier existent
- `npx expo install --check` dans `front/` : dépendances à jour. Liste des paquets ignorés établie d'après `expo/bundledNativeModules.json`
- `npm test` : front 250 sur 250, back 536 sur 536 au dernier passage. Des passages précédents en local ont échoué (délais dépassés, deux arrêts de Node), suivi dans #88. La CI de `develop` passe la suite ([exécution](https://github.com/ClemLy/Athly/actions/runs/49311982973))

Reste à vérifier sur GitHub : Dependabot ne lit ce fichier que sur `main`. Aucune PR n'a encore été ouverte.

Preuve : [#58](https://github.com/ClemLy/Athly/issues/58).

## 2026-12-14 : fusion dans la mauvaise branche

La PR [#94](https://github.com/ClemLy/Athly/pull/94) a été fusionnée dans `main` au lieu de `develop`. La fusion est annulée par la PR [#107](https://github.com/ClemLy/Athly/pull/107) et la branche est fusionnée dans `develop` par la PR [#108](https://github.com/ClemLy/Athly/pull/108).

## 2026-12-14 : sauvegarde et restauration de MongoDB (#64)

J'ai écrit la [procédure](../exploitation/sauvegarde-mongodb.md), deux scripts `mongosh` (comptage, neutralisation de la copie) et un test d'XP, puis répété sauvegarde et restauration sur des données fictives : [rapport](preuves/2026-12-14-repetition-restauration.md).

Le test montre que la synchronisation peut faire baisser l'XP, et que le calcul de `xpFloor` la sous-estime (#109, décision 0001).

Reste à faire : la sauvegarde de production et l'essai de restauration avec cette archive.

## 2026-12-15 : XP à la synchronisation (#109)

J'ai corrigé le calcul de `xpFloor` (seul le dernier ajout du serveur est retranché) et l'XP du compte vaut maintenant le maximum entre la somme de l'historique et `xpFloor`, avant le plafond d'ancienneté. J'ai supprimé le seuil de 200 XP et 2 % sur l'entrée de complément de l'application. La décision 0001 est acceptée.

Tests : back 543 sur 543, front 252 sur 252, lint du back sans erreur. Six tests ajoutés au back (historique complet, partiel, dernière séance comptée deux fois, nouvel appareil, suppression d'une séance récente et d'une ancienne), plus un test du plafond et un test front sur l'entrée de complément. Trois tests existants changent de valeur.

Prévu, non fait : réparation des `xpFloor` déjà enregistrés (scripts de simulation écrits, jamais lancés sur des données réelles).

Preuve : [rapport](preuves/2026-12-15-plancher-xp.md), [#109](https://github.com/ClemLy/Athly/issues/109).


## 2026-12-15 : sauvegarde de MongoDB avec un serveur 8.0 (#64)

J'ai installé `mongodb-community@8.0` (8.0.40) et refait la répétition de restauration sur des données fictives : 25 documents restaurés, comptes et index identiques, XP de 3684 dans les quatre cas. La procédure indique que l'offre gratuite n'a pas de sauvegarde automatique et que les deux `mongodump` sont les seules copies.

J'ai aussi écrit `back/scripts/mongo/sauvegarde-production.sh` : une commande qui compte, sauvegarde, calcule l'empreinte SHA-256 et affiche un résumé, sans écrire l'URI. Essayé sur le serveur local 8.0.40 : sauvegarde réussie avec empreinte vérifiée, droits 700 sur le dossier et 600 sur les fichiers. Quatre échecs simulés (identifiants faux, hôte injoignable, dossier dans un dépôt Git, mauvaise base) s'arrêtent avec un message qui ne contient ni l'hôte ni les identifiants.

Le script propose `athly` quand l'URI n'a pas de nom de base, compte les documents de la base `test` et archive une seconde base si `SAUVEGARDE_BASE_SUPPLEMENTAIRE` est défini.

J'ai restauré l'archive réelle sur le serveur local 8.0.40 : 108 documents, 0 échec, comptes et index identiques au résumé, XP inchangée dans les quatre cas du script. Détail dans le rapport.

Reste à faire : décider si la base `test` mérite une archive.

Preuve : [rapport](preuves/2026-12-15-repetition-restauration-8-0.md), [#64](https://github.com/ClemLy/Athly/issues/64).

## 2026-12-15 : restauration vers une base de répétition (#64)

J'ai écrit `back/scripts/mongo/restaurer-staging.sh` et `neutraliser-staging.js` : restauration d'une archive vers la base `athly_staging` avec `--nsFrom` et `--nsTo`, effacement des jetons de notification, comptage. Le script refuse toute autre base, en particulier `athly` et `test`.

Essai sur le serveur local 8.0.40 avec des données fictives : 25 documents restaurés, jetons effacés, comptes identiques ; URI visant `athly` ou `test` refusée ; archive absente refusée ; la base source reste inchangée. Le script contrôle la connexion avec `mongosh` avant la restauration et ajoute `serverSelectionTimeoutMS` et `connectTimeoutMS` à 15 s dans l'URI : un hôte qui ne répond pas arrête le script en 15,3 s, un port fermé en 0,3 s, sans afficher l'hôte ni les identifiants. Il refuse `ATHLY_STAGING`, `Athly_Staging`, un nom avec espace avant ou après, `athly`, `test` et un nom encodé en pourcentage.

Prévu, non fait : la restauration sur le cluster et la création du service de répétition.

## 2026-12-15 : outils de répétition et squelette du cahier de recettes (#64, #71)

J'ai ajouté à `neutraliser-staging.js` une étape facultative qui fixe un mot de passe de test sur un compte de `athly_staging` (variables `STAGING_COMPTE_TEST` et, pour `restaurer-staging.sh`, `STAGING_MOT_DE_PASSE_TEST` ou saisie sans écho). Aucune valeur n'est dans le dépôt. J'ai écrit `corriger-index-referralcode.js`, qui recrée l'index `referralCode` en unique et sparse.

Essais sur le serveur local 8.0.40 avec des données fictives : le hash enregistré vérifie le mot de passe de test, la base source reste inchangée, un mot de passe de moins de 8 caractères est refusé. L'index est recréé sur `athly_staging` et sur une base nommée explicitement, rien ne change au second passage, `athly`, `test` et une URI qui ne correspond pas à la base demandée sont refusées, des codes en double bloquent la recréation.

J'ai écrit le squelette du [cahier de recettes](../recette/cahier-de-recettes.md) : 32 cas, aucun joué.

Prévu, non fait : la restauration et les contrôles sur la base de répétition.


## 2026-12-15 : premiers cas du cahier de recettes sur la répétition (#71)

J'ai joué sur l'environnement de répétition (commit cf4fc14, base restaurée de la sauvegarde du jour) la connexion avec un compte existant, l'affichage de l'accueil, des séances, des stats, du social et du profil, et j'ai vérifié que le site n'appelle que l'API de répétition. 7 cas, 6 OK et 1 anomalie, renseignés dans le [cahier de recettes](../recette/cahier-de-recettes.md). L'anomalie : « Récents » affiche une entrée au libellé `[DEBUG:XP]`, issue [#114](https://github.com/ClemLy/Athly/issues/114). Les 31 autres cas ne sont pas joués. Aucune capture n'est jointe à ces 7 cas.

## 2026-12-15 : parcours de séance sur la répétition (#71)

J'ai joué sur l'environnement de répétition (commit 1fa71fc, base restaurée de la sauvegarde du jour) une séance Jambes : 2 séries de squat à 60 kg x 10, fin à moins de 5 minutes (l'application prévient qu'aucune XP ni série ne sera comptée), puis fin à 5 min 23 s (+508 XP, dont 500 de la quête Forgeron, niveau supérieur atteint). La quête Titan de l'Acier ne se déclenche pas à 1,2 t, le record de squat à 60 kg s'affiche, et après un rechargement complet l'XP est cohérente avec celle d'avant. Le compte reste connecté après rechargement ; la séance en cours après rechargement n'est pas testée. Pour SEA-02, l'XP après coup n'est pas vérifiée.

8 cas joués, 7 OK et 1 anomalie, renseignés dans le [cahier de recettes](../recette/cahier-de-recettes.md) (SEA-02, SEA-04, XP-01, QUE-01, REC-01, PER-01, PER-02, AFF-06). Anomalie : sur l'écran de fin, le compteur affiche « +0 XP » avant de monter à « +508 », issue [#116](https://github.com/ClemLy/Athly/issues/116). J'ai ajouté au cahier quatre cas : connexion avec un email sans compte (CON-05), route protégée sans jeton (CON-06) et avec jeton invalide (CON-07), fermeture des 14 routes de test (ROU-02, #60). Aucune capture n'est jointe.

## 2026-12-15 : connexion, jetons et routes de test sur la répétition (#71, #60)

J'ai joué sur l'environnement de répétition (commit 1fa71fc) : un email sans compte renvoie 401 `INVALID_CREDENTIALS` (CON-05), une route protégée renvoie 401 sans jeton (CON-06) et avec un jeton invalide (CON-07, code d'erreur exact non relevé), un email mal formé renvoie 400 `VALIDATION_ERROR` (CON-08, cas ajouté). Les routes de test répondent 404 sur la répétition (ROU-01).

ROU-02 est partiel : les 14 routes POST sous `/api/debug` répondent 404 `NOT_FOUND` sans jeton. Le test avec un jeton valide n'est pas fait.

Non testé : la production. ROU-01 et ROU-02 ne disent rien de l'API de production.

6 cas joués, 5 OK et 1 partiel. Le cahier compte 49 cas : 18 OK, 1 partiel, 2 anomalies, 28 non joués (comptage par script des lignes du tableau).

## 2026-12-15 : routes de test avec jeton, déconnexion, réglages (#71, #60)

J'ai rejoué ROU-02 sur l'environnement de répétition (commit f9355e9) : les 14 routes POST sous `/api/debug` répondent 404 `NOT_FOUND` sans jeton et avec un jeton valide. Le cas passe de partiel à OK.

J'ai ajouté et joué deux cas : déconnexion puis reconnexion (CON-09) et réglages sans outil de debug (AFF-07). Les deux sont OK.

Non testé : l'API de production. Je lancerai moi-même la commande de vérification, elle n'a pas encore été exécutée. #60 reste ouverte pour cette raison.

Le cahier compte 51 cas : 21 OK, 2 anomalies, 28 non joués (comptage par script des lignes du tableau).

## 2026-12-15 : limite d'XP du jour sur la répétition (#71)

J'ai joué XP-02 sur l'environnement de répétition (commit f9355e9) : avec trois séances de plus de 5 minutes le même jour, les deux premières donnent de l'XP et la troisième affiche +0 XP avec le message de limite du jour. L'XP et le niveau sont identiques après rechargement. Le cas est OK.

Le cahier compte 51 cas : 22 OK, 2 anomalies, 27 non joués (comptage par script des lignes du tableau).

## 2026-12-15 : suppression d'une séance sur la répétition (#71)

J'ai joué XP-04 sur l'environnement de répétition : supprimer la séance du jour sans XP laisse l'XP inchangée ; supprimer la séance du jour avec 3 XP baisse l'XP d'exactement 3 sans changer le niveau ; le nombre de séances baisse de 1 à chaque suppression. Le plancher n'est pas en jeu pour ce compte, donc le cas ne montre pas qu'il retient l'XP.

La baisse de 3 XP est enregistrée côté serveur, confirmé par XP-03 (entrée suivante). Le cas XP-04 est partiel : la baisse exacte de 3 XP et sa confirmation côté serveur sont démontrées, le plancher reste à démontrer avec `plancher-xp.js` sur une copie (la suppression ne doit pas descendre sous l'XP déjà acquise).

Le cahier compte 51 cas : 23 OK, 2 anomalies, 26 non joués (comptage par script des lignes du tableau).

## 2026-12-15 : connexion depuis un nouvel appareil sur la répétition (#71)

J'ai joué XP-03 sur l'environnement de répétition (pointe de develop 31c9a89) : après avoir vidé le stockage local du navigateur, équivalent d'un nouvel appareil, et m'être reconnecté, l'historique, le niveau et l'XP sont restaurés à l'identique de ce qui était affiché avant, sans baisse. Le cas est OK.

Ce résultat confirme que la baisse de 3 XP de XP-04 est enregistrée côté serveur.

Le cahier compte 51 cas : 23 OK, 1 partiel (XP-04), 2 anomalies, 25 non joués (comptage par script des lignes du tableau).

## 2026-12-15 : classement sur la répétition (#71)

J'ai joué deux cas sur l'environnement de répétition (pointe de develop 31c9a89), tous deux partiels.

CLA-01 : le classement entre amis de la semaine s'affiche avec l'utilisateur et ses amis, classé par XP. Le montant d'XP de la semaine de l'utilisateur est à vérifier : il ne correspond pas aux séances du jour.

CLA-02 : un compte avec une demande d'ami en attente n'apparaît pas dans le classement. Les autres cas de non-amis ne sont pas testés.

AMI-01 n'est pas joué : les amis actuels viennent de l'outil de debug, le parcours réel demande un second compte de test.

Le cahier compte 51 cas : 23 OK, 3 partiels (XP-04, CLA-01, CLA-02), 2 anomalies, 23 non joués (comptage par script des lignes du tableau).

## 2026-12-15 : entrées de test hors synchronisation et hors affichage (#114)

J'ai marqué les entrées des outils de test (`debug: true`, en plus des quatre libellés exacts pour les anciennes). L'application ne les envoie plus au compte, ne les reprend plus à la récupération et ne les affiche ni dans « Récents », ni dans les séances, ni dans les séries. Le serveur ignore celles qu'un ancien client envoie, ne les renvoie pas et les exclut de la somme d'XP de l'historique ; le plancher d'XP est inchangé. L'XP locale de l'appareil qui les a créées continue de les compter.

J'ai écrit `back/scripts/mongo/nettoyer-entrees-debug.js` : dry-run par défaut, un seul compte, base nommée explicitement, archive du jour vérifiée avant d'écrire, entrées marquées `deleted: true` et `data: null`, XP du compte non modifiée. Essayé sur un serveur local 8.0.40 avec des données fictives : comptage en dry-run, marquage, seconde passe sans effet, refus de `athly` et `test`, d'une URI d'une autre base, d'un compte inconnu, d'une archive absente et d'une empreinte différente. Rien n'a été lancé contre une base du cluster.

Tests : back 549 sur 549 (`npm test`), front 265 sur 265 (`npx jest --runInBand`), lint du back sans erreur. Six tests ajoutés au back, treize tests au front. Le front n'a pas de commande de lint.

Décision 0001 complétée : effet du nettoyage sur l'XP et le niveau, deux options à trancher.

Prévu, non fait : le script sur `athly_staging`, le rejeu d'AFF-01 (AFF-08, non joué) après déploiement.

Preuve : [décision 0001](../decisions/0001-xp-a-la-synchronisation.md), [#114](https://github.com/ClemLy/Athly/issues/114).

## 2026-12-15 : XP affichée comptait encore les entrées de test (#114)

Après le déploiement du correctif sur la répétition, l'XP affichée dépassait celle du serveur d'un montant égal à l'XP de l'ancienne entrée de test. Cause : l'application calculait l'écart d'XP du compte sans les entrées de test, mais son total affiché les comptait encore quand elles restaient dans le stockage local. L'entrée de complément et l'entrée de test s'ajoutaient donc.

J'ai fait calculer l'XP affichée sans ces entrées (`totalSyncableXP`), comme l'XP envoyée au serveur. J'ai ajouté trois tests front (appareil qui garde l'entrée, appareil au stockage vide, plancher inférieur à la somme) et un test back (grosse entrée déjà enregistrée, plancher inchangé). Les outils de test d'XP et de niveau ne modifient plus l'XP affichée.

Constat lié : tant que la somme de l'historique reste sous `xpFloor`, une nouvelle séance n'augmente pas l'XP du compte. Issue [#124](https://github.com/ClemLy/Athly/issues/124).

Prévu, non fait : rejouer le cas sur la répétition après déploiement.

Preuve : [décision 0001](../decisions/0001-xp-a-la-synchronisation.md), [#114](https://github.com/ClemLy/Athly/issues/114).

## 2026-12-15 : rejeu d'AFF-01 et XP affichée après le correctif de #114 (#71, #114)

J'ai rejoué sur l'environnement de répétition (pointe de develop 230c8ac, après la fusion du correctif d'affichage de l'XP) l'affichage de l'accueil : l'entrée de test a disparu de « Récents », de « Séances » et de l'historique des Stats. AFF-01 passe de l'anomalie à OK, et AFF-08, qui prévoyait ce rejeu, est OK.

J'ai ajouté XP-05 : l'XP affichée par l'application égale celle que renvoie `GET /api/users/me`. Le cas est OK.

Le cahier compte 53 cas : 26 OK, 3 partiels (XP-04, CLA-01, CLA-02), 1 anomalie (AFF-06), 23 non joués (comptage par script des lignes du tableau).

Prévu, non fait : le nettoyage des entrées déjà sauvegardées (script écrit, non lancé sur une base du cluster), le choix d'option de la décision 0001, #124.

Preuve : [cahier de recettes](../recette/cahier-de-recettes.md), [#114](https://github.com/ClemLy/Athly/issues/114).

## 2026-12-15 : nettoyage des entrées de test, option 2 (#124)

Option 2 de la décision 0001 retenue : l'XP des entrées de test est retranchée du plancher du seul compte concerné, au moment de la bascule, sur la copie restaurée. La décision est mise à jour.

J'ai ajouté `OPTION_XP=2` à `back/scripts/mongo/nettoyer-entrees-debug.js`. L'XP des entrées nettoyées est retranchée de `xpFloor` sans descendre sous zéro. L'XP du compte devient le maximum entre la somme des vraies séances et le nouveau plancher, sans dépasser l'XP actuelle, avec niveau et rang recalculés. Sans l'option, le script ne touche pas à l'XP. Dry-run par défaut, une seule passe efficace, refus de `athly`, `test`, d'une URI d'une autre base, d'une option inconnue, d'un compte inconnu, d'une archive du jour absente ou modifiée.

J'ai écrit `back/scripts/mongo/essai-nettoyer-entrees-debug.sh`, qui monte un serveur local sur des données fictives. Résultat : 22 vérifications réussies, 0 en échec (`bash back/scripts/mongo/essai-nettoyer-entrees-debug.sh`). Lint du back sans erreur.

Prévu, non fait : le script sur `athly_staging` puis sur la base de la nouvelle API, avec `OPTION_XP=2`.

Preuve : [décision 0001](../decisions/0001-xp-a-la-synchronisation.md), [#124](https://github.com/ClemLy/Athly/issues/124).


## 2026-12-16 : préparation de la bascule, phase A (#64, #79, #82, #85)

Les fonctionnalités inachevées sont masquées par des drapeaux dans `front/src/constants/features.js` : bouton Google (#82), réglages d'unités (#79). Le message indiquant que la version web n'a pas encore de rappels reste affiché (#85).

J'ai écrit `back/scripts/mongo/restaurer-bascule.sh`, qui restaure une archive dans une base nommée par `BASE_CIBLE`, sans neutralisation. Il refuse `athly`, `test`, les bases système, une URI d'une autre base, une archive sans empreinte et une cible non vide. Seule la syntaxe est vérifiée (`zsh -n`), le script n'a pas été lancé.

Le front n'a plus d'adresse d'API de repli : un build de production sans `API_URL` affiche une erreur au démarrage. J'ai vérifié l'écran sur un build web local sans `.env`, dans Chrome sans interface.

Tests : front 272 réussis sur 272 (`cd front && npx jest --runInBand --forceExit`), back 550 sur 550 (`cd back && npm test`), lint du back sans erreur (`npm run lint`).

Prévu, non fait : la restauration sur la base de la nouvelle API, la création des variables d'environnement chez les hébergeurs, la mise en production.

## 2026-12-16 : mise en production (#132, #60, #81)

J'ai réintégré `main` dans `develop` par une fusion de stratégie `ours`, sans changement de contenu (#129), puis fusionné `develop` dans `main` (#130). La CI de `main` est passée sur ce commit (`gh run list --branch main`).

J'ai créé une base de production séparée et un utilisateur de base limité à cette seule base. J'y ai restauré une sauvegarde faite le jour même, avec un contrôle des comptages avant et après.

J'ai créé un nouveau service API chez l'hébergeur et un nouveau projet front, construits tous les deux depuis `main`. L'ancien service et l'ancienne base sont conservés intacts pour le retour arrière.

Sur la production, les 14 routes de test répondent 404 depuis la PWA, sans jeton. Le cas avec un jeton valide n'y est pas testé.

La durée de session est fixée à 7 jours ([décision 0002](../decisions/0002-duree-session-jwt.md)).

Preuve : [#130](https://github.com/ClemLy/Athly/pull/130), [cahier de recettes](../recette/cahier-de-recettes.md), [#132](https://github.com/ClemLy/Athly/issues/132).

## 2026-12-16 : vérification de la production (#132, #60, #135)

Sur la PWA de production, après une séance réelle de plus de 5 minutes, l'XP affichée égale celle du serveur et le niveau est cohérent (XP-05).

Les 14 chemins sous `/api/debug` répondent 404 sans jeton (ROU-01). Avec un jeton valide, `give-chests` répond aussi 404 ; les autres routes n'ont pas été essayées avec un jeton sur la production (ROU-02).

Les e-mails passent par Brevo sur le port 2525 : Render bloque les ports SMTP 25, 465 et 587 sur son offre gratuite depuis septembre 2025. Sur un port différent de 465, le code se connecte en STARTTLS. L'e-mail de réinitialisation de mot de passe a été reçu sur une boîte de test.

Limites connues :

- l'expéditeur Brevo partagé a une réputation faible chez certains fournisseurs (Yahoo). Piste : un domaine propre authentifié (SPF, DKIM, DMARC) ;
- signalement d'un chrono de séance qui n'avance pas quand l'onglet est en arrière-plan. À la lecture du code, la durée est calculée depuis l'heure de début. Non reproduit, à vérifier (#135).

Preuve : [cahier de recettes](../recette/cahier-de-recettes.md), [#60](https://github.com/ClemLy/Athly/issues/60), [#135](https://github.com/ClemLy/Athly/issues/135).

## 2026-12-16 : sauvegarde et restauration de la base de production (#133)

`sauvegarde-production.sh` accepte `BASE_CIBLE` et nomme l'archive d'après la base. `restaurer-bascule.sh` lit la base source dans l'archive et la renomme vers `BASE_CIBLE`.

J'ai écrit `back/scripts/mongo/essai-sauvegarde-restauration.sh`, sans base de données : 39 vérifications réussies, 0 en échec (`bash back/scripts/mongo/essai-sauvegarde-restauration.sh`). J'ai aussi enchaîné une sauvegarde et une restauration avec `mongodump` et `mongorestore` sur un serveur local et des données fictives : les comptages sont identiques.

Prévu, non fait : la première sauvegarde de la base de production et un essai de restauration avec cette archive.

Preuve : [#133](https://github.com/ClemLy/Athly/issues/133).

## 2026-12-16 : test des routes de test fermées (#60)

J'ai écrit `back/tests/debugRoutesFermees.test.js`. Il lit les routes dans `debug.routes.js`, vérifie qu'il y en a 14, et que chacune répond 404 sans jeton et avec un jeton valide, avec `NODE_ENV=production` puis sur un hébergeur Render sans cette variable. Hors production, chacune demande un jeton, ce qui montre que le 404 vient du verrou.

Résultat : 44 tests réussis sur 44 (`cd back && npx jest tests/debugRoutesFermees.test.js`). Avec le verrou retiré à la main, 28 échouent.

Sur l'API déployée, l'essai avec un jeton valide n'a porté que sur `give-chests` (ROU-02).

Preuve : [#60](https://github.com/ClemLy/Athly/issues/60).

## 2026-12-16 : tests instables du back (#88)

Cause : sur macOS, une partie des requêtes des tests arrivait à un autre programme qui tenait le même port sur `127.0.0.1`. Les tests passent maintenant par un serveur ouvert sur cette adresse. La suite a réussi cinq fois de suite, 595 tests sur 595 (`cd back && npm test`).

Preuve : [rapport](preuves/2026-12-16-tests-instables.md), [#88](https://github.com/ClemLy/Athly/issues/88).

## 2026-12-16 : inscription et XP sur la production (#71, #124)

Inscription avec une adresse neuve sur la PWA de production : le mail de vérification arrive par Brevo et le compte est vérifié (INS-01, INS-04 partiel : le refus d'un mauvais code n'est pas essayé).

Sur deux boîtes Yahoo testées, un mail envoyé n'est pas arrivé sur l'une (l'autre l'a reçu). La cause n'est pas établie et la livraison n'est pas confirmée dans les journaux de l'expéditeur partagé. Piste : un domaine propre authentifié (SPF, DKIM, DMARC).

Séance de plus de 5 minutes sur un compte neuf : l'XP affichée est celle du serveur et elle tient après rechargement (XP-05). La perte d'XP décrite dans #124 ne se reproduit pas sur un compte neuf. La cause sur un compte plus ancien reste non établie.

Preuve : [cahier de recettes](../recette/cahier-de-recettes.md), [#124](https://github.com/ClemLy/Athly/issues/124).

## 2026-12-17 : l'XP annoncée redescend après la synchronisation (#124)

J'ai fait tourner le client de l'application (ajout de séance, envoi immédiat du total, file de synchronisation, maintenance de l'historique) contre le serveur du back, avec une base en mémoire et des valeurs fictives. Aucune base réelle n'a été utilisée.

Hypothèses testées :
- Complément « XP déjà gagnée » réduit après coup : confirmée. Quand la somme des vraies séances est sous `xpFloor`, le serveur monte à la réception de la séance (somme avec l'ancien complément), puis revient à `xpFloor` quand le complément réduit arrive. Le total local ne bouge pas : la séance est absorbée par le plancher, comme décrit dans la décision 0001.
- Entrées de test exclues de la somme : écartée comme cause du retour. Elles sont exclues côté serveur, le comportement est le même avec ou sans elles.
- Séance supprimée entre deux synchronisations : écartée. Le plancher maintient l'XP, sans retour supplémentaire.
- Ordre ou concurrence des deux requêtes : écartée. Quinze essais avec envoi du total et de la file en parallèle donnent la même valeur finale.
- Calcul de `xpFloor` au mauvais moment : écartée sur un compte sans plancher (XP gardée) et sur un compte avec plancher déjà posé.

Non expliqué : un compte dont `xpFloor` serait réellement inférieur à la somme des vraies séances. Dans ce cas je n'observe aucun retour. Il faut comparer, sur le compte concerné, le plancher et la somme calculée sans l'entrée de complément.

Je n'ai pas changé le code : corriger ce comportement modifie la règle de la décision 0001 (une séance n'augmente pas l'XP tant que la somme reste sous `xpFloor`). Options à trancher :
- l'écran de fin n'annonce pas de gain tant que la somme reste sous `xpFloor` ;
- le complément ne baisse que pour les séances reconstruites, pas pour les séances nouvelles (l'XP monte alors au-dessus du plancher, la décision change) ;
- ne rien changer et le documenter dans l'application.

Tests ajoutés : `back/tests/cloud.test.js` (trois cas, séquence d'envoi avec complément) et `front/src/services/__tests__/historyRecovery.test.js` (deux cas, réduction du complément). Ils décrivent le comportement actuel.

Preuve : [#124](https://github.com/ClemLy/Athly/issues/124), [décision 0001](../decisions/0001-xp-a-la-synchronisation.md).

## 2026-12-17 : gain absorbé par le plancher sur l'écran de fin de séance (#124)

Le script `plancher-xp.js` additionne toutes les entrées d'historique non supprimées, y compris l'entrée de complément et les entrées de test. Le serveur exclut les entrées de test. Quand le complément est à jour, la somme du script égale le plancher et le compte est classé « supérieur ou égal ». Elle dépasse le plancher quand une séance est arrivée avant la réduction du complément, ou quand des entrées de test sont sauvegardées. Le résumé « plancher inférieur à la somme » peut donc venir de cette différence de calcul. Je n'ai lu aucune base : l'explication n'est pas vérifiée sur le compte concerné.

Correctif côté application : `accountXpGain` (historyRecovery.service.js) retire du gain le montant du complément. L'écran de fin n'affiche que le gain ajouté à l'XP du compte et un texte court quand une part est absorbée. Le serveur, l'API et la décision 0001 ne changent pas.

Tests : quatre cas pour `accountXpGain`, écrits avant le correctif (ils échouaient avec « accountXpGain is not a function »), et trois cas pour les phrases de `absorbedXpMessage`, dans `historyRecovery.test.js`. L'écran n'a pas été ouvert dans un navigateur.

## 2026-12-17 : chrono de séance en arrière-plan (#135)

Lecture du code : le chrono est calculé depuis l'heure de début à chaque tick. La valeur affichée, la vérification des 5 minutes et la durée envoyée au serveur venaient pourtant du dernier tick. Quand les minuteurs sont suspendus (onglet masqué, navigateur intégré), ce tick reste en retard jusqu'à la reprise. Le serveur applique ses seuils (5 et 15 minutes) à la durée envoyée par l'application.

Test avec minuteurs simulés (`front/src/utils/__tests__/sessionClock.test.js`) : après 60 s puis une suspension de 10 minutes, le dernier tick vaut 60 s alors que la durée réelle est de 660 s. Je n'ai pas reproduit l'écart dans un navigateur : l'observation d'origine (un seul essai dans le navigateur intégré d'une app de bureau) n'est pas rejouée.

Correctif : `createSessionClock` (`front/src/utils/sessionClock.js`). L'écran relit l'heure au retour au premier plan et au moment de valider la séance, pour la vérification des 5 minutes et la durée envoyée. Le serveur et l'API ne changent pas.

Prévu, non fait : un essai dans un navigateur avec un onglet masqué plus de 5 minutes.

## 2026-12-17 : politique de release et blocs de la V2 (#147)

J'ai écrit la décision 0003 : `main` reçoit `develop` pour un défaut touchant la production ou en fin de bloc, les tags rc sont posés aux jalons ou en fin de bloc, la v2.0.0 sort à la sortie officielle. J'ai écarté la fusion après chaque correction et la fusion aux seuls jalons.

Prévu, dans cet ordre, une issue par bloc, aucun n'est commencé :
1. Domaine propre et connexion Google (#148, lie #82).
2. Notifications dans la PWA (#149, lie #85).
3. Revue de l'expérience utilisateur écran par écran (#150).
4. Retouche du rendu de l'application et des cadres (#151, dépend de #150).
5. Revue du tutoriel (#152, dépend de #150 et #151).

Les blocs 3 à 5 s'enchaînent car chacun reprend les constats du précédent. Les blocs 1 et 2 passent avant pour ne pas relire des écrans qui vont changer.

Rattachement aux jalons (milestones GitHub), état au 2026-12-17 :
- M0, 14/02/2027, 15 issues ouvertes : #55, #56, #58 (Dependabot), #61, #62, #63, #67 (accessibilité, déplacée depuis M1), #71 (déplacée depuis M1), #87, #92, #109, #116, #124, #135 et #153 (entretiens avec des utilisateurs).
- M1, 30/04/2027, 19 issues ouvertes : #59, #65, #66, #68 (accessibilité, page de connexion), #69, #70, #72, #80, #81, #82, #85, #143, #146, les cinq blocs #148 à #152 et #154. #154 « Sortie officielle de la v2 » regroupe la v2.0.0 (app.json, package.json, lockfiles), le CHANGELOG (#59), `eas.json`, le domaine propre (#148), le nettoyage de la base de production, le nouveau compte et le tag v2.0.0.
- M2, 07/07/2027 : dossiers et supports d'oral, corrections issues de l'usage réel, pas de nouvelle fonctionnalité.
- M3, 13/08/2027 : gel, sauf défaut bloquant.

#147 (politique de release) n'a pas de jalon.

L'usage réel avec des amis, de février à avril, se fera sur une pré-version. Les données de cette période pourront être nettoyées à la sortie officielle.

Preuve : [décision 0003](../decisions/0003-politique-de-release.md), [#147](https://github.com/ClemLy/Athly/issues/147).

## 2026-12-17 : rééquilibrage du jalon M0 (#87)

M0 se termine le 14/02/2027. J'ai comparé le reste à faire de ses issues ouvertes au temps disponible. Les charges ci-dessous sont mes estimations de reste à faire, pas des mesures. Je n'ai qu'un écart mesuré entre estimation et réel (#56 : 0,5 jour estimé, 0,1 réel), donc pas d'historique pour les corriger.

Temps disponible : 59 jours, soit un peu plus de 8 semaines. Je compte 3 jours par semaine au plus, 1,5 jour sur les deux semaines de fêtes, et 20 % de marge pour les imprévus et la recette. Cela donne environ 18 jours utiles. À 2 jours par semaine, avec 1 jour sur les semaines de fêtes, cela donne environ 12 jours utiles. Je n'ai pas encore fixé laquelle des deux hypothèses je retiens.

Avant : 15 issues ouvertes en M0, environ 15 jours (de 10 à 24). Le cas haut ne tient pas dans 18 jours.

Changements :
- #67 (accessibilité à la main) passe en M1, rattachée au bloc revue de l'expérience utilisateur (#150). L'accessibilité est traitée avec la revue UX sur les mêmes écrans. L'audit ne se fait donc plus avant le 14/02/2027 : il suit les blocs 1 et 2.
- #116 (compteur « +0 XP » de l'écran de fin) passe en M1, rattachée à #150. Elle est cosmétique.
- #58 (Dependabot) est fermée : des PR s'ouvrent sur `develop` (#99, #104) et la fréquence et le périmètre sont écrits dans `.github/dependabot.yml`.
- #124 : les critères sont réécrits. La décision 0001 est conservée. L'issue reste ouverte tant que l'écran de fin n'a pas été vu en conditions réelles.

Issues vérifiées et laissées ouvertes :
- #56 : le seuil commun et le calendrier de l'audit sont dans `ci.yml` sur `main`. Aucune exécution planifiée n'a encore eu lieu.
- #55 : le projet est privé et les modèles sont sur `main`. Plusieurs issues n'ont pas de charge estimée, dont #116, #124, #135, #143, #146, #148 à #154.
- #87 : la section « Décision » est vide, et l'effet sur le planning écrit (#82 et #85 sortent du planning) ne correspond plus à leur rattachement à M1.

Après : 12 issues ouvertes en M0, environ 10 jours (de 7 à 16), dans la limite de 18 jours utiles. À 12 jours utiles, le cas central tient avec peu de marge et le cas haut ne tient pas.

Prévu, non fait : choix de l'hypothèse de temps, et décision sur #153 ou #63 si ce sont 2 jours par semaine.

Preuve : [#87](https://github.com/ClemLy/Athly/issues/87), [#124](https://github.com/ClemLy/Athly/issues/124), [#67](https://github.com/ClemLy/Athly/issues/67), [#116](https://github.com/ClemLy/Athly/issues/116), [#58](https://github.com/ClemLy/Athly/issues/58).

## 2026-12-17 : découpage de M1 et M2, scénario B (#154)

J'ai classé les issues ouvertes de M1 selon le calendrier de ma proposition de certification : engagement, critère de bloc, ou souhait de V2. Le total de M1 dépassait le temps disponible entre le 14/02/2027 et le 30/04/2027, même à 3 jours par semaine. Les charges sont des estimations de reste à faire, pas des mesures.

Changements :
- Jalon « V2.1 après la certification », sans date. #80, #116, #143 et #146 y passent. Ce ne sont pas des engagements de la proposition.
- #151, #152 et #154 passent en M2. Le développement s'arrête le 31/05/2027 : ce qui n'est pas fini passe en V2.1.
- #149 : périmètre minimal, un seul type de notification, estimation ramenée de 5 à 3 jours. Le type reste à choisir.
- #81 : estimation ramenée de 1 à 0,5 jour. La décision 0002 est écrite et la durée de 7 jours est fixée en production. Il reste un test d'expiration du jeton et l'essai « une séance en cours survit à une reconnexion ».

M1 après découpage : #59, #65, #66, #67, #68, #69, #70, #72, #81, #148, #149 et #150, soit 25,5 jours. En début de M2 : #151, #152 et #154, soit 9,5 jours. Total : 35 jours.

Temps disponible, avec 20 % de marge pour les imprévus et la recette, sans semaine réduite :
- 14/02 au 30/04/2027, environ 11 semaines : environ 26 jours utiles à 3 jours par semaine, environ 17 à 2 jours par semaine.
- 14/02 au 31/05/2027, environ 15 semaines : environ 36 jours utiles à 3 jours par semaine, environ 24 à 2 jours par semaine.

Résultat du scénario B :
- À 3 jours par semaine, M1 tient en 25,5 jours pour 26 utiles. La fin de #154, donc la v2.0.0, tombe vers le 27/05/2027, avant le 31/05/2027, avec peu de marge.
- À 2 jours par semaine, M1 ne tient pas avant le 30/04/2027, et la v2.0.0 tomberait vers le 17/07/2027. Ce qui n'est pas fini le 31/05/2027 passe en V2.1.

Hypothèses : M0 se termine à temps, aucune semaine réduite entre le 14/02 et le 31/05/2027, et rien d'autre que ces issues. Je n'ai pas fixé si je travaille 2 ou 3 jours par semaine sur la période. Les dossiers et supports d'oral de mai et juin ne sont pas chiffrés et réduisent le temps disponible : les dates sont donc des minimums.

Preuve : [#154](https://github.com/ClemLy/Athly/issues/154), [#149](https://github.com/ClemLy/Athly/issues/149), [#81](https://github.com/ClemLy/Athly/issues/81).

## 2026-12-17 : supervision de la disponibilité (#62)

J'ai ajouté la route `GET /health/ready` : elle répond 200 quand la base répond à une requête de test, et 503 sinon, avec un délai de 3 secondes et sans détail sur la cause. `/health` seul ne détecte pas une base en panne. Six tests dans `back/tests/health.test.js` couvrent les deux routes, dont le 503 avec une connexion fermée et avec une requête de test qui échoue.

J'ai écrit `docs/exploitation/supervision.md` : périmètre (API, base, PWA), indicateurs, seuils (sonde toutes les 5 minutes, alerte après 2 échecs de suite, délai maximal de 30 secondes), mise en place, essai d'alerte et marche à suivre quand une alerte arrive.

Prévu, non fait : créer les sondes sur la production et recevoir une alerte de test. La date et le délai observé seront notés ici. Les captures du tableau et de l'e-mail seront conservées hors du dépôt public et apportées à part pour la soutenance. Les critères « les sondes tournent sur la production » et « une alerte de test est reçue » ne sont pas remplis.

Preuve : [procédure](../exploitation/supervision.md), [#62](https://github.com/ClemLy/Athly/issues/62).

## 2026-12-17 : droits, XP et récompenses (#61)

J'ai relu les routes qui lisent ou modifient l'XP, les récompenses ou les données d'un compte : séances, enregistrements d'exercices, sauvegarde, profil, cadre, vitrines, coffres, objets, trophées, titres, parrainage, social. Le serveur filtre déjà par compte sur les séances, les enregistrements et la sauvegarde, et il consomme les objets et les clés de façon atomique.

Un contrôle manquait : une forme ou une couleur de cadre réservée à un cosmétique Unique pouvait être équipée sans l'avoir débloqué. J'ai ajouté ce contrôle sur `PUT /api/users/me/frame` (403). Les deux tests de refus ont échoué avant la correction.

`back/tests/droitsXpRecompenses.test.js` ajoute :
- un test sans jeton et un test avec le jeton d'un compte supprimé pour chaque route protégée, lues dans les routeurs ;
- les séances et les enregistrements d'exercices d'un autre compte : lecture, suppression, brouillon, finalisation et clôture refusés ;
- la sauvegarde : deux comptes avec le même identifiant d'entrée restent séparés ;
- `PUT /api/users/me` : les champs d'XP, de niveau, d'inventaire et de vérification sont refusés ;
- `/inventory/claim`, l'usage d'un objet et l'ouverture d'un coffre sans le posséder ;
- la synchronisation des trophées et le cadre.

Résultat de `cd back && npm test` : 34 suites et 768 tests réussis, lint sans erreur. Quelques règles métier restent à trancher avant d'ajouter d'autres contrôles. Je ne les modifie pas dans ce lot.

Preuve : [#61](https://github.com/ClemLy/Athly/issues/61).

## 2026-12-17 : parrainage et vitrine de trophées (#61)

Parrainage : le coupon de niveau du parrain est donné quand le compte du filleul est vérifié, et au plus 10 filleuls sont récompensés par parrain. Le contrôle est dans `back/services/referral.service.js`. Il est appelé à la saisie du code, à la vérification de l'e-mail, à la réinitialisation du mot de passe et à la liaison avec un compte Google. Un marqueur sur le filleul garantit un seul traitement par filleul. Un filleul qui vérifie son compte plus tard déclenche le coupon à ce moment. Les récompenses du filleul et le reste de celles du parrain ne changent pas.

Vitrine de trophées : `PUT /api/users/me/showcase` limite la liste aux trophées du compte. Un trophée déjà affiché n'est retiré que si le client l'omet de la liste.

Limite connue : le serveur ne contrôle pas le niveau requis pour les cadres ordinaires, le catalogue restant dans l'application. L'enjeu est cosmétique seulement. Aucune copie du catalogue n'est faite côté serveur.

Tests : `back/tests/parrainageVitrine.test.js` (coupon avant et après vérification, une seule fois, limite de 10, vitrine). Deux tests existants de `deepIntegration` et `trophyUnification` ont été adaptés. Résultat de `cd back && npm test` : 35 suites et 781 tests réussis, `npm run lint` sans erreur. Le front n'est pas modifié.

Prévu, non fait : les comptes existants n'ont pas de marqueur. Leur traitement reste à décider.

Preuve : [#61](https://github.com/ClemLy/Athly/issues/61).

## 2026-12-17 : migration des comptes existants pour le parrainage (#61)

J'ai écrit `back/scripts/mongo/migrer-parrainage.js`. Il marque comme traités les filleuls enregistrés avant la limite de coupons et règle le compteur de chaque parrain sur le nombre de ses filleuls déjà récompensés, sans dépasser la limite. Les filleuls créés par l'outil de test sont marqués mais ne comptent pas. Le script lit l'URI dans une variable d'environnement, n'écrit rien sans `APPLIQUER=oui`, n'affiche aucune adresse, refuse d'appliquer sans archive du jour et ne trouve plus rien à faire à la seconde exécution.

`back/tests/migrationParrainage.test.js` lance le script avec mongosh sur la base en mémoire des tests : simulation sans écriture, application, limite, filleuls de test, idempotence, refus sans archive, commande de retour arrière de la procédure. La suite est ignorée sur une machine sans mongosh.

La procédure est dans [migration-parrainage.md](../exploitation/migration-parrainage.md) : sauvegarde, essai sur le staging, simulation, application, vérification, retour arrière.

Limite connue : le parrain reçoit toujours un `STREAK_FREEZE` par filleul, sans limite. Seul le coupon de niveau est limité.

Prévu, non fait : l'essai sur le staging, la migration de la production et le choix de la base nommée pour l'appliquer. Le script n'a été lancé sur aucune base réelle.

Preuve : [#61](https://github.com/ClemLy/Athly/issues/61).

## 2026-12-17 : correction de l'ordre de la migration du parrainage (#61)

J'ai corrigé la section « Ordre » de [migration-parrainage.md](../exploitation/migration-parrainage.md) : la migration est relancée juste après le déploiement pour marquer les filleuls inscrits avec l'ancien code entre-temps. J'ai retiré une phrase inexacte sur un filleul compté deux fois. Aucun test ni script modifié.

## 2026-12-17 : intervalles des sondes (#62)

J'ai fixé les intervalles dans [supervision.md](../exploitation/supervision.md) : 30 minutes pour l'API, 5 minutes pour la PWA, alerte après 2 échecs de suite, délai maximal de 30 secondes. L'intervalle de l'API vient de l'offre gratuite de l'hébergeur. Les sondes ne sont pas encore créées : les critères de #62 ne sont pas remplis.

## 2026-12-18 : passage à Node 24 (#92)

Node 20 n'est plus maintenu. J'ai fixé Node 24 dans la CI (`ci.yml`, les deux jobs), dans le champ `engines` du back et du front (`24.x`), dans les README et dans un fichier `.nvmrc` à la racine. Une seule version majeure est écrite dans le dépôt.

Vérifié en local avec Node 24.15.0 : `cd back && npm run lint && npm test` (36 suites, 788 tests réussis), `cd front && npm test` (25 suites, 289 tests réussis), `npm run build:web` terminé, `npm audit --omit=dev --audit-level=high` sans alerte bloquante dans les deux dossiers.

Prévu, non fait : relever une exécution de la CI de `develop` sans l'avertissement de dépréciation, après la fusion de #95, #96 et #97. Les critères de #92 ne sont pas remplis.

Preuve : [#92](https://github.com/ClemLy/Athly/issues/92).

## 2026-12-18 : remontée des erreurs applicatives (#63)

J'ai retenu Sentry (offre gratuite) et ajouté `@sentry/node` au back et `@sentry/react` au front. Le choix et la comparaison sont dans [remontee-erreurs.md](../exploitation/remontee-erreurs.md).

Fait : l'outil ne s'initialise que si `SENTRY_DSN` est définie, sans valeur par défaut. Le back remonte les erreurs inattendues du gestionnaire d'erreurs, les exceptions non attrapées et les promesses rejetées, mais pas les erreurs 4xx attendues. Le front, sur le web, remonte les erreurs non gérées et les erreurs de rendu. Le rapport est reconstruit à partir d'une liste de champs autorisés : utilisateur, en-têtes, cookies, corps de requête, e-mails et jetons sont retirés. L'adresse IP est déduite par Sentry côté serveur : elle dépend d'un réglage de l'organisation, décrit dans la doc. Une route de test (404 en production), un script et une ligne du mode développeur du front déclenchent une erreur de test. Le modèle d'issue « Anomalie » reçoit un champ pour le lien vers la fiche d'erreur.

Mesuré : `cd back && npm run lint && npm test` (37 suites, 808 tests réussis), `cd front && npm test` (26 suites, 294 tests réussis), `npm run build:web` terminé, `npm audit --omit=dev --audit-level=high` sans alerte bloquante dans les deux dossiers.

Prévu, non fait : créer le compte et les projets de l'outil, définir les variables, déclencher une erreur de test depuis le back et depuis le front, et relire les fiches reçues. Aucun envoi réel n'a eu lieu. Les critères de #63 ne sont pas remplis.

Preuve : [#63](https://github.com/ClemLy/Athly/issues/63).

## 2026-12-18 : correction de la doc de remontée des erreurs (#63)

J'ai corrigé [remontee-erreurs.md](../exploitation/remontee-erreurs.md) : l'adresse IP dépend d'un réglage de l'organisation Sentry et la ville peut rester visible, le script de test se lance depuis la racine du dépôt, et la doc décrit comment obtenir le jeton pour appeler la route de test. Aucun code modifié.

## 2026-12-18 : remontée des erreurs, essai sur la recette (#63)

Fiches reçues dans l'outil depuis le front et depuis le back (script `erreur-test.js` avec `SENTRY_ENVIRONMENT=staging`). Aucune adresse e-mail, aucun utilisateur, aucune IP stockée. Seule la ville reste affichée, comme prévu dans la doc. Les réglages de l'organisation (IP non stockée, nettoyeurs) sont activés. La route de test du back reste fermée sur la recette : le chemin du gestionnaire d'erreurs est couvert par les tests unitaires. Captures conservées hors du dépôt.

Prévu, non fait : l'essai sur la production, en janvier. Les critères de #63 ne sont pas remplis.

Preuve : [#63](https://github.com/ClemLy/Athly/issues/63).

## 2026-12-18 : sonde de la PWA (#62)

L'outil de sondes est UptimeRobot (offre gratuite). La sonde de la PWA est en place depuis le 2026-12-18, toutes les 5 minutes, avec une alerte par e-mail. L'outil alerte à la première défaillance confirmée par une revérification interne : j'ai corrigé [supervision.md](../exploitation/supervision.md), qui parlait de deux échecs de suite.

Essai d'alerte réalisé le même jour : une sonde sur une adresse inexistante a déclenché l'alerte en moins de 2 minutes, puis je l'ai supprimée. Les captures de la liste des sondes et des e-mails sont conservées hors du dépôt.

Prévu, non fait : les sondes de l'API (`/health` et `/health/ready`, toutes les 30 minutes), en janvier avec la release. Les critères de #62 ne sont pas remplis.

J'ai aussi remplacé, dans le README et dans `back/.env.example`, l'exemple d'adresse CORS par un exemple neutre.

Preuve : [#62](https://github.com/ClemLy/Athly/issues/62).

## 2026-12-18 : URL d'exemple de l'API (#171)

J'ai remplacé l'adresse d'exemple de `API_URL` par `https://mon-api.exemple.fr` dans `front/.env.example` et `front/eas.json`. Le grep de l'ancienne adresse trouve encore deux fichiers : la liste `connect-src` de `front/vercel.json` et un test de `devApiUrl`. Je ne les ai pas modifiés dans ce lot.

Preuve : [#171](https://github.com/ClemLy/Athly/issues/171).

## 2026-12-18 : cas du cahier de recettes (#71)

J'ai ajouté 19 cas au cahier (XP-06, XP-07, DRO-01 à 04, GAI-01 à 06, DUR-01 à 04, FIN-01 à 03) et une fiche par cas, avec XP-04 à rejouer. Les résultats attendus suivent la décision 0001 et les critères de #61, #109, #124 et #135, puis les tests du back. J'ai reformulé les observations qui nommaient un environnement, sans changer les résultats, les dates ni les issues.

Prévu, non fait : jouer ces cas, la liste des fonctionnalités, les cas encore vides. Les critères de #71 ne sont pas remplis.

Preuve : [#71](https://github.com/ClemLy/Athly/issues/71).

## 2026-12-18 : défilement de la page de connexion (#174)

Sur la PWA, la carte de la pile racine de React Navigation prend une hauteur minimale de 100 % et grandit avec son contenu. Le `body` étant en `overflow: hidden`, la liste défilante n'avait pas de hauteur bornée : la page de connexion et l'inscription étaient coupées sous la hauteur de l'écran. J'ai ajouté `flex: 1` et `minHeight: 0` au style de carte de la pile racine (`front/src/navigation/index.js`).

Mesuré dans un navigateur à 375 x 560 (Chromium et WebKit), build web local : avant, la hauteur du contenu dépassait celle de l'écran sans zone de défilement (711 px pour la connexion, 909 px pour l'inscription, pour 560 px d'écran). Après, la zone de défilement mesure 560 px et atteint le bas du contenu sur ces deux écrans. Le mot de passe oublié tient dans 560 px. Tests du front : 26 suites, 294 tests passés (`npm test` dans `front`).

Prévu, non fait : le contrôle sur un téléphone réel, clavier ouvert et fermé, et la vérification de l'e-mail (écran qui exige un paramètre de navigation, non joué).

Preuve : [#174](https://github.com/ClemLy/Athly/issues/174).

## 2026-12-18 : message d'attente du serveur (#176)

Le message « Le serveur démarre » est un bandeau global (`ConnectionBanner`, monté dans `App.js`), donc visible sur tous les écrans, pas seulement la connexion. Il apparaît quand une requête dépasse 4 s et ne part que lorsqu'il n'y a plus aucune requête comptée en attente. Une requête qui ne se termine jamais (ni réponse ni erreur) le gardait donc affiché après la réponse des autres.

J'ai déplacé le suivi dans `front/src/api/slowRequests.js` et ajouté un délai : une requête encore en attente 35 s après son départ (délai du client : 30 s) cesse de compter. Quatre tests couvrent le suivi, dont le cas d'une requête qui ne se termine pas : sans le délai, deux échouent, avec, les quatre passent. Tests du front : 27 suites, 298 tests passés (`npm test` dans `front`). Une connexion lente simulée dans un navigateur affiche le bandeau puis le retire à la réponse.

Non établi : le défaut n'est pas reproduit sur un téléphone, et je n'ai pas observé de requête qui ne se termine pas sur un appareil réel. Le correctif traite la cause identifiée dans le code. L'essai sur téléphone reste à faire.

Preuve : [#176](https://github.com/ClemLy/Athly/issues/176).

## 2026-12-21 : premiers résultats du cahier de recettes (#71)

J'ai joué DUR-01, DUR-03, FIN-02 et FIN-03 sur la PWA de recette. DUR-01, FIN-02 et FIN-03 : OK. DUR-01 sur un poste de bureau avec l'affichage téléphone, FIN-03 à la suite de FIN-02 uniquement. DUR-03 : partiel, car la réduction d'XP n'a pas été observée, le compte de test ayant un plancher d'XP.

Prévu, non fait : FIN-01, DUR-02 et DUR-04, puis les autres cas vides ou partiels. Les critères de #71 ne sont pas remplis.

Preuve : [#71](https://github.com/ClemLy/Athly/issues/71).

## 2026-12-21 : DUR-04 et liste des fonctionnalités (#71)

J'ai joué DUR-04 sur la PWA de recette : OK. La reprise après fermeture et réouverture propose la séance avec la série et le bon chronomètre. La limite de 12 h est simulée en reculant l'horodatage de la sauvegarde locale, pas observée en temps réel.

J'ai ajouté au cahier la liste des fonctionnalités, établie par lecture du code, écran par écran, avec le cas qui couvre chaque ligne ou « non couvert ». Cette liste est une lecture du code, pas un résultat de test.

Prévu, non fait : FIN-01, DUR-02, les cas « non couvert » de la liste, les autres cas vides ou partiels. Les critères de #71 ne sont pas remplis.

Preuve : [#71](https://github.com/ClemLy/Athly/issues/71).

## 2026-12-21 : résultats ENT, SEA-03 et FIN-04 (#71)

J'ai joué sur la PWA de recette : ENT-01 OK (en-têtes de sécurité présents sur 4 pages), SEA-03 OK (même constat que DUR-04), ENT-02 partiel (en-têtes de sécurité présents, pas d'en-tête de cache sur les routes publiques de santé et les 404, routes protégées non vérifiées).

J'ai ajouté FIN-04 et relevé une anomalie : après une séance absorbée par le plancher d'XP, les « Récents » et l'historique des stats affichent le gain brut, l'écran de fin affiche +0 XP. Issue : [#190](https://github.com/ClemLy/Athly/issues/190), liée à #124.

Prévu, non fait : FIN-01, DUR-02, la vérification des routes protégées pour ENT-02, les autres cas vides ou partiels. Les critères de #71 ne sont pas remplis.

Preuve : [#71](https://github.com/ClemLy/Athly/issues/71).

## 2026-12-21 : DUR-02 et rejeu d'INS-01 (#71)

J'ai joué DUR-02 sur téléphone : OK, constat sans relevé chiffré des durées, à refaire avec les durées relevées. J'ai rejoué INS-01 sur téléphone : OK. L'ancien constat du 2026-12-16 est conservé, le rejeu est ajouté à la suite. La ligne de suivi ne compte pas INS-01 comme un nouveau cas joué.

Prévu, non fait : FIN-01, la vérification des routes protégées pour ENT-02, les autres cas vides ou partiels. Les critères de #71 ne sont pas remplis.

Preuve : [#71](https://github.com/ClemLy/Athly/issues/71).

## 2026-12-21 : relevé de DUR-02 (#71, #135)

J'ai remplacé l'observation de DUR-02 par un relevé : écran verrouillé 6 minutes dans Chrome sur téléphone Android, durée affichée 6 minutes. Le résultat reste OK. Le constat sans relevé chiffré du même jour est remplacé.

Preuve : [#135](https://github.com/ClemLy/Athly/issues/135), [#71](https://github.com/ClemLy/Athly/issues/71).

## 2026-12-21 : courrier de vérification d'inscription (#71, #195)

J'ai ouvert #195 : l'envoi du courrier de vérification est fragile. Sur la recette, aucun service d'envoi n'est configuré, donc aucun courrier ne part et l'échec n'apparaît que dans les journaux du serveur. Sur un environnement où l'envoi est configuré, un courrier est arrivé plusieurs heures après la création du compte, code expiré.

J'ai ajouté au cahier INS-05 (renvoi du code), INS-06 (expiration à 10 minutes), INS-07 (limite de 5 essais), tous trois vides, et INS-08 (délai d'arrivée) en anomalie, renvoyée à #195. FIN-01 est noté non joué : bloqué par la configuration du courrier en recette.

Prévu, non fait : configurer l'envoi en recette, jouer INS-05 à INS-07 et FIN-01. Les critères de #71 ne sont pas remplis.

Preuve : [#195](https://github.com/ClemLy/Athly/issues/195), [#71](https://github.com/ClemLy/Athly/issues/71).
## 2026-12-21 : en-tête de cache de l'API, ENT-02 (#71)

J'ai ajouté `back/tests/cacheApi.test.js` : une route protégée sans jeton (401) et une route inconnue (404) sous `/api` portent `Cache-Control: no-store`. L'en-tête est posé pour tout `/api` dans `back/app.js`, je n'ai pas changé ce comportement. Les routes de santé et les réponses hors `/api` n'ont pas d'en-tête de cache et ne renvoient aucune donnée.

ENT-02 passe de partiel à OK. Tests du back : 38 suites, 810 tests passés (`npm test` dans `back`), lint sans erreur.

Preuve : [#71](https://github.com/ClemLy/Athly/issues/71).

## 2026-12-21 : cartographie des tests automatiques du back (#71)

J'ai relu les tests du back et renseigné le cahier pour 13 cas. Neuf sont OK, vérifiés par un test automatique : MDP-01, DRO-01, DRO-03, DRO-04, GAI-01, GAI-02, GAI-03, GAI-04, GAI-06. Quatre sont partiels : INS-02, INS-05, DRO-02, GAI-05. Pour chaque cas, l'observation donne le fichier, le nom du test et ce qu'il affirme. Ce sont des tests qui tournent sous Jest, pas des essais sur la PWA de recette.

IPH-01, IPH-02, HOR-01 et HOR-02 sont notés non joués : à jouer après #197 et #198.

Prévu, non fait : les autres cas vides ou partiels. Les critères de #71 ne sont pas remplis.

Preuve : [#71](https://github.com/ClemLy/Athly/issues/71).

## 2026-12-21 : tests des codes et des limites de l'authentification (#71)

J'ai ajouté `back/tests/authCodesLimites.test.js`, 7 tests sans changement du comportement de l'API : mot de passe sans chiffre refusé (INS-02), nouveau code après la minute qui remplace l'ancien (INS-05), code de vérification expiré refusé puis nouveau code accepté (INS-06), 6e essai refusé après 5 codes erronés et compteur remis à zéro par un nouveau code (INS-07), même réponse pour un mot de passe erroné et une adresse inconnue (CON-02), code de réinitialisation expiré ou erroné refusé puis nouveau code accepté (MDP-02). L'expiration et le délai d'une minute sont simulés en base.

Ces six cas passent à OK dans le cahier. Tests du back : 39 suites, 817 tests passés (`npm test` dans `back`), lint sans erreur (`npm run lint`).

Prévu, non fait : CON-03 (limitation de débit), désactivée sous Jest, demande un test dédié avec le limiteur actif.

Preuve : [#71](https://github.com/ClemLy/Athly/issues/71).

## 2026-12-21 : courrier de vérification (#195)

Au démarrage, si SMTP_HOST, SMTP_USER ou SMTP_PASS manque, le serveur écrit un avertissement qui nomme les variables manquantes, sans valeur, et n'essaie plus aucun envoi vers l'hôte local. Un échec de connexion ou d'envoi est décrit en mots simples dans les journaux (clé refusée, hôte introuvable, port bloqué, adresse refusée), sans l'adresse du destinataire.

L'inscription, le renvoi et la connexion d'un compte non vérifié attendent la fin de l'envoi. L'inscription renvoie `emailSent`. Le renvoi et la connexion n'ajoutent `emailSent: false` qu'en cas d'échec, pour qu'un renvoi réussi réponde comme une adresse inconnue. Sans configuration du courrier, le renvoi répond `emailSent: false` pour toutes les adresses. Aucun code de réponse ne change.

Le code de vérification est valable 30 minutes au lieu de 10, toujours avec 5 essais. L'écran de vérification affiche la durée, une aide « Je n'ai rien reçu », le bouton « Renvoyer le code » avec un compte à rebours de 60 secondes, et un avertissement quand le courrier n'est pas parti.

Tests : back, 40 suites, 831 tests passés (`npm test` dans `back`), dont 14 nouveaux dans `courrierVerification.test.js`, lint sans erreur (`npm run lint`). Front, 28 suites, 302 tests passés (`npm test` dans `front`), build web sans erreur (`npx expo export --platform web`).

Cahier : INS-06 et INS-08 passent à 30 minutes, INS-09 à INS-11 ajoutés, non joués.

Prévu, non fait : configurer l'envoi sur la recette, jouer INS-09 à INS-11 sur la PWA, rejouer INS-08.

Preuve : [#195](https://github.com/ClemLy/Athly/issues/195).

## 2026-12-21 : installation de la PWA (#197)

L'invite d'installation du navigateur est gardée dès le chargement de la page, dans `front/public/register-sw.js`, pour être proposée plus tard. Une page « Installer l'application » s'ouvre depuis Réglages, section Application, sur le web. Elle s'adapte au cas : app déjà lancée depuis l'écran d'accueil, bouton qui ouvre l'invite du navigateur, guide iPhone et iPad en trois étapes illustrées, message et marche à suivre quand le navigateur de l'iPhone ne permet pas l'installation, étapes du menu sur Android, adresse à ouvrir sur le téléphone depuis un ordinateur.

À l'accueil, une invitation s'affiche au premier lancement, puis au plus une fois par semaine, avec « Plus tard » et « Ne plus me le proposer ». Le choix est gardé sur l'appareil, pas dans le compte. Aucune animation, illustrations masquées aux lecteurs d'écran, aucune dépendance ajoutée.

Tests du front : 29 suites, 317 tests passés (`npm test` dans `front`), dont 15 dans `installState.test.js` (détection du navigateur, état d'installation, règle du rappel). Build web sans erreur (`npx expo export --platform web`).

Cahier : IPH-03 à IPH-05, AND-01, ORD-01, INV-01 et INV-02 ajoutés, non joués.

Prévu, non fait : jouer ces cas sur iPhone, Android et ordinateur, puis IPH-01 et IPH-02.

Preuve : [#197](https://github.com/ClemLy/Athly/issues/197).

## 2026-12-21 : correction de l'appareil des essais sur téléphone (#71)

Mes essais sur téléphone ont été faits sur un téléphone Android (Samsung), pas sur un iPhone. La PWA était ouverte dans Chrome, pas installée. J'ai corrigé l'observation de DUR-02, sa fiche et l'entrée du journal du relevé de DUR-02. Le résultat de DUR-02 reste OK pour la PWA ouverte dans le navigateur. DUR-05 reprend DUR-02 avec la PWA installée : non joué, à rejouer après l'installation sur Android (AND-01).

IPH-01 à IPH-05 sont notés non joués : ils demandent un iPhone. AND-01 est à jouer sur Android (Samsung).

Preuve : [#71](https://github.com/ClemLy/Athly/issues/71).

## 2026-12-21 : AND-01 joué, DUR-02 précisé (#71, #197)

J'ai joué AND-01 sur un téléphone Android (Samsung), dans Chrome, après avoir vidé le cache du site : le bouton « Installer Athly » apparaît dans les réglages, l'invite s'ouvre, l'application s'installe et son icône apparaît. Lancée depuis l'icône, les réglages affichent « Application installée » et l'accueil n'affiche aucune invitation. Résultat OK.

Sans vider le cache, l'ancienne version du fichier d'installation avait été conservée et seul le guide s'affichait. Point à traiter dans #198.

DUR-02 est précisé : PWA ouverte dans Chrome, pas installée. DUR-05 (DUR-02 avec la PWA installée) reste non joué.

Prévu, non fait : IPH-01 à IPH-05 (iPhone), ORD-01, INV-01, INV-02, DUR-05. Les critères de #197 ne sont pas tous prouvés.

Preuve : [#71](https://github.com/ClemLy/Athly/issues/71), [#197](https://github.com/ClemLy/Athly/issues/197).

## 2026-12-21 : mise à jour de la PWA (#198)

Le service worker ne s'active plus tout seul : la nouvelle version reste en attente. L'app la détecte (au retour au premier plan, au retour du réseau, toutes les 30 minutes) et affiche un bandeau « Une nouvelle version est disponible » avec « Mettre à jour ». Pendant une séance, le bandeau n'a pas de bouton et attend la fin de la séance. Sans action, la nouvelle version s'active au prochain lancement à froid. Après la mise à jour, un message de confirmation s'affiche. Les réglages affichent le numéro de version suivi de l'identifiant du build déployé et un bouton « Rechercher une mise à jour ».

Chaque build reçoit un identifiant tiré de son contenu (`front/scripts/stamp-build.js`, lancé par `npm run build:web`), écrit dans `sw.js`, `index.html` et `version.json`. `sw.js` change donc à chaque déploiement. Les caches portent cet identifiant et les anciens sont supprimés à l'activation. `register-sw.js` et le manifeste passent par le réseau avant le cache. Dans `vercel.json`, le manifeste passe de `max-age=3600` à `no-cache`, aucune autre règle n'a changé.

Le brouillon de séance porte un numéro de format : une ancienne version ne le reprend ni ne l'efface s'il vient d'une version plus récente.

Mesuré sur deux builds servis en local à un navigateur avec un vrai service worker, sans vider le cache : bandeau affiché sans recharger la page, `register-sw.js` lu à la version du second build, après « Mettre à jour » le build affiché change et la confirmation apparaît, seuls les caches du nouveau build restent. Même essai depuis un navigateur resté sur l'ancien service worker : la version déployée est servie après un rechargement et le bandeau apparaît. Essais faits avec un script Playwright local, non versionné.

Tests du front : 31 suites, 334 tests passés (`npm test` dans `front`), dont 17 sur les règles du bandeau, le brouillon et le marquage du build. Back : 40 suites, 831 tests passés, lint sans erreur. Build web sans erreur (`npm run build:web`).

Cahier : MAJ-01 à MAJ-06 ajoutés, non joués.

Prévu, non fait : jouer MAJ-01 à MAJ-06 sur la recette avec deux déploiements de suite.

Preuve : [#198](https://github.com/ClemLy/Athly/issues/198).
## 2026-12-22 : audit des dépendances du front (#206)

L'étape d'audit du front bloquait la CI. La dépendance en cause, `plist`, est indirecte (`expo`, `@expo/config-plugins`, `xcode`, `simple-plist`). Elle sert à la configuration des builds iOS. Le build web charge le module, le code de l'app ne l'utilise pas.

Aucune mise à jour normale ne suffisait : `simple-plist` demande `plist` 3. J'ai ajouté un `overrides` de `plist` en `^5.0.1` dans `front/package.json`, la version installée est 5.2.2. La version d'Expo, le seuil de l'audit et la liste des exceptions ne changent pas.

Vérifié : `simple-plist` écrit puis relit un plist en XML et en binaire, `npx expo config --type introspect` lit la configuration iOS. Aucun build iOS n'a été lancé.

Dans `front` : `npm ci --legacy-peer-deps` passe, `npm audit --omit=dev --audit-level=high` passe, 29 suites et 317 tests passés (`npm test`), build web sans erreur (`npm run build:web`). Dans `back` : le même audit passe.

Preuve : [#206](https://github.com/ClemLy/Athly/issues/206).

## 2026-12-22 : un test de refus par route (#61)

`back/tests/refusParRoute.test.js` contient un cas pour chacune des 66 routes protégées hors outils de test. Un compte appelle la route en visant les données d'un autre, ou en réclamant un gain qu'il n'a pas. Chaque cas vérifie le code de réponse, l'absence de données de l'autre compte dans la réponse, et que rien n'a changé : ni les documents de l'autre compte, ni l'XP, les objets, les trophées et les titres de l'appelant. La liste des routes est lue dans les routeurs : une route ajoutée sans cas fait échouer la suite.

Les routes qui ne lisent que le compte connecté n'ont pas de refus à renvoyer. Leur cas vérifie qu'elles répondent sans rien de l'autre compte. Les routes `auth` et `debug` ont leurs propres suites (`auth.test.js`, `authCodesLimites.test.js`, `debugRoutesFermees.test.js`).

Deux corrections :
- `POST /api/exercises` répond 404 si la séance indiquée n'existe pas ou n'appartient pas au compte ;
- `PUT /api/rewards/achievements/sync` n'enregistre qu'une fois un trophée répété dans la même requête.

Les tests de ces deux points échouaient avant la correction.

Cahier : DRO-02 et GAI-05 passent de Partiel à OK, avec un test ajouté pour chacun (sauvegarde d'un type inconnu, réinitialisation du mot de passe d'un filleul déjà vérifié).

Résultats : back, 41 suites et 904 tests passés (`npx jest --runInBand --forceExit --shard=i/3`, i de 1 à 3), `npm run lint` sans erreur. Front, 31 suites et 334 tests passés (`npm test`), `npm run build:web` sans erreur. `npm audit --omit=dev --audit-level=high` passe dans les deux dossiers.

Prévu, non fait : le passage de ces tests dans la CI, après l'envoi de la branche.

Preuve : [#61](https://github.com/ClemLy/Athly/issues/61).

## 2026-12-22 : documentation de la V2 (#59, #65, #72, #153)

- `CHANGELOG.md` et `docs/releases/v1.0.0.md` : contenu des versions 1.0.0 et 2.0.0-rc.1 et des changements non publiés, relevé dans l'historique Git et les tags.
- `docs/exploitation/deploiement-correctifs.md` : chemin d'un correctif, critères de décision, retour arrière de l'API et de la PWA. Le correctif #114 y est suivi de l'issue à la fusion dans `main`. Les cas RET-01 et RET-02 sont ajoutés au cahier, non joués.
- `docs/ARCHITECTURE.md` et `docs/MODELE-MONGODB.md` : schémas avec légende, neuf collections, relations, index, choix de modélisation, écrits d'après le code. `ARCHITECTURE-SECURITE.md` et les trois README sont corrigés là où ils ne correspondaient plus (versions, dossiers, limite de taille des requêtes, seuil de l'audit).
- `docs/certification/synthese-entretiens.md` : synthèse de cinq entretiens, retours classés et rattachés à #150 et #151.

La relecture des index a montré que `exerciserecords` n'en a pas : #209.

Vérifié : les quatre schémas Mermaid passent l'analyseur de `mermaid`, les liens relatifs des fichiers modifiés existent. Back, 41 suites et 904 tests passés (`npx jest --runInBand --forceExit --shard=i/3`, i de 1 à 3), `npm run lint` sans erreur. Front, 31 suites et 334 tests passés (`npm test`), `npm run build:web` sans erreur. `npm audit --omit=dev --audit-level=high` passe dans les deux dossiers.

La CI de #61, notée comme prévue dans l'entrée précédente, est passée sur la PR #208 : [exécution](https://github.com/ClemLy/Athly/actions/runs/51030675430).

Prévu, non fait : publier les notes dans la release v1.0.0, essayer le retour arrière sur la recette (RET-01, RET-02).

Preuves : [#59](https://github.com/ClemLy/Athly/issues/59), [#65](https://github.com/ClemLy/Athly/issues/65), [#72](https://github.com/ClemLy/Athly/issues/72), [#153](https://github.com/ClemLy/Athly/issues/153).

## 2026-12-22 : revue OWASP et données personnelles (#69, #70)

- `docs/PLAN-OWASP.md` : les dix catégories de l'édition 2025, les mesures en place avec leur fichier ou leur test, les actions classées par priorité. Actions ouvertes : #211, #212, #213.
- `docs/DONNEES-PERSONNELLES.md` : inventaire, accès, durées, suppression, registre des risques, et liste de ce qui n'est pas fait.
- Contrôles d'authentification, visibilité des données et suppression de compte renforcés.
- Données physiques : accord séparé, demandé aussi aux comptes existants à leur prochaine saisie. Bouton d'effacement dans les réglages.
- 15 ans minimum pour les nouveaux comptes, sur déclaration.
- Purge des comptes jamais confirmés et vides, du flux, des secousses et des séances Multi abandonnées. Elle simule par défaut, n'affiche que des nombres et ne se lance pas seule.
- Page de confidentialité corrigée d'après l'inventaire.

Résultats : back, 43 suites et 938 tests passés (`npx jest --runInBand --forceExit --shard=i/3`, i de 1 à 3), `npm run lint` sans erreur. Front, 32 suites et 341 tests passés (`npm test`), `npm run build:web` sans erreur. `npm audit --omit=dev --audit-level=high` passe dans les deux dossiers.

Suppression d'un compte : `donneesPersonnelles.test.js` place un compte dans chaque collection, le supprime, puis cherche son identifiant, son email et son pseudo dans toute la base.

Écrans essayés sur un build local à 390 px, avec une API locale et une base en mémoire : inscription, profil, réglages, pesée, confidentialité. Script Playwright local, non versionné.

Cahier : DON-01 OK par un test, DON-02 à DON-06 partiels, à jouer sur la recette.

Décidé, pas encore automatisé : la suppression des comptes inactifs depuis 3 ans (#215).
Relevé pendant l'inventaire : effacement d'une séance dans toutes les collections (#214).

Prévu, non fait : lancer la purge sur la recette, dans l'ordre sauvegarde, simulation, purge.

Preuves : [#69](https://github.com/ClemLy/Athly/issues/69), [#70](https://github.com/ClemLy/Athly/issues/70).

## 2026-12-22 : session, page de connexion et couverture du front (#81, #68, #66)

- Session : `sessionDuree.test.js` vérifie que la durée du jeton suit `JWT_EXPIRES_IN`, qu'un jeton de 7 jours est accepté le sixième jour et refusé après le septième. L'exemple de configuration et le README du back passent à 7 jours. La valeur par défaut du code reste d'un jour, comme l'écrit la décision 0002.
- Séance en cours : sur un build local, avec un jeton de 40 secondes, l'application revient à la connexion. Après reconnexion, « Reprendre » rend la série faite, l'heure de début et la charge saisie au moment du refus. Script Playwright local, non versionné.
- Page de connexion : cinq écarts Lighthouse corrigés, trois gardés avec leur raison. Accessibilité mobile de 85 à 100. La performance mobile ne change pas : #217.
- Couverture du front sans interface : lignes de 51,44 % à 92,19 %, avec un objectif vérifié par `npm run test:coverage`. Les écrans et les composants ne sont pas mesurés.
- Trois défauts de calcul trouvés par ces tests et corrigés : semaines de suite d'un trophée, carte d'activité annuelle, agrégat par mois.

Résultats : back, 44 suites et 942 tests passés (`npx jest --runInBand --forceExit --shard=i/3`, i de 1 à 3), `npm run lint` sans erreur. Front, 45 suites et 609 tests passés (`npm run test:coverage`), `npm run build:web` sans erreur. `npm audit --omit=dev --audit-level=high` passe dans les deux dossiers.

Cahier : CON-04 partiel, à jouer sur la recette.

Prévu, non fait : le passage de la couverture dans la CI, après l'envoi de la branche. L'état des cases et le contraste des autres écrans sont notés dans #67.

Preuves : [Lighthouse](preuves/2026-12-22-lighthouse-connexion.md), [couverture](preuves/2026-12-22-couverture-front.md), [#81](https://github.com/ClemLy/Athly/issues/81), [#68](https://github.com/ClemLy/Athly/issues/68), [#66](https://github.com/ClemLy/Athly/issues/66).

## 2026-12-22 : écran de fin de séance bloqué sur Samsung (#219)

Constaté sur un Samsung, dans la PWA installée : « Voir mes statistiques » hors de l'écran, rien ne défile.

- Cause : le récapitulatif et la célébration de niveau prenaient la hauteur de l'écran physique. Ce calcul sert à l'application Android native. Sur le web, l'écran physique est plus grand que la zone visible.
- Correction : `useFullScreenBox.js` porte ce calcul pour les deux écrans. Sur le web, il rend la zone visible. Le calcul natif ne change pas.
- Test : `useFullScreenBox.test.js` échoue avec l'ancien calcul (800 px au lieu de 640) et passe après la correction. Il refuse aussi toute autre lecture de la taille de l'écran physique dans `src`.
- Aperçu d'un ami : la carte dépassait la fenêtre à 640 px de haut. Elle défile, les boutons restent fixes.
- Célébration de niveau : le contenu défile s'il dépasse. Liste des trophées et feuille de route de la série : hauteur recalculée quand la fenêtre change.
- Icônes : étoiles et étincelles remplacées dans le bandeau de mise à jour, les quêtes, l'échauffement, les exercices, l'anniversaire, le profil, deux rangs et deux trophées. Les étincelles des cadres et du coffre deviennent des points.

Vérifié dans un navigateur sans interface, fenêtre de 360 x 640 et écran déclaré de 815 px. La mesure cherche chaque bouton après défilement et regarde s'il est dans la fenêtre et touchable.

- 49 affichages de modales et de feuilles, un par un. Avant : le bouton principal était hors de la fenêtre sur le récapitulatif et sur la célébration, niveau et rangs. Après : tous atteignables, à 640 et à 560 px de haut.
- Écrans de l'application sur un build local, avec une API locale et une base en mémoire. Une séance terminée pour de vrai : bouton entre 568 et 624 px, l'appui mène aux statistiques.
- Scripts Playwright locaux, non versionnés.

Résultats : back, 44 suites et 942 tests passés (`npx jest --runInBand --forceExit --shard=i/3`, i de 1 à 3), `npm run lint` sans erreur. Front, 46 suites et 613 tests passés (`npm run test:coverage`), `npm run build:web` sans erreur. `npm audit --omit=dev --audit-level=high` passe dans les deux dossiers.

Cahier : MAJ-01 et MAJ-03 OK sur Samsung. FIN-05 ajouté, KO avant correction.

Prévu, non fait : rejouer FIN-05 sur le Samsung avec la version corrigée.

Preuve : [#219](https://github.com/ClemLy/Athly/issues/219).

## 2026-12-22 : XP des nouvelles séances, historique au doigt et fenêtre de mise à jour (#221, #222, #223)

Retours du test sur Samsung, PWA de recette, build 9dbb41fc2e. FIN-05 est OK, #219 fermée.

**XP (#221).** L'écran de fin annonçait +0 XP, un niveau était fêté et l'historique affichait 52 XP.

- Reproduit avant correction : trois tests en échec, puis un build local avec un compte fictif. L'XP passait de 135 à 175 après la séance, puis revenait à 135 à la synchronisation suivante.
- Cause : le plancher d'XP absorbait la séance, mais seulement à la synchronisation suivante. L'écran de fin en tenait déjà compte, l'historique jamais. C'est la cause de #124.
- [Décision 0004](../decisions/0004-xp-nouveaux-gains-et-plancher.md) : le plancher couvre le passé, les nouveaux gains s'y ajoutent. Elle remplace la règle de calcul de la 0001.
- Même scénario après correction : +40 XP à l'écran de fin et dans l'historique, compte de 135 à 175, inchangé après la synchronisation.
- L'application et l'API ont chacune leur calcul, testé sur le même fichier de cas.
- Comptes existants : six profils fictifs gardent la même XP au passage à la nouvelle règle. `controle-regle-xp.js` fait cette comparaison en lecture seule. Essayé sur une base locale fictive de six comptes, il a trouvé l'écart de 52 XP placé dans l'un d'eux.
- `nettoyer-entrees-debug.js` suit la nouvelle règle : 23 vérifications réussies, 0 en échec (`bash back/scripts/mongo/essai-nettoyer-entrees-debug.sh`).
- `node scripts/xp-restauration.js` : écart final de 0 dans les quatre cas, et 3804 ramené à 3684 pour le compte avec double comptage.
- L'écran de fin annonçait aussi l'XP d'une quête ramenée à zéro par la limite du jour. Il affiche la valeur enregistrée. La règle est à décider dans #224.

**Historique (#222).** Une liste imbriquée bloquait le défilement au doigt. Geste tactile simulé en 360 x 640 : 0 px avant, 152 px après sur une séance fermée, 203 px sur une séance dépliée.

**Mise à jour (#223).** Une fenêtre remplace le bandeau. Essai d'une vraie mise à jour du service worker sur un build local : rien pendant la séance ni sur l'écran de fin, fenêtre après sa fermeture, « Plus tard » tient jusqu'au prochain lancement.

Résultats : back, 45 suites et 963 tests passés (`npx jest --runInBand --forceExit --shard=i/3`, i de 1 à 3), `npm run lint` sans erreur. Front, 48 suites et 630 tests passés (`npm run test:coverage`), `npm run build:web` sans erreur. `npm audit --omit=dev --audit-level=high` passe dans les deux dossiers. Scripts Playwright locaux, non versionnés.

Prévu, non fait : rejouer FIN-02, FIN-03, FIN-04, STA-01, MAJ-01, MAJ-02 et MAJ-07 sur le Samsung. Lancer `controle-regle-xp.js` sur une vraie base.

Preuves : [fenêtre de mise à jour](preuves/2026-12-22-fenetre-mise-a-jour.png), [#221](https://github.com/ClemLy/Athly/issues/221), [#222](https://github.com/ClemLy/Athly/issues/222), [#223](https://github.com/ClemLy/Athly/issues/223).

## 2026-12-22 : séances Multi, hors ligne, quêtes et manuels (#73, #74, #75, #78, #224)

**Résultats sur Samsung**, version de la PR #225. STA-01 OK. FIN-02, FIN-04 et MAJ-02 partiels : la même XP à l'écran de fin et dans l'historique, et la mise à jour passe. Restent « Récents » sur l'accueil, le niveau et la nouvelle fenêtre.

**Séances Multi (#74).** J'ai listé les écritures concurrentes du salon et écrit douze cas, joués huit fois chacun.

- Ancien code : huit cas sur douze en échec lors du relevé, neuf lors d'un autre passage. L'ordre d'arrivée change le résultat.
- Après correction : douze cas passés (`npx jest --runInBand --forceExit tests/lobbyConcurrence.test.js`). Chaque écriture porte ses conditions, plus aucune ne repose sur une lecture précédente.
- Analyse et limites : [CONCURRENCE-MULTI.md](../CONCURRENCE-MULTI.md).

**Hors ligne (#75).** Build local, API locale, service worker actif, navigateur sans interface.

- Séance terminée réseau coupé : gardée après réouverture hors ligne.
- Avant : réseau revenu avec l'application ouverte, rien d'envoyé en 20 secondes. Après : envoyée en une seconde, présente une fois.
- `horsLigne.test.js` couvre neuf scénarios, dont la réponse perdue et deux appareils. Aucune séance perdue dans ces scénarios.

**Quêtes (#224).** [Décision 0005](../decisions/0005-xp-des-quetes.md) : hors de la limite de deux séances, une récompense par quête et par jour. Essai sur le même build local, troisième séance du jour : +500 XP à l'écran de fin, compte de 120 à 620. Quête refaite le même jour : +0 XP.

**Documents.** [Diagrammes de séquence](../DIAGRAMMES-SEQUENCE.md) Multi, XP et coffres (#73). Manuels de [déploiement](../MANUEL-DEPLOIEMENT.md), d'[utilisation](../MANUEL-UTILISATION.md) et de [mise à jour](../MANUEL-MISE-A-JOUR.md) (#78).

Issues ouvertes à la lecture du code : #226 et #227.

Résultats : back, 46 suites et 975 tests passés (`npx jest --runInBand --forceExit --shard=i/3`, i de 1 à 3), `npm run lint` sans erreur. Front, 49 suites et 642 tests passés (`npm run test:coverage`), `npm run build:web` sans erreur. `npm audit --omit=dev --audit-level=high` passe dans les deux dossiers. Scripts Playwright locaux, non versionnés.

Prévu, non fait : jouer HOR-01 et HOR-02 sur le téléphone. Refaire un déploiement sur un environnement neuf avec le manuel seul.

## 2026-12-23 : dépendance indirecte de react-native-svg (#234)

L'étape d'audit du front bloquait la CI. La dépendance en cause, `domutils`, est indirecte (`react-native-svg`, `css-select`). Elle ne sert qu'au module `react-native-svg/css`, que l'application n'importe pas.

Aucune mise à jour normale ne suffisait : la dernière version de `react-native-svg` demande `css-select` 5. J'ai ajouté un `overrides` de `css-select` en `^7.0.0` dans `front/package.json`. Versions installées : `css-select` 7.0.0 et `domutils` 4.1.2. La version d'Expo, le seuil de l'audit et la liste des exceptions ne changent pas.

Vérifié dans un navigateur sans interface :

- Une page d'essai non versionnée appelle `SvgCss` et `inlineStyles`, puis affiche un dégradé et deux graphiques. Le résultat du module CSS, le HTML et l'image sont identiques avant et après, sans erreur.
- Dans l'application construite, avec un compte et des pesées fictifs : les icônes, la courbe de poids et les coffres s'affichent, sans erreur.

Résultats : back, 47 suites et 981 tests passés (`npx jest --runInBand --forceExit --shard=i/3`, i de 1 à 3), `npm run lint` sans erreur. Front, 50 suites et 652 tests passés (`npm run test:coverage`), `npm run build:web` sans erreur. Test de fumée, 3 tests passés (`npm run build && npm test` dans `e2e/`). `npm audit --omit=dev --audit-level=high` passe dans les deux dossiers.

Non testé : l'affichage sur un téléphone.

Preuve : [#234](https://github.com/ClemLy/Athly/issues/234).

## 2026-12-22 : test de fumée, bonus Multi, coffres et documentation (#76, #77, #116, #226, #227)

**Test de fumée (#76).** Playwright, en dépendance de développement, dans un dossier `e2e/` à part. Il lance la PWA construite, l'API et une base en mémoire, avec des comptes fictifs. Tout appel vers l'extérieur est bloqué.

- Trois parcours : connexion, séance, XP et coffre ; troisième séance du jour à 0 XP ; séance Multi avec réponse de fin perdue.
- 3 tests passés en 17,4 s en local (`cd e2e && npm run build && npm test`).
- Il échoue quand la connexion, l'envoi de l'historique ou l'ouverture d'un coffre répond 500. Les trois pannes ont été provoquées une par une.
- Ajouté à la CI dans un job séparé, en parallèle des deux autres.

**Bonus Multi (#226).** Si la réponse de `finish` se perd, l'application relit le salon, quatre essais au plus. Avec l'ancien écran, le test de fumée échoue : 1832 XP au lieu de 1838. Dix tests dans `lobbyFin.test.js`.

**Coffres (#227).** Le retrait du coffre et l'ajout de l'objet sont dans la même écriture. Trois cas sur six de `coffreAtomique.test.js` échouaient avant, les six passent.

**Écran de fin (#116).** Avant : 39 valeurs affichées, de 0 à l'XP gagnée. Après : une seule.

**Documentation (#77).** README, architecture, plan OWASP et manuels relus contre le code. Corrigés : calcul de l'XP du compte, routes et services manquants, usage hors ligne, noms des rituels et des paliers, issues déjà fermées. [CHIFFRES.md](../CHIFFRES.md) donne chaque chiffre avec sa commande.

Issues ouvertes pendant le lot : #229 et #230.

Résultats : back, 47 suites et 981 tests passés (`npx jest --runInBand --forceExit --shard=i/3`, i de 1 à 3), `npm run lint` sans erreur. Front, 50 suites et 652 tests passés (`npm run test:coverage`), `npm run build:web` sans erreur. `npm audit --omit=dev --audit-level=high` passe dans les deux dossiers.

Prévu, non fait : première exécution du test de fumée en CI.

## 2026-12-22 : bandeau hors ligne sur les boutons de la séance (#232)

HOR-01 joué sur Samsung, en mode avion : le bandeau recouvre les boutons principaux de la séance, je ne peux pas continuer. HOR-01 est noté en anomalie.

- Reproduit sur un build local en 360 x 640 : bandeau de 516 à 574 px, « Terminer la séance » de 512 à 568 px, « Exercice suivant » de 514 à 572 px.
- Cause : le bandeau était posé par-dessus la page, au-dessus de la barre d'onglets.
- Correction : il occupe 30 px en haut, sous la barre d'état, et la page prend le reste. Texte seul, sur une ligne.
- Les messages temporaires (confirmation de mise à jour, erreurs) passent encore devant l'en-tête quelques secondes. Ils ne bloquent plus les appuis et leur bouton de fermeture est retiré. La notification de quête laissait déjà passer les appuis. L'invitation à installer fait partie de la page.

Vérifié hors ligne en 360 x 640, dans un navigateur sans interface :

- 21 écrans, plus la séance, l'échauffement, le repos et la reprise : chaque bouton est atteignable, aucun n'est sous le bandeau.
- Les modales, dont l'écran de fin et le Multi, passent devant le bandeau et leurs boutons répondent.
- Barre d'état simulée de 40 px : le texte du bandeau est dessous, le contenu descend de 30 px.

Le test de fumée joue une séance hors ligne : échauffement, série, repos, exercice suivant, fin, puis envoi au retour du réseau. Avec l'ancien bandeau il échoue sur « Exercice suivant ».

Résultats, relancés le 2026-12-23 pour les tests du back et du front : back, 47 suites et 981 tests passés (`npx jest --runInBand --forceExit --shard=i/3`, i de 1 à 3), `npm run lint` sans erreur. Front, 50 suites et 652 tests passés (`npm run test:coverage`), `npm run build:web` sans erreur. Test de fumée, 4 tests passés (`npm run build && npm test` dans `e2e/`). `npm audit --omit=dev --audit-level=high` passe dans les deux dossiers.

Prévu, non fait : rejouer HOR-01 et HOR-02 sur le Samsung.

Preuves : [écran de séance hors ligne](preuves/2026-12-22-seance-hors-ligne-bandeau.png), [#232](https://github.com/ClemLy/Athly/issues/232).

## 2026-12-23 : recette sur Samsung après #232 et #234 (#71, #75, #190)

PWA de recette installée, après les PR #235 et #233. Résultats relevés à la main sur le téléphone.

- HOR-01 : séance terminée en mode avion, présente dans l'historique après le retour du réseau. Le bandeau ne bloque plus la séance. Noté partiel : la lecture depuis un autre navigateur n'est pas relevée.
- HOR-02 : application fermée puis rouverte en mode avion, elle s'ouvre avec mes données. OK.
- FIN-04 : même XP sur l'écran de fin, dans « Récents » et dans l'historique. OK.
- MAJ-01 : aucune fenêtre pendant la séance. OK.
- MAJ-02 : la fenêtre affichée était celle de rechargement, puis l'application était à jour. Noté partiel : le bouton « Mettre à jour » reste à jouer.
- Trois quêtes et leur bonus validés, niveau et rang gagnés.
- Icônes, courbe de poids et coffres affichés après le changement de dépendance (#234).

Photos d'exercices (#229) : affichées sur le téléphone. Sur un build local servi avec la politique de sécurité de `front/vercel.json`, les photos du développé couché sont refusées et l'application affiche « La démonstration n'a pas pu se charger ». Sans cette politique, elles s'affichent. L'écart n'est pas expliqué, #229 reste ouverte.

Une séance oubliée depuis la veille a été enregistrée avec 1080 minutes. Ajouté à #146.

Prévu, non fait : MAJ-02 avec le bouton « Mettre à jour », MAJ-07, FIN-02 et FIN-03.

Preuves : [cahier de recettes](../recette/cahier-de-recettes.md), [#75](https://github.com/ClemLy/Athly/issues/75), [#190](https://github.com/ClemLy/Athly/issues/190), [#232](https://github.com/ClemLy/Athly/issues/232), [#234](https://github.com/ClemLy/Athly/issues/234). CI de `develop` verte après les deux fusions : [exécution 51303435896](https://github.com/ClemLy/Athly/actions/runs/51303435896).

## 2026-12-23 : dessins des exercices, export, blocage et signalement, objets (#229, #84, #86, #230)

**Démonstrations d'exercices (#229).** Je n'ai pas pu établir les droits des photos, elles sont retirées. Elles sont remplacées par des dessins du projet [Everkinetic](https://github.com/everkinetic/data), licence CC BY-SA 4.0 lue dans le dépôt d'origine.

- 176 fichiers WebP pour 88 mouvements, 1 605 632 octets (`find front/public/exercices -name '*.webp' -exec stat -f %z {} + | awk '{s+=$1} END {print s, NR}'`). Ils sont servis par le domaine de l'application, hors du précache, et téléchargés à l'affichage.
- Fichier JavaScript du premier chargement, compressé : 1 083 663 octets avant, 1 085 180 après (`gzip -c front/dist/_expo/static/js/web/*.js | wc -c`).
- Les deux positions alternent, avec une pause. Elles sont côte à côte quand les animations sont réduites.
- Crédit sous chaque dessin, dans les mentions légales et dans [LICENSE.md](../../front/public/exercices/LICENSE.md).
- Une première table s'appuyait trop sur les titres d'origine : le développé couché paraissait incliné, avec des haltères. J'ai revu les 117 correspondances en regardant chaque dessin : matériel, inclinaison, position du corps, prise, ordre des positions.
- Résultat : 15 dessins retirés, celui du développé couché remplacé, ordre inversé pour 10 autres mouvements afin de commencer par la position de départ.
- Sur 444 exercices, 102 ont un dessin, 132 ont le mannequin animé et 210 ont un lien vidéo. Compté avec `getExerciseDemo` sur le catalogue.
- Le développé couché est maintenant noté « Barre » dans le catalogue et les séances types.
- `exerciseMedia.test.js` échoue si une image vient d'une adresse que `img-src` de `front/vercel.json` refuse, ou si un fichier manque.
- Build local servi avec cette politique : 18 dessins reçus, aucun refusé.

**Export (#84).** `GET /api/users/me/export` et une ligne dans les réglages. Le fichier JSON contient le profil, les séances, les pesées, les records et les sauvegardes. Les liens avec d'autres comptes sont réduits à des dates, des nombres et des statuts. `exportDonnees.test.js` vérifie l'absence de secret et de donnée d'un autre compte, et le refus sans connexion.

**Blocage et signalement (#86).** Règles dans [DONNEES-PERSONNELLES.md](../DONNEES-PERSONNELLES.md), lecture des signalements dans [traiter-signalements.md](../exploitation/traiter-signalements.md). `moderation.test.js` couvre les deux sens du blocage, le groupe commun, les limites d'envoi et le script. Un signalement traité est supprimé après 183 jours par la purge.

**Objets (#230).** Le retrait d'un objet et son effet sont dans la même écriture. `objetAtomique.test.js` simule la panne de la base et cinq utilisations simultanées.

Résultats : back, 50 suites et 1037 tests passés (`npx jest --runInBand --forceExit --shard=i/3`, i de 1 à 3), `npm run lint` sans erreur. Front, 51 suites et 679 tests passés, 89,87 % des instructions couvertes (`npm run test:coverage`), `npm run build:web` sans erreur. Test de fumée, 4 tests passés (`npm run build && npm test` dans `e2e/`). `npm audit --omit=dev --audit-level=high` passe dans les deux dossiers.

Prévu, non fait : jouer EXE-01, EXP-01, BLO-01 à BLO-03, SIG-01 et SIG-02 sur la recette. Le script des signalements n'a été lancé que sur une base en mémoire.

Preuves : captures en 360 x 640 des [démonstrations](preuves/2026-12-23-demonstrations-exercices.png), de la [pause et des animations réduites](preuves/2026-12-23-demonstrations-exercices-pause.png), du [signalement et du blocage](preuves/2026-12-23-signaler-bloquer.png), des [comptes bloqués](preuves/2026-12-23-comptes-bloques.png) et de l'[export](preuves/2026-12-23-reglages-export.png). [Exemple d'export](preuves/2026-12-23-export-compte-fictif.json) d'un compte fictif, créé dans une base en mémoire.

## 2026-12-23 : mannequins animés (#238)

Dessins d'exercices et export validés sur la PWA hébergée : EXE-01 et EXP-01 passent à OK dans le cahier.

Certains mannequins animés montraient mal le mouvement. J'ai comparé les 160 qui étaient encore affichés à leur consigne : 132 exercices et 28 mouvements d'échauffement ou d'étirement.

- 92 gardés, dont 15 dans l'échauffement et les étirements. Leur tracé n'a pas changé.
- 5 remplacés par un dessin Everkinetic : Superman, Side plank, Pompes descente lente, Dips négatifs, Pont fessier pause longue. Quatre fichiers ajoutés, 180 au total, 1 629 722 octets (`find front/public/exercices -name '*.webp' -exec stat -f %z {} + | awk '{s+=$1} END {print s, NR}'`).
- 63 retirés : matériel invisible, position fausse, membre qui traverse le corps ou variante non montrée. 61 ont un lien vidéo. Les deux autres, série légère et séries d'approche, renvoient au premier exercice de la séance.
- Sur 444 exercices, 107 ont un dessin, 77 un mannequin et 260 un lien vidéo. Compté avec `getExerciseDemo` sur le catalogue.
- « Mes progressions » affichait le mannequin même quand un dessin existait. L'écran suit maintenant la même règle que les autres.
- Dans l'échauffement guidé, ouvrir la vidéo met le chrono en pause.
- Le code des animations retirées est supprimé quand il ne servait qu'à elles. Fichier JavaScript du premier chargement, compressé : 1 082 543 octets (`gzip -c front/dist/_expo/static/js/web/*.js | wc -c`).

`exerciseMedia.test.js` vérifie que les 50 exercices retirés n'ont plus de mannequin et ont un lien vidéo. `calisthenics.test.js` vérifie la même règle pour l'échauffement.

Résultats : back, 50 suites et 1037 tests passés (`npx jest --runInBand --forceExit --shard=i/3`, i de 1 à 3), `npm run lint` sans erreur. Front, 51 suites et 731 tests passés, 89,91 % des instructions couvertes (`npm run test:coverage`), `npm run build:web` sans erreur. Test de fumée, 4 tests passés (`npm run build && npm test` dans `e2e/`). `npm audit --omit=dev --audit-level=high` passe dans les deux dossiers.

Prévu, non fait : jouer EXE-02 sur la recette.

Preuves : [liste des mannequins gardés, remplacés et retirés](preuves/2026-12-23-mannequins.md), [captures en 360 x 640](preuves/2026-12-23-exercices-sans-demonstration.png), [#238](https://github.com/ClemLy/Athly/issues/238).

## 2026-12-23 : notes de la v1.0.0 et protection de develop (#59, #211)

**Notes (#59).** Les notes de la release v1.0.0 sont publiées. Leur texte est celui de [docs/releases/v1.0.0.md](../releases/v1.0.0.md), comparé avec `gh release view v1.0.0 --json body --jq .body | tr -d '\r' | diff - docs/releases/v1.0.0.md` : aucune différence. Le CHANGELOG liste les ajouts et les correctifs de chaque version. L'issue est fermée.

**Protection (#211).** Les quatre jobs de la CI sont obligatoires pour fusionner dans `develop`, y compris pour l'administrateur. Relevé avec `gh api repos/ClemLy/Athly/branches/develop/protection`. Le réglage est décrit dans [ARCHITECTURE-SECURITE.md](../ARCHITECTURE-SECURITE.md).

**Actions (#211).** Les 9 appels d'actions de `ci.yml` sont fixés par empreinte de commit, avec la version en commentaire :

| Action | Version | Empreinte |
|---|---|---|
| `actions/checkout` | v7.0.1 | `3d3c42e5aac5ba805825da76410c181273ba90b1` |
| `actions/setup-node` | v7.2.0 | `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` |
| `actions/upload-artifact` | v7.0.2 | `cf430e030ddbb5b0abf93d22962f4752f3646cd9` |
| `dorny/paths-filter` | v4.0.3 | `ceb8a2b8f2d89434be7ff52d3de7ec3738c5cc9d` |

- Chaque empreinte est celle de l'étiquette de version sur le dépôt de l'action (`git ls-remote --tags https://github.com/<action> <version>`). Le commit est dans sa branche par défaut (`gh api repos/<action>/compare/<empreinte>...<branche>`).
- Les versions sont celles que `v7` et `v4` désignaient déjà.
- Les noms des quatre jobs n'ont pas changé.
- `.github/dependabot.yml` suit déjà les actions. D'après le [code de Dependabot](https://github.com/dependabot/dependabot-core/blob/main/github_actions/lib/dependabot/github_actions/file_updater/workflow_updater/version_commenter.rb), l'empreinte et le commentaire de version sont mis à jour ensemble.

Résultats : back, 50 suites et 1037 tests passés (`npx jest --runInBand --forceExit --shard=i/3`, i de 1 à 3), `npm run lint` sans erreur. Front, 51 suites et 731 tests passés (`npm run test:coverage`). `npm audit --omit=dev --audit-level=high` passe dans les deux dossiers.

Prévu, non fait : exécution de la CI avec les empreintes, à lire sur la PR. Le blocage n'a pas été essayé avec une PR dont la CI échoue. Aucune PR de Dependabot n'a encore été ouverte sur une action fixée par empreinte.

Preuves : [release v1.0.0](https://github.com/ClemLy/Athly/releases/tag/v1.0.0), [CHANGELOG](../../CHANGELOG.md), [#59](https://github.com/ClemLy/Athly/issues/59), [#211](https://github.com/ClemLy/Athly/issues/211).
