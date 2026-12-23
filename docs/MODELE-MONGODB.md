# Modèle de données MongoDB

Issue : #72. Établi à partir de `back/models` le 2026-12-22, mis à jour le 2026-12-23. Onze collections, déclarées avec Mongoose.

## Relations

```mermaid
erDiagram
  users ||--o{ workouts : "user"
  users ||--o{ exerciserecords : "user"
  workouts ||--o{ exerciserecords : "workout"
  users ||--o{ weighthistories : "user"
  users ||--o{ clouditems : "user"
  users ||--o{ friendships : "requester, recipient"
  users }o--o{ streakgroups : "members, pendingInvites"
  streakgroups ||--o{ activityevents : "group"
  users ||--o{ activityevents : "actor"
  users }o--o{ workoutlobbies : "members, invitedUsers"
  users |o--o{ users : "referredBy"
  users ||--o{ userblocks : "blocker, blocked"
  users ||--o{ reports : "reporter, reported"
```

**Légende**

| Signe | Sens |
|---|---|
| rectangle | collection |
| `\|\|` | exactement un document |
| `\|o` | zéro ou un document |
| `o{` | zéro, un ou plusieurs documents |
| texte du trait | champ qui porte la référence (`ObjectId`) |

MongoDB ne vérifie pas ces références. L'API les contrôle à l'écriture et `deleteAccount` (`back/services/user.service.js`) supprime ou détache les documents liés à un compte.

## Méthode de modélisation

Je suis parti des lectures de l'application, écran par écran, puis j'ai choisi pour chaque relation entre l'imbrication et la référence.

| Question | Si oui | Exemple |
|---|---|---|
| La donnée est-elle toujours lue avec son parent ? | imbriquer | exercices et séries d'une séance, inventaire d'un compte |
| La liste a-t-elle une limite connue ? | imbriquer | 5 membres par groupe, 11 types d'objets |
| La liste grandit-elle sans limite ? | collection séparée | séances, pesées, entrées sauvegardées |
| La donnée appartient-elle à deux comptes ? | collection séparée | amitiés, blocages, signalements |
| Est-elle lue ou triée seule ? | collection séparée | performances, pour les records et les classements |

Pourquoi des documents plutôt que des tables :
- une séance s'écrit et se lit d'un bloc, avec un nombre variable d'exercices et de séries ;
- une mise à jour sur un seul document est atomique. L'usage d'un objet, l'ouverture d'un coffre et la clôture d'une séance reposent dessus ;
- la sauvegarde du compte garde l'élément tel que l'application l'a écrit, sans schéma côté serveur.

Contrepartie : les relations entre comptes (amis, groupes) demandent plusieurs requêtes, et l'intégrité des références est à la charge de l'API.

Une redondance est voulue : une performance est présente dans la séance (`workouts.exercises.sets`) et dans `exerciserecords`. La seconde sert aux records et aux classements sans relire toutes les séances.

## Collections

Toutes ont `createdAt` et `updatedAt`, gérés par Mongoose, sauf `userblocks` qui n'a que `createdAt`. L'index sur `_id` n'est pas répété.

### users

Un compte, son profil et son état de jeu.

| Groupe de champs | Contenu |
|---|---|
| Identité | `pseudo`, `discriminator` (4 chiffres), `email`, `password` (haché), `googleId`, `name` (ancien champ) |
| Vérification | `isVerified`, `verificationCode` et `resetPasswordCode` (hachés), `codeExpires`, `verifyAttempts`, `codeAttempts`, `codeAttemptsSince`, `lastCodeSentAt`, `passwordChangedAt` |
| Profil | `healthConsentAt` (date de l'accord), `birthdate`, `age`, `sexe`, `poids`, `poidsCible`, `taille`, `niveauSportif`, `objectif`, `rythme`, `equipements` |
| Progression | `xp`, `xpFloor`, `xpFloorAt`, `level`, `rank`, `totalWorkoutMinutes`, `totalSetsCompleted`, `totalChestsOpened`, `totalMultiSessions`, `totalShakesSent` |
| Récompenses | `inventory` (type, rareté, quantité), `streakGels`, `unlockedCosmetics`, `unlockedTitles`, `equippedTitle`, `achievements` (identifiant, date) |
| Vitrine | `showcasedAchievements` (3 au plus), `showcasedRecords` (6 au plus), `equippedFrame` |
| Parrainage | `referralCode`, `referredBy`, `referrerRewardSettled`, `referralRewardsGiven` |
| Anniversaire et suivi | `isBirthdateSet`, `lastBirthdayRewardedYear`, `consecutiveStreakGelSaves`, `hasCompletedOnboarding`, `pushToken`, `lastActiveAt`, `lastActivityFeedCheckAt`, `isTestBot` |

| Index | Rôle |
|---|---|
| `email`, unique | connexion, un compte par adresse |
| `pseudo` et `discriminator`, unique, sans tenir compte de la casse, seulement si `discriminator` existe | recherche par tag `Pseudo#1234` |
| `googleId`, unique, absent accepté | connexion Google |
| `referralCode`, unique, absent accepté | parrainage |

Les secrets d'authentification sont retirés de toute réponse par `toJSON` et `toObject`.

### workouts

Une séance enregistrée par le serveur.

- Champs : `user`, `name`, `date`, `status` (`draft`, `in_progress`, `finished`, `completed`), `exercises` (nom, muscle, matériel, notes, et `sets` : charge, répétitions, durée, échauffement, validée), `durationSeconds`, `totalVolume`, `setsCompleted`, `xpEarned`, `completedAt`, `shortSession`, `serverXpAdded`, `notes`.
- Index : `user`, `status`, `date` décroissante. Séance du jour d'un membre de groupe, classement de la semaine.
- `exercises.exerciseId` référence un modèle `Exercise` qui n'existe pas : le catalogue des exercices est dans l'application.

### exerciserecords

Les séries d'un exercice pendant une séance.

- Champs : `user`, `workout`, `exerciceNom`, `series` (`poids`, `repetitions`), `note`, `recommandedNextWeight` (jamais écrit par le code actuel).
- Index : aucun. Les lectures filtrent sur `user` et `exerciceNom` (voir « Limites »).

### weighthistories

Une pesée.

- Champs : `user`, `weight` (20 à 400), `date`.
- Index : `user`, `date`. Courbe de poids.
- La pesée la plus récente est recopiée dans `users.poids`.

### clouditems

La sauvegarde du compte, un document par élément.

- Champs : `user`, `kind` (`logs`, `savedWorkouts`, `customExercises`, `prefs`), `clientId` (identifiant créé par l'appareil), `data` (contenu libre), `deleted`.
- Index : `user`, `kind`, `clientId`, unique. Un même identifiant peut exister chez deux comptes.
- Une suppression garde le document avec `deleted: true` et `data: null`, pour que les autres appareils la reprennent.
- Un document par élément évite la limite de 16 Mo par document et permet d'envoyer seulement ce qui change.

### friendships

Une relation entre deux comptes.

- Champs : `requester`, `recipient`, `status` (`pending`, `accepted`, `rejected`), `friendshipXp`, `friendshipLevel` (1 à 5).
- Index : `requester` et `recipient`, unique ; `recipient` et `status` ; `requester` et `status`. Les deux derniers servent aux listes dans les deux sens.
- L'index unique porte sur un sens. Le sens inverse est contrôlé par l'API avant la création.
- `rejected` n'est plus écrit : un refus supprime le document.

### streakgroups

Un groupe de streak, 5 membres au plus.

- Champs : `name`, `members`, `pendingInvites`, `currentStreak`, `lastValidatedDate`, `bloodSangAwarded`, `shameBreakers`, `shameBreakersShamedAt`, `shakes` (`from`, `to`, `date`).
- Index : `members` ; `lastValidatedDate`. Aucune requête actuelle ne cherche par `lastValidatedDate` seule.
- Un compte est membre d'un seul groupe. La règle est appliquée par l'API.

### activityevents

Un fait marquant montré au groupe.

- Champs : `group`, `actor`, `type` (`pr_broken`, `chest_legendary`), `message`, `payload`, `reactions` (`user`, `emoji`).
- Index : `group`, `createdAt` décroissante. Fil d'activité.
- Une réaction par compte et par événement.

### workoutlobbies

Un salon de séance Multi, 5 membres au plus.

- Champs : `creatorId`, `members` (`user`, `status`), `memberCount`, `status` (`waiting`, `active`, `completed`), `creationDate`, `invitedUsers` (`user`, `by`, `at`), `xpBonusPercent`.
- Index : `members.user` et `status` ; `invitedUsers.user` et `status`. Invitations reçues, trophées Multi.
- Une invitation n'est plus proposée après 2 heures. Le document reste en base.

### userblocks

Un blocage posé par un compte sur un autre.

- Champs : `blocker`, `blocked`.
- Index : `blocker` et `blocked`, unique ; `blocked`. Le second sert à la recherche dans l'autre sens.
- Un document suffit à couper le contact dans les deux sens. Seul `blocker` peut le retirer.

### reports

Un signalement.

- Champs : `reporter`, `reported`, `reason` (`pseudo`, `harcelement`, `triche`, `autre`), `text` (300 caractères au plus), `status` (`open`, `handled`), `handledAt`.
- Index : `reporter` et `reported`, unique tant que `status` vaut `open` ; `reported` ; `status` et `handledAt`. Un seul signalement en cours par personne visée, purge.

## Limites

- `exerciserecords` n'a pas d'index : les lectures parcourent la collection. Suivi dans #209.
- Les `clouditems` marqués `deleted` ne sont purgés que par la suppression du compte. Les autres durées sont dans [DONNEES-PERSONNELLES.md](DONNEES-PERSONNELLES.md).
- Aucune collection n'a d'expiration automatique (index TTL).
