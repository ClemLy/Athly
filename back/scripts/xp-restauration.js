'use strict';

/**
 * Mesure l'XP d'un compte avant et après la synchronisation de son historique,
 * avec l'API de ce dossier et les fonctions de synchronisation de l'application.
 *
 *   node scripts/xp-restauration.js
 *     compte fictif dans une base en mémoire
 *   MONGO_COPIE_URI=mongodb://127.0.0.1:27017/athly_restore XP_EMAIL=... node scripts/xp-restauration.js
 *     compte réel d'une copie locale. Sans historique sauvegardé dans la base,
 *     celui du téléphone est approché par les séances du serveur et une entrée
 *     de complément qui atteint l'XP hors double comptage (xpFloor).
 *
 * Le compte est remis dans son état initial après chaque cas.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const Module = require('module');

const FRONT = path.resolve(__dirname, '../../front');
const LOCAL_URI = /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//;

// Charge un module de l'application (ESM) sans React Native.
function loadFrontModules() {
  const babel = require(path.join(FRONT, 'node_modules/@babel/core'));
  const preset = require.resolve(path.join(FRONT, 'node_modules/@babel/preset-env'));
  const load = Module._load;
  const compile = Module._extensions['.js'];
  Module._load = function (request, ...rest) {
    if (request === '@react-native-async-storage/async-storage') {
      return { __esModule: true, default: { getItem: async () => null, setItem: async () => {} } };
    }
    return load.call(this, request, ...rest);
  };
  Module._extensions['.js'] = function (module, filename) {
    if (!filename.startsWith(path.join(FRONT, 'src'))) return compile.call(this, module, filename);
    const { code } = babel.transformSync(fs.readFileSync(filename, 'utf8'), {
      filename, babelrc: false, configFile: false, presets: [[preset, { targets: { node: 'current' } }]],
    });
    return module._compile(code, filename);
  };
  return {
    ...require(path.join(FRONT, 'src/services/historyRecovery.service.js')),
    ...require(path.join(FRONT, 'src/services/cloudCollection.js')),
  };
}

async function main() {
  let uri = process.env.MONGO_COPIE_URI;
  let memory = null;
  if (uri && !LOCAL_URI.test(uri)) throw new Error('MONGO_COPIE_URI doit désigner une base sur 127.0.0.1');
  if (!uri) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memory = await MongoMemoryServer.create();
    uri = memory.getUri('athly-xp');
  }

  // Hors du dossier back : aucun fichier .env n'est lu.
  process.chdir(os.tmpdir());
  Object.assign(process.env, { NODE_ENV: 'test', MONGO_URI: uri, JWT_SECRET: crypto.randomBytes(48).toString('hex') });
  const emailPath = require.resolve('../services/email.service');
  require.cache[emailPath] = {
    id: emailPath, filename: emailPath, loaded: true,
    exports: { sendVerificationEmail: async () => {}, sendResetPasswordEmail: async () => {} },
  };

  const front = loadFrontModules();
  const mongoose = require('mongoose');
  const request = require('supertest');
  const jwt = require('jsonwebtoken');
  const app = require('../app');
  const User = require('../models/User');
  const Workout = require('../models/Workout');
  const CloudItem = require('../models/CloudItem');

  await mongoose.connect(uri);
  const user = process.env.XP_EMAIL
    ? await User.findOne({ email: process.env.XP_EMAIL.toLowerCase() })
    : await createSampleAccount(User, Workout);
  if (!user) throw new Error('Compte XP_EMAIL introuvable');

  const auth = { Authorization: `Bearer ${jwt.sign({ id: String(user._id) }, process.env.JWT_SECRET)}` };
  const api = async (method, url, body) => {
    const res = await request(app)[method](url).set(auth).send(body);
    if (res.status !== 200) throw new Error(`${method} ${url} : ${res.status} ${res.body.code || ''}`);
    return res.body;
  };
  const sync = async (ops) => {
    const puts = Object.values(ops).filter((o) => o.op === 'put').map((o) => o.item);
    const dels = Object.entries(ops).filter(([, o]) => o.op === 'del').map(([id]) => id);
    for (let i = 0; i < puts.length || (i === 0 && dels.length); i += 50) {
      await api('post', '/api/cloud/logs/sync', { puts: puts.slice(i, i + 50), dels: i === 0 ? dels : [] });
    }
  };
  const readXp = async () => (await User.findById(user._id).select('xp').lean()).xp;

  const initial = await User.collection.findOne({ _id: user._id });
  const items = await CloudItem.collection.find({ user: user._id }).toArray();
  const reset = async () => {
    await User.collection.replaceOne({ _id: user._id }, initial);
    await CloudItem.collection.deleteMany({ user: user._id });
    if (items.length) await CloudItem.collection.insertMany(items);
  };

  const history = await deviceHistory(front, api, user);
  await reset();
  const sessions = history.filter((l) => !l.type);
  const extras = history.filter((l) => l.type);
  const cases = [
    ['a. historique complet', history],
    ['b. partiel : la moitié la plus récente des séances', sessions.slice(0, Math.ceil(sessions.length / 2))],
    ['b bis. partiel : une seule petite entrée manque', extras.length ? history.filter((l) => l !== extras[0]) : sessions.slice(1)],
    ['c. nouvel appareil, sans historique', []],
  ];

  console.log(`compte : xp ${initial.xp}, ${history.length} entrées dans l'historique complet`);
  for (const [name, local] of cases) {
    const before = await readXp();
    const remote = await api('get', '/api/cloud/logs');
    const merged = front.mergeRemote(local, remote.items, {}, (l) => l.date);
    await sync(merged.backfill);
    const sent = await readXp();
    const recovery = await api('get', '/api/cloud/recovery');
    const next = front.planRecovery(merged.items, recovery.workouts, recovery.xpFloor, recovery.xpFloorAt);
    await sync(front.diffOps(merged.items, next));
    const after = await readXp();
    console.log(`${name} : avant ${before}, après envoi ${sent}, après récupération ${after}, écart final ${after - before}`);
    await reset();
  }

  // Compte fictif seulement : total produit par la version précédente. À chaque
  // séance, l'application envoie son total (le serveur garde le maximum), puis le
  // serveur ajoute sa propre XP de séance (100 + 5 par série).
  if (user.sampleHistory) {
    const workouts = await Workout.collection.find({ user: user._id }).toArray();
    let server = 0;
    let client = 0;
    let added = 0;
    for (const log of [...history].reverse()) {
      client += log.xpEarned;
      server = Math.max(server, client);
      if (log.type) continue;
      const xp = 100 + log.setsCompleted * 5;
      server += xp;
      added += xp;
      await Workout.collection.updateOne(
        { _id: new mongoose.Types.ObjectId(log.id.replace('log-device-', '')) },
        { $set: { xpEarned: xp, updatedAt: new Date('2026-08-01T12:00:00Z') } },
      );
    }
    await User.collection.updateOne({ _id: user._id }, { $set: { xp: server } });
    const legacy = await User.collection.findOne({ _id: user._id });
    const { xpFloor } = await api('get', '/api/cloud/recovery');
    console.log(`compte de la version précédente : xp ${server}, historique du téléphone ${client}, ajouts du serveur ${added}, xpFloor calculé ${xpFloor}`);
    for (const [name, local] of cases.filter(([n]) => !n.startsWith('b bis'))) {
      await User.collection.replaceOne({ _id: user._id }, legacy);
      await CloudItem.collection.deleteMany({ user: user._id });
      const merged = front.mergeRemote(local, [], {}, (l) => l.date);
      await sync(merged.backfill);
      const recovery = await api('get', '/api/cloud/recovery');
      await sync(front.diffOps(merged.items, front.planRecovery(merged.items, recovery.workouts, recovery.xpFloor, recovery.xpFloorAt)));
      console.log(`d. ${name.slice(3)} : avant ${server}, après récupération ${await readXp()}`);
    }
    await reset();
    await Workout.collection.deleteMany({ user: user._id });
    await Workout.collection.insertMany(workouts);
  }

  await mongoose.disconnect();
  if (memory) await memory.stop();
}

// Compte réel : séances du serveur, plus une entrée qui complète jusqu'à l'XP du compte.
async function deviceHistory(front, api, user) {
  if (user.sampleHistory) return user.sampleHistory;
  const saved = await api('get', '/api/cloud/logs');
  const savedLogs = saved.items.filter((i) => !i.deleted && i.data).map((i) => i.data)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  if (savedLogs.length) return savedLogs;
  const { workouts, xpFloor } = await api('get', '/api/cloud/recovery');
  const sessions = workouts.map((w) => ({ ...front.logFromServerWorkout(w), id: `log-device-${w.id}` }))
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  // L'application ne contient pas l'XP comptée deux fois : le complément vise xpFloor.
  const gap = Math.max(0, xpFloor - sessions.reduce((sum, l) => sum + l.xpEarned, 0));
  return [...sessions, {
    id: 'log-device-other', type: 'quest_reward', name: 'Complément', xpEarned: gap, exercises: [],
    date: new Date('2026-01-01T12:00:00Z').toISOString(),
  }];
}

// 12 séances et 6 récompenses de quêtes, toutes antérieures à la sauvegarde du compte.
async function createSampleAccount(User, Workout) {
  const front = loadFrontModules();
  const userId = new (require('mongoose').Types.ObjectId)();
  const day = (n) => new Date(Date.UTC(2026, 4, n, 18));
  const workouts = Array.from({ length: 12 }, (_, i) => ({
    _id: new (require('mongoose').Types.ObjectId)(), user: userId, name: 'Séance', status: 'finished',
    date: day(i * 2 + 1), completedAt: day(i * 2 + 1), updatedAt: day(i * 2 + 1), durationSeconds: 3600,
    exercises: [{ name: 'Développé couché', targetMuscle: 'Pectoraux',
      sets: Array.from({ length: 4 }, () => ({ weight: 80, reps: 10, completed: true })) }],
  }));
  const sessions = workouts.map((w) => ({
    ...front.logFromServerWorkout({ ...w, id: String(w._id), finishedAt: w.completedAt }), id: `log-device-${w._id}`,
  }));
  const quests = Array.from({ length: 6 }, (_, i) => ({
    id: `log-quest-${i}`, type: 'quest_reward', name: 'Quête', xpEarned: 150, exercises: [], date: day(i * 2 + 2).toISOString(),
  }));
  const history = [...sessions, ...quests].sort((a, b) => new Date(b.date) - new Date(a.date));
  const xp = history.reduce((sum, l) => sum + l.xpEarned, 0);

  await Workout.collection.insertMany(workouts);
  await User.collection.insertOne({
    _id: userId, username: 'CompteFictif', email: 'compte.fictif@example.test', isVerified: true,
    xp, level: 1, createdAt: new Date('2025-06-01T00:00:00Z'), updatedAt: new Date(),
  });
  const user = await User.findById(userId);
  user.sampleHistory = history;
  return user;
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
