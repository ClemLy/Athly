import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Sentry from '@sentry/react';
import { SENTRY_DSN, APP_ENV } from '@env';
import { scrubEvent } from '../utils/errorScrub';

let active = false;

// Actif seulement sur le web et si SENTRY_DSN est définie : sinon rien n'est
// initialisé et les fonctions ci-dessous sont sans effet.
export function initErrorReporting() {
  if (active || Platform.OS !== 'web' || !SENTRY_DSN) return false;
  Sentry.init({
    dsn: SENTRY_DSN,
    environment: APP_ENV || 'production',
    release: Constants.expoConfig?.version,
    sendDefaultPii: false,
    // Erreurs non gérées et promesses rejetées seulement : pas de traçage, de
    // journaux, de clics ni de requêtes réseau.
    defaultIntegrations: false,
    integrations: [
      Sentry.globalHandlersIntegration(),
      Sentry.linkedErrorsIntegration(),
      Sentry.dedupeIntegration(),
    ],
    maxBreadcrumbs: 0,
    beforeBreadcrumb: () => null,
    beforeSend: scrubEvent,
  });
  active = true;
  return true;
}

export const isErrorReportingActive = () => active;

// Erreur de rendu attrapée par l'ErrorBoundary.
export function reportRenderError(error) {
  if (!active) return;
  Sentry.withScope((scope) => {
    scope.setTag('method', 'render');
    Sentry.captureException(error);
  });
}

// Outil de test : lève une erreur non gérée, que le gestionnaire global remonte.
// Retourne false quand la remontée n'est pas active.
export function triggerTestError() {
  if (!active) return false;
  setTimeout(() => { throw new Error('Erreur de test (#63), front'); }, 0);
  return true;
}
