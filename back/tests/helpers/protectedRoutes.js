'use strict';

const path = require('path');

// Préfixe de montage de chaque routeur protégé (voir app.js).
const PREFIXES = {
  'user.routes.js':       '/api/users',
  'workout.routes.js':    '/api/workouts',
  'exercise.routes.js':   '/api/exercises',
  'friend.routes.js':     '/api/friends',
  'inventory.routes.js':  '/api/inventory',
  'groupStreak.routes.js': '/api/groups',
  'reward.routes.js':     '/api/rewards',
  'referral.routes.js':   '/api/referral',
  'activity.routes.js':   '/api/activity',
  'weight.routes.js':     '/api/weight',
  'workoutLobby.routes.js': '/api/lobby',
  'profile.routes.js':    '/api/profile',
  'cloud.routes.js':      '/api/cloud',
  'moderation.routes.js': '/api/moderation',
};
// Routes publiques ou fermées par ailleurs : voir auth.test.js et debugRoutesFermees.test.js.
const EXCLUDED = new Set(['auth.routes.js', 'debug.routes.js']);

/** Routes protégées lues dans les routeurs : [méthode, chemin avec ses paramètres]. */
const protectedRoutes = () => Object.entries(PREFIXES).flatMap(([file, prefix]) => {
  const router = require(path.join('../../routes', file));
  return router.stack
    .filter((layer) => layer.route)
    .flatMap(({ route }) => Object.keys(route.methods)
      .map((method) => [method, (prefix + route.path).replace(/\/$/, '')]));
});

module.exports = { PREFIXES, EXCLUDED, protectedRoutes };
