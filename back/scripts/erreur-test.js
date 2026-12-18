'use strict';

// Envoie une erreur de test à l'outil de remontée des erreurs, sans démarrer l'API.
// SENTRY_DSN doit être définie dans l'environnement. Rien n'est envoyé sans elle.
//   SENTRY_DSN="..." [SENTRY_ENVIRONMENT=nom] node scripts/erreur-test.js
const { initErrorReporting, reportFatal } = require('../utils/errorReporting');

if (!initErrorReporting()) {
  console.error('SENTRY_DSN absente : rien envoyé.');
  process.exit(1);
}

reportFatal(new Error('Erreur de test (#63), script'))
  .then(() => console.log('Erreur de test envoyée.'))
  .finally(() => process.exit(0));
