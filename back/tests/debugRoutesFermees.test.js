'use strict';

const request     = require('supertest');
const mongoose    = require('mongoose');
const jwt         = require('jsonwebtoken');
const app         = require('../app');
const config      = require('../config/env');
const User        = require('../models/User');
const debugRoutes = require('../routes/debug.routes');

// Lues dans le routeur : une route ajoutée est testée sans modifier ce fichier.
const ROUTES = debugRoutes.stack
  .filter((couche) => couche.route)
  .flatMap(({ route }) => Object.keys(route.methods).map((methode) => [methode, `/api/debug${route.path}`]));

const CONFIGURATIONS_FERMEES = [
  ['NODE_ENV=production', { nodeEnv: 'production' }],
  ['hébergeur Render sans NODE_ENV=production', { nodeEnv: 'development', render: 'true' }],
];

describe('Routes /api/debug (#60)', () => {
  const origine = {
    nodeEnv: config.nodeEnv,
    render: process.env.RENDER,
    optIn: process.env.ENABLE_DEBUG_ROUTES,
  };
  let jeton;

  const remettre = (nom, valeur) => {
    if (valeur === undefined) delete process.env[nom];
    else process.env[nom] = valeur;
  };

  const configurer = ({ nodeEnv, render }) => {
    config.nodeEnv = nodeEnv;
    remettre('RENDER', render);
    remettre('ENABLE_DEBUG_ROUTES', undefined);
  };

  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
    const compte = await User.create({
      pseudo: 'RouteTest', email: 'routes@athly.test', password: 'Password123!', isVerified: true,
    });
    jeton = jwt.sign({ id: compte._id.toString() }, config.jwtSecret, { expiresIn: '5m' });
  });

  afterEach(() => {
    config.nodeEnv = origine.nodeEnv;
    remettre('RENDER', origine.render);
    remettre('ENABLE_DEBUG_ROUTES', origine.optIn);
  });

  afterAll(async () => {
    await User.deleteMany({});
    await mongoose.connection.close();
  });

  it('déclare 15 routes', () => {
    expect(ROUTES).toHaveLength(15);
  });

  // Témoin : hors production la route existe et demande un jeton, le 404 vient donc du verrou.
  it.each(ROUTES)('en développement, %s %s demande un jeton', async (methode, chemin) => {
    configurer({ nodeEnv: 'development' });
    const res = await request(app)[methode](chemin);
    expect(res.statusCode).toBe(401);
  });

  describe.each(CONFIGURATIONS_FERMEES)('%s', (_nom, reglage) => {
    it.each(ROUTES)('%s %s répond 404 sans jeton et avec un jeton valide', async (methode, chemin) => {
      configurer(reglage);
      const sansJeton = await request(app)[methode](chemin);
      const avecJeton = await request(app)[methode](chemin).set('Authorization', `Bearer ${jeton}`);

      for (const res of [sansJeton, avecJeton]) {
        expect(res.statusCode).toBe(404);
        expect(res.body.code).toBe('NOT_FOUND');
      }
    });
  });

  it('le jeton du test est accepté hors production', async () => {
    configurer({ nodeEnv: 'development' });
    const res = await request(app)
      .post('/api/debug/sync-level')
      .set('Authorization', `Bearer ${jeton}`)
      .send({ level: 2 });
    expect(res.statusCode).toBe(200);
  });
});
