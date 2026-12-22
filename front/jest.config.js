'use strict';

// Config Jest minimale pour tester les modules JS purs du front-end (data, utils).
// Utilise @babel/preset-env en mode Node pour transformer les ES modules
// sans déclencher les transforms React Native de babel-preset-expo.
module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/src/**/__tests__/**/*.test.js'],
  transform: {
    '^.+\\.js$': ['babel-jest', {
      // Sans babel.config.js : les valeurs de .env n'entrent pas dans les tests,
      // qui donnent le même résultat en local et en CI.
      configFile: false,
      presets: [['@babel/preset-env', { targets: { node: 'current' } }]],
    }],
  },
  // Forcer la transformation des fichiers du projet (pas des node_modules)
  transformIgnorePatterns: ['/node_modules/'],
  moduleFileExtensions: ['js'],
  testTimeout: 10000,
  // Mesure (npm run test:coverage) : le code sans interface. Les écrans, les
  // composants, les contextes et les hooks n'ont pas de test unitaire et ne sont
  // pas comptés.
  collectCoverageFrom: [
    'src/{api,constants,data,services,utils}/**/*.js',
    '!**/__tests__/**',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'html', 'json-summary'],
  coverageThreshold: {
    global: { statements: 85, branches: 70, functions: 85, lines: 85 },
  },
};
