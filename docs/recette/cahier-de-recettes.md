# Cahier de recettes

Squelette en cours de remplissage. Les cas joués le 2026-12-15 sur l'environnement de répétition sont renseignés, les autres sont vides. Issue : #71.

## Mode d'emploi

- Un cas se joue sur un environnement de répétition, avec des comptes de test.
- Observation : ce que j'ai constaté, en une phrase.
- Résultat : OK, KO, partiel, anomalie ou non joué. Un cas KO ou en anomalie renvoie vers une issue.
- Preuve : lien vers une capture ou un rapport daté dans `docs/certification/preuves/`.
- Les données de test ne contiennent aucune donnée personnelle réelle.

## Cas

| Id | Domaine | Cas | Résultat attendu | Observation | Résultat | Date | Preuve |
|---|---|---|---|---|---|---|---|
| INS-01 | Inscription | Créer un compte avec un email, un pseudo et un mot de passe valides | le compte est créé, un code est demandé | Production : inscription avec une adresse neuve, le mail de vérification est reçu avec le code. | OK | 2026-12-16 | |
| INS-02 | Inscription | Mot de passe de moins de 8 caractères, ou sans chiffre | refus avec un message lisible | | | | |
| INS-03 | Inscription | Email déjà utilisé | refus sans révéler d'autre information | | | | |
| INS-04 | Inscription | Valider le compte avec le bon code, puis avec un mauvais code | le bon code ouvre la session, le mauvais est refusé | Production : le bon code vérifie le compte. Le refus d'un mauvais code n'est pas essayé. | Partiel | 2026-12-16 | |
| CON-01 | Connexion | Connexion avec des identifiants valides | accès à l'accueil | Je me connecte avec un compte existant de la base restaurée et j'arrive sur l'accueil. | OK | 2026-12-15 | |
| CON-02 | Connexion | Mot de passe erroné | message d'erreur identique à celui d'un email inconnu | | | | |
| CON-03 | Connexion | Plus de 20 tentatives en 15 minutes | limitation de débit avec un message | | | | |
| CON-04 | Connexion | Session expirée | retour à la connexion, données locales conservées | | | | |
| CON-05 | Connexion | Connexion avec un email qui n'a pas de compte | réponse 401, même message que pour un mot de passe erroné | Un email sans compte renvoie 401 INVALID_CREDENTIALS. | OK | 2026-12-15 |  |
| CON-06 | Connexion | Appeler une route protégée sans jeton | réponse 401, accès refusé | Une route protégée sans jeton renvoie 401. | OK | 2026-12-15 |  |
| CON-07 | Connexion | Appeler une route protégée avec un jeton invalide ou modifié | réponse 401, retour à la connexion | Une route protégée avec un jeton invalide renvoie 401. Code d'erreur exact non relevé. | OK | 2026-12-15 |  |
| CON-08 | Connexion | Connexion avec un email mal formé | réponse 400 VALIDATION_ERROR | Un email mal formé renvoie 400 VALIDATION_ERROR. | OK | 2026-12-15 | |
| CON-09 | Connexion | Se déconnecter puis se reconnecter | la déconnexion ramène à la connexion, la reconnexion ouvre l'accueil | La déconnexion puis la reconnexion fonctionnent. | OK | 2026-12-15 | |
| MDP-01 | Mot de passe oublié | Demander un code puis définir un nouveau mot de passe | connexion possible avec le nouveau mot de passe | | | | |
| MDP-02 | Mot de passe oublié | Code expiré ou erroné | refus, nouveau code possible | | | | |
| SEA-01 | Séance | Créer une séance, saisir des séries, la terminer | la séance apparaît dans l'historique | | | | |
| SEA-02 | Séance | Séance de moins de 5 minutes | aucun XP accordé | En terminant avant 5 minutes, l'application prévient qu'aucune XP ni série ne sera comptée. XP inchangée après coup : non vérifié. | OK | 2026-12-15 | |
| SEA-03 | Séance | Quitter l'application en cours de séance puis revenir | le brouillon est repris | | | | |
| SEA-04 | Séance | Lancer une séance Jambes et valider 2 séries de squat à 60 kg x 10 | les 2 séries sont validées | Les 2 séries sont validées. | OK | 2026-12-15 | |
| XP-01 | XP | Terminer une séance valide | l'XP et le niveau augmentent | Je termine à 5 min 23 s : +508 XP (8 de séance, 500 de la quête Forgeron), niveau supérieur atteint. | OK | 2026-12-15 | |
| XP-02 | XP | Plus de 2 séances avec XP le même jour | la troisième ne donne pas d'XP | Avec trois séances de plus de 5 minutes le même jour, les deux premières donnent de l'XP. La troisième affiche +0 XP et le message « Limite d'XP du jour atteinte. Reviens demain pour en gagner à nouveau. » XP et niveau identiques après rechargement. | OK | 2026-12-15 |  |
| XP-03 | XP | Se connecter depuis un nouvel appareil | l'historique et l'XP sont restaurés, sans baisse | Après avoir vidé le stockage local du navigateur (équivalent d'un nouvel appareil) et m'être reconnecté, l'historique, le niveau et l'XP sont restaurés à l'identique de ce qui était affiché avant, sans baisse. | OK | 2026-12-15 |  |
| XP-04 | XP | Supprimer une séance récente | l'XP baisse sans descendre sous l'XP déjà acquise | Supprimer la séance du jour sans XP laisse l'XP inchangée. Supprimer la séance du jour avec 3 XP baisse l'XP d'exactement 3, le niveau reste le même, et cette baisse est enregistrée côté serveur (confirmé par XP-03). Le nombre de séances baisse de 1 à chaque suppression. Le plancher n'est pas en jeu pour ce compte : « sans descendre sous l'XP déjà acquise » reste à démontrer avec `plancher-xp.js` sur une copie. | Partiel | 2026-12-15 |  |
| XP-05 | XP | Comparer l'XP affichée à celle du serveur après la correction de #114 | l'XP affichée égale l'XP renvoyée par GET /api/users/me | Production (2026-12-16) : après une séance réelle de plus de 5 minutes sur la PWA, l'XP affichée égale celle du serveur et le niveau est cohérent. Répétition (2026-12-15) : L'XP affichée égale celle de GET /api/users/me. Production, compte neuf (2026-12-16) : après une séance de plus de 5 minutes, l'XP affichée est celle du serveur et elle tient après rechargement. | OK | 2026-12-16 | #114 |
| GRA-01 | Graphiques | Afficher la progression d'un exercice | la courbe correspond aux séances saisies | | | | |
| GRA-02 | Graphiques | Compte sans séance | état vide lisible, sans erreur | | | | |
| AMI-01 | Amis | Envoyer, accepter et refuser une demande | l'état de la relation est cohérent des deux côtés | Non joué : les amis actuels viennent de l'outil de debug, le parcours réel demande un second compte de test. | non joué |  |  |
| AMI-02 | Amis | Retirer un ami | il disparaît des deux listes | | | | |
| LOB-01 | Lobby | Créer un salon et inviter un ami | l'ami voit l'invitation | | | | |
| LOB-02 | Lobby | Rejoindre, quitter, quitter deux fois | aucune erreur, état cohérent | | | | |
| CLA-01 | Classement | Classement entre amis | l'ordre suit l'XP affichée | Le classement entre amis de la semaine s'affiche avec l'utilisateur et ses amis, classé par XP. Le montant d'XP de la semaine de l'utilisateur est à vérifier : il ne correspond pas aux séances du jour. | Partiel | 2026-12-15 |  |
| CLA-02 | Classement | Un utilisateur non ami | n'apparaît pas | Un compte avec une demande d'ami en attente n'apparaît pas dans le classement. Les autres cas de non-amis ne sont pas testés. | Partiel | 2026-12-15 |  |
| ROU-01 | Routes de test | Appeler chaque route de test sur l'environnement visé | réponse 404 sur la production et sur la répétition | Production (2026-12-16) : les 14 chemins sous /api/debug répondent 404 sans jeton. Répétition (2026-12-15) : les routes de test répondent 404. | OK | 2026-12-16 |  |
| ROU-02 | Routes de test | Appeler les 14 routes de test avec la configuration de production, sans jeton puis avec un jeton valide | réponse 404 pour chacune des 14 routes dans les deux cas | Production (2026-12-16) : les 14 chemins répondent 404 sans jeton. Avec un jeton valide, essai sur give-chests seul : 404. Répétition (2026-12-15) : 404 NOT_FOUND pour les 14 routes, sans jeton et avec un jeton valide. | OK | 2026-12-16 | #60 |
| ENT-01 | En-têtes de sécurité | Contrôler les en-têtes de la PWA | en-têtes de sécurité présents sur toutes les pages | | | | |
| ENT-02 | En-têtes de sécurité | Contrôler les en-têtes de l'API | en-têtes de sécurité présents, réponses non mises en cache | | | | |
| HOR-01 | Hors ligne | Couper le réseau, saisir une séance, rétablir le réseau | la séance est conservée puis synchronisée | | | | |
| HOR-02 | Hors ligne | Ouvrir l'application sans réseau | l'application s'ouvre avec les données locales | | | | |
| IPH-01 | Installation sur iPhone | Ajouter la PWA à l'écran d'accueil depuis Safari | icône, nom et plein écran corrects | | | | |
| IPH-02 | Installation sur iPhone | Lancer l'application installée, se connecter, terminer une séance | parcours complet sans écart avec le navigateur | | | | |
| AFF-01 | Affichage | Ouvrir l'accueil avec un compte existant | l'accueil s'affiche avec les données du compte | Après la correction de #114, l'accueil s'affiche et l'entrée de test a disparu de Récents, de Séances et de l'historique des Stats. | OK | 2026-12-15 | #114 |
| AFF-02 | Affichage | Ouvrir les séances | la liste des séances du compte s'affiche | J'ouvre les séances, la liste s'affiche. | OK | 2026-12-15 | |
| AFF-03 | Affichage | Ouvrir les stats | l'écran des stats s'affiche sans erreur | J'ouvre les stats, l'écran s'affiche. | OK | 2026-12-15 | |
| AFF-04 | Affichage | Ouvrir le social | l'écran social s'affiche sans erreur | J'ouvre le social, l'écran s'affiche. | OK | 2026-12-15 | |
| AFF-05 | Affichage | Ouvrir le profil | le profil du compte s'affiche | J'ouvre le profil, il s'affiche. | OK | 2026-12-15 | |
| RES-01 | Réseau | Observer les requêtes du site pendant la navigation | toutes les requêtes vont vers l'API de répétition, aucune vers une autre API | Je ne vois que des appels à l'API de répétition. | OK | 2026-12-15 | |
| QUE-01 | Quêtes | Terminer une séance à 1,2 t de volume | la quête Titan de l'Acier n'est pas déclenchée | La quête Titan de l'Acier n'est pas déclenchée à 1,2 t. | OK | 2026-12-15 | |
| REC-01 | Records | Terminer une séance avec un nouveau record de squat à 60 kg | le nouveau record est affiché | Le nouveau record Squat 60 kg est affiché. | OK | 2026-12-15 | |
| PER-01 | Persistance | Recharger complètement la page après une séance terminée | niveau et XP identiques avant et après le rechargement | Niveau supérieur atteint, XP cohérente avant et après rechargement. | OK | 2026-12-15 | |
| PER-02 | Persistance | Recharger la page en étant connecté | le compte reste connecté | Le compte reste connecté après le rechargement. La séance en cours après rechargement n'est pas testée. | OK | 2026-12-15 | |
| AFF-06 | Affichage | Terminer une séance et regarder l'écran de fin | le compteur d'XP affiche directement la valeur gagnée | Le compteur affiche « +0 XP » avant de monter à « +508 ». | Anomalie | 2026-12-15 | #116 |
| AFF-07 | Affichage | Ouvrir les réglages sur la répétition | les réglages n'affichent aucun outil de debug | Les réglages n'affichent aucun outil de debug. | OK | 2026-12-15 | |
| AFF-08 | Affichage | Rejouer AFF-01 après la correction de #114 | « Récents » n'affiche aucune entrée de test | Rejeu d'AFF-01 après la correction : l'entrée de test n'apparaît plus dans Récents, dans Séances ni dans l'historique des Stats. | OK | 2026-12-15 | #114 |

## Suivi

| Date | Environnement | Cas joués | OK | KO | Anomalies | Rapport |
|---|---|---|---|---|---|---|
| 2026-12-15 | répétition, commit cf4fc14, base restaurée de la sauvegarde du 2026-12-15 | 7 | 6 | 0 | 1 | |
| 2026-12-15 | répétition, commit 1fa71fc, base restaurée de la sauvegarde du 2026-12-15 | 8 | 7 | 0 | 1 | |
| 2026-12-15 | répétition, commit 1fa71fc, base restaurée de la sauvegarde du 2026-12-15 | 6 dont 1 partiel (ROU-02) | 5 | 0 | 0 | |
| 2026-12-15 | répétition, commit f9355e9, base restaurée de la sauvegarde du 2026-12-15 | 3 dont 1 rejoué (ROU-02) | 3 | 0 | 0 | |
| 2026-12-15 | répétition, commit f9355e9, base restaurée de la sauvegarde du 2026-12-15 | 1 | 1 | 0 | 0 | |
| 2026-12-15 | répétition, base restaurée de la sauvegarde du 2026-12-15 | 1 dont 1 partiel (XP-04) | 0 | 0 | 0 | |
| 2026-12-15 | répétition, pointe de develop 31c9a89, base restaurée de la sauvegarde du 2026-12-15 | 1 | 1 | 0 | 0 | |
| 2026-12-15 | répétition, pointe de develop 31c9a89, base restaurée de la sauvegarde du 2026-12-15 | 2 dont 2 partiels (CLA-01, CLA-02) | 0 | 0 | 0 | |
| 2026-12-15 | répétition, pointe de develop 230c8ac, base restaurée de la sauvegarde du 2026-12-15 | 3 dont 1 rejoué (AFF-01) | 3 | 0 | 0 | |
| 2026-12-16 | production, branche main | 3 rejoués (XP-05, ROU-01, ROU-02 avec jeton sur une seule route) | 3 | 0 | 0 | |
| 2026-12-16 | production, branche main | 3 dont 1 partiel (INS-04) | 2 | 0 | 0 | |
