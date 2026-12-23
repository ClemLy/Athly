'use strict';

// Démarre une base en mémoire, l'API et les fichiers de la PWA construite.
// Aucun service externe : la base est créée au lancement et disparaît à l'arrêt.

const fs = require('fs');
const http = require('http');
const path = require('path');
const { API, APP, COMPTES, MOT_DE_PASSE, DEPART } = require('./adresses');

// Horloge commune : le test avance le temps ici et dans le navigateur, sans
// attendre la durée d'une vraie séance. Mongoose reconnaît le type par son nom.
const DateReelle = Date;
let avance = Date.parse(DEPART) - Date.now();
global.Date = class Date extends DateReelle {
  constructor(...args) { if (args.length) super(...args); else super(DateReelle.now() + avance); }

  static now() { return DateReelle.now() + avance; }
};

// Fixées avant de charger l'API : elles passent avant celles de back/.env.
Object.assign(process.env, {
  NODE_ENV: 'development', JWT_SECRET: 'fumee-secret-local-sans-valeur', JWT_EXPIRES_IN: '1d',
  MONGO_URI: 'remplacée-par-la-base-en-memoire',
  SMTP_HOST: '', SMTP_USER: '', SMTP_PASS: '', GOOGLE_CLIENT_IDS: '', GOOGLE_CLIENT_ID: '',
  SENTRY_DSN: '', CORS_ORIGINS: APP, PURGE_AUTO: '', ENABLE_DEBUG_ROUTES: 'false',
});

const BACK = path.join(__dirname, '..', 'back');
const DIST = path.join(__dirname, '.dist');
const depuisBack = (nom) => require(require.resolve(nom, { paths: [BACK] }));
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.ttf': 'font/ttf', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon',
};

function servirPwa(req, res) {
  const demande = path.join(DIST, path.normalize(decodeURIComponent(req.url.split('?')[0])));
  const existe = demande.startsWith(DIST) && fs.existsSync(demande) && fs.statSync(demande).isFile();
  const fichier = existe ? demande : path.join(DIST, 'index.html');
  res.setHeader('content-type', TYPES[path.extname(fichier)] || 'application/octet-stream');
  fs.createReadStream(fichier).pipe(res);
}

async function creerComptes() {
  const User = require(path.join(BACK, 'models/User'));
  const Friendship = require(path.join(BACK, 'models/Friendship'));
  const { xpForLevel } = require(path.join(BACK, 'utils/levelHelpers'));
  const xp = xpForLevel(11);
  const password = await depuisBack('bcrypt').hash(MOT_DE_PASSE, 4);
  const comptes = await User.create(Object.values(COMPTES).map((email, i) => ({
    pseudo: 'Fumee', discriminator: `000${i + 1}`, email, password,
    isVerified: true, hasCompletedOnboarding: true,
    // Niveau 11, à 10 minutes du premier coffre.
    xp, xpFloor: xp, level: 11, totalWorkoutMinutes: 110,
  })));
  const par = (email) => comptes.find((c) => c.email === email)._id;
  await Friendship.create({ requester: par(COMPTES.ami), recipient: par(COMPTES.multi), status: 'accepted' });
}

async function demarrer() {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error('PWA absente : lancer « npm run build » dans e2e/.');
  const { MongoMemoryServer } = depuisBack('mongodb-memory-server');
  const base = await MongoMemoryServer.create();
  process.env.MONGO_URI = base.getUri('fumee');

  const mongoose = depuisBack('mongoose');
  await mongoose.connect(process.env.MONGO_URI);
  const api = require(path.join(BACK, 'app'));
  await creerComptes();

  http.createServer((req, res) => {
    const saut = req.method === 'POST' && req.url.match(/^\/__horloge\/(\d+)$/);
    if (!saut) { api(req, res); return; }
    avance += Number(saut[1]) * 1000;
    res.end(new Date().toISOString());
  }).listen(new URL(API).port, '127.0.0.1');
  http.createServer(servirPwa).listen(new URL(APP).port, '127.0.0.1');

  const arreter = async () => { await mongoose.disconnect(); await base.stop(); process.exit(0); };
  process.on('SIGTERM', arreter);
  process.on('SIGINT', arreter);
}

demarrer().catch((err) => { console.error(err); process.exit(1); });
