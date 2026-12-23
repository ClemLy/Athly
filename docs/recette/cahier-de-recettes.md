# Cahier de recettes

Squelette en cours de remplissage. Les fiches des cas DRO, GAI, DUR, FIN, XP-06 et XP-07 sont écrites, leur résultat reste vide. Les cas joués le 2026-12-15 sur l'environnement de répétition sont renseignés, les autres sont vides. Issue : #71.

## Mode d'emploi

- Un cas se joue sur un environnement de répétition, avec des comptes de test.
- Observation : ce que j'ai constaté, en une phrase.
- Résultat : OK, KO, partiel, anomalie ou non joué. Un cas KO ou en anomalie renvoie vers une issue.
- Preuve : lien vers une capture ou un rapport daté dans `docs/certification/preuves/`.
- Les données de test ne contiennent aucune donnée personnelle réelle.

## Cas

| Id | Domaine | Cas | Résultat attendu | Observation | Résultat | Date | Preuve |
|---|---|---|---|---|---|---|---|
| INS-01 | Inscription | Créer un compte avec un email, un pseudo et un mot de passe valides | le compte est créé, un code est demandé | Inscription avec une adresse neuve, le mail de vérification est reçu avec le code. Rejoué le 2026-12-21 sur téléphone : OK. | OK | 2026-12-16 | |
| INS-02 | Inscription | Mot de passe de moins de 8 caractères, ou sans chiffre | refus avec un message lisible | Vérifié par deux tests automatiques. Longueur : securityHardening.test.js, « refuse un mot de passe trop faible à l'inscription », 400 avec le message de longueur. Sans chiffre : authCodesLimites.test.js, « refuse 8 caractères ou plus sans chiffre, avec un message lisible », 400 avec le message lettre et chiffre, aucun compte créé. | OK | 2026-12-21 | |
| INS-03 | Inscription | Email déjà utilisé | refus sans révéler d'autre information | | | | |
| INS-04 | Inscription | Valider le compte avec le bon code, puis avec un mauvais code | le bon code ouvre la session, le mauvais est refusé | Le bon code vérifie le compte. Le refus d'un mauvais code n'est pas essayé. | Partiel | 2026-12-16 | |
| INS-05 | Inscription | Redemander le code de vérification, puis une seconde fois dans la minute | un nouveau code arrive, la seconde demande dans la minute n'envoie rien | Vérifié par deux tests automatiques. Dans la minute : securityHardening.test.js, « n'envoie pas de nouveau code moins d'une minute après le précédent (anti-spam silencieux) », aucun second courrier. Après la minute : authCodesLimites.test.js, « envoie un nouveau code qui remplace l'ancien », l'ancien code est refusé et le nouveau valide le compte. | OK | 2026-12-21 | |
| INS-06 | Inscription | Valider le compte avec un code reçu depuis plus de 30 minutes | refus avec le message d'expiration, nouveau code possible | Vérifié par un test automatique : authCodesLimites.test.js, « refuse le code expiré, puis accepte un nouveau code » ; l'expiration est forcée en base, 400 CODE_EXPIRED avec le message d'expiration, puis le nouveau code valide le compte. | OK | 2026-12-21 | |
| INS-07 | Inscription | Saisir 5 codes erronés, puis un 6e essai | refus après 5 essais, un nouveau code remet le compteur à zéro | Vérifié par un test automatique : authCodesLimites.test.js, « refuse le 6e essai, même avec le bon code, et un nouveau code remet le compteur à zéro » ; 5 refus 400, le 6e essai avec le bon code reçoit 429 TOO_MANY_ATTEMPTS, après renvoi il reste 4 essais et le nouveau code valide le compte. | OK | 2026-12-21 | |
| INS-08 | Inscription | Délai d'arrivée du mail de vérification | le mail arrive avant l'expiration du code, 30 minutes (10 avant #195) | Un courrier est arrivé plusieurs heures après la création du compte, code expiré. | Anomalie | | #195 |
| INS-09 | Inscription | Lire l'écran de vérification et attendre le renvoi | durée de validité affichée, aide « Je n'ai rien reçu » avec trois conseils, bouton « Renvoyer le code » inactif pendant 60 secondes avec le temps restant | | | | |
| INS-10 | Inscription | Envoi du code en échec à l'inscription, au renvoi et à la connexion d'un compte non vérifié | l'écran affiche « Le courrier n'a pas pu être envoyé, réessaie dans un instant. », les codes de réponse ne changent pas | | | | |
| INS-11 | Inscription | Démarrer le serveur sans configuration complète du courrier | un avertissement dans les journaux nomme les variables manquantes, sans aucune valeur | | | | |
| CON-01 | Connexion | Connexion avec des identifiants valides | accès à l'accueil | Je me connecte avec un compte existant de la base restaurée et j'arrive sur l'accueil. | OK | 2026-12-15 | |
| CON-02 | Connexion | Mot de passe erroné | message d'erreur identique à celui d'un email inconnu | Vérifié par un test automatique : authCodesLimites.test.js, « renvoie la même réponse que pour une adresse inconnue » ; même statut 401, même code INVALID_CREDENTIALS, même message. | OK | 2026-12-21 | |
| CON-03 | Connexion | Plus de 20 tentatives en 15 minutes | limitation de débit avec un message | | | | |
| CON-04 | Connexion | Session expirée pendant une séance, puis reconnexion | retour à la connexion, données locales conservées, séance reprise avec ses séries et son chronomètre | Conforme sur un build local avec une base en mémoire et un jeton de 40 secondes, navigateur sans interface. La série faite, l'heure de début et la charge saisie au moment du refus sont retrouvées. Expiration à 7 jours vérifiée par sessionDuree.test.js. À jouer sur la recette. | Partiel | 2026-12-22 | #81 |
| CON-05 | Connexion | Connexion avec un email qui n'a pas de compte | réponse 401, même message que pour un mot de passe erroné | Un email sans compte renvoie 401 INVALID_CREDENTIALS. | OK | 2026-12-15 |  |
| CON-06 | Connexion | Appeler une route protégée sans jeton | réponse 401, accès refusé | Une route protégée sans jeton renvoie 401. | OK | 2026-12-15 |  |
| CON-07 | Connexion | Appeler une route protégée avec un jeton invalide ou modifié | réponse 401, retour à la connexion | Une route protégée avec un jeton invalide renvoie 401. Code d'erreur exact non relevé. | OK | 2026-12-15 |  |
| CON-08 | Connexion | Connexion avec un email mal formé | réponse 400 VALIDATION_ERROR | Un email mal formé renvoie 400 VALIDATION_ERROR. | OK | 2026-12-15 | |
| CON-09 | Connexion | Se déconnecter puis se reconnecter | la déconnexion ramène à la connexion, la reconnexion ouvre l'accueil | La déconnexion puis la reconnexion fonctionnent. | OK | 2026-12-15 | |
| MDP-01 | Mot de passe oublié | Demander un code puis définir un nouveau mot de passe | connexion possible avec le nouveau mot de passe | Vérifié par un test automatique : securityHardening.test.js, « une réinitialisation du mot de passe invalide les tokens déjà émis » ; réinitialisation avec le code reçu (200), puis connexion avec le nouveau mot de passe (200). | OK | 2026-12-21 | |
| MDP-02 | Mot de passe oublié | Code expiré ou erroné | refus, nouveau code possible | Vérifié par deux tests automatiques : authCodesLimites.test.js, « refuse un code expiré, puis accepte un nouveau code » (400 CODE_EXPIRED, puis connexion avec le nouveau mot de passe) et « refuse un code erroné sans changer le mot de passe, puis accepte le bon code » (400 INVALID_CODE, l'ancien mot de passe reste valide). | OK | 2026-12-21 | |
| SEA-01 | Séance | Créer une séance, saisir des séries, la terminer | la séance apparaît dans l'historique | Test de fumée : séance lancée depuis un modèle, série validée, séance terminée. Elle est sauvegardée une fois dans le compte. La création à la main et l'écran d'historique ne sont pas couverts. | Partiel | 2026-12-22 | #76 |
| SEA-02 | Séance | Séance de moins de 5 minutes | aucun XP accordé | En terminant avant 5 minutes, l'application prévient qu'aucune XP ni série ne sera comptée. XP inchangée après coup : non vérifié. | OK | 2026-12-15 | |
| SEA-03 | Séance | Quitter l'application en cours de séance puis revenir | le brouillon est repris | Même constat que DUR-04. | OK | 2026-12-21 | |
| SEA-04 | Séance | Lancer une séance Jambes et valider 2 séries de squat à 60 kg x 10 | les 2 séries sont validées | Les 2 séries sont validées. | OK | 2026-12-15 | |
| XP-01 | XP | Terminer une séance valide | l'XP et le niveau augmentent | Je termine à 5 min 23 s : +508 XP (8 de séance, 500 de la quête Forgeron), niveau supérieur atteint. | OK | 2026-12-15 | |
| XP-02 | XP | Plus de 2 séances avec XP le même jour | la troisième ne donne pas d'XP | Avec trois séances de plus de 5 minutes le même jour, les deux premières donnent de l'XP. La troisième affiche +0 XP et le message « Limite d'XP du jour atteinte. Reviens demain pour en gagner à nouveau. » XP et niveau identiques après rechargement. | OK | 2026-12-15 |  |
| XP-03 | XP | Se connecter depuis un nouvel appareil | l'historique et l'XP sont restaurés, sans baisse | Après avoir vidé le stockage local du navigateur (équivalent d'un nouvel appareil) et m'être reconnecté, l'historique, le niveau et l'XP sont restaurés à l'identique de ce qui était affiché avant, sans baisse. | OK | 2026-12-15 |  |
| XP-04 | XP | Supprimer une séance récente | l'XP baisse sans descendre sous l'XP déjà acquise | Supprimer la séance du jour sans XP laisse l'XP inchangée. Supprimer la séance du jour avec 3 XP baisse l'XP d'exactement 3, le niveau reste le même, et cette baisse est enregistrée côté serveur (confirmé par XP-03). Le nombre de séances baisse de 1 à chaque suppression. Le plancher n'est pas en jeu pour ce compte : « sans descendre sous l'XP déjà acquise » reste à démontrer avec `plancher-xp.js` sur une copie. | Partiel | 2026-12-15 |  |
| XP-05 | XP | Comparer l'XP affichée à celle du serveur après la correction de #114 | l'XP affichée égale l'XP renvoyée par GET /api/users/me | Constat du 2026-12-16 : après une séance réelle de plus de 5 minutes sur la PWA, l'XP affichée égale celle du serveur et le niveau est cohérent. Répétition (2026-12-15) : L'XP affichée égale celle de GET /api/users/me. Compte neuf (2026-12-16) : après une séance de plus de 5 minutes, l'XP affichée est celle du serveur et elle tient après rechargement. | OK | 2026-12-16 | #114 |
| GRA-01 | Graphiques | Afficher la progression d'un exercice | la courbe correspond aux séances saisies | | | | |
| GRA-02 | Graphiques | Compte sans séance | état vide lisible, sans erreur | | | | |
| AMI-01 | Amis | Envoyer, accepter et refuser une demande | l'état de la relation est cohérent des deux côtés | Non joué : les amis actuels viennent de l'outil de debug, le parcours réel demande un second compte de test. | non joué |  |  |
| AMI-02 | Amis | Retirer un ami | il disparaît des deux listes | | | | |
| LOB-01 | Lobby | Créer un salon et inviter un ami | l'ami voit l'invitation | | | | |
| LOB-02 | Lobby | Rejoindre, quitter, quitter deux fois | aucune erreur, état cohérent | | | | |
| CLA-01 | Classement | Classement entre amis | l'ordre suit l'XP affichée | Le classement entre amis de la semaine s'affiche avec l'utilisateur et ses amis, classé par XP. Le montant d'XP de la semaine de l'utilisateur est à vérifier : il ne correspond pas aux séances du jour. | Partiel | 2026-12-15 |  |
| CLA-02 | Classement | Un utilisateur non ami | n'apparaît pas | Un compte avec une demande d'ami en attente n'apparaît pas dans le classement. Les autres cas de non-amis ne sont pas testés. | Partiel | 2026-12-15 |  |
| ROU-01 | Routes de test | Appeler chaque route de test sur l'environnement visé | réponse 404 sur chaque environnement joué | Constat du 2026-12-16 : les 14 chemins sous /api/debug répondent 404 sans jeton. Répétition (2026-12-15) : les routes de test répondent 404. | OK | 2026-12-16 |  |
| ROU-02 | Routes de test | Appeler les 14 routes de test avec la configuration qui active le mode de production du code, sans jeton puis avec un jeton valide | réponse 404 pour chacune des 14 routes dans les deux cas | Constat du 2026-12-16 : les 14 chemins répondent 404 sans jeton. Avec un jeton valide, essai sur give-chests seul : 404. Répétition (2026-12-15) : 404 NOT_FOUND pour les 14 routes, sans jeton et avec un jeton valide. | OK | 2026-12-16 | #60 |
| ENT-01 | En-têtes de sécurité | Contrôler les en-têtes de la PWA | en-têtes de sécurité présents sur toutes les pages | En-têtes de sécurité présents sur 4 pages de la PWA. | OK | 2026-12-21 | |
| ENT-02 | En-têtes de sécurité | Contrôler les en-têtes de l'API | en-têtes de sécurité présents, réponses non mises en cache | Routes sous /api : no-store, vérifié par un test. Routes de santé et réponses hors /api sans en-tête de cache, réponses publiques sans donnée. | OK | 2026-12-21 | |
| HOR-01 | Hors ligne | Couper le réseau, saisir une séance, rétablir le réseau | la séance est conservée puis synchronisée | Anomalie le 2026-12-22 sur Samsung : le bandeau recouvrait les boutons. Corrigé dans #232 et rejoué sur le même téléphone, PWA installée : séance terminée en mode avion, présente dans l'historique après le retour du réseau. La lecture depuis un autre navigateur n'est pas relevée sur le téléphone. L'envoi au retour du réseau est vérifié par le test de fumée. | Partiel | 2026-12-23 | #75, #232 |
| HOR-02 | Hors ligne | Ouvrir l'application sans réseau | l'application s'ouvre avec les données locales | Sur Samsung, PWA installée : application fermée puis rouverte en mode avion, elle s'ouvre avec les données du compte. Les fonctions en ligne demandent une connexion. | OK | 2026-12-23 | #75 |
| IPH-01 | Installation sur iPhone | Ajouter la PWA à l'écran d'accueil depuis Safari | icône, nom et plein écran corrects | Non joué : demande un iPhone. | non joué |  | |
| IPH-02 | Installation sur iPhone | Lancer l'application installée, se connecter, terminer une séance | parcours complet sans écart avec le navigateur | Non joué : demande un iPhone. | non joué |  | |
| IPH-03 | Installation sur iPhone | Dans Safari, ouvrir Réglages, « Installer l'application », suivre le guide | trois étapes illustrées : Partager, « Sur l'écran d'accueil », Ajouter ; une fois l'app lancée depuis l'écran d'accueil, l'entrée affiche « Application installée » | Non joué : demande un iPhone. | non joué | | |
| IPH-04 | Installation sur iPhone | Ouvrir Athly depuis Instagram ou Chrome sur iPhone, puis « Installer l'application » | message « Ce navigateur ne permet pas d'installer Athly », marche à suivre vers Safari, bouton pour copier l'adresse | Non joué : demande un iPhone. | non joué | | |
| IPH-05 | Installation sur iPhone | Lire le guide avec VoiceOver | chaque étape est lue avec son numéro, les illustrations sont ignorées, les boutons ont un libellé | Non joué : demande un iPhone. | non joué | | |
| AND-01 | Installation sur Android | Dans Chrome, ouvrir Réglages, « Installer l'application », toucher « Installer Athly » | l'invite du navigateur s'ouvre ; après installation, l'entrée affiche « Application installée » | Sur un téléphone Android (Samsung), dans Chrome, après avoir vidé le cache du site : le bouton « Installer Athly » apparaît dans Réglages, Application, l'invite d'installation s'ouvre, l'application s'installe, l'icône apparaît sur l'écran d'accueil. Lancée depuis l'icône, les réglages affichent « Application installée » et l'accueil n'affiche aucune invitation. Sans vider le cache, l'ancienne version du fichier d'installation avait été conservée et seul le guide s'affichait (point à traiter dans #198). | OK | 2026-12-21 | |
| ORD-01 | Installation sur ordinateur | Dans Chrome ou Edge, « Essayer dans le navigateur », puis Réglages, « Installer l'application » | bouton « Installer Athly » si le navigateur le propose, sinon l'adresse à ouvrir sur le téléphone | | | | |
| INV-01 | Installation | Premier lancement sur téléphone, toucher « Plus tard », relancer l'application | l'invitation s'affiche une fois, puis plus avant une semaine | | | | |
| INV-02 | Installation | Toucher « Ne plus me le proposer », relancer l'application | l'invitation ne revient plus, l'entrée des réglages reste disponible | | | | |
| MAJ-01 | Mise à jour | Déployer une nouvelle version pendant une séance en cours, sans vider le cache | aucune fenêtre ni bandeau pendant la séance, aucun rechargement, la séance continue | OK sur Samsung le 2026-12-22 avec l'ancien bandeau. Rejoué avec la fenêtre de #223, PWA installée : aucune fenêtre pendant la séance. | OK | 2026-12-23 | #223 |
| MAJ-02 | Mise à jour | Terminer la séance, fermer l'écran de fin, puis toucher « Mettre à jour » | la fenêtre s'ouvre après l'écran de fin, la page se recharge, « Athly est à jour. » s'affiche, le numéro de version des réglages change | Sur Samsung, PWA installée : la fenêtre affichée était celle de rechargement (une autre version est active dans une autre fenêtre). Après rechargement, l'application est à jour. Le bouton « Mettre à jour » reste à jouer. | Partiel | 2026-12-23 | #223 |
| MAJ-03 | Mise à jour | Déployer, fermer complètement l'application, la rouvrir | la nouvelle version est en place au lancement, sans action | Sur Samsung, dans la PWA installée : nouvelle version en place après fermeture et réouverture. | OK | 2026-12-22 | |
| MAJ-04 | Mise à jour | Réglages, « Rechercher une mise à jour », avec et sans nouvelle version, puis hors ligne | « Tu as la dernière version. », « Une nouvelle version est disponible. » avec bouton, « Impossible de vérifier pour l'instant. » | | | | |
| MAJ-05 | Mise à jour | Après deux déploiements de suite, sans vider le cache : relire register-sw.js, le manifeste et sw.js | chaque fichier est la version déployée, jamais une copie ancienne | | | | |
| MAJ-06 | Mise à jour | Séance en cours avec une série saisie, déployer, fermer l'application puis la rouvrir | nouvelle version active au lancement, reprise de séance proposée avec la série | | | | |
| MAJ-07 | Mise à jour | Toucher « Plus tard », changer d'écran, puis fermer et rouvrir l'application | la fenêtre ne revient pas avant le prochain lancement, la mise à jour reste proposée dans les réglages | | | | #223 |
| DON-01 | Données personnelles | Supprimer un compte présent dans chaque collection | aucun identifiant, email ni pseudo de ce compte dans la base | Vérifié par un test automatique : donneesPersonnelles.test.js, « ne laisse ni identifiant, ni email, ni pseudo dans aucune collection » | OK | 2026-12-22 | #70 |
| DON-02 | Données personnelles | Modifier son poids sans accord enregistré, refuser, recommencer et accepter | l'accord est demandé ; un refus enregistre le reste du profil ; un accord enregistre le poids et n'est plus demandé | Conforme sur un build local avec une base en mémoire, navigateur sans interface. API vérifiée par donneesPersonnelles.test.js, « accord pour les données physiques ». À jouer sur la recette. | Partiel | 2026-12-22 | #70 |
| DON-03 | Données personnelles | Modifier seulement son pseudo avec un compte qui a déjà un poids et aucun accord | le pseudo est enregistré, aucun accord n'est demandé | Conforme sur un build local avec une base en mémoire. À jouer sur la recette. | Partiel | 2026-12-22 | #70 |
| DON-04 | Données personnelles | Toucher « Effacer mes données physiques » dans les réglages | poids, taille, sexe, date de naissance et pesées effacés, séances et progression gardées | Conforme sur un build local avec une base en mémoire. API vérifiée par donneesPersonnelles.test.js. À jouer sur la recette. | Partiel | 2026-12-22 | #70 |
| DON-05 | Données personnelles | Lancer la purge en simulation, puis l'appliquer | mêmes nombres, aucun compte confirmé ou avec une séance ou une sauvegarde supprimé, aucune identité affichée | Vérifié par des tests automatiques : purge.test.js. À jouer sur la recette. | Partiel | 2026-12-22 | #70 |
| DON-06 | Données personnelles | Ajouter une pesée sans accord enregistré | case à cocher demandée, pesée enregistrée ensuite | Conforme sur un build local avec une base en mémoire. API vérifiée par donneesPersonnelles.test.js. À jouer sur la recette. | Partiel | 2026-12-22 | #70 |
| RET-01 | Retour arrière | Sur la recette, revenir au déploiement précédent de l'API, puis remettre le dernier | `/health/ready` répond 200 à chaque étape, connexion et enregistrement d'une séance possibles, données intactes | | non joué | | #65 |
| RET-02 | Retour arrière | Sur la recette, revenir au déploiement précédent de la PWA, application déjà ouverte, puis remettre le dernier | le numéro du build des réglages suit chaque changement, sans vider le cache | | non joué | | #65 |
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
| AFF-06 | Affichage | Terminer une séance et regarder l'écran de fin | le compteur d'XP affiche directement la valeur gagnée | Anomalie le 2026-12-15 : « +0 XP » avant de monter à « +508 ». Corrigé et rejoué sur un build local : une seule valeur affichée, la bonne. Troisième séance du jour : « +0 XP » reste affiché. Couvert par le test de fumée. | OK | 2026-12-22 | #116 |
| AFF-07 | Affichage | Ouvrir les réglages sur la répétition | les réglages n'affichent aucun outil de debug | Les réglages n'affichent aucun outil de debug. | OK | 2026-12-15 | |
| AFF-08 | Affichage | Rejouer AFF-01 après la correction de #114 | « Récents » n'affiche aucune entrée de test | Rejeu d'AFF-01 après la correction : l'entrée de test n'apparaît plus dans Récents, dans Séances ni dans l'historique des Stats. | OK | 2026-12-15 | #114 |

| XP-06 | XP | Synchroniser avec un historique sauvegardé incomplet | l'XP du compte ne baisse pas | | | | |
| XP-07 | XP | Synchroniser un compte dont le double comptage a été corrigé | la correction reste appliquée, l'XP ne remonte pas | | | | |
| DRO-01 | Droits | Lire, supprimer et terminer la séance d'un autre compte | réponse 404 pour chaque appel, séance et XP de l'autre compte inchangées | Vérifié par un test automatique : droitsXpRecompenses.test.js, « Séances d'un autre compte » (ne les lit pas, ne les supprime pas, ne modifie pas son brouillon, ne la finalise pas, ne la complète pas) ; 404 à chaque appel, séance conservée. L'XP relue est celle de l'appelant. | OK | 2026-12-21 | |
| DRO-02 | Droits | Sauvegarder dans le cloud une entrée dont l'identifiant existe chez un autre compte, puis un type inconnu | les deux comptes restent séparés, le type inconnu est refusé (erreur 4xx) | Vérifié par un test automatique : droitsXpRecompenses.test.js, « une entrée de même identifiant chez deux comptes reste séparée », « un type de données inconnu est refusé » (lecture) et « la sauvegarde d'un type inconnu est refusée et rien n'est enregistré » (404). | OK | 2026-12-22 | |
| DRO-03 | Droits | Envoyer l'XP, le niveau, le plancher d'XP ou l'inventaire dans la mise à jour du profil | réponse 400, valeurs du compte inchangées | Vérifié par un test automatique : droitsXpRecompenses.test.js, « PUT /users/me refuse %s (400) et ne change rien » ; les 9 champs du cahier donnent 400, profil inchangé. | OK | 2026-12-21 | |
| DRO-04 | Droits | Appeler une route protégée sans jeton, puis avec le jeton d'un compte supprimé | réponse 401 dans les deux cas | Vérifié par un test automatique : droitsXpRecompenses.test.js, « %s %s : refusé sans jeton (401) » et « refusé avec le jeton d'un compte supprimé (401) » ; 401 sur chaque route protégée lue dans les fichiers de routes. | OK | 2026-12-21 | |
| GAI-01 | Gains | Utiliser un objet qu'on ne possède pas, ouvrir un coffre sans clé | réponse 400, inventaire inchangé | Vérifié par un test automatique : droitsXpRecompenses.test.js, « /inventory/claim sans l'objet : 400, rien de débloqué », « un compte ne consomme pas l'objet d'un autre », « un compte n'ouvre pas de coffre avec la clé d'un autre » ; 400 à chaque appel, inventaire du propriétaire inchangé. | OK | 2026-12-21 | |
| GAI-02 | Gains | Équiper un cadre unique non débloqué | réponse 403, cadre inchangé | Vérifié par un test automatique : droitsXpRecompenses.test.js, « refuse la forme unique sans le cosmétique (403) » et « refuse la couleur unique sans le cosmétique (403) » ; 403 et cadre inchangé, 200 une fois débloqué. | OK | 2026-12-21 | |
| GAI-03 | Gains | Mettre en vitrine un trophée non obtenu | le trophée n'est pas gardé, un trophée déjà affiché n'est pas retiré | Vérifié par un test automatique : parrainageVitrine.test.js, « refuse un trophée absent des trophées du compte » ; filtrage avec réponse 200, pas un refus. « ne retire jamais un trophée déjà affiché… » couvre le trophée déjà affiché. | OK | 2026-12-21 | |
| GAI-04 | Gains | Vérifier l'e-mail d'un filleul | le parrain reçoit son coupon, pas avant la vérification | Vérifié par un test automatique : parrainageVitrine.test.js, « inscription avec code : pas de coupon avant la vérification du compte » et « vérification de l'e-mail : coupon donné une seule fois » ; aucun coupon avant, un coupon après. | OK | 2026-12-21 | |
| GAI-05 | Gains | Réinitialiser le mot de passe du même filleul | le parrain ne reçoit pas un second coupon | Vérifié par un test automatique : parrainageVitrine.test.js, « vérification de l'e-mail : coupon donné une seule fois » et « réinitialisation du mot de passe d'un filleul déjà vérifié : pas de second coupon ». | OK | 2026-12-22 | |
| GAI-06 | Gains | Faire vérifier 11 filleuls pour un même parrain | 10 coupons au parrain, le 11e filleul garde ses propres récompenses | Vérifié par un test automatique : parrainageVitrine.test.js, « au plus 10 filleuls récompensés par parrain, les suivants gardent leurs propres récompenses » ; le test crée 12 filleuls et la limite de 10 est affirmée. | OK | 2026-12-21 | |
| DUR-01 | Durée | Séance de plus de 5 minutes avec l'onglet de la PWA en arrière-plan | la durée enregistrée est la durée réelle | Poste de bureau, affichage téléphone. | OK | 2026-12-21 | |
| DUR-02 | Durée | Séance de plus de 5 minutes avec l'écran verrouillé | la durée enregistrée est la durée réelle | PWA ouverte dans Chrome, pas installée. Écran verrouillé 6 minutes sur téléphone Android, durée affichée 6 minutes, relevé le 2026-12-21. | OK | 2026-12-21 | |
| DUR-03 | Durée | Terminer une séance à 4 min 30, puis une autre à 5 min 30 | à 4 min 30 la séance ne compte pas et aucun XP n'est donné, à 5 min 30 elle compte | Réduction d'XP non observée : le compte de test avait un plancher d'XP. | Partiel | 2026-12-21 | |
| DUR-04 | Durée | Fermer l'application en pleine séance, la rouvrir avant puis après 12 h | reprise proposée avant 12 h avec le bon chronomètre, abandonnée après | Reprise après fermeture et réouverture : séance proposée avec la série et le bon chrono. Limite de 12 h simulée en reculant l'horodatage de la sauvegarde locale, non attendue en temps réel. | OK | 2026-12-21 | |
| DUR-05 | Durée | DUR-02 avec la PWA installée | la durée enregistrée est la durée réelle | Non joué : à rejouer sur le téléphone Android, la PWA étant installée (AND-01 OK). | non joué | | |
| FIN-01 | Écran de fin | Terminer une séance avec un compte sans plancher d'XP | le gain annoncé est ajouté à l'XP du compte | Non joué : bloqué par la configuration du courrier en recette. | non joué | | |
| FIN-02 | Écran de fin | Terminer une séance avec un compte dont le plancher est au-dessus de la somme de l'historique | l'écran de fin, le niveau et l'historique donnent le même gain, ajouté à l'XP du compte | OK le 2026-12-21 avec l'ancienne règle, changée par la décision 0004. Rejoué sur Samsung : l'XP de l'écran de fin est celle de l'historique. Le niveau et l'XP du profil n'ont pas été relevés sur le téléphone. | Partiel | 2026-12-22 | #221 |
| FIN-03 | Écran de fin | Synchroniser après la séance de FIN-01 et de FIN-02 | l'XP reste celle de l'écran de fin | OK le 2026-12-21 avec l'ancienne règle, à la suite de FIN-02. Vérifié sur un build local avec la décision 0004, à rejouer sur le téléphone. | non joué | | #221 |
| FIN-04 | Écran de fin | Après la séance de FIN-02, regarder « Récents » et l'historique des stats | le gain affiché est celui de l'écran de fin | Anomalie le 2026-12-21, corrigée par la décision 0004. Rejoué sur Samsung : même XP sur l'écran de fin, dans « Récents » et dans l'historique des stats. | OK | 2026-12-23 | #190, #221 |
| FIN-05 | Écran de fin | Dans la PWA installée, terminer une séance sur un téléphone dont l'écran est plus haut que la zone visible | « Voir mes statistiques » est visible et répond, le contenu défile au-dessus, « Continuer » reste atteignable en cas de gain de niveau | Sur Samsung : bouton hors de l'écran, rien ne défile, écran bloqué. Corrigé dans #219 et rejoué sur le même téléphone, PWA installée, build 9dbb41fc2e : écran de fin utilisable. | OK | 2026-12-22 | #219 |
| STA-01 | Stats | Faire défiler l'historique en posant le doigt sur une séance, fermée puis dépliée | la page défile dans les deux cas | Le 2026-12-22, sur Samsung : pas de défilement. Corrigé dans #222 et rejoué le même jour sur le même téléphone : l'historique défile au doigt. | OK | 2026-12-22 | #222 |
| HOR-03 | Hors ligne | Perdre la réponse du serveur après l'envoi d'une séance, puis réessayer | la séance n'existe qu'une fois et son XP est comptée une fois | Vérifié par horsLigne.test.js, sur le code de l'application avec un serveur simulé. | OK | 2026-12-22 | #75 |
| HOR-04 | Hors ligne | Saisir une séance sur chacun de deux appareils hors ligne, puis reconnecter les deux | les deux séances sont sur les deux appareils, sans double | Vérifié par horsLigne.test.js avec deux appareils simulés. Suppression sur un appareil et quête validée sur les deux aussi couvertes. | OK | 2026-12-22 | #75 |
| LOB-03 | Lobby | Agir en même temps à plusieurs sur le même salon | le salon reste valide : places, membres, hôte, démarrage et clôture | Vérifié par lobbyConcurrence.test.js, douze cas (docs/CONCURRENCE-MULTI.md). | OK | 2026-12-22 | #74 |
| QUE-02 | Quêtes | Valider une quête à la troisième séance du jour, puis la refaire dans une autre séance | la quête rapporte son XP une fois, l'écran de fin et l'XP du compte donnent la même valeur | Build local : +500 XP à l'écran de fin, compte de 120 à 620. Quête remise à faire dans une quatrième séance : +0 XP, compte à 620. | OK | 2026-12-22 | #224 |
| LOB-04 | Lobby | Terminer une séance Multi alors que la réponse du serveur se perd | le bonus d'équipe est gardé, la séance est enregistrée une fois | Test de fumée, à deux joueurs : séance enregistrée une fois, bonus de 15 % dans l'XP du compte. Avec l'ancien écran, le même test échoue. | OK | 2026-12-22 | #226 |
| GAI-07 | Gains | Ouvrir un coffre alors que la base tombe en panne | le coffre et l'objet changent ensemble, ou pas du tout | Vérifié par coffreAtomique.test.js, panne simulée. | OK | 2026-12-22 | #227 |
| EXE-01 | Exercices | Ouvrir la démonstration de trois exercices, mettre en pause, puis activer la réduction des animations | deux dessins alternent, la pause fige l'image, les deux positions sont côte à côte quand les animations sont réduites, le crédit est affiché | Conforme sur un build local en 360 x 640, avec une base en mémoire, navigateur sans interface. Développé couché, tirage poitrine et squat. Servi avec la politique de sécurité de `front/vercel.json` : 18 dessins reçus, aucun refusé. Dessins validés ensuite sur la PWA hébergée. | OK | 2026-12-23 | [captures](../certification/preuves/2026-12-23-demonstrations-exercices.png), #229 |
| EXE-02 | Exercices | Ouvrir un exercice et un mouvement d'échauffement sans démonstration, puis toucher le lien vidéo | aucun mannequin faux n'est affiché, le lien ouvre une recherche vidéo, le chrono de l'échauffement se met en pause | Conforme sur un build local en 360 x 640, avec une base en mémoire, navigateur sans interface. Pompes au mur, puis corde à sauter dans l'échauffement salle. À jouer sur la recette. | Partiel | 2026-12-23 | [captures](../certification/preuves/2026-12-23-exercices-sans-demonstration.png), [liste](../certification/preuves/2026-12-23-mannequins.md), #238 |
| EXP-01 | Données personnelles | Toucher « Exporter mes données » dans les réglages, ouvrir le fichier | un fichier JSON lisible, avec les seules données du compte | Conforme sur un build local en 360 x 640, avec une base en mémoire, navigateur sans interface. Fichier téléchargé, sans l'identifiant de l'autre compte. API vérifiée par exportDonnees.test.js. Export validé ensuite sur la PWA hébergée. | OK | 2026-12-23 | [exemple](../certification/preuves/2026-12-23-export-compte-fictif.json), #84 |
| BLO-01 | Blocage | Bloquer un compte depuis sa demande d'ami, puis depuis le profil d'un ami | la demande ou l'amitié disparaît, l'autre compte ne peut plus envoyer de demande, d'invitation ni de notification | Build local en 360 x 640, base en mémoire, navigateur sans interface : blocage depuis une demande conforme. Depuis le profil d'un ami, l'entrée est affichée, le blocage n'y est pas joué. API vérifiée par moderation.test.js. À jouer sur la recette avec deux comptes de test. | Partiel | 2026-12-23 | [captures](../certification/preuves/2026-12-23-signaler-bloquer.png), #86 |
| BLO-02 | Blocage | Bloquer un membre de son groupe | chacun garde sa place, la série ne change pas, l'activité et le statut du jour de l'autre ne s'affichent plus | Build local en 360 x 640, base en mémoire, navigateur sans interface : l'écran du groupe ne montre plus le statut de l'autre, blocage posé par l'API. Le reste est vérifié par moderation.test.js, « dans un groupe commun ». À jouer sur la recette. | Partiel | 2026-12-23 | [captures](../certification/preuves/2026-12-23-comptes-bloques.png), #86 |
| BLO-03 | Blocage | Débloquer un compte depuis les réglages | le compte quitte la liste, l'amitié n'est pas rétablie | Conforme sur un build local en 360 x 640, avec une base en mémoire, navigateur sans interface. API vérifiée par moderation.test.js. À jouer sur la recette. | Partiel | 2026-12-23 | [captures](../certification/preuves/2026-12-23-comptes-bloques.png), #86 |
| SIG-01 | Signalement | Signaler un compte avec un motif et un détail, puis recommencer | le premier est enregistré, le second est refusé tant que le premier n'est pas traité | Conforme sur un build local en 360 x 640, avec une base en mémoire, navigateur sans interface. Premier envoi seulement. Le refus du second et la limite de cinq par jour sont vérifiés par moderation.test.js. À jouer sur la recette. | Partiel | 2026-12-23 | [captures](../certification/preuves/2026-12-23-signaler-bloquer.png), #86 |
| SIG-02 | Signalement | Lire les signalements avec le script, en marquer un comme traité | la liste s'affiche, le signalement traité n'y est plus | Vérifié par moderation.test.js, « script de lecture », sur une base en mémoire. À jouer sur la recette. | Partiel | 2026-12-23 | #86 |
| GAI-08 | Gains | Utiliser un objet pendant une panne de la base | l'objet et son effet changent ensemble, ou rien ne change | Vérifié par des tests automatiques : objetAtomique.test.js. | OK | 2026-12-23 | #230 |

## Fonctionnalités de l'application

Liste établie par lecture du code, écran par écran. Chaque ligne donne le cas du cahier qui la couvre, ou « non couvert ».

### Connexion, inscription et récupération

| Fonctionnalité | Cas |
|---|---|
| Se connecter avec un e-mail et un mot de passe. | CON-01, CON-02, CON-05, CON-08 |
| Rester connecté après un rechargement de la page. | PER-02 |
| Se connecter avec un compte tiers, bouton affiché seulement si cette connexion est configurée. | non couvert |
| Voir la progression des cadres sur l'écran de connexion. | non couvert |
| Créer un compte avec un pseudo, un e-mail et un mot de passe, après consentement. | INS-01, INS-02, INS-03 |
| Valider l'adresse e-mail avec un code. | INS-04, INS-06, INS-07, INS-09 |
| Redemander le code de vérification, une fois par minute. | INS-05, INS-09 |
| Recevoir le code de vérification par courrier. | INS-08, INS-10, INS-11 |
| Demander un code pour définir un nouveau mot de passe. | MDP-01, MDP-02 |
| Refuser l'accès aux routes protégées sans jeton valide. | CON-06, CON-07, DRO-04 |

### Accueil

| Fonctionnalité | Cas |
|---|---|
| Afficher la séance recommandée et la lancer d'un appui. | AFF-01 |
| Afficher l'état d'un compte sans séance avec un accès à la première séance. | non couvert |
| Afficher la semaine en cours et les séances récentes. | AFF-01, AFF-08, FIN-04 |
| Afficher le niveau et la progression vers le niveau suivant. | XP-01, XP-05 |
| Afficher les quêtes du jour et leur progression. | QUE-01, QUE-02 |
| Valider un rituel de récupération du jour. | non couvert |
| Proposer de reprendre une séance interrompue. | DUR-04, SEA-03 |
| Inviter à installer l'application, au plus une fois par semaine. | INV-01, INV-02 |

### Séances

| Fonctionnalité | Cas |
|---|---|
| Lister les séances sauvegardées et les modèles rapides. | AFF-02 |
| Composer une séance à partir de groupes musculaires, d'une durée et de filtres facultatifs. | non couvert |
| Créer une séance à la main, exercice par exercice. | non couvert |
| Dupliquer, modifier ou supprimer une séance sauvegardée. | non couvert |
| Créer, modifier et supprimer un exercice personnalisé. | non couvert |
| Saisir poids, répétitions ou durée de chaque série et la valider. | SEA-01, SEA-04 |
| Lancer un repos automatique entre les séries. | non couvert |
| Appliquer la charge suggérée aux séries restantes. | non couvert |
| Remplacer un exercice par une variante plus difficile. | non couvert |
| Chronométrer la séance depuis son heure de début. | DUR-01, DUR-02, DUR-05 |
| Prévenir qu'une séance de moins de 5 minutes ne donne pas d'XP. | SEA-02, DUR-03 |
| Quitter la séance avec confirmation d'abandon. | non couvert |
| Terminer la séance et afficher le récapitulatif avec le détail de l'XP. | XP-01, FIN-01, FIN-02, FIN-04, FIN-05, AFF-06 |
| Enregistrer un nouveau record personnel. | REC-01 |
| Lancer une séance en équipe depuis un salon et voir les membres présents. | LOB-01, LOB-02, LOB-03 |
| Afficher le bonus d'XP et le butin d'une séance en équipe. | LOB-04, bonus seulement |
| Consulter la progression d'un exercice : record, courbe, historique des séances. | GRA-01, GRA-02 |
| Voir la démonstration d'un exercice, dessins ou lien vidéo. | EXE-01, EXE-02 |
| Consulter les progressions de calisthénie par famille de mouvement. | non couvert |

### Stats

| Fonctionnalité | Cas |
|---|---|
| Afficher volume, temps et évolution par rapport à la période précédente. | AFF-03 |
| Changer la période affichée. | non couvert |
| Afficher le volume soulevé et le détail par barre. | non couvert |
| Afficher la part de volume par muscle. | non couvert |
| Afficher le calendrier des séances et filtrer l'historique par jour. | non couvert |
| Parcourir l'historique des séances et déplier une séance. | STA-01 |
| Supprimer une séance de l'historique. | XP-04 |
| Saisir une pesée et afficher la courbe de poids avec le poids cible. | non couvert |
| Rappeler une pesée quand la dernière date de plus de 7 jours. | non couvert |
| Afficher la barre de niveau. | XP-05 |

### Social

| Fonctionnalité | Cas |
|---|---|
| Ajouter un ami par son tag, accepter, refuser ou annuler une demande. | AMI-01 |
| Retirer un ami. | AMI-02 |
| Bloquer un compte, retirer le blocage. | BLO-01, BLO-02, BLO-03 |
| Signaler un compte avec un motif. | SIG-01 |
| Lire et traiter les signalements, par un script. | SIG-02 |
| Afficher le profil d'un ami en lecture seule, accessible aux seuls amis acceptés. | non couvert |
| Afficher le classement entre amis, de la semaine ou au total. | CLA-01, CLA-02 |
| Inviter un ami à une séance en équipe, accepter ou ignorer l'invitation. | LOB-01 |
| Créer un groupe de streak, y inviter des amis, valider la streak du jour et quitter le groupe. | non couvert |
| Afficher le bonus d'XP du groupe et le niveau d'amitié. | non couvert |

### Profil

| Fonctionnalité | Cas |
|---|---|
| Afficher le profil : niveau, rang, titre équipé et cadre. | AFF-05 |
| Mettre des trophées en vitrine. | GAI-03 |
| Afficher les records mis en avant et l'activité sur 12 mois. | non couvert |
| Modifier le profil : pseudo, identité, mensurations, poids cible, objectif, rythme. | DRO-03 |
| Choisir un titre et un cadre ordinaire. | non couvert |
| Consulter la progression des rangs. | non couvert |
| Consulter la salle des trophées, trophées secrets masqués tant que non obtenus. | non couvert |
| Ouvrir un coffre et utiliser un objet de l'inventaire. | GAI-01, GAI-07, GAI-08 |
| Équiper un cadre unique, réservé tant qu'il n'est pas débloqué. | GAI-02 |

### Réglages

| Fonctionnalité | Cas |
|---|---|
| Afficher son code de parrainage. | GAI-04, GAI-05, GAI-06 |
| Choisir les unités de poids et de distance. | non couvert |
| Choisir le thème du profil. | non couvert |
| Activer les rappels d'entraînement. | non couvert |
| Lire la politique de confidentialité, les conditions d'utilisation et les mentions légales. | non couvert |
| Revoir le tutoriel en entier ou par chapitre. | non couvert |
| Installer l'application, ou voir qu'elle est installée. | IPH-03, AND-01, ORD-01 |
| Se déconnecter. | CON-09 |
| Supprimer son compte. | DON-01 |
| Donner, refuser et retirer son accord pour les données physiques. | DON-02, DON-03, DON-04, DON-06 |
| Exporter ses données. | EXP-01 |
| Purger les données en fin de conservation. | DON-05 |
| Ne pas afficher les outils de test hors du mode développeur. | AFF-07, ROU-01, ROU-02 |

### Transversal

| Fonctionnalité | Cas |
|---|---|
| Afficher un bandeau quand l'appareil est hors ligne et garder les séances sur l'appareil. | HOR-01, HOR-02, HOR-03, HOR-04 |
| Afficher un bandeau quand le serveur met du temps à répondre. | non couvert |
| Signaler une nouvelle version, l'installer à la demande et jamais pendant une séance. | MAJ-01, MAJ-02, MAJ-03, MAJ-04, MAJ-05, MAJ-06, MAJ-07 |
| Installer l'application sur l'écran d'accueil d'un téléphone. | IPH-01, IPH-02, IPH-03, IPH-04, IPH-05, AND-01 |
| Installer l'application sur ordinateur. | ORD-01 |
| Envoyer les requêtes vers l'API prévue uniquement. | RES-01 |
| Envoyer les en-têtes de sécurité. | ENT-01, ENT-02 |
| Conserver séparées les données de deux comptes. | DRO-01, DRO-02 |
| Garder l'XP du compte stable à la synchronisation. | XP-03, XP-06, XP-07, FIN-03 |
| Limiter le nombre de séances qui donnent de l'XP par jour. | XP-02 |
| Limiter le nombre de tentatives de connexion. | CON-03 |
| Revenir à la connexion quand la session expire. | CON-04 |

## Fiches des cas

Chaque fiche donne les préconditions, les étapes et le résultat attendu. La règle est celle des décisions 0001 et 0004 pour l'XP, celle des critères des issues #61, #109, #124 et #135 pour le reste. Les cas jouent sur l'environnement de répétition avec des comptes de test.

### XP-04 (à rejouer)

- Préconditions : compte de test avec un plancher d'XP au-dessus de la somme de l'historique, et un compte sans plancher.
- Étapes : supprimer une séance récente, relever l'XP, supprimer une séance ancienne, relever l'XP, synchroniser.
- Attendu : supprimer une séance faite depuis la décision 0004 retire exactement son XP. Supprimer une séance plus ancienne ne retire rien tant que la somme des anciennes séances reste sous le plancher. Le plancher est une estimation : la valeur observée peut s'écarter d'environ une séance de la valeur théorique, et cet écart n'est pas une anomalie.

### XP-06

- Préconditions : compte avec des séances en historique et un plancher calculé. Copie locale de l'historique volontairement incomplète (séances retirées du stockage local avant la synchronisation).
- Étapes : ouvrir l'application, laisser la synchronisation se faire, relever l'XP avant et après.
- Attendu : l'XP après synchronisation est supérieure ou égale à l'XP avant. Les entrées de test (`[DEBUG:...]`) ne comptent pas dans la somme.

### XP-07

- Préconditions : compte concerné par la correction du double comptage (#109).
- Étapes : synchroniser deux fois de suite, relever l'XP après chaque passage.
- Attendu : l'XP ne remonte pas au niveau d'avant la correction, et elle est identique après les deux passages.

### DRO-01

- Préconditions : deux comptes A et B, B a une séance terminée et une séance en brouillon.
- Étapes : avec le jeton de A, lire la liste des séances, supprimer la séance de B, modifier le brouillon de B, terminer la séance de B.
- Attendu : la liste de A ne contient rien de B, chaque autre appel répond 404. La séance et l'XP de B sont inchangées.

### DRO-02

- Préconditions : comptes A et B.
- Étapes : sauvegarder dans le cloud la même entrée (même identifiant) avec A puis avec B, relire chaque compte. Sauvegarder ensuite un type de collection inconnu.
- Attendu : chaque compte relit sa propre entrée. Le type inconnu est refusé avec une erreur 4xx (le code exact n'est pas fixé par la règle).

### DRO-03

- Préconditions : un compte de test.
- Étapes : envoyer la mise à jour du profil avec, tour à tour, xp, level, xpFloor, rank, inventory, streakGels, unlockedCosmetics, referredBy, isVerified.
- Attendu : réponse 400 à chaque fois, profil inchangé après relecture.

### DRO-04

- Préconditions : un compte de test supprimé après l'émission de son jeton.
- Étapes : appeler une route protégée sans jeton, puis avec le jeton du compte supprimé.
- Attendu : réponse 401 dans les deux cas.

### GAI-01

- Préconditions : compte sans l'objet visé et sans clé de coffre, au niveau requis pour ouvrir un coffre.
- Étapes : utiliser l'objet, réclamer un objet inconnu, ouvrir un coffre sans clé.
- Attendu : réponse 400 à chaque appel, inventaire inchangé.

### GAI-02

- Préconditions : compte sans le cadre unique, puis le même compte après déblocage.
- Étapes : équiper le cadre avant le déblocage, puis après. Équiper un cadre ordinaire.
- Attendu : 403 avant le déblocage, 200 après. Le cadre ordinaire reste libre.

### GAI-03

- Préconditions : compte avec un trophée obtenu et un trophée non obtenu, un trophée déjà affiché.
- Étapes : envoyer une vitrine contenant le trophée non obtenu, relire la vitrine. Envoyer ensuite une vitrine sans le trophée déjà affiché.
- Attendu : le trophée non obtenu n'est pas gardé (la route répond 200 avec la liste filtrée). Un trophée déjà affiché n'est jamais retiré par la règle, il l'est seulement quand il est omis de la liste envoyée.
- Note : le texte de #61 parle de refus. La règle retenue est le filtrage avec réponse 200.

### GAI-04

- Préconditions : parrain vérifié, filleul inscrit avec le code du parrain, e-mail non vérifié.
- Étapes : relever les coupons du parrain, vérifier l'e-mail du filleul, relever à nouveau.
- Attendu : aucun coupon avant la vérification, un coupon après.

### GAI-05

- Préconditions : filleul de GAI-04 déjà vérifié.
- Étapes : réinitialiser le mot de passe du filleul, relever les coupons du parrain.
- Attendu : un seul coupon au total pour ce filleul.

### GAI-06

- Préconditions : copie de la base de répétition, un parrain et 11 filleuls préparés. Cas à jouer sur cette copie seulement.
- Étapes : faire vérifier les 11 filleuls l'un après l'autre, relever les coupons du parrain.
- Attendu : 10 filleuls récompensés au plus. Le 11e garde ses propres récompenses.
- Note : limite posée dans le code, décision à écrire.

### DUR-01

- Préconditions : PWA ouverte sur un compte de test.
- Étapes : démarrer une séance, mettre l'onglet en arrière-plan pendant plusieurs minutes, revenir, terminer. Comparer la durée enregistrée à l'heure de début relevée.
- Attendu : la durée enregistrée est la durée réelle, pas le temps compté pendant que l'onglet était actif.

### DUR-02

- Préconditions : PWA ouverte dans le navigateur d'un téléphone.
- Étapes : démarrer une séance, verrouiller l'écran plus de 5 minutes, déverrouiller, terminer.
- Attendu : la durée enregistrée est la durée réelle.

### DUR-03

- Préconditions : deux séances de test chronométrées à part.
- Étapes : terminer une séance à 4 min 30, puis une autre à 5 min 30.
- Attendu : à 4 min 30, l'application prévient qu'aucun XP n'est donné, la séance est marquée trop courte et ne compte pas dans les séries. À 5 min 30, la séance compte. Son XP est réduite (division par 10) jusqu'à 15 minutes, comme dans la règle de SEA-02 et de l'anti-cheat.

### DUR-04

- Préconditions : séance en cours avec quelques séries saisies.
- Étapes : fermer l'application, la rouvrir au bout de quelques minutes, puis refaire avec une sauvegarde locale datée de plus de 12 h.
- Attendu : avant 12 h, la reprise est proposée avec les séries et le bon chronomètre. Au-delà de 12 h, la sauvegarde est abandonnée. La reprise est locale à l'appareil.

### DUR-05

- Préconditions : PWA installée sur le téléphone Android (AND-01 joué).
- Étapes : comme DUR-02 : démarrer une séance, verrouiller l'écran plus de 5 minutes, déverrouiller, terminer.
- Attendu : la durée enregistrée est la durée réelle.

### FIN-01

- Préconditions : compte sans plancher d'XP.
- Étapes : terminer une séance de plus de 15 minutes, relever le gain affiché, puis l'XP du compte.
- Attendu : le gain affiché est ajouté à l'XP du compte.

### FIN-02

- Préconditions : compte dont le plancher d'XP est au-dessus de la somme de l'historique. Relever l'XP du profil.
- Étapes : terminer une séance valide de plus de 15 minutes, lire l'écran de fin, puis le profil.
- Attendu : l'écran de fin annonce un gain. L'XP du profil monte d'autant. Un niveau n'est fêté que s'il est affiché ensuite sur le profil.

### FIN-03

- Préconditions : comptes de FIN-01 et de FIN-02 juste après la séance.
- Étapes : recharger l'application, laisser la synchronisation suivante se faire, relever l'XP.
- Attendu : l'XP est celle de l'écran de fin, sans baisse ni remontée.

### FIN-04

- Préconditions : compte dont le plancher d'XP est au-dessus de la somme de l'historique, séance terminée comme dans FIN-02.
- Étapes : lire l'écran de fin, puis ouvrir « Récents » de l'accueil et l'historique de l'écran des stats.
- Attendu : le gain affiché dans les deux listes est celui de l'écran de fin.
- Note : anomalie suivie dans #190 et #221.

### FIN-05

- Préconditions : PWA installée sur un téléphone Android avec barre de navigation, version qui contient la correction de #219.
- Étapes : terminer une séance de plus de 5 minutes. Faire défiler l'écran de fin, puis toucher « Voir mes statistiques ». Recommencer avec une séance qui fait gagner un niveau.
- Attendu : le bouton est visible sans défiler et mène aux statistiques. Le contenu défile jusqu'à la dernière ligne. Pendant la célébration, « Continuer » est visible et répond.

### INS-05

- Préconditions : compte créé, adresse non vérifiée.
- Étapes : demander un nouveau code depuis l'écran de vérification, relever le courrier, redemander aussitôt.
- Attendu : le premier renvoi envoie un nouveau code qui remplace le précédent. Dans la minute, la réponse est la même mais aucun courrier n'est envoyé.

### INS-06

- Préconditions : compte non vérifié avec un code reçu depuis plus de 30 minutes.
- Étapes : saisir ce code sur l'écran de vérification.
- Attendu : refus avec le message d'expiration. Un nouveau code est demandable.

### INS-07

- Préconditions : compte non vérifié avec un code valide.
- Étapes : saisir 5 codes erronés, puis un 6e essai, puis demander un nouveau code et saisir le bon.
- Attendu : chaque erreur indique les essais restants. Après 5 erreurs, refus même avec le bon code. Un nouveau code remet le compteur à zéro.

### INS-08

- Préconditions : environnement où l'envoi du courrier est configuré.
- Étapes : créer un compte, relever l'heure de création et l'heure d'arrivée du courrier.
- Attendu : le courrier arrive avant l'expiration du code (30 minutes).
- Note : anomalie suivie dans #195. Le constat date d'avant #195, quand le code expirait au bout de 10 minutes.

### INS-09

- Préconditions : compte créé, adresse non vérifiée, écran de vérification ouvert.
- Étapes : lire l'écran, attendre la fin du compte à rebours, toucher « Renvoyer le code ».
- Attendu : « Le code est valable 30 minutes. » est affiché. Le bloc « Je n'ai rien reçu » donne trois conseils : courriers indésirables, attente de quelques minutes, adresse saisie. Le bouton affiche le temps restant et reste inactif 60 secondes. Avec un lecteur d'écran, le bouton annonce le temps restant.

### INS-10

- Préconditions : environnement où l'envoi du courrier échoue, par exemple la recette sans configuration du courrier.
- Étapes : créer un compte ; sur l'écran de vérification, attendre 60 secondes et toucher « Renvoyer le code » ; se connecter avec ce compte non vérifié après une minute.
- Attendu : à chaque étape, l'écran affiche « Le courrier n'a pas pu être envoyé, réessaie dans un instant. ». L'inscription répond toujours 201, le renvoi 200, la connexion 403.
- Note : pour une adresse sans compte, le renvoi répond comme avant, sauf si l'envoi n'est pas configuré du tout : la réponse est alors la même pour toutes les adresses.

### INS-11

- Préconditions : accès aux journaux du serveur.
- Étapes : démarrer le serveur avec une variable du courrier absente, lire les journaux.
- Attendu : un avertissement nomme la ou les variables manquantes, sans afficher aucune valeur, et indique qu'aucun code ne sera envoyé.

### IPH-03

- Préconditions : iPhone, Athly ouverte dans Safari, pas encore installée, compte de test connecté.
- Étapes : Profil, Réglages, « Installer l'application ». Suivre les trois étapes. Lancer Athly depuis l'écran d'accueil et revenir dans les réglages.
- Attendu : chaque étape a un texte court et une illustration. L'icône et le nom sont ceux d'IPH-01. Dans l'app installée, la section Application affiche « Application installée ».

### IPH-04

- Préconditions : un lien vers Athly ouvert depuis Instagram, Facebook ou Chrome sur iPhone.
- Étapes : se connecter, ouvrir Réglages, « Installer l'application », toucher « Copier l'adresse ».
- Attendu : le message dit que ce navigateur ne permet pas l'installation et explique comment ouvrir la page dans Safari. L'adresse est copiée. Le guide Safari suit.

### IPH-05

- Préconditions : VoiceOver activé, page « Installer l'application » ouverte dans Safari.
- Étapes : parcourir la page en glissant d'un élément à l'autre.
- Attendu : « Étape 1 », « Étape 2 », « Étape 3 » sont lues avec leur texte. Les illustrations ne sont pas lues. Contraste des textes d'au moins 4,5:1.

### AND-01

- Préconditions : téléphone Android, Chrome, Athly non installée.
- Étapes : Réglages, « Installer l'application », toucher « Installer Athly », accepter.
- Attendu : l'invite de Chrome s'ouvre. Athly apparaît avec les autres applications. Lancée depuis son icône, la section Application affiche « Application installée ». Si l'invite n'est pas disponible, la page montre les étapes du menu ⋮.

### ORD-01

- Préconditions : ordinateur, Chrome ou Edge.
- Étapes : sur la page d'accueil d'ordinateur, « Essayer dans le navigateur », se connecter, Réglages, « Installer l'application ».
- Attendu : si le navigateur propose l'installation, un bouton « Installer Athly » ouvre son invite. Sinon, la page donne l'adresse à ouvrir sur le téléphone.

### INV-01

- Préconditions : téléphone, Athly non installée, stockage du site vidé.
- Étapes : se connecter, lire l'accueil, toucher « Plus tard ». Fermer puis rouvrir Athly.
- Attendu : l'invitation apparaît sous l'en-tête de l'accueil au premier lancement. Après « Plus tard », elle ne revient pas avant 7 jours. Elle ne s'affiche ni dans l'app installée ni pendant le tutoriel de l'accueil.

### INV-02

- Préconditions : invitation affichée.
- Étapes : toucher « Ne plus me le proposer ». Rouvrir Athly plus tard.
- Attendu : l'invitation ne revient plus sur cet appareil. L'entrée « Installer l'application » des réglages reste disponible.

### MAJ-01

- Préconditions : PWA ouverte sur l'environnement de recette, séance en cours avec au moins une série saisie.
- Étapes : déployer une nouvelle version. Remettre l'application au premier plan, attendre une minute.
- Attendu : rien ne s'affiche sur la séance. Aucun rechargement. Dans les réglages : « Une nouvelle version est disponible. Elle sera proposée à la fin de ta séance. », sans bouton.

### MAJ-02

- Préconditions : MAJ-01 joué.
- Étapes : terminer la séance. Quitter l'écran de fin. Toucher « Mettre à jour » dans la fenêtre.
- Attendu : la fenêtre ne s'ouvre qu'une fois l'écran de fin fermé. La page se recharge, « Athly est à jour. » s'affiche quelques secondes. Le numéro entre parenthèses à côté de la version, dans les réglages, a changé.

### MAJ-03

- Préconditions : PWA installée, aucune séance en cours, nouvelle version déployée et fenêtre de mise à jour affichée.
- Étapes : fermer complètement l'application (la retirer des applications récentes), la rouvrir.
- Attendu : le numéro de version des réglages est celui du dernier déploiement, sans avoir touché au bouton.

### MAJ-04

- Préconditions : PWA ouverte, compte de test.
- Étapes : Réglages, « Rechercher une mise à jour » sans nouvelle version, puis après un déploiement, puis en mode avion.
- Attendu : « Tu as la dernière version. », puis « Une nouvelle version est disponible. » et le bouton « Mettre à jour », puis « Impossible de vérifier pour l'instant. Réessaie plus tard. ».

### MAJ-05

- Préconditions : deux déploiements successifs de la recette, application déjà ouverte avant le premier. Cache du navigateur et du site non vidés.
- Étapes : après chaque déploiement, relever dans l'outil réseau les réponses de /register-sw.js, /manifest.webmanifest, /sw.js et /version.json.
- Attendu : chaque fichier correspond au dernier déploiement. /sw.js est en no-store, les autres en no-cache. /version.json donne le numéro de build du déploiement.

### MAJ-06

- Préconditions : séance en cours avec au moins une série saisie.
- Étapes : déployer une nouvelle version. Fermer complètement l'application, la rouvrir.
- Attendu : la nouvelle version est en place au lancement et la reprise de séance est proposée avec la série saisie et le bon chronomètre.

### MAJ-07

- Préconditions : aucune séance en cours, nouvelle version déployée, fenêtre de mise à jour affichée.
- Étapes : toucher « Plus tard ». Changer d'onglet, puis ouvrir les réglages.
- Attendu : la fenêtre ne revient pas. Les réglages proposent « Mettre à jour ».

### STA-01

- Préconditions : compte avec au moins huit séances dans l'historique.
- Étapes : Stats, Historique. Poser le doigt sur une séance fermée et faire défiler. Déplier une séance et recommencer depuis son contenu.
- Attendu : la page défile à chaque fois, jusqu'à la dernière séance.

### HOR-01

- Préconditions : PWA installée, compte connecté, application ouverte une première fois avec du réseau.
- Étapes : passer en mode avion. Terminer une séance de plus de 5 minutes. Fermer l'application, la rouvrir, ouvrir Stats, Historique. Couper le mode avion en gardant l'application ouverte, attendre une minute. Se connecter depuis un autre navigateur.
- Attendu : le bandeau hors ligne est en haut et ne recouvre aucun bouton. La séance est dans l'historique hors ligne. Elle est sur l'autre navigateur, une seule fois, avec la même XP.

### HOR-02

- Préconditions : celles de HOR-01.
- Étapes : fermer complètement l'application, passer en mode avion, la rouvrir. Parcourir les cinq onglets.
- Attendu : l'application s'ouvre avec les séances du compte et le bandeau hors ligne. Aucun écran blanc.

### QUE-02

- Préconditions : deux séances avec XP déjà terminées dans la journée, une quête encore à faire.
- Étapes : terminer une séance qui valide la quête. Lire l'écran de fin, puis l'XP du profil.
- Attendu : l'écran annonce l'XP de la quête et précise que la séance n'en rapporte pas. L'XP du profil monte d'autant.

### DON-01 à DON-06

- Préconditions : un compte de test confirmé, créé avant cette version, avec un poids et une pesée. Pour DON-05, une sauvegarde de la base de recette et un accès en écriture.
- Étapes : suivre la colonne « Étape ». Pour DON-05, suivre « Mettre la purge en service » de [deploiement-correctifs.md](../exploitation/deploiement-correctifs.md).
- Attendu : colonne « Attendu ». Après DON-04, le poids et les pesées restent absents après un rechargement et hors ligne.

### EXE-01

- Préconditions : compte connecté, réseau disponible.
- Étapes : onglet Séances, ouvrir un modèle, toucher Développé couché, Tirage poitrine puis Squat. Toucher pause, puis lecture. Activer la réduction des animations du téléphone et recommencer. Ouvrir un exercice sans dessin, par exemple Rowing barre.
- Attendu : le dessin correspond à l'exercice : matériel, inclinaison, position du corps et prise. Le développé couché est à plat, à la barre. La pause fige l'image. Les deux positions sont côte à côte quand les animations sont réduites. Rowing barre propose un lien vidéo.

### EXE-02

- Préconditions : compte connecté, réseau disponible.
- Étapes : onglet Séances, « Mes progressions », déplier « Poussée horizontale », toucher Pompes au mur, puis le lien vidéo. Lancer ensuite une séance Push, « Commencer » l'échauffement, toucher « Voir une vidéo ».
- Attendu : Pompes au mur n'a pas de mannequin et propose YouTube. Dans l'échauffement, la vidéo de corde à sauter s'ouvre et le chrono attend sur « Reprendre ».

### EXP-01

- Préconditions : un compte de test avec une séance, une pesée et un ami.
- Étapes : Réglages, « Exporter mes données ». Ouvrir le fichier dans un éditeur de texte. Chercher le pseudo de l'ami.
- Attendu : le profil, la séance et la pesée sont dans le fichier. Le pseudo de l'ami n'y est pas.

### BLO-01 à BLO-03

- Préconditions : deux comptes de test A et B, puis un groupe de streak commun pour BLO-02.
- Étapes : B envoie une demande à A, A la bloque avec « Signaler ou bloquer ». B cherche le tag de A et envoie une demande. A débloque B dans Réglages, « Comptes bloqués ». Recommencer avec une amitié acceptée, puis dans un groupe commun.
- Attendu : B ne trouve plus A et ne reçoit aucun message sur le blocage. Le groupe garde ses membres et sa série. Après le déblocage, une nouvelle demande est possible.

### SIG-01 et SIG-02

- Préconditions : deux comptes de test liés, un accès à la base de recette.
- Étapes : A signale B avec un motif et un détail, puis recommence. Suivre [traiter-signalements.md](../exploitation/traiter-signalements.md) pour le lire et le marquer comme traité. A signale B de nouveau.
- Attendu : le deuxième envoi est refusé, le troisième passe. B n'est pas prévenu.

### RET-01

- Préconditions : deux déploiements réussis de l'API sur la recette, le plus ancien encore disponible chez l'hébergeur. Compte de test avec une séance.
- Étapes : suivre « Retour arrière de l'API » de [deploiement-correctifs.md](../exploitation/deploiement-correctifs.md). Relever l'heure de début et l'heure où `/health/ready` répond. Se connecter, enregistrer une séance. Remettre le dernier déploiement, réactiver les déploiements automatiques, relire la séance.
- Attendu : l'API répond après chaque étape, la séance enregistrée pendant le retour arrière est toujours là à la fin.

### RET-02

- Préconditions : deux déploiements réussis de la PWA sur la recette, qui contiennent tous les deux la détection des nouvelles versions (#198). Application ouverte sur le dernier.
- Étapes : suivre « Retour arrière de la PWA » de [deploiement-correctifs.md](../exploitation/deploiement-correctifs.md). Revenir dans l'application sans vider le cache, toucher « Mettre à jour », lire le numéro du build. Remettre le dernier déploiement et recommencer.
- Attendu : la fenêtre de mise à jour s'affiche à chaque changement et le numéro du build est celui du déploiement en ligne.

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
| 2026-12-16 | branche main | 3 rejoués (XP-05, ROU-01, ROU-02 avec jeton sur une seule route) | 3 | 0 | 0 | |
| 2026-12-16 | branche main | 3 dont 1 partiel (INS-04) | 2 | 0 | 0 | |
| 2026-12-21 | PWA de recette | 10 dont 1 partiel (DUR-03), 1 anomalie (FIN-04) et 1 rejoué (INS-01), non compté | 8 | 0 | 1 | #190 |
| 2026-12-21 | tests automatiques du back | 13 dont 4 partiels (INS-02, INS-05, DRO-02, GAI-05) | 9 | 0 | 0 | |
| 2026-12-21 | tests automatiques du back | 6 dont 2 rejoués (INS-02, INS-05) | 6 | 0 | 0 | |
| 2026-12-21 | PWA de recette, Android (Samsung), Chrome | 1 (AND-01) ; DUR-02 précisé, non compté | 1 | 0 | 0 | |
| 2026-12-22 | tests automatiques du back | 2 rejoués (DRO-02, GAI-05) | 2 | 0 | 0 | |
| 2026-12-22 | tests automatiques du back et build local | 6 dont 5 partiels (DON-02 à DON-06) | 1 | 0 | 0 | |
| 2026-12-22 | build local et test automatique du back | 1 dont 1 partiel (CON-04) | 0 | 0 | 0 | |
| 2026-12-22 | PWA installée, Android (Samsung) | 3 (MAJ-01, MAJ-03, FIN-05) | 2 | 1 | 0 | #219 |
| 2026-12-22 | PWA de recette installée, Android (Samsung), build 9dbb41fc2e | 2 dont 1 rejoué (FIN-05) | 1 | 1 (STA-01) | 0 | #222 |
| 2026-12-22 | PWA, Android (Samsung), version de la PR #225 | 4 rejoués dont 3 partiels (FIN-02, FIN-04, MAJ-02) | 1 (STA-01) | 0 | 0 | #221, #222 |
| 2026-12-22 | build local, tests automatiques du back et du front | 6 dont 2 partiels (HOR-01, HOR-02) | 4 | 0 | 0 | |
| 2026-12-22 | build local, test de fumée et tests automatiques du back | 4 dont 1 rejoué (AFF-06) et 1 partiel (SEA-01) | 3 | 0 | 0 | #76 |
| 2026-12-22 | PWA, Android (Samsung), mode avion | 1 rejoué (HOR-01) | 0 | 0 | 1 | #232 |
| 2026-12-23 | PWA de recette installée, Android (Samsung), après les PR #235 et #233 | 5 rejoués dont 2 partiels (HOR-01, MAJ-02) | 3 (HOR-02, MAJ-01, FIN-04) | 0 | 0 | #75, #190, #223, #232 |
| 2026-12-23 | build local et tests automatiques du back | 8 dont 7 partiels (EXE-01, EXP-01, BLO-01, BLO-02, BLO-03, SIG-01, SIG-02) | 1 | 0 | 0 | #84, #86, #229, #230 |
| 2026-12-23 | PWA hébergée | 2 rejoués (EXE-01, EXP-01) | 2 | 0 | 0 | #84, #229 |
| 2026-12-23 | build local | 1 dont 1 partiel (EXE-02) | 0 | 0 | 0 | #238 |
