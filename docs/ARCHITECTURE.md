# Architecture

Issue : #72. Établi à partir du code le 2026-12-22. La sécurité et la résilience sont dans [ARCHITECTURE-SECURITE.md](ARCHITECTURE-SECURITE.md), les données dans [MODELE-MONGODB.md](MODELE-MONGODB.md).

## Vue d'ensemble

```mermaid
flowchart LR
  subgraph Appareil
    UI[Écrans React Native Web]
    CTX[Contextes React]
    SVC[Services]
    LOCAL[(Stockage local)]
    SW[Service worker]
  end
  VERCEL[Vercel : fichiers de la PWA]
  subgraph Render
    API[API Express]
  end
  DB[(MongoDB Atlas)]
  SMTP[Brevo : courrier]
  EXPO[Expo Push]
  SENTRY[Sentry : erreurs]
  GOOGLE[Google : connexion]

  UI --> CTX --> SVC
  SVC --> LOCAL
  SVC -->|HTTPS, JWT| API
  SW -->|HTTPS| VERCEL
  API --> DB
  API --> SMTP
  API -.-> EXPO
  API -.-> SENTRY
  API -.-> GOOGLE
  UI -.-> SENTRY
```

**Légende**

| Signe | Sens |
|---|---|
| rectangle | composant ou service externe |
| cylindre | stockage de données |
| cadre | lieu d'exécution : l'appareil de l'utilisateur ou l'hébergeur |
| trait plein | échange nécessaire au fonctionnement |
| trait pointillé | échange facultatif, inactif sans configuration ou sans appareil enregistré |

La connexion Google existe dans le code et reste masquée dans l'application (`front/src/constants/features.js`, #82). Les notifications push ne concernent que l'application mobile, la PWA n'en a pas (#85).

## Répartition des responsabilités

L'application écrit d'abord sur l'appareil, puis envoie au serveur. Une séance reste enregistrable sans réseau.

| Donnée | Écrite d'abord | Copie ou calcul |
|---|---|---|
| Historique, séances enregistrées, exercices personnalisés, préférences | appareil | copie dans le compte (`clouditems`) |
| XP, niveau et rang du compte | serveur | calculés à partir de l'historique sauvegardé ([décision 0004](decisions/0004-xp-nouveaux-gains-et-plancher.md)) |
| XP affichée, streak personnelle, quêtes, rituels | appareil | calculés par l'application |
| Compte, profil, poids | serveur | |
| Amis, groupes, séances Multi, fil d'activité | serveur | |
| Inventaire, coffres, titres, trophées du serveur | serveur | |

## Une requête dans l'API

```mermaid
flowchart TD
  R[Requête] --> H[helmet, CORS, limite de 512 ko]
  H --> S[sanitize : retire les clés d'opérateur]
  S --> L[rateLimit]
  L --> A{Route protégée ?}
  A -->|oui| J[auth : jeton, compte, date du mot de passe]
  A -->|non| V
  J --> V[validate : schéma Joi si la route en a un]
  V --> C[Contrôleur]
  C --> SV[Service]
  C --> M[Modèle Mongoose]
  SV --> M
  M --> D[(MongoDB)]
  C -->|erreur| E[error : message en français, sans détail technique]
  E --> P[Réponse JSON]
  C --> P
```

**Légende** : rectangle, étape du traitement ; losange, condition ; cylindre, base de données ; flèche, ordre de passage. Un refus à une étape renvoie directement une réponse d'erreur, non dessinée ici.

Les contrôleurs des comptes, des séances et des performances passent par un service. Les contrôleurs sociaux (amis, groupes, salons), des récompenses et de la sauvegarde interrogent les modèles directement : leur logique est dans le contrôleur. Les règles de blocage sont dans `block.service.js`, que ces contrôleurs appellent.

Les routes sont montées dans `back/app.js` :

| Préfixe | Rôle |
|---|---|
| `/api/auth` | inscription, connexion, codes, mot de passe |
| `/api/users` | profil, cadre, vitrines, XP, export, suppression du compte |
| `/api/workouts`, `/api/exercises` | séances, brouillons, performances, classement par exercice |
| `/api/cloud` | sauvegarde du compte et reconstruction de l'historique |
| `/api/friends`, `/api/groups`, `/api/lobby`, `/api/activity` | amis, groupes de streak, séances Multi, fil d'activité |
| `/api/moderation` | blocages et signalements |
| `/api/inventory`, `/api/rewards`, `/api/profile`, `/api/referral` | coffres et objets, trophées et anniversaire, titres, parrainage |
| `/api/weight` | pesées |
| `/api/debug` | outils de test, fermés en production |
| `/health`, `/health/ready` | sondes, hors du limiteur de requêtes |

## Fin d'une séance

```mermaid
sequenceDiagram
  participant U as Utilisateur
  participant A as Application
  participant L as Stockage local
  participant S as API
  participant B as MongoDB
  U->>A: termine la séance
  A->>L: enregistre la séance et son XP
  A->>S: POST /api/workouts/:id/finalize
  S->>B: clôt la séance, records, minutes, coffres
  S-->>A: réponse, ou échec ignoré
  A->>S: POST /api/workouts/:id/complete
  A-->>U: affiche l'écran de fin
  A->>S: POST /api/cloud/logs/sync, POST /api/users/me/sync-xp
  S->>B: enregistre l'entrée, recalcule l'XP du compte
  S-->>A: XP du compte
```

**Légende** : colonne, acteur ou composant ; flèche pleine, appel ; flèche pointillée, réponse ou affichage. La séance est déjà sur l'appareil avant le premier appel : un échec du serveur ne la fait pas perdre. L'écran de fin attend la réponse ou l'échec de `finalize`, pas celle de `complete`. La sauvegarde part de son côté, avec un court délai, et peut donc arriver avant ou après. Hors ligne, l'entrée d'historique reste dans une file sur l'appareil et part au retour du réseau.

Les diagrammes des séances Multi, de l'XP et des coffres sont dans [DIAGRAMMES-SEQUENCE.md](DIAGRAMMES-SEQUENCE.md).

## Organisation du code

| Dossier | Contenu |
|---|---|
| `back/routes`, `back/validators` | adresses, schémas des corps de requête |
| `back/controllers`, `back/services` | traitement des requêtes et règles métier |
| `back/models` | 11 schémas Mongoose |
| `back/data` | catalogues des titres et des trophées |
| `back/scripts/mongo` | sauvegarde, restauration, migrations |
| `front/src/screens`, `front/src/components` | écrans et composants |
| `front/src/context` | 9 contextes React |
| `front/src/services`, `front/src/utils` | appels à l'API, stockage local, calculs |
| `front/src/data` | catalogues des exercices, des trophées et du tutoriel |
| `front/public` | manifeste, service worker, page HTML, dessins des exercices |

## Environnements

| Environnement | Base | Outils de test |
|---|---|---|
| Local | celle du fichier `.env` | ouverts |
| Tests | MongoDB en mémoire | ouverts, sauf dans les tests de leur fermeture |
| Répétition | base séparée | fermés sauf `ENABLE_DEBUG_ROUTES=true` |
| Production | base séparée, utilisateur limité à cette base | fermés |

La livraison et le retour arrière sont décrits dans [deploiement-correctifs.md](exploitation/deploiement-correctifs.md).
