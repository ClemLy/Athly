# Manuel de déploiement

Issue : #78. Pour une personne qui part du dépôt et veut faire tourner Athly, en local puis en ligne.

État au 2026-12-22 : rédigé à partir du code et de la configuration. Le déploiement complet n'a pas encore été refait avec ce seul manuel sur un environnement neuf.

## Choix techniques

| Partie | Choix | Raison |
|---|---|---|
| Langage | JavaScript, partout | un seul langage pour l'application, l'API et les scripts, pour un projet mené seul |
| Application | React Native 0.86, Expo 57, React Native Web | un même code pour la PWA et l'APK Android |
| Stockage local | AsyncStorage | l'application s'utilise sans réseau, puis se synchronise |
| API | Node.js 24, Express 5 | même langage que l'application, peu de structure imposée |
| Validation | Joi | un schéma par route, avec des messages en français |
| Base | MongoDB (Atlas), Mongoose 9 | une séance contient des exercices et des séries : elle tient dans un document |
| Connexion | jetons JWT, mots de passe hachés avec bcrypt | l'API ne garde pas de session en mémoire |
| Tests | Jest, Supertest, MongoDB en mémoire | aucun service externe pour lancer les tests |
| Intégration continue | GitHub Actions | dans le même outil que le code |
| Hébergement | Render pour l'API, Vercel pour la PWA | offres gratuites, construction à partir de Git |
| Courrier | Brevo, en SMTP | offre gratuite, remplaçable par un autre service SMTP |

L'organisation du code est dans [ARCHITECTURE.md](ARCHITECTURE.md).

## Prérequis

- Git et Node.js 24. Le fichier `.nvmrc` donne la version.
- Un compte GitHub avec une copie du dépôt.
- Pour la mise en ligne : un compte MongoDB Atlas, Render, Vercel et un service SMTP.

Aucune valeur secrète ne va dans Git. Les fichiers `.env` sont ignorés par Git, les valeurs de production se saisissent chez l'hébergeur.

## Installer en local

1. Récupérer le code et les dépendances.
   ```bash
   git clone https://github.com/<compte>/Athly.git
   cd Athly
   (cd back && npm ci && cp .env.example .env)
   (cd front && npm ci && cp .env.example .env)
   ```
   Si `npm ci` refuse les dépendances du front, ajouter `--legacy-peer-deps`, comme dans la CI.
2. Remplir `back/.env` :
   - `MONGO_URI` : base locale (`mongodb://localhost:27017/athly`) ou cluster Atlas de développement ;
   - `JWT_SECRET` : valeur produite par la commande indiquée dans le fichier ;
   - `SMTP_*` : sans ces valeurs, l'API démarre mais n'envoie aucun code, donc un nouveau compte ne peut pas être vérifié.
3. Remplir `front/.env` : `API_URL=http://<adresse IP de la machine>:4000/api`. Ne pas écrire `localhost` pour un essai sur téléphone.
4. Démarrer l'API, puis l'application, dans deux terminaux.
   ```bash
   cd back && npm run dev
   cd front && npm run web
   ```
5. Contrôler : `curl http://localhost:4000/health/ready` répond `{"status":"OK"}`. Créer un compte, saisir le code reçu, terminer une séance.

Lancer les tests, sans base à installer :

```bash
cd back && npm run lint && npm test
cd front && npm test && npm run build:web
```

## Mettre en ligne

L'ordre compte : la PWA a besoin de l'adresse de l'API, et l'API de celle de la PWA.

### 1. Base de données

1. Dans Atlas, créer un cluster M0 et une base réservée à cet environnement.
2. Créer un utilisateur limité à cette base, en lecture et écriture.
3. Autoriser les adresses réseau de l'hébergeur de l'API.
4. Garder l'adresse de connexion pour l'étape 3, avec le nom de la base dedans.

Les collections et les index se créent au premier démarrage de l'API.

### 2. Courrier

1. Dans le service SMTP, vérifier l'adresse d'expédition.
2. Créer une clé SMTP. Relever l'hôte, le port et l'utilisateur.

### 3. API sur Render

Créer un service web Node à partir du dépôt :

| Réglage | Valeur |
|---|---|
| Branche | `main` |
| Dossier racine | `back` |
| Construction | `npm ci` |
| Démarrage | `npm start` |
| Contrôle de santé | `/health` |

Variables d'environnement :

| Variable | Valeur |
|---|---|
| `NODE_ENV` | `production` |
| `NODE_VERSION` | `24` |
| `MONGO_URI` | adresse de l'étape 1 |
| `JWT_SECRET` | nouvelle valeur aléatoire, 32 caractères au moins |
| `JWT_EXPIRES_IN` | `7d` ([décision 0002](decisions/0002-duree-session-jwt.md)) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | valeurs de l'étape 2 |
| `CORS_ORIGINS` | adresse de la PWA, à ajouter après l'étape 4 |

Facultatives : `GOOGLE_CLIENT_IDS`, `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, `PURGE_AUTO`. Leur rôle est décrit dans `back/.env.example`. Laisser `ENABLE_DEBUG_ROUTES` absente en production.

Contrôler que `/health` et `/health/ready` répondent 200. Un 503 sur la seconde signifie que la base ne répond pas : vérifier l'adresse, le mot de passe et le réseau autorisé.

### 4. PWA sur Vercel

1. Importer le dépôt, avec `front` comme dossier racine. `front/vercel.json` contient l'installation, la construction, les redirections et les en-têtes.
2. Définir `API_URL` : `https://<service>.onrender.com/api`. Elle est écrite dans le build : la changer demande un nouveau déploiement.
3. Si l'API n'est pas sur un domaine `onrender.com`, ajouter son domaine à `connect-src` dans `front/vercel.json`. Sinon, le navigateur bloque les appels.
4. Facultatives : `SUPPORT_EMAIL`, `SENTRY_DSN` et les identifiants Google. Leur rôle est décrit dans `front/.env.example`.
5. Déployer, puis reporter l'adresse obtenue dans `CORS_ORIGINS` sur Render, sans barre oblique à la fin. Redéployer l'API.

### 5. Contrôle

1. Ouvrir la PWA sur un téléphone, créer un compte et saisir le code reçu.
2. Terminer une séance de plus de 5 minutes, recharger : elle est dans l'historique.
3. Se connecter depuis un second navigateur : la séance y est aussi.
4. Ouvrir Réglages : le numéro de version et l'identifiant du build sont affichés.

## Problèmes courants

| Constat | Cause à vérifier |
|---|---|
| L'API s'arrête au démarrage | `MONGO_URI` ou `JWT_SECRET` absente, ou secret de moins de 32 caractères en production |
| « Connexion impossible » à MongoDB dans les journaux | réseau non autorisé dans Atlas, ou caractères du mot de passe à encoder |
| Aucun code reçu | variables `SMTP_*`, expéditeur non vérifié, port 587 bloqué : essayer 2525 |
| L'application ne joint pas l'API, avec une erreur CORS | `CORS_ORIGINS` différente de l'adresse de la PWA |
| Erreur `Content-Security-Policy` | domaine de l'API absent de `connect-src` |
| Première requête lente | démarrage à froid de l'offre gratuite de Render |

## Ensuite

- [Manuel de mise à jour](MANUEL-MISE-A-JOUR.md)
- [Sauvegarde et restauration](exploitation/sauvegarde-mongodb.md) : l'offre M0 n'a pas de sauvegarde automatique
- [Supervision](exploitation/supervision.md) et [remontée des erreurs](exploitation/remontee-erreurs.md)
