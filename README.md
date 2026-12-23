<div align="center">

# ATHLY

**Application mobile de fitness gamifiée. React Native, Expo, Node.js, MongoDB**

![React Native](https://img.shields.io/badge/React_Native-0.86.3-61DAFB?style=flat-square&logo=react)
![Expo](https://img.shields.io/badge/Expo-57-000020?style=flat-square&logo=expo)
![Node.js](https://img.shields.io/badge/Node.js-24.x-339933?style=flat-square&logo=node.js)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?style=flat-square&logo=mongodb)
![License](https://img.shields.io/badge/License-GPLv3-blue?style=flat-square)

Athly transforme chaque séance d'entraînement en expérience de jeu. XP, niveaux, streaks, quêtes quotidiennes, trophées, titres RPG, coffres à ouvrir, amis, groupes de streak collective et séances à plusieurs.

</div>

---

## Structure du dépôt

```
Athly/
  front/    Application mobile et PWA, React Native (Expo)
  back/     API REST, Node.js, Express, MongoDB
  e2e/      Test de fumée : PWA construite, API et base en mémoire
  docs/     Architecture, modèle de données, exploitation, décisions, recette
```

Chaque sous-projet a son propre README détaillé :

- [Documentation Front-end](front/README.md) : fonctionnalités, architecture, gamification, navigation
- [Documentation Back-end](back/README.md) : routes de l'API, modèles de données, tests

Documentation transverse :

- Manuels : [déploiement](docs/MANUEL-DEPLOIEMENT.md), [utilisation](docs/MANUEL-UTILISATION.md), [mise à jour](docs/MANUEL-MISE-A-JOUR.md)
- [Architecture](docs/ARCHITECTURE.md) et [sécurité](docs/ARCHITECTURE-SECURITE.md)
- [Diagrammes de séquence](docs/DIAGRAMMES-SEQUENCE.md) et [concurrence des séances Multi](docs/CONCURRENCE-MULTI.md)
- [Modèle de données MongoDB](docs/MODELE-MONGODB.md)
- [Plan d'action OWASP](docs/PLAN-OWASP.md) et [données personnelles](docs/DONNEES-PERSONNELLES.md)
- [Déploiement d'un correctif et retour arrière](docs/exploitation/deploiement-correctifs.md)
- [Chiffres du projet et commandes de relevé](docs/CHIFFRES.md)
- [CHANGELOG](CHANGELOG.md)

---

## Prérequis

| Outil | Version minimale |
|-------|--------------------|
| Node.js | 24 |
| npm | 9 ou supérieur |
| Expo Go (téléphone) | dernière version |
| Compte MongoDB Atlas | cluster M0 gratuit suffit |
| Compte SMTP | Brevo, ou équivalent |

---

## Installation

### 1. Cloner le dépôt

```bash
git clone https://github.com/ClemLy/Athly.git
cd Athly
```

### 2. Configurer le backend

```bash
cd back
npm install
cp .env.example .env
# Ouvrir .env et remplir les valeurs, voir la section Variables d'environnement
```

### 3. Configurer le frontend

```bash
cd ../front
npm install
cp .env.example .env
# Renseigner l'URL du backend, voir la section suivante
```

---

## Variables d'environnement

Le détail complet de chaque variable, avec son usage exact, se trouve dans les fichiers `.env.example` de chaque sous-projet. Résumé minimal pour démarrer :

### `back/.env`

```env
PORT=4000
NODE_ENV=development
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/athly
JWT_SECRET=secret_long_et_aleatoire
JWT_EXPIRES_IN=7d
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USER=votre_login_brevo
SMTP_PASS=votre_cle_api_brevo
SMTP_FROM=noreply@votre-domaine.com
# Optionnel, pour activer la connexion Google :
GOOGLE_CLIENT_IDS=
# Optionnel, pour restreindre le CORS en production :
CORS_ORIGINS=
```

### `front/.env`

```env
# Adresse IP locale de la machine, pas localhost : React Native sur un
# téléphone physique ne peut pas résoudre localhost.
API_URL=http://VOTRE_IP_LOCALE:4000/api
TOKEN_KEY=athly_token
APP_ENV=development
# Optionnel, pour activer le bouton Google (un Client ID par plateforme) :
GOOGLE_EXPO_CLIENT_ID=
GOOGLE_IOS_CLIENT_ID=
GOOGLE_ANDROID_CLIENT_ID=
GOOGLE_WEB_CLIENT_ID=
```

Trouver son IP locale : `ipconfig` sous Windows, `ifconfig` ou `ip addr` sous macOS et Linux.

---

## Lancer l'application

Ouvrir deux terminaux.

**Terminal 1, backend**

```bash
cd back
npm run dev
# Serveur démarré sur http://0.0.0.0:4000
# Vérification : curl http://localhost:4000/health
```

**Terminal 2, frontend**

```bash
cd front
npm start
# Expo affiche un QR code à scanner avec Expo Go
```

Le téléphone et la machine doivent être sur le même réseau Wi-Fi.

---

## Architecture globale

```
Téléphone ou navigateur (Expo Go, PWA)
  React Native / React Native Web
    AuthContext (JWT via SecureStore)
    UserContext, WorkoutLogsContext, QuestContext,
    SavedWorkoutsContext, CustomExercisesContext,
    TutorialContext, ToastContext
    services front, exposés via un barrel unique

  Axios -> http://votre-serveur:4000/api

API Node.js (port 4000)
  Routes -> Controllers -> Services -> Mongoose
    /api/auth        inscription, connexion, OTP, Google, réinitialisation
    /api/users       profil, cadre équipé, vitrines, synchronisation XP, RGPD
    /api/workouts    séances, brouillons, finalisation, anti-triche
    /api/exercises   performances, historique, classement
    /api/friends     amis, demandes, classement, profil public
    /api/inventory   coffres, objets, cosmétiques Uniques
    /api/groups      groupes de streak collective
    /api/rewards     trophées serveur, anniversaire
    /api/referral    parrainage
    /api/profile     titres RPG
    /api/lobby       lobby multijoueur
    /api/activity    flux d'activité et réactions
    /api/weight      historique de poids
    /api/cloud       sauvegarde du compte et reconstruction de l'historique
    /api/debug       outillage God Mode, bloqué en production

  MongoDB Atlas        Brevo SMTP        Google OAuth (optionnel)
```

### Répartition des responsabilités

| Fonctionnalité | Stockage | Calcul |
|-----------------|----------|--------|
| Authentification | MongoDB (backend) | backend |
| Profil utilisateur | MongoDB (backend) | backend |
| Social, groupes, lobby, inventaire, titres | MongoDB (backend) | backend |
| Logs de séances | AsyncStorage (frontend), copie dans le compte | frontend |
| XP, streak et niveau affichés | AsyncStorage (frontend) | frontend, à partir de l'historique de l'appareil |
| Quêtes quotidiennes, rituels | AsyncStorage (frontend) | frontend |
| XP, niveau et rang du compte | MongoDB (backend) | backend, à partir de l'historique sauvegardé |

---

## Build (Android et PWA)

### APK Android via EAS Build

```bash
cd front
npm install -g eas-cli
eas login
eas build --platform android --profile production
```

Le profil `production` de `front/eas.json` contient une adresse d'API d'exemple. Renseigner `API_URL` dans la section `env` de ce profil avant le build.

### PWA web

```bash
cd front
npm run build:web
# expo export --platform web copie public/ (index.html, manifeste, icônes,
# service worker) dans dist/, puis scripts/stamp-build.js y écrit le numéro du build
```

---

## Tests

**Backend**

```bash
cd back
npm test
```

Tests exécutés contre une instance MongoDB en mémoire, sans dépendance réseau externe. Couvre l'authentification, le profil, les séances, le social, les groupes, l'inventaire, les trophées, les titres, le lobby multijoueur et l'ensemble des formules de gamification.

**Frontend**

```bash
cd front
npm test
```

Tests Jest sur les modules JavaScript sans dépendance à React Native : données, services, utilitaires.

**Test de fumée**

```bash
cd e2e                                       # dépendances de back/ et de front/ déjà installées
npm ci
npx playwright install chromium-headless-shell   # une fois par machine
npm run build                                # PWA construite avec l'adresse de l'API locale
npm test
```

Connexion, séance, XP, coffre, fin d'une séance Multi et séance hors ligne, dans un navigateur sans interface en 360 x 640. L'API tourne sur la machine avec une base en mémoire et des comptes fictifs. Tout appel vers l'extérieur est bloqué.

---

## Sauvegarde et restauration

La base n'a pas de sauvegarde automatique. Les scripts sont dans `back/scripts/mongo/`, la procédure détaillée dans [docs/exploitation/sauvegarde-mongodb.md](docs/exploitation/sauvegarde-mongodb.md). L'adresse de connexion est demandée au clavier et n'est écrite nulle part.

```bash
# Sauvegarde : utilisateur de base en lecture seule sur la base visée
BASE_CIBLE=<base> zsh back/scripts/mongo/sauvegarde-production.sh

# Restauration : la base source est lue dans l'archive
BASE_CIBLE=<base cible> zsh back/scripts/mongo/restaurer-bascule.sh ~/AthlySauvegardes/<archive>.gz

# Essai des deux scripts, sans base de données
bash back/scripts/mongo/essai-sauvegarde-restauration.sh
```

L'archive porte le nom de la base et la date, avec son empreinte SHA-256. La restauration refuse une base cible qui contient déjà des documents, sauf avec `REMPLACER=oui`. Les bases `athly`, `test` et les bases système ne sont pas acceptées dans `BASE_CIBLE`.

---

## Intégration continue

Le workflow GitHub Actions (`.github/workflows/ci.yml`) exécute trois jobs indépendants, filtrés par dossier modifié :

- Backend : lint, vérification syntaxique, audit de sécurité npm, suite de tests, sans base de données externe.
- Frontend : audit de sécurité npm, tests et couverture, build de la PWA (`npm run build:web`), pour détecter tout composant natif incompatible avec le web.
- Test de fumée : lancé si `front/`, `back/` ou `e2e/` change. Il construit la PWA et joue le parcours principal dans Chromium.

---

## Déploiement

| Composant | Plateforme | Notes |
|-----------|------------|-------|
| Backend | Render (tier gratuit) | Démarrage à froid d'environ 20 secondes, absorbé par le timeout Axios du front |
| Base de données | MongoDB Atlas M0 | Gratuit |
| Emails | Brevo SMTP | Tier gratuit à 300 emails par jour |
| Application mobile | EAS Build | APK Android via `eas build --profile production` |
| PWA | Vercel | Root Directory `front`, configuration lue dans `front/vercel.json` |

### Mettre la PWA en ligne sur Vercel

1. Importer le dépôt dans Vercel et choisir `front` comme **Root Directory**. Le reste (installation, build, dossier `dist`, en-têtes de sécurité, redirections) est déjà décrit dans `front/vercel.json`.
2. Dans **Settings > Environment Variables**, définir `API_URL` (obligatoire, sous la forme `https://<service-api>.onrender.com/api`), et si besoin `SUPPORT_EMAIL`. La PWA de production est construite depuis `main`.
3. Côté Render, le service de l'API est construit depuis `main` avec `back` comme dossier racine. Définir `NODE_ENV=production`, `CORS_ORIGINS` avec le domaine Vercel (ex. `https://mon-site.vercel.app`), `MONGO_URI` (base propre à la production, avec un utilisateur limité à cette base), `JWT_SECRET`, `JWT_EXPIRES_IN`, `NODE_VERSION` (`24`) et les variables `SMTP_*`.
4. Si l'API change de domaine, l'ajouter à la directive `connect-src` de la politique de sécurité dans `front/vercel.json`, sinon le navigateur bloquera les appels.

Sur ordinateur, la PWA affiche une page d'installation avec un QR code ; sur téléphone et tablette, l'application elle-même.

---

## Sécurité

Le détail des protections (headers HTTP, rate limiting, validation, assainissement anti-injection, tolérance aux pannes) est documenté dans [docs/ARCHITECTURE-SECURITE.md](docs/ARCHITECTURE-SECURITE.md).

---

## Licence

Distribué sous licence GNU GPLv3. Voir le fichier [LICENSE](LICENSE).

Les dessins des exercices (`front/public/exercices`) viennent du projet Everkinetic et restent sous licence CC BY-SA 4.0. Voir [leur licence](front/public/exercices/LICENSE.md).

---

<div align="center">

Athly : React Native + Expo, Node.js + Express, MongoDB Atlas

</div>
