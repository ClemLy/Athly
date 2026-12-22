'use strict';

// Construit la PWA avec l'adresse de l'API locale, dans e2e/.dist.
// Les valeurs de l'environnement passent avant celles de front/.env.
// --clear : Metro garde sinon l'adresse d'un build précédent.

const { execFileSync } = require('child_process');
const path = require('path');
const { API } = require('./adresses');

execFileSync('npx', ['expo', 'export', '--platform', 'web', '--clear', '--output-dir', path.join(__dirname, '.dist')], {
  cwd: path.join(__dirname, '..', 'front'),
  stdio: 'inherit',
  env: {
    ...process.env, NODE_ENV: 'production', EXPO_NO_TELEMETRY: '1',
    API_URL: `${API}/api`, APP_ENV: 'production', SENTRY_DSN: '', SUPPORT_EMAIL: '',
  },
});
