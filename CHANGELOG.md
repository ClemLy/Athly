# Changelog

Établi à partir de l'historique Git et du code de chaque version. Les versions suivent [SemVer](https://semver.org/lang/fr/). Le détail d'une version est dans la comparaison GitHub liée en bas de page.

## [Non publié]

Changements présents sur `develop` depuis la v2.0.0-rc.1.

### Ajouté

- PWA : écran d'aide à l'installation selon l'appareil, invitation à installer au plus une fois par semaine (#197).
- PWA : fenêtre quand une nouvelle version est disponible, mise à jour à la demande et jamais pendant une séance, numéro de version et identifiant du build dans les réglages (#198, #223).
- API : sonde `/health/ready`, qui vérifie aussi la base (#62).
- Remontée des erreurs applicatives sans donnée personnelle, désactivée sans configuration (#63).
- Script de migration des comptes existants pour le parrainage (#61).

- Accord séparé pour les données physiques, et bouton pour les effacer dans les réglages (#70).
- Purge des données en fin de conservation, avec un mode simulation, inactive par défaut (#70).
- Export des données du compte dans un fichier JSON, depuis les réglages (#84).
- Blocage et signalement d'un compte, liste des comptes bloqués dans les réglages (#86).
- Manuels de déploiement, d'utilisation et de mise à jour (#78), diagrammes de séquence (#73).
- Test de fumée en CI : connexion, séance, XP, coffre et séance Multi dans un navigateur (#76).
- Chiffres du projet avec la commande de chacun, README et documents mis en accord (#77).

### Modifié

- Démonstration des exercices : dessins Everkinetic (CC BY-SA 4.0) servis par l'application à la place des photos, avec un bouton pause (#229).
- Développé couché : matériel « Barre » dans le catalogue et les séances types, au lieu de « Haltères » (#229).
- Les quêtes ne suivent plus la limite de deux séances avec XP par jour. Une quête rapporte son XP une fois par jour (#224).
- Icônes en étoile et étincelles remplacées dans toute l'application, y compris deux rangs et deux trophées (#219).
- Écrans de connexion et d'inscription : texte sombre sur les boutons orange, bouton d'affichage du mot de passe agrandi, état des cases annoncé aux lecteurs d'écran (#68).
- 15 ans minimum pour les nouveaux comptes, déclarés à l'inscription (#70).
- Page de confidentialité mise à jour (#70).
- Le rappel de pesée ne s'affiche que pour un compte qui a déjà une pesée (#70).
- Contrôles d'authentification renforcés (#69).
- Node 24 dans la CI, le back et le front (#92).
- CI : actions fixées par empreinte de commit (#211).
- Code de vérification valable 30 minutes au lieu de 10. L'application indique quand l'envoi du courrier a échoué (#195).
- Coupon du parrain donné quand le compte du filleul est vérifié, pour 10 filleuls au plus (#61).
- Vitrine limitée aux trophées du compte (#61).

### Corrigé

- Démonstrations : les mannequins qui montraient mal le mouvement sont remplacés par un dessin ou un lien vidéo, dans les exercices et l'échauffement (#238).
- Le bandeau hors ligne a sa place en haut de la page et ne recouvre plus les boutons de la séance (#232).
- Les messages temporaires laissent passer les appuis vers les boutons placés dessous (#232).
- PWA : l'écran de fin de séance et la célébration de niveau tiennent dans la zone visible, leurs boutons restent atteignables (#219).
- L'aperçu d'un ami défile sur petit écran (#219).
- Le trophée « Discipline de Fer » se débloque quelle que soit la période de l'année (#66).
- La carte d'activité annuelle n'est plus décalée après un passage à l'heure d'hiver (#66).
- Une nouvelle séance rapporte toujours son XP, même sur un compte qui avait de l'XP avant la sauvegarde. L'écran de fin, le niveau et l'historique donnent la même valeur (#221, #124, #190).
- Séance Multi : les actions simultanées de plusieurs joueurs ne se perdent plus et ne dépassent plus la limite de cinq (#74).
- Séance Multi : le bonus d'équipe est gardé quand la réponse de fin de séance se perd (#226).
- Un coffre et son objet changent dans la même écriture (#227).
- Le retrait d'un objet et son effet changent dans la même écriture (#230).
- L'écran de fin affiche directement l'XP gagnée, sans passer par « +0 XP » (#116).
- PWA : une séance faite hors ligne part dès le retour du réseau, sans rouvrir l'application (#75).
- L'historique des stats défile au doigt sur les séances (#222).
- La durée d'une séance est relue à la validation, même après un passage en arrière-plan (#135).
- Les écrans de connexion et d'inscription défilent sur téléphone (#174).
- Le message d'attente du serveur disparaît quand une requête reste sans issue (#176).
- Un cadre unique ne s'équipe qu'une fois débloqué, et une performance ne s'enregistre que sur une séance du compte (#61).
- Vider une valeur du profil l'efface aussi dans le compte (#70).
- La suppression d'un compte couvre toutes les collections (#70).
- Un trophée répété dans une synchronisation n'est enregistré qu'une fois (#61).

## [2.0.0-rc.1] - 2026-12-17

Pré-version de recette. Ce n'est pas la version finale : les réglages affichent encore 1.0.0.

### Ajouté

- Amis : demandes, recherche par tag `Pseudo#1234`, profil, classements par XP, par semaine et par exercice.
- Groupes de streak de 5 membres au plus : invitations, streak commune, niveaux d'amitié, bouton Secouer, statut de séance de chaque membre, fil d'activité avec réactions.
- Séances Multi : salon, invitations, bonus d'XP selon le nombre de participants.
- Inventaire, coffres, objets, cadres de profil et cosmétiques uniques.
- Titres à débloquer, trophées du serveur, parrainage et cadeau d'anniversaire.
- Sauvegarde du compte : historique, séances enregistrées, exercices personnalisés et thème, restaurés sur un nouvel appareil.
- Callisthénie : exercices par niveaux avec démonstrations, échauffement et retour au calme.
- Suivi du poids avec courbe et poids cible.
- Écrans d'accueil, de statistiques, de progression par exercice et de recherche d'exercices revus.
- Pages légales, liens propres à chaque écran et page 404 sur le web.
- Procédures et scripts de sauvegarde et de restauration de la base.

### Modifié

- L'XP du compte est calculée à partir de l'historique sauvegardé, avec un plancher pour l'XP déjà acquise (décision 0001).
- La licence passe d'ISC à GPL v3.
- Rappels locaux de l'application mobile : un même message ne se répète plus.
- Tests du back sur une base en mémoire, sans service externe.

### Corrigé

- Double comptage de l'XP de la dernière séance.
- Entrées des outils de test exclues de la sauvegarde, de l'affichage et de l'XP (#114).
- Objets consommés de façon atomique, sans double usage lors de deux requêtes simultanées.
- « Aujourd'hui » calculé à l'heure de Paris pour les streaks de groupe.
- Retour après une séance terminée et taille de l'écran de fin sur Android.
- Routes d'outillage fermées en production, vérifiées par un test (#60).
- Tests du back instables sur macOS (#88).

### Limites connues à la publication

- Connexion Google et choix des unités masqués (#82, #79).
- Pas de notifications dans la PWA (#85).
- L'XP n'augmente pas tant que la somme de l'historique reste sous le plancher (#124).

## [1.0.0] - 2026-06-16

Première version. Les notes détaillées sont dans [docs/releases/v1.0.0.md](docs/releases/v1.0.0.md).

### Ajouté

- Compte : inscription, vérification de l'adresse par code, connexion, mot de passe oublié, suppression du compte.
- Séances : création à partir d'un catalogue d'exercices, exercices personnalisés, séances enregistrées, supersets, chronomètre, récapitulatif.
- Progression : XP, niveaux, rangs, streak, trois quêtes par jour, trophées, cinq rituels de récupération.
- Séances de moins de 5 minutes signalées et sans XP.
- Statistiques : volume, répartition musculaire, courbe par exercice, historique, records.
- Profil, thèmes, cadres et tutoriel guidé.
- Version web installable (PWA) et page d'installation sur ordinateur.
- API Express et MongoDB pour les comptes, les séances et les performances.
- CI GitHub Actions : lint et tests du back, build de la PWA.

### Corrigé

- Aucun correctif : l'historique du dépôt commence avec cette version. Seule la configuration de la CI a été reprise avant la publication.

[Non publié]: https://github.com/ClemLy/Athly/compare/v2.0.0-rc.1...develop
[2.0.0-rc.1]: https://github.com/ClemLy/Athly/compare/v1.0.0...v2.0.0-rc.1
[1.0.0]: https://github.com/ClemLy/Athly/releases/tag/v1.0.0
