'use strict';

const Sentry = require('@sentry/node');
const { version } = require('../package.json');
const { scrubEvent, cleanPath } = require('./errorScrub');

let active = false;

// Actif seulement si SENTRY_DSN est définie : sans elle, rien n'est initialisé
// (tests et développement local compris) et tous les appels ci-dessous sont sans effet.
function initErrorReporting(env = process.env) {
  if (!env.SENTRY_DSN) return false;
  Sentry.init({
    dsn: env.SENTRY_DSN,
    environment: env.SENTRY_ENVIRONMENT || env.NODE_ENV || 'development',
    release: version,
    sendDefaultPii: false,
    // Pas de traçage ni de capture automatique des requêtes, des journaux ou des variables locales.
    skipOpenTelemetrySetup: true,
    defaultIntegrations: false,
    integrations: [Sentry.linkedErrorsIntegration(), Sentry.dedupeIntegration()],
    maxBreadcrumbs: 0,
    beforeBreadcrumb: () => null,
    beforeSend: scrubEvent,
  });
  active = true;
  return true;
}

const isActive = () => active;

function routeOf(req) {
  if (req.route && req.route.path) return `${req.baseUrl || ''}${req.route.path}`;
  return cleanPath(req.originalUrl || req.url);
}

// Erreur inattendue (statut 500) vue par le gestionnaire d'erreurs d'Express.
function reportServerError(err, req, statusCode = 500) {
  if (!active) return;
  Sentry.withScope((scope) => {
    scope.setTag('route', routeOf(req));
    scope.setTag('method', req.method);
    scope.setTag('status_code', String(statusCode));
    Sentry.captureException(err);
  });
}

function reportError(err) {
  if (!active) return;
  Sentry.captureException(err);
}

// Avant un process.exit : laisse le temps d'envoyer le rapport.
async function reportFatal(err) {
  if (!active) return;
  Sentry.captureException(err);
  await Sentry.flush(2000);
}

module.exports = { initErrorReporting, isActive, reportServerError, reportError, reportFatal };
