# Données personnelles et de santé

Issue : #70. Inventaire fait d'après le code le 2026-12-22, complété le 2026-12-23 (#84, #86, #229).

Ce document décrit ce que fait l'application. Ce n'est pas une attestation de conformité au RGPD : aucun juriste ne l'a relu et la partie « Ce qui n'est pas fait » reste ouverte.

## Inventaire

Le poids, la taille et l'historique des pesées peuvent renseigner sur la santé. Je les traite comme des données de santé, avec l'âge et le sexe qui les accompagnent : ils demandent un accord séparé.

| Donnée | Où | Pourquoi | Obligatoire | Vue par d'autres utilisateurs |
|---|---|---|---|---|
| Email | `users` | connexion, codes | oui | non |
| Mot de passe haché | `users` | connexion | oui | non, jamais renvoyé par l'API |
| Pseudo et numéro de tag | `users` | affichage, ajout d'un ami | oui | oui |
| Identifiant Google | `users` | connexion Google | non | non, jamais renvoyé par l'API |
| Codes hachés, dates et nombre d'essais | `users` | vérification, limite des essais | oui | non, jamais renvoyés par l'API |
| **Poids, poids cible, taille, âge, sexe** | `users` | profil, suivi du poids | non | non |
| **Pesées datées** | `weighthistories` | courbe de poids | non | non |
| Date de l'accord pour les données physiques | `users` | preuve de l'accord | avec ces données | non |
| Date de naissance | `users` | cadeau d'anniversaire | non | non |
| Niveau sportif, objectif, rythme, équipement | `users` | profil d'entraînement | non | non |
| Séances, séries, notes, durées | `workouts`, `clouditems` | suivi, sauvegarde du compte | non | nombre, régularité et minutes, aux amis |
| Performances par exercice | `exerciserecords` | records, classement par exercice | non | records, aux amis |
| XP, niveau, objets, trophées, titres | `users` | progression | oui | en partie, aux amis |
| Amis, parrain | `friendships`, `users` | fonctions sociales | non | aux personnes concernées |
| Groupe, secousses, retards | `streakgroups` | streak de groupe | non | aux membres du groupe |
| Flux d'activité et réactions | `activityevents` | fonctions sociales | non | aux membres du groupe |
| Séances Multi et invitations | `workoutlobbies` | séance à plusieurs | non | aux participants |
| Blocages | `userblocks` | couper le contact entre deux comptes | non | non |
| Signalements : motif, texte de 300 caractères au plus | `reports` | modération | non | non, lus par le développeur |
| Jeton de notification | `users` | notifications | non | non |
| Date de dernière activité | `users` | statut du jour dans le groupe | oui | le statut seulement, au groupe |
| Adresse IP | journaux de l'hébergeur | sécurité, limite des requêtes | oui | non |

Sur l'appareil : jeton de session, historique, séances enregistrées, exercices personnalisés, préférences, quêtes, brouillon de séance, copie des dernières réponses de l'API. Cette copie est effacée à la déconnexion. L'historique reste sur l'appareil, rangé par compte.

## Accord pour les données physiques

- L'accord est demandé à la première saisie du poids, du poids cible, de la taille, de l'âge ou du sexe, et à la première pesée. Il est séparé des conditions d'utilisation.
- Un compte créé avant cette règle garde ses données. L'accord lui est demandé à sa prochaine saisie ou modification d'une de ces valeurs. Jusque-là, ses données déjà enregistrées restent sans accord daté.
- Refuser n'empêche rien d'autre : le reste du profil s'enregistre.
- L'API refuse ces données sans accord et garde la date de l'accord (`healthConsentAt`).
- « Effacer mes données physiques », dans les réglages, efface ces valeurs, la date de naissance et toutes les pesées, puis retire l'accord.

## Blocage et signalement

- Bloquer supprime l'amitié ou la demande, et les invitations entre les deux comptes. Ensuite, aucun des deux ne peut trouver, inviter ni notifier l'autre, ni voir son profil.
- Dans un groupe commun, chacun garde sa place et la série continue. Les deux comptes ne voient plus l'activité ni le statut du jour l'un de l'autre.
- Un ami commun peut encore inviter les deux dans une même séance Multi.
- La personne bloquée ou signalée n'est pas prévenue. Débloquer ne rétablit pas l'amitié.
- Un signalement ne déclenche aucune sanction automatique. Je les lis avec un script, voir [traiter-signalements.md](exploitation/traiter-signalements.md).

## Images des exercices

Les dessins sont servis par le domaine de l'application. Les afficher n'appelle aucun service tiers. Le lien vidéo ouvre YouTube, seulement quand l'utilisateur le touche.

## Âge minimum

Âge minimum : 15 ans pour les nouveaux comptes, déclaré à l'inscription. L'âge n'est pas vérifié.

## Qui y accède

| Qui | Accès |
|---|---|
| L'utilisateur | ses données, par l'application |
| Ses amis, son groupe, ses partenaires de séance Multi | colonne « Vue par d'autres utilisateurs » |
| Une personne qui connaît le tag complet, sans blocage entre les deux | pseudo, niveau, XP, rang, cadre |
| Le développeur | la base, dont les signalements, et les sauvegardes |
| Render, MongoDB Atlas, Vercel | hébergement de l'API, de la base et de la PWA |
| Brevo, Expo, Google | email pour les codes, jeton pour les notifications, connexion Google |
| Sentry | rapports d'erreur nettoyés, si la remontée est activée |

Les champs visibles sont vérifiés par `back/tests/refusParRoute.test.js` et `back/tests/donneesPersonnelles.test.js`.

## Durées de conservation

| Donnée | Durée | Application |
|---|---|---|
| Compte et données liées | jusqu'à la suppression du compte | bouton dans les réglages |
| Code de vérification | valable 30 minutes | refusé ensuite, remplacé au code suivant |
| Code de réinitialisation | valable 15 minutes | refusé ensuite, remplacé au code suivant |
| Sauvegardes de la base | 5 semaines au plus | à la main, voir [sauvegarde-mongodb.md](exploitation/sauvegarde-mongodb.md) |
| Compte jamais confirmé, sans séance ni sauvegarde | 30 jours | purge |
| Flux d'activité | 90 jours | purge |
| Secousses | 30 jours | purge |
| Séance Multi non terminée | 7 jours sans changement | purge |
| Séance Multi terminée | jusqu'à la suppression du compte de son créateur | des trophées et des titres les comptent |
| Signalement traité | 6 mois (183 jours) après traitement, ou suppression d'un des deux comptes | purge |
| Signalement à traiter | jusqu'à son traitement, ou suppression d'un des deux comptes | script de lecture |
| Blocage | jusqu'au déblocage, ou suppression d'un des deux comptes | bouton dans les réglages |
| Compte sans activité | 3 ans, avec un email un mois avant | **règle décidée, pas encore automatisée** (#215) |
| Journaux de l'hébergeur | fixée par l'hébergeur, à relever | #212 |

La purge est écrite et testée (`back/services/purge.service.js`, `back/tests/purge.test.js`). Elle ne se lance pas seule tant que `PURGE_AUTO` ne vaut pas `true`. La mise en service suit [deploiement-correctifs.md](exploitation/deploiement-correctifs.md) : sauvegarde, simulation, purge. Elle ne journalise que des nombres.

## Exporter ses données

Réglages, « Exporter mes données » télécharge un fichier JSON, dans la version web. Il contient le profil, les séances, les records, les pesées, les sauvegardes du compte et la partie sociale. Un [exemple](certification/preuves/2026-12-23-export-compte-fictif.json) vient d'un compte fictif.

- L'export porte sur le compte connecté. L'API ne prend aucun identifiant de compte.
- Les amitiés, les groupes, les séances Multi et les blocages sont réduits à des dates, des nombres et des statuts. Aucun autre compte n'est nommé.
- Les secrets (mot de passe, codes, jetons) et les compteurs internes n'y sont pas.
- L'export ne dit pas si un autre compte m'a bloqué ou signalé.
- Un champ ajouté au compte sans être exporté ou écarté fait échouer `back/tests/exportDonnees.test.js`.

## Supprimer ses données

- **Une valeur du profil** : la vider dans « Modifier le profil ». Elle est retirée de la base.
- **Les données physiques** : Réglages, « Effacer mes données physiques ».
- **Une séance** : la supprimer dans l'historique. Elle est effacée de l'appareil et de la sauvegarde du compte. L'enregistrement de la séance dans `workouts` et ses performances restent jusqu'à la suppression du compte (#214).
- **Le compte** : Réglages, « Supprimer le compte ». La suppression porte sur les onze collections, retire le compte des groupes, invitations, réactions et parrainages des autres, puis efface ses données sur l'appareil utilisé.

Le test « ne laisse ni identifiant, ni email, ni pseudo dans aucune collection » (`back/tests/donneesPersonnelles.test.js`) place un compte dans chaque champ qui peut le désigner, le supprime, puis cherche son identifiant, son email et son pseudo dans toute la base. Un modèle ajouté sans être couvert fait échouer le test.

La page de confidentialité de l'application a été relue et corrigée d'après cet inventaire.

Ce que la suppression n'atteint pas : les sauvegardes déjà faites, pendant 5 semaines au plus, les journaux des hébergeurs, et les autres appareils où le compte a été ouvert. Après une restauration, les comptes supprimés depuis la sauvegarde sont à supprimer de nouveau.

## Registre des risques

Criticité = probabilité × impact, de 1 (faible) à 3 (fort). Les notes sont mon estimation.

| Risque | Probabilité | Impact | Criticité | Mesures en place | Suite |
|---|---|---|---|---|---|
| Perte de la base, sans sauvegarde automatique chez l'hébergeur | 2 | 3 | 6 | sauvegarde chaque semaine et avant déploiement, restauration répétée en local | tenir le rythme des sauvegardes |
| Accès au compte d'un utilisateur | 2 | 3 | 6 | limites d'essais, codes hachés, sessions coupées au changement de mot de passe | #83, #212 |
| Données gardées plus longtemps que nécessaire | 2 | 2 | 4 | durées fixées, purge écrite, suppression par l'utilisateur | mettre la purge en service, #215 |
| Fuite de la base ou d'une archive | 1 | 3 | 3 | mots de passe et codes hachés, archives sur disque chiffré | #212, #213 |
| Donnée montrée à un autre utilisateur | 1 | 3 | 3 | un test de refus par route | ajouter un cas à chaque route |
| Appareil partagé | 2 | 1 | 2 | données rangées par compte, copie de l'API effacée à la déconnexion | |
| Donnée personnelle dans un journal ou un rapport d'erreur | 1 | 2 | 2 | rapports reconstruits, adresses des requêtes sans paramètres | #63, #212 |

## Ce qui n'est pas fait

- Le changement d'email dans l'application (#83).
- L'effacement d'une séance dans toutes les collections (#214).
- La suppression automatique des comptes inactifs (#215).
- La vérification de l'âge : il est seulement déclaré.
- Une analyse d'impact et un registre des traitements au sens du RGPD.
- La vérification des contrats et des lieux de traitement de chaque prestataire.
- Une procédure écrite en cas de fuite de données.
