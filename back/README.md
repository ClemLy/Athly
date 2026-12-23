<div align="center">

# ATHLY : API Backend

**Node.js, Express, MongoDB, JWT, Google OAuth, Nodemailer**

![Node.js](https://img.shields.io/badge/Node.js-24.x-339933?style=flat-square&logo=node.js)
![Express](https://img.shields.io/badge/Express-5.3.0-000000?style=flat-square&logo=express)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_9-47A248?style=flat-square&logo=mongodb)
![JWT](https://img.shields.io/badge/Auth-JWT_+_OTP_+_Google-orange?style=flat-square)
![Jest](https://img.shields.io/badge/Tests-Jest_30-C21325?style=flat-square&logo=jest)

API REST pour l'application mobile Athly. Gère l'authentification (mot de passe, OTP email, Google OAuth), les profils, les séances d'entraînement, ainsi que l'ensemble du système social et de gamification (amis, groupes de streak, coffres, titres, trophées, lobby multijoueur, parrainage).

</div>

---

## Table des matières

1. [Vue d'ensemble](#vue-densemble)
2. [Stack technique](#stack-technique)
3. [Installation et lancement](#installation-et-lancement)
4. [Variables d'environnement](#variables-denvironnement)
5. [Structure du projet](#structure-du-projet)
6. [Architecture](#architecture)
7. [Authentification](#authentification)
8. [Documentation de l'API](#documentation-de-lapi)
9. [Modèles de données](#modèles-de-données)
10. [Services et logique métier](#services-et-logique-métier)
11. [Catalogues de données](#catalogues-de-données)
12. [Formules de gamification](#formules-de-gamification)
13. [Tests](#tests)
14. [Intégration continue](#intégration-continue)
15. [Sécurité](#sécurité)

---

## Vue d'ensemble

L'API Athly est un backend Node.js, Express et MongoDB. L'authentification (inscription, connexion, vérification email, connexion Google, réinitialisation de mot de passe) passe obligatoirement par ce backend. Une fois connecté, les données de progression immédiate (logs de séances, XP affichée, quêtes, rituels) sont calculées et stockées côté client dans AsyncStorage. L'historique est copié dans le compte, et le backend en tire l'XP du compte. Il fait aussi autorité pour le profil, l'inventaire, les coffres, les titres, les trophées, les amis, les groupes de streak et le lobby multijoueur.

### Rôle du backend

| Fonction | Description |
|----------|--------------|
| Authentification | Inscription, connexion par mot de passe, connexion Google OAuth, vérification email par OTP, réinitialisation de mot de passe |
| Profil utilisateur | Données physiques, objectifs, équipements, XP et niveau, cadre de profil équipé, RGPD |
| Séances | Création, brouillon, finalisation, historique, anti-triche serveur |
| Performances | Enregistrement des séries par exercice, historique de progression, classement par exercice |
| Sauvegarde du compte | Historique, séances enregistrées, exercices personnalisés et préférences |
| XP du compte | Calcul de l'XP, du niveau et du rang à partir de l'historique sauvegardé |
| Inventaire et coffres | Ouverture de coffres, utilisation d'objets, réclamation de cosmétiques Uniques |
| Amis et classement | Demandes d'amis, liste, recherche par tag, classement XP, profil public |
| Groupes de streak | Groupe de 5 membres maximum, invitations, streak collective, action Secouer |
| Titres RPG | Catalogue de 17 titres déblocables, équipement |
| Trophées | Catalogue serveur, synchronisation des trophées locaux, anniversaire, parrainage |
| Lobby multijoueur | Création de lobby, invitations, statut prêt, bonus d'XP de groupe |
| Flux d'activité | Réactions entre amis (`bravo`, `respect`, `boo`, `jealous`) sur des événements marquants |
| Poids | Historique de pesées |
| Email transactionnel | Codes OTP et notifications via SMTP (Brevo) |
| Notifications push | Enregistrement du token Expo, envoi via expo-server-sdk |
| Outillage de test (God Mode) | Endpoints réservés au développement pour simuler des états de jeu |

---

## Stack technique

| Couche | Technologie | Version |
|--------|-------------|---------|
| Runtime | Node.js | 24.x |
| Framework HTTP | Express | 5.3.0 |
| ODM | Mongoose | 9.13 |
| Base de données | MongoDB Atlas (production), mongodb-memory-server (tests) | |
| Authentification par mot de passe | JSON Web Token | 9.0.3 |
| Authentification sociale | google-auth-library | 10.x |
| Hash des mots de passe | bcrypt | 6.0.0 |
| Email | Nodemailer (SMTP) | 10.x |
| Notifications push | expo-server-sdk | 6.x |
| Validation | Joi | 18.x |
| Sécurité HTTP | Helmet | 8.x |
| Rate limiting | express-rate-limit | 8.x |
| CORS | cors | 2.8 |
| Logging | Morgan | 1.x |
| Remontée des erreurs | @sentry/node (facultatif) | 11.x |
| Variables d'environnement | dotenv | 17.x |
| Tests | Jest, Supertest, mongodb-memory-server | 30.x, 7.x, 11.x |
| Dev | Nodemon | 3.x |

---

## Installation et lancement

### Prérequis

- Node.js 24
- Un cluster MongoDB (Atlas ou local) pour la production. Les tests n'en nécessitent pas : ils démarrent leur propre instance en mémoire.
- Un compte SMTP pour l'envoi d'emails (Brevo recommandé, tier gratuit à 300 emails par jour)
- Optionnel : des Client IDs Google OAuth si la connexion Google doit être active

### Étapes

```bash
git clone https://github.com/ClemLy/Athly.git
cd Athly/back

npm install

cp .env.example .env
# Éditer .env, voir la section Variables d'environnement ci-dessous

npm run dev    # développement, avec rechargement à chaud (nodemon)
npm start      # production
```

### Vérifier que le serveur tourne

```bash
curl http://localhost:4000/health
# {"status":"OK","uptime":42.3}
```

---

## Variables d'environnement

Toutes les variables sont documentées avec leur usage exact dans `.env.example`. Résumé :

```env
# Serveur
PORT=4000
NODE_ENV=development

# MongoDB (obligatoire au démarrage)
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/<dbname>?retryWrites=true&w=majority

# JWT (obligatoire au démarrage)
JWT_SECRET=secret_long_et_aleatoire
JWT_EXPIRES_IN=7d

# Email SMTP (exemple Brevo)
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USER=votre_login_brevo
SMTP_PASS=votre_cle_api_brevo
SMTP_FROM=noreply@votre-domaine.com

# Google OAuth (optionnel : sans valeur, POST /api/auth/google répond 501)
# Liste séparée par des virgules : un Client ID par plateforme front
# (iOS, Android, Web, Expo Go), car le claim "aud" du token contient
# exactement celui qui l'a émis.
GOOGLE_CLIENT_IDS=

# CORS (production uniquement)
# Allowlist des origines web autorisées, séparées par des virgules.
# Les requêtes sans header Origin (app mobile native) ne sont pas concernées.
# Non définie : comportement permissif en développement, avertissement en production.
CORS_ORIGINS=
```

Ne jamais committer le fichier `.env` : il est dans `.gitignore`. Les identifiants SMTP doivent être des clés d'application dédiées, jamais un mot de passe de compte personnel.

---

## Structure du projet

```
back/
  server.js                    Point d'entrée : connexion DB puis listen()
  app.js                       Configuration Express : middlewares, montage des routes
  eslint.config.mjs
  jest.config.js

  config/
    db.js                      Connexion Mongoose (connectDB)
    env.js                     Lecture et validation des variables d'environnement

  models/                      11 schémas Mongoose
    User.js
    Workout.js
    ExerciseRecord.js
    Friendship.js
    StreakGroup.js
    WorkoutLobby.js
    ActivityEvent.js
    WeightHistory.js
    CloudItem.js
    UserBlock.js
    Report.js

  controllers/                 16 fichiers, handlers HTTP
    auth.controller.js
    user.controller.js
    workout.controller.js
    exercise.controller.js
    friend.controller.js
    inventory.controller.js
    groupStreak.controller.js
    reward.controller.js
    referral.controller.js
    title.controller.js
    workoutLobby.controller.js
    weight.controller.js
    activity.controller.js
    cloud.controller.js
    moderation.controller.js
    debug.controller.js

  services/                    13 fichiers, logique métier
    auth.service.js
    user.service.js
    workout.service.js
    exercise.service.js
    email.service.js
    push.service.js
    chest.service.js
    inventory.service.js
    activity.service.js
    referral.service.js
    purge.service.js
    export.service.js
    block.service.js

  routes/                      16 fichiers, déclaration des endpoints
  validators/                  9 fichiers, schémas Joi
  middleware/
    auth.middleware.js         Vérification JWT (protect)
    devOnly.middleware.js      Bloque une route en production (404)
    validate.middleware.js     Validation Joi du corps de requête
    sanitize.middleware.js     Assainissement anti-injection NoSQL
    rateLimit.middleware.js    Limiteurs global et authentification
    error.middleware.js        Gestionnaire d'erreurs global
    not-found.middleware.js    404 handler

  data/
    titleCatalog.js            17 titres RPG déblocables
    localTrophyCatalog.js      Miroir des 40 trophées locaux du front, plus le trophée Souverain Absolu
    shakeMessages.js           Messages aléatoires du bouton Secouer

  utils/
    levelHelpers.js            Source de vérité XP et niveau (xpForLevel, levelFromXP, getRankForLevel)
    profanityFilter.js         Filtre de pseudos
    debugLogs.js               Reconnaît les entrées des outils de test
    errorReporting.js, errorScrub.js   Remontée des erreurs sans donnée personnelle
    accountXp.js               Calcul de l'XP du compte (décision 0004)
    healthConsent.js           Accord pour les données physiques

  tests/                       Suites Jest, voir la section Tests
  scripts/
    mongo/                     Sauvegarde, restauration, migrations
    erreur-test.js             Essai de la remontée des erreurs
    purger-donnees.js          Purge en fin de conservation, simulation par défaut
    signalements.js            Lecture et suivi des signalements
    backfillDiscriminators.js  Donne un discriminant aux anciens comptes
    xp-restauration.js         Contrôle de l'XP après restauration, sur des données fictives
    jest-staged.js             Utilisé par lint-staged
```

---

## Architecture

### Flux d'une requête

```
Client (React Native / PWA)
        |
        v
   Express Router
        |
        +--> Middleware auth.middleware (JWT protect)
        |         Vérifie le Bearer token, injecte req.user
        |
        +--> Middleware validate.middleware (Joi)
        |         Valide req.body contre le schéma de la route
        |
        v
   Controller
        |    Handler HTTP : lit la requête, appelle le service, formate la réponse
        v
   Service
        |    Logique métier pure, indépendante d'Express
        v
   Model (Mongoose)
        |
        v
   MongoDB
```

Les routes ne font que déclarer method plus path plus middleware plus controller. Les controllers des comptes, des séances et des performances délèguent à un service. Ceux du social (amis, groupes, salons), des récompenses et de la sauvegarde interrogent les modèles directement. Les services ne connaissent jamais `req` ou `res`.

### Gestion des erreurs

Toutes les erreurs non gérées remontent au middleware `error.middleware.js`, qui normalise la réponse :

```json
{
  "success": false,
  "message": "Description de l'erreur",
  "status": 400
}
```

### Résilience

- `unhandledRejection` est logué sans tuer le process.
- `uncaughtException` déclenche un arrêt propre (log puis exit, l'orchestrateur redémarre).
- Arrêt gracieux sur SIGTERM et SIGINT : drain des requêtes en cours, fermeture de la connexion MongoDB, garde-fou de 10 secondes.
- MongoDB se reconnecte automatiquement en cas de coupure (Mongoose), les événements sont logués.
- Les opérations sensibles à la concurrence (par exemple la consommation du dernier objet d'inventaire) utilisent des mises à jour atomiques (`findOneAndUpdate` conditionnel avec `$inc`), pas de lecture puis écriture.

Voir `docs/ARCHITECTURE-SECURITE.md` à la racine du dépôt pour le détail des protections et de la tolérance aux pannes.

---

## Authentification

### Inscription par email

```
POST /api/auth/register
  Crée le compte (isVerified: false)
  Génère un code OTP à 6 chiffres, valide 30 minutes
  Envoie un email avec le code ; emailSent: false si l'envoi échoue
  Génère un code de parrainage et un discriminant à 4 chiffres

POST /api/auth/verify-email
  Vérifie le code OTP
  isVerified passe à true
  Retourne le token JWT (connexion automatique)
```

### Connexion Google

```
POST /api/auth/google
  Vérifie l'idToken auprès de Google (audience parmi GOOGLE_CLIENT_IDS)
  Crée le compte au premier login (isVerified: true d'office, email garanti par Google)
  Retourne le token JWT
```

Sans `GOOGLE_CLIENT_IDS` configuré côté serveur, la route répond 501 plutôt que de faire planter le démarrage du serveur.

### Réinitialisation de mot de passe

```
POST /api/auth/forgot-password
  Génère un code de réinitialisation, valide 15 minutes
  Envoie l'email
  Répond toujours 200, même si l'email n'existe pas (ne révèle jamais l'existence d'un compte)

POST /api/auth/reset-password
  Vérifie le code
  Hash le nouveau mot de passe
  Invalide le code
```

### Protection contre le brute-force

- Maximum 5 tentatives de vérification OTP avant blocage (nécessite un nouveau code).
- Les codes OTP expirent automatiquement (30 minutes pour la vérification, 15 minutes pour la réinitialisation).
- Si SMTP_HOST, SMTP_USER ou SMTP_PASS manque, le serveur l'écrit au démarrage et n'essaie aucun envoi.
- Le rate limiter d'authentification limite à 20 requêtes par 15 minutes, avec une clé combinant IP et email ciblé.

### Utiliser le token JWT

```
Authorization: Bearer <token>
```

Expiration selon `JWT_EXPIRES_IN` (7 jours retenus par la [décision 0002](../docs/decisions/0002-duree-session-jwt.md), 1 jour si la variable est absente). Algorithme épinglé HS256, jamais de log du token ou des headers d'authentification.

---

## Documentation de l'API

URL de base : `http://votre-serveur:4000/api`

Sauf mention contraire, toutes les routes ci-dessous nécessitent `Authorization: Bearer <token>`.

### 1. Authentification : `/api/auth` (public)

| Méthode | Route | Description |
|---------|-------|--------------|
| POST | `/register` | Créer un compte, envoie un OTP de vérification |
| POST | `/login` | Connexion par email et mot de passe |
| POST | `/google` | Connexion ou création de compte via Google OAuth |
| POST | `/verify-email` | Valider le code OTP reçu par email |
| POST | `/resend-verification` | Renvoyer un nouveau code de vérification |
| POST | `/forgot-password` | Demander un code de réinitialisation |
| POST | `/reset-password` | Réinitialiser le mot de passe avec le code reçu |

Exemple, connexion réussie :

```json
POST /api/auth/login
{ "email": "athlete@mail.com", "password": "motdepasse123" }

200 OK
{
  "message": "Connexion réussie.",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": { "_id": "...", "pseudo": "Athlete", "xp": 2400, "level": 14, "rank": "Initié" }
}
```

### 2. Utilisateurs : `/api/users`

| Méthode | Route | Description |
|---------|-------|--------------|
| GET | `/me` | Profil complet de l'utilisateur connecté |
| PUT | `/me` | Mettre à jour le profil (champs optionnels) |
| PUT | `/me/frame` | Mettre à jour le cadre de profil équipé (forme et couleur) |
| PUT | `/me/showcase` | Mettre à jour la vitrine de trophées mis en avant (3 maximum) |
| PUT | `/me/records-showcase` | Mettre à jour les records d'exercices mis en avant (6 maximum) |
| PUT | `/me/push-token` | Enregistrer ou effacer le token de notification push Expo |
| POST | `/me/complete-onboarding` | Marquer le tutoriel interactif comme terminé (idempotent) |
| POST | `/me/sync-xp` | Mettre à jour l'XP, le niveau et le rang du compte |
| GET | `/me/export` | Copie JSON des données du compte connecté |
| DELETE | `/me/health` | Effacer les données physiques, la date de naissance et les pesées, puis retirer l'accord |
| DELETE | `/delete-account` | Supprimer définitivement le compte et toutes ses données (RGPD) |

`POST /me/sync-xp` renvoie l'XP, le niveau, le rang et les titres débloqués. L'XP vient de l'historique sauvegardé ([décision 0004](../docs/decisions/0004-xp-nouveaux-gains-et-plancher.md)). Le niveau obtenu sert aux coffres (niveau 11) et aux conditions de titres.

La suppression de compte porte sur les onze collections : elle supprime les documents du compte et le retire de ceux des autres. Détail dans [DONNEES-PERSONNELLES.md](../docs/DONNEES-PERSONNELLES.md).

### 3. Séances : `/api/workouts`

| Méthode | Route | Description |
|---------|-------|--------------|
| POST | `/` | Créer et enregistrer une séance déjà terminée |
| GET | `/` | Lister toutes les séances de l'utilisateur, triées par date décroissante |
| GET | `/:id` | Détail complet d'une séance |
| DELETE | `/:id` | Supprimer une séance |
| POST | `/draft` | Créer un brouillon de séance |
| PATCH | `/:id/draft` | Mettre à jour un brouillon (auto-save pendant l'entraînement) |
| POST | `/:id/finalize` | Finaliser une séance : calcule les totaux et applique l'anti-triche serveur |
| POST | `/:id/complete` | Marquer une séance comme complétée (variante allégée de finalize) |

Anti-triche temporel, appliqué côté serveur en miroir du calcul client :

```javascript
if (shortSession === true || duration < 300)   xp = 0             // moins de 5 minutes
else if (duration < 900)                        xp = round(xp / 10) // 5 à 15 minutes
// 15 minutes ou plus : XP plein
```

### 4. Exercices : `/api/exercises`

| Méthode | Route | Description |
|---------|-------|--------------|
| POST | `/` | Enregistrer les performances d'un exercice pour une séance |
| GET | `/leaderboard` | Classement des amis sur un exercice donné |
| GET | `/my-records` | Tous mes records personnels |
| GET | `/history/:name` | Historique de progression d'un exercice (pour les graphes) |
| GET | `/workout/:workoutId` | Tous les records associés à une séance |

### 5. Amis : `/api/friends`

| Méthode | Route | Description |
|---------|-------|--------------|
| POST | `/request` | Envoyer une demande d'ami |
| PUT | `/accept/:requestId` | Accepter une demande reçue |
| PUT | `/decline/:requestId` | Refuser une demande reçue |
| DELETE | `/request/:requestId` | Annuler une demande envoyée |
| DELETE | `/:friendshipId` | Retirer un ami |
| GET | `/list` | Liste de tous mes amis acceptés |
| GET | `/pending` | Demandes reçues en attente |
| GET | `/search` | Rechercher un utilisateur par tag exact (Pseudo suivi de son discriminant) |
| GET | `/leaderboard` | Classement XP entre amis |
| GET | `/profile/:friendId` | Profil public d'un ami |

Chaque amitié possède son propre niveau (1 à 5), qui progresse avec l'XP d'interactions partagées (paliers à 0, 100, 300, 700 et 1500).

### 6. Inventaire : `/api/inventory`

| Méthode | Route | Description |
|---------|-------|--------------|
| POST | `/chest/open` | Ouvrir un coffre (consomme une CHEST_KEY) |
| POST | `/item/use` | Utiliser un objet consommable |
| POST | `/claim` | Réclamer un cosmétique Unique débloqué |

Un coffre s'obtient toutes les 2 heures de séance cumulées, débloqué à partir du rang Initié (niveau 11). Table de drop : commun 60 pour cent, rare 25 pour cent, épique 12 pour cent, légendaire 3 pour cent.

### 7. Groupes de streak : `/api/groups`

| Méthode | Route | Description |
|---------|-------|--------------|
| GET | `/my-group` | Mon groupe actuel, invitations en attente |
| POST | `/leave` | Quitter le groupe |
| POST | `/invite` | Inviter un ami dans le groupe |
| PUT | `/respond/:groupId` | Accepter ou refuser une invitation |
| POST | `/:groupId/shake/:memberId` | Secouer un membre en retard (notification push) |
| POST | `/:groupId/check-streak` | Vérifier et mettre à jour la streak collective du jour |

Un groupe compte 5 membres maximum. La streak collective s'incrémente si tous les membres valident leur journée. Une streak de groupe de 30 jours à taille maximale débloque, une seule fois, le cosmétique Unique Rouge Sang pour chaque membre.

### 8. Récompenses : `/api/rewards`

| Méthode | Route | Description |
|---------|-------|--------------|
| POST | `/birthdate` | Enregistrer la date de naissance (verrouillée après la première saisie) |
| POST | `/birthday/check` | Vérifier si c'est l'anniversaire du jour et distribuer la récompense |
| GET | `/achievements` | Trophées débloqués côté serveur (catalogue de 20 entrées) |
| PUT | `/achievements/sync` | Synchroniser les trophées débloqués localement côté client |
| POST | `/check` | Forcer une réévaluation des conditions de trophées |

### 9. Parrainage : `/api/referral`

| Méthode | Route | Description |
|---------|-------|--------------|
| POST | `/claim` | Valider un code de parrainage reçu |

Le filleul reçoit un Gel de Streak et un Coupon de niveau. Le parrain reçoit un Gel de Streak, puis un Coupon de niveau quand le compte du filleul est vérifié, pour 10 filleuls au plus. Impossible d'utiliser son propre code ou un compte déjà parrainé.

### 10. Titres RPG : `/api/profile`

| Méthode | Route | Description |
|---------|-------|--------------|
| GET | `/titles` | Mes titres débloqués et le titre actuellement équipé |
| POST | `/equip-title` | Équiper un titre parmi ceux débloqués |

Catalogue de 17 titres, déblocables par des conditions variées (niveau, records, séances en groupe, entraide).

### 11. Lobby multijoueur : `/api/lobby`

| Méthode | Route | Description |
|---------|-------|--------------|
| POST | `/create` | Créer un lobby |
| GET | `/invites` | Invitations reçues |
| GET | `/:id` | État du lobby |
| POST | `/:id/invite` | Inviter un ami |
| POST | `/:id/join` | Rejoindre un lobby existant |
| POST | `/:id/ready` | Se déclarer prêt |
| POST | `/:id/unready` | Annuler son statut prêt |
| POST | `/:id/finish` | Terminer la séance en groupe |
| POST | `/:id/leave` | Quitter le lobby |
| POST | `/:id/decline` | Refuser une invitation |

Bonus d'XP de groupe selon le nombre de participants : 2 membres 15 pour cent, 3 membres 25 pour cent, 4 membres 35 pour cent, 5 membres 50 pour cent.

### 12. Flux d'activité : `/api/activity`

| Méthode | Route | Description |
|---------|-------|--------------|
| GET | `/feed` | Événements récents des amis (record battu, coffre légendaire) |
| POST | `/:eventId/react` | Réagir à un événement (`bravo`, `respect`, `boo`, `jealous`) |

### 13. Poids : `/api/weight`

| Méthode | Route | Description |
|---------|-------|--------------|
| GET | `/history` | Historique de pesées |
| POST | `/` | Enregistrer une nouvelle pesée |

### 14. Sauvegarde du compte : `/api/cloud`

| Méthode | Route | Description |
|---------|-------|--------------|
| GET | `/recovery` | Éléments pour reconstruire un historique perdu |
| GET | `/:kind` | Éléments sauvegardés d'un type (`logs`, `savedWorkouts`, `customExercises`, `prefs`) |
| POST | `/:kind/sync` | Envoyer les ajouts, les modifications et les suppressions |

### 15. Blocage et signalement : `/api/moderation`

| Méthode | Route | Description |
|---------|-------|--------------|
| GET | `/blocks` | Comptes que j'ai bloqués |
| POST | `/blocks` | Bloquer un compte |
| DELETE | `/blocks/:userId` | Retirer un blocage |
| POST | `/reports` | Signaler un compte, avec un motif et un texte facultatif |

Bloquer ou signaler demande un lien avec le compte visé : amitié, demande, groupe, séance Multi ou blocage déjà posé. Lecture des signalements : [traiter-signalements.md](../docs/exploitation/traiter-signalements.md).

### 16. Outillage de développement : `/api/debug` (bloqué en production)

Bloc d'endpoints God Mode utilisés pour simuler des états de jeu pendant le développement et les tests manuels (synchronisation de niveau, attribution de coffres et d'objets, simulation de parrainage, d'anniversaire, de groupe, d'événements sociaux, d'invitation de lobby, attribution de tous les titres). Chaque route est protégée par `devOnly.middleware.js`, qui répond 404 si `NODE_ENV=production`, et aussi sur Render sauf avec `ENABLE_DEBUG_ROUTES=true`.

### Santé

```
GET /health         (public)
200 OK  { "status": "OK", "uptime": 3600.42 }

GET /health/ready   (public, vérifie aussi la base)
200 OK  { "status": "OK" }, ou 503 si la base ne répond pas
```

---

## Modèles de données

Les champs, les relations, les index et les choix de modélisation sont dans [docs/MODELE-MONGODB.md](../docs/MODELE-MONGODB.md). Résumé :

### User

Le modèle central. Identité, vérification email, Google OAuth, profil physique, gamification (XP, niveau, rang calculé), inventaire, coffres, titres débloqués et équipé, cosmétiques Uniques, onboarding, push token, parrainage, trophées, vitrine, cadre de profil équipé. Deux index uniques à connaître : l'email, et le combo pseudo plus discriminant unique (insensible à la casse), qui permet à deux comptes de partager le même pseudo affiché tout en restant identifiables sans ambiguïté pour l'ajout d'ami.

### Workout

Une séance : liste d'exercices avec leurs séries (poids, répétitions, complété), volume total, sets complétés, XP gagné, durée, statut (`draft`, `in_progress`, `finished`, `completed`). Porte les méthodes d'instance `computeTotals()` et `finalize(options)`.

### ExerciseRecord

Performance d'un exercice pour une séance donnée : nom, liste de séries (poids et répétitions), note, poids recommandé pour la prochaine séance.

### Friendship

Relation entre deux utilisateurs (`requester`, `recipient`), statut (`pending`, `accepted`, `rejected`), XP et niveau d'amitié (1 à 5).

### StreakGroup

Groupe de streak collective : membres, invitations en attente, streak courante, date de dernière validation, historique des Secouer envoyés, statut d'attribution du cosmétique Rouge Sang.

### WorkoutLobby

Lobby multijoueur : créateur, membres avec leur statut individuel (`waiting`, `ready`, `finished`), statut global du lobby (`waiting`, `active`, `completed`), pourcentage de bonus d'XP calculé selon le nombre de membres.

### ActivityEvent

Événement du flux d'activité social (record battu, coffre légendaire ouvert) avec ses réactions (`bravo`, `respect`, `boo`, `jealous`) par ami.

### WeightHistory

Historique de pesées : poids et date, un enregistrement par entrée.

### CloudItem

Sauvegarde du compte : un document par séance, séance enregistrée, exercice personnalisé ou préférence, avec l'identifiant créé par l'appareil.

### UserBlock

Blocage d'un compte par un autre (`blocker`, `blocked`). Il coupe le contact dans les deux sens.

### Report

Signalement : auteur, compte visé, motif, texte facultatif, statut (`open`, `handled`) et date de traitement.

---

## Services et logique métier

### auth.service.js

Inscription, connexion par mot de passe, connexion Google, vérification email, renvoi de code, mot de passe oublié, réinitialisation. Génère également les codes de parrainage et discriminants uniques utilisés par `user.service.js`.

### user.service.js

Lecture et mise à jour du profil, mise à jour du cadre équipé, de la vitrine de trophées et de records, enregistrement du push token, marquage de l'onboarding, calcul de l'XP du compte à partir de l'historique sauvegardé ([décision 0004](../docs/decisions/0004-xp-nouveaux-gains-et-plancher.md)), suppression du compte et des données physiques.

### workout.service.js

Création, lecture, suppression de séances, gestion des brouillons, finalisation avec calcul des totaux et application de l'anti-triche temporel serveur.

### exercise.service.js

Enregistrement des performances, historique de progression par exercice, classement entre amis sur un exercice donné.

### email.service.js

Templates HTML de la marque (fond sombre, logo Athly) pour les codes de vérification et de réinitialisation, envoyés via Nodemailer.

### push.service.js

Envoi de notifications push via expo-server-sdk, utilisé pour Secouer, les invitations de groupe et de lobby, les réactions du flux d'activité.

### chest.service.js

Table de drop pondérée et tirage aléatoire d'un objet à l'ouverture d'un coffre.

### inventory.service.js

Consommation atomique des objets d'inventaire. L'ouverture d'un coffre retire le coffre et ajoute l'objet dans la même écriture. Le retrait d'un objet et son effet sont aussi dans la même écriture.

### activity.service.js

Construction et filtrage du flux d'activité social visible par un utilisateur.

### referral.service.js

Coupon du parrain, donné une seule fois par filleul vérifié.

### purge.service.js

Suppression des données en fin de conservation. Lancée par `scripts/purger-donnees.js`.

### export.service.js

Copie des données du compte connecté, sans secret ni autre compte. Chaque champ de `User` est rangé dans une des deux listes, exporté ou écarté.

### block.service.js

Blocage et déblocage, retrait de ce qui relie les deux comptes, contrôle avant chaque contact (demande, invitation, secousse, réaction).

---

## Catalogues de données

### `data/titleCatalog.js`

17 titres RPG déblocables, avec leurs conditions (niveau, records personnels, séances en groupe, participation communautaire).

### `data/localTrophyCatalog.js`

Miroir des métadonnées d'affichage des 40 trophées locaux définis côté front, plus le trophée capstone Souverain Absolu qui se débloque automatiquement une fois tous les autres trophées obtenus. Les conditions de déblocage sont évaluées côté client (elles dépendent des logs de séances stockés en AsyncStorage) : ce fichier ne porte que les métadonnées et sert d'allowlist pour la synchronisation.

### `data/shakeMessages.js`

Messages aléatoires envoyés par notification push lors d'un Secouer entre membres de groupe.

### Catalogue de trophées serveur

Défini directement dans `reward.controller.js` (`ACHIEVEMENT_CATALOG`), 20 entrées réparties en trois catégories : profil (anniversaire, parrainage), social (amitié, groupe), collection (raretés d'objets et paliers de coffres ouverts).

---

## Formules de gamification

### Courbe XP et niveau

Source de vérité unique : `utils/levelHelpers.js`, identique à la formule utilisée côté front.

```javascript
xpForLevel(n) = Math.round(4665 * (1.03 ** min(n, 200) - 1))
levelFromXP(xp)   // recherche binaire inverse, plafonnée au niveau 200

// Repères : niveau 1 environ 140 XP, niveau 10 environ 1600 XP,
// niveau 100 environ 85 000 XP, niveau 200 environ 1 720 000 XP
```

### Rangs

Dix paliers, du niveau 1 au niveau 200 et au-delà : Novice, Initié (11), Athlète (31), Compétiteur (51), Warrior (71), Élite (91), Maître (111), Grand Maître (141), Légende (171), ATHLY GOD (200).

### Bonus de groupe (lobby multijoueur)

| Membres | Bonus d'XP |
|---------|------------|
| 2 | 15 pour cent |
| 3 | 25 pour cent |
| 4 | 35 pour cent |
| 5 | 50 pour cent |

---

## Tests

```bash
npm test                    # toutes les suites
npm test -- --watch         # mode watch
npm test -- --coverage      # couverture de code
```

Tests exécutés contre une instance MongoDB en mémoire (mongodb-memory-server), démarrée et arrêtée automatiquement par `tests/globalSetup.js` et `tests/globalTeardown.js`. Aucune connexion réseau requise, y compris en intégration continue. Principales suites :

| Fichier | Périmètre |
|---------|-----------|
| `levelHelpers.test.js` | Formule XP et niveau : bornes, plafond, bijectivité |
| `workoutAnticheat.test.js` | Anti-triche serveur sur la finalisation de séance |
| `modelsIntegrity.test.js` | Intégrité des schémas Mongoose |
| `health.test.js` | Point de santé |
| `auth.test.js` | Inscription, connexion, vérification, mot de passe oublié |
| `googleAuth.test.js` | Connexion et création de compte via Google OAuth |
| `discriminator.test.js` | Unicité du combo pseudo et discriminant |
| `user.test.js` | Profil, cadre, vitrines, push token, onboarding, synchronisation XP, suppression de compte |
| `workout.test.js` | CRUD séances, brouillon, finalisation, complétion |
| `exercise.test.js` | Enregistrement de performances, historique, classement |
| `friendship.test.js` | Demandes d'amis, acceptation, refus, retrait, recherche |
| `socialEngine.test.js` | Classement, profil public, niveaux d'amitié |
| `groupStreak.test.js` | Groupes, invitations, streak collective, Secouer |
| `coffreAtomique.test.js` | Ouverture d'un coffre en une seule écriture, panne simulée |
| `objetAtomique.test.js` | Utilisation d'un objet en une seule écriture, panne simulée |
| `inventory.test.js` | Ouverture de coffres, consommation atomique, réclamation de cosmétiques |
| `reward.test.js` | Trophées serveur, synchronisation, anniversaire |
| `trophyUnification.test.js` | Cohérence du catalogue combiné local plus serveur |
| `bloodSangRewards.test.js` | Attribution du cosmétique Unique de groupe |
| `referral.test.js` | Parrainage, récompenses, garde-fous anti-triche |
| `titles.test.js` | Déblocage et équipement des titres |
| `activityFeed.test.js` | Flux d'activité et réactions |
| `weight.test.js` | Historique de pesées |
| `workoutLobby.test.js` | Cycle de vie du lobby multijoueur |
| `lobbyConcurrence.test.js` | Actions simultanées de plusieurs joueurs |
| `donneesPersonnelles.test.js`, `purge.test.js` | Accord, effacement, suppression du compte, purge |
| `exportDonnees.test.js` | Export du compte connecté, sans secret ni autre compte |
| `moderation.test.js` | Blocage, signalement, script de lecture |
| `debug.test.js` | Endpoints God Mode, blocage en production |
| `profanityFilter.test.js` | Filtre de pseudos |
| `cloud.test.js` | Sauvegarde du compte et XP calculée à partir de l'historique |
| `droitsXpRecompenses.test.js`, `refusParRoute.test.js` | Refus entre comptes, un cas par route protégée |
| `authCodesLimites.test.js` | Expiration et nombre d'essais des codes |
| `debugRoutesFermees.test.js` | Fermeture des outils de test |
| `deepIntegration.test.js` | Scénarios croisés de bout en bout |

---

## Intégration continue

Le workflow GitHub Actions (`.github/workflows/ci.yml`) exécute trois jobs indépendants, déclenchés selon les dossiers modifiés :

- **Backend** : installation, lint ESLint, vérification syntaxique de `server.js`, audit de sécurité npm sur les dépendances de production (bloquant à partir du niveau élevé), puis suite de tests. Aucune base de données externe n'est requise, la suite Jest démarre sa propre instance en mémoire.
- **Frontend** : installation avec `--legacy-peer-deps`, audit de sécurité npm, tests et couverture, puis build de la PWA via `npm run build:web`, qui détecte un composant natif non compatible avec le web.
- **Test de fumée** : construit la PWA et joue le parcours principal contre cette API et une base en mémoire. Voir `e2e/`.

Un push qui ne touche que `front/` ne déclenche pas le job backend, et inversement. Le test de fumée part dans les deux cas.

---

## Sécurité

| Mesure | Implémentation |
|--------|-----------------|
| Mots de passe hashés | bcrypt |
| Durée des sessions | `JWT_EXPIRES_IN`, 7 jours retenus, 1 jour si la variable est absente |
| Vérification email | OTP à 6 chiffres, expiration 30 minutes |
| Brute-force OTP | Blocage après 5 tentatives |
| Headers sécurisés | Helmet (CSP, HSTS, noSniff, frameguard) |
| CORS | Allowlist via `CORS_ORIGINS`, permissif uniquement en développement |
| Rate limiting global | 300 requêtes par 15 minutes et par IP sur `/api` |
| Rate limiting authentification | 20 requêtes par 15 minutes, clé IP plus email ciblé |
| Injection NoSQL | Assainissement récursif des clés suspectes avant toute route |
| Validation des entrées | Schémas Joi sur toutes les routes à corps de requête |
| Limite de payload | 512 ko maximum par requête |
| Vérification de propriété | Chaque séance ou record est vérifié contre `req.user.id` |
| Cache | `Cache-Control: no-store` sur toutes les réponses `/api` |
| Logs HTTP | Morgan, désactivé pendant les tests |
| Variables sensibles | Jamais en dur, toujours via `.env` |

Détail de l'architecture de sécurité et de résilience : `docs/ARCHITECTURE-SECURITE.md` à la racine du dépôt.

---

<div align="center">

Athly API : Node.js, Express, MongoDB. Authentification par mot de passe, OTP et Google OAuth.

</div>
