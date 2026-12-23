# Plan d'action OWASP Top 10

Issue : #69. Revue du code faite le 2026-12-22, A01 et A03 mises à jour le 2026-12-23, avec l'édition [OWASP Top 10:2025](https://top10.owasp.org/2025).

Cette revue est une lecture du code par son auteur, complétée par des tests automatisés. Aucun test d'intrusion n'a été fait. Les changements issus de la revue sont résumés, sans détail.

États : **en place**, les mesures prévues existent et sont testées ; **partiel**, des actions restent à faire.

## Vue d'ensemble

| Catégorie | État | Actions restantes | Priorité |
|---|---|---|---|
| A01 Contrôle d'accès | en place | aucune ouverte | |
| A02 Mauvaise configuration | en place | aucune ouverte | |
| A03 Chaîne d'approvisionnement logicielle | partiel | suivi des mises à jour (#211) | P2 |
| A04 Cryptographie | en place | aucune ouverte | |
| A05 Injection | en place | aucune ouverte | |
| A06 Conception | partiel | modèle de menaces (#213) | P2 |
| A07 Authentification | partiel | changement de mot de passe et d'email (#83), connexion Google (#82) | P2 |
| A08 Intégrité des logiciels et des données | partiel | durée de séance (#146) | P2 |
| A09 Journalisation et alertes | partiel | événements de sécurité (#212), sondes de l'API (#62), remontée des erreurs (#63) | P0 pour #62, P1 pour #212 et #63 |
| A10 Conditions exceptionnelles | en place | aucune ouverte | |

Ordre de traitement : P0, puis P1, puis P2, selon les jalons du projet.

## Détail

### A01 Contrôle d'accès

| Existe | Fichier ou test |
|---|---|
| Jeton exigé sur toutes les routes hors authentification et santé | `back/middleware/auth.middleware.js` |
| Un cas de refus par route protégée, liste lue dans les routeurs | `back/tests/refusParRoute.test.js` |
| Profil réservé aux amis acceptés, sans email, poids ni date de naissance | `back/controllers/friend.controller.js`, `refusParRoute.test.js` |
| Blocage d'un compte, dans les deux sens, et signalement | `back/services/block.service.js`, `moderation.test.js` |
| Export limité au compte connecté, sans secret | `back/services/export.service.js`, `exportDonnees.test.js` |
| Outils de test fermés en production | `back/middleware/devOnly.middleware.js`, `debugRoutesFermees.test.js` |

Changé pendant cette revue : moins de données envoyées aux autres membres d'un groupe, et rattachement d'un appareil à un seul compte (`donneesPersonnelles.test.js`).

### A02 Mauvaise configuration

| Existe | Fichier ou test |
|---|---|
| En-têtes de l'API posés par Helmet, origines limitées par `CORS_ORIGINS` | `back/app.js` |
| CSP, HSTS et autres en-têtes de la PWA | `front/vercel.json` |
| Refus de démarrer sans secret, ou avec un secret trop court en production | `back/config/env.js` |
| Réponses de l'API jamais mises en cache | `back/tests/cacheApi.test.js` |

La configuration des hébergeurs n'est pas vérifiable depuis le code. Elle est contrôlée à la main avant une livraison.

### A03 Chaîne d'approvisionnement logicielle

| Existe | Fichier ou test |
|---|---|
| Versions fixées par `package-lock.json`, installées avec `npm ci` | `.github/workflows/ci.yml` |
| Audit bloquant à partir du niveau élevé, sur chaque PR et chaque lundi | `.github/workflows/ci.yml` |
| Actions de la CI fixées par empreinte de commit, avec la version en commentaire | `.github/workflows/ci.yml` |
| Propositions de mise à jour chaque semaine, actions comprises | `.github/dependabot.yml` |
| Fusion dans `develop` bloquée tant que les quatre jobs de la CI ne passent pas | réglages du dépôt GitHub, [ARCHITECTURE-SECURITE.md](ARCHITECTURE-SECURITE.md) |
| Détection des secrets et blocage à l'envoi | réglages du dépôt GitHub |

Changé pendant cette revue : une dépendance inutilisée est retirée de l'API.

Reste : #211.

### A04 Cryptographie

| Existe | Fichier ou test |
|---|---|
| Mots de passe hachés avec bcrypt, 12 tours | `back/services/auth.service.js` |
| Codes à usage unique tirés d'une source cryptographique, stockés hachés, comparés à temps constant | `auth.service.js`, `securityHardening.test.js` |
| Jetons signés, algorithme fixé à HS256 | `back/middleware/auth.middleware.js` |
| HTTPS imposé au navigateur par HSTS et `upgrade-insecure-requests` | `front/vercel.json` |
| Sauvegardes gardées sur un disque chiffré, avec empreinte SHA-256 | [sauvegarde-mongodb.md](exploitation/sauvegarde-mongodb.md) |

Les données physiques ne sont pas chiffrées champ par champ dans la base. Leur protection repose sur les accès à la base et sur les contrôles de l'API.

### A05 Injection

| Existe | Fichier ou test |
|---|---|
| Clés d'opérateurs MongoDB retirées de chaque requête | `back/middleware/sanitize.middleware.js` |
| Corps des requêtes validés par Joi, champs inconnus refusés | `back/validators/`, `back/middleware/validate.middleware.js` |
| Texte échappé par React, aucun script en ligne permis par la CSP | `front/vercel.json` |

### A06 Conception

| Existe | Fichier ou test |
|---|---|
| Limites de requêtes, par adresse et par compte visé | `back/middleware/rateLimit.middleware.js` |
| Récompenses et objets attribués par écritures atomiques | `back/tests/inventory.test.js`, `coffreAtomique.test.js`, `objetAtomique.test.js`, `droitsXpRecompenses.test.js` |
| Actions simultanées dans un salon Multi | `back/tests/lobbyConcurrence.test.js`, [CONCURRENCE-MULTI.md](CONCURRENCE-MULTI.md) |
| Décisions d'architecture écrites | [decisions/](decisions/) |

Reste : #213.

### A07 Authentification

| Existe | Fichier ou test |
|---|---|
| Même réponse à la connexion pour une adresse inconnue et un mauvais mot de passe | `back/tests/authCodesLimites.test.js` |
| Codes à durée limitée et nombre d'essais limité, par code et par jour | `authCodesLimites.test.js` |
| Durée de session de 7 jours | `sessionDuree.test.js`, [décision 0002](decisions/0002-duree-session-jwt.md) |
| Un changement de mot de passe ou une suppression de compte coupe les sessions | `back/middleware/auth.middleware.js`, `securityHardening.test.js` |
| Adresse Google acceptée seulement si Google la déclare vérifiée | `googleAuth.test.js` |

Changé pendant cette revue : limites des codes à usage unique et liaison d'un compte Google renforcées, avec leurs tests.

Reste : #82 et #83.

### A08 Intégrité des logiciels et des données

| Existe | Fichier ou test |
|---|---|
| Une séance ne rapporte qu'une fois, même envoyée deux fois | `back/tests/workoutAnticheat.test.js` |
| Tests et construction lancés par la CI avant la fusion | `.github/workflows/ci.yml` |
| Scripts de la PWA limités à son propre domaine | `front/vercel.json` |
| Sauvegarde et restauration répétées en local | [sauvegarde-mongodb.md](exploitation/sauvegarde-mongodb.md) |

Reste : #146.

### A09 Journalisation et alertes

| Existe | Fichier ou test |
|---|---|
| Journal des accès et des erreurs, sans en-tête ni jeton | `back/app.js`, `back/middleware/error.middleware.js` |
| Rapports d'erreur reconstruits à partir d'une liste de champs autorisés | `back/utils/errorScrub.js`, `errorReporting.test.js` |
| Sonde et alerte sur la PWA | [supervision.md](exploitation/supervision.md) |

Changé pendant cette revue : moins de détails dans les journaux d'accès.

Reste : #212, #62, #63.

### A10 Conditions exceptionnelles

| Existe | Fichier ou test |
|---|---|
| Un seul gestionnaire d'erreurs, sans détail technique dans la réponse | `back/middleware/error.middleware.js`, `securityHardening.test.js` |
| Arrêt propre après une exception non attrapée, délai maximal à l'arrêt | `back/server.js` |
| Écran de repli quand un rendu échoue | `front/src/components/common/ErrorBoundary.js` |
| Une erreur pendant le contrôle du compte refuse la requête | `back/middleware/auth.middleware.js` |

## Mise à jour

Relire ce tableau à la fin de chaque bloc, et à chaque nouvelle route ou nouvelle donnée personnelle.
