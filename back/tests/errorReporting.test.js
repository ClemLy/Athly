'use strict';

// Remontée des erreurs (#63) : nettoyage des rapports, activation conditionnelle
// et erreurs remontées. Le SDK est remplacé : aucun envoi réseau.
jest.mock('@sentry/node', () => {
  const scope = { setTag: jest.fn() };
  return {
    init: jest.fn(),
    captureException: jest.fn(),
    flush: jest.fn().mockResolvedValue(true),
    withScope: jest.fn((fn) => fn(scope)),
    linkedErrorsIntegration: jest.fn(() => ({ name: 'LinkedErrors' })),
    dedupeIntegration: jest.fn(() => ({ name: 'Dedupe' })),
    __scope: scope,
  };
});

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const app = require('../app');
const config = require('../config/env');
const User = require('../models/User');
const { scrubEvent, scrubText, cleanPath } = require('../utils/errorScrub');

// Rapport tel que le SDK le construit pour une requête Express.
const rawEvent = () => ({
  event_id: 'abc',
  timestamp: 1700000000,
  platform: 'node',
  level: 'error',
  release: '1.0.0',
  environment: 'recette',
  server_name: 'srv-interne-42',
  user: { id: '64b7f0c2a1b2c3d4e5f60718', email: 'jean.dupont@exemple.fr', username: 'JeanD', ip_address: '203.0.113.9' },
  request: {
    method: 'POST',
    url: 'https://api.exemple.fr/api/friends/64b7f0c2a1b2c3d4e5f60718/request?email=jean.dupont@exemple.fr',
    query_string: 'email=jean.dupont@exemple.fr',
    headers: { authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJpZCI6IjEifQ.signature', cookie: 'sid=secret', 'user-agent': 'x' },
    cookies: { sid: 'secret' },
    data: { email: 'jean.dupont@exemple.fr', password: 'MotDePasse123!', pseudo: 'JeanD' },
    env: { REMOTE_ADDR: '203.0.113.9' },
  },
  breadcrumbs: [{ category: 'console', message: 'login de jean.dupont@exemple.fr' }],
  extra: { body: { email: 'jean.dupont@exemple.fr' } },
  contexts: { os: { name: 'Linux' }, runtime: { name: 'node' } },
  tags: { route: '/api/friends/:id/request', method: 'POST', status_code: '500', autre: 'x' },
  exception: {
    values: [{
      type: 'MongoServerError',
      value: 'E11000 duplicate key error collection: athly.users index: email_1 dup key: { email: "jean.dupont@exemple.fr" }',
      stacktrace: {
        frames: [{
          filename: '/opt/render/project/src/back/services/auth.service.js',
          abs_path: '/opt/render/project/src/back/services/auth.service.js',
          function: 'register', lineno: 150, colno: 9, in_app: true,
          vars: { email: 'jean.dupont@exemple.fr' }, context_line: 'const x = 1;',
        }],
      },
    }],
  },
});

describe('Nettoyage des rapports d\'erreur (#63)', () => {
  it('retire les champs personnels et ne garde que le type, la pile, la route, la méthode et le statut', () => {
    const out = scrubEvent(rawEvent());
    const text = JSON.stringify(out);

    expect(out).not.toHaveProperty('user');
    expect(out).not.toHaveProperty('server_name');
    expect(out).not.toHaveProperty('breadcrumbs');
    expect(out).not.toHaveProperty('extra');
    expect(out).not.toHaveProperty('contexts');
    expect(out.request).toEqual({ method: 'POST', url: '/api/friends/:id/request' });
    expect(out.tags).toEqual({ route: '/api/friends/:id/request', method: 'POST', status_code: '500' });
    expect(out.release).toBe('1.0.0');
    expect(out.exception.values[0].type).toBe('MongoServerError');

    for (const secret of ['jean.dupont', 'JeanD', 'MotDePasse123', 'eyJhbGci', 'sid=secret', '203.0.113.9', '64b7f0c2a1b2c3d4e5f60718', 'srv-interne', '/opt/render']) {
      expect(text).not.toContain(secret);
    }
  });

  it('garde la pile avec un chemin relatif au projet et sans variables locales', () => {
    const [frame] = scrubEvent(rawEvent()).exception.values[0].stacktrace.frames;
    expect(frame).toEqual({ filename: 'back/services/auth.service.js', function: 'register', lineno: 150, colno: 9, in_app: true });
  });

  it('masque un e-mail dans un message d\'erreur', () => {
    expect(scrubText('Envoi impossible à jean.dupont@exemple.fr')).toBe('Envoi impossible à [email]');
  });

  it('masque la valeur d\'un champ d\'un doublon Mongo', () => {
    expect(scrubText('dup key: { pseudo: "JeanD" }')).toBe('dup key: { pseudo: [masqué] }');
  });

  it('masque un jeton Bearer, un JWT et une chaîne de connexion', () => {
    expect(scrubText('Authorization: Bearer abc.def.ghi')).not.toMatch(/abc\.def/);
    expect(scrubText('jeton eyJhbGciOiJIUzI1NiJ9.eyJpZCI6IjEifQ.sig')).toBe('jeton [jeton]');
    expect(scrubText('connexion mongodb+srv://u:p@cluster.exemple.net/athly refusée')).toBe('connexion [url] refusée');
  });

  it('masque une valeur rejetée par Mongoose, un identifiant et une adresse IP', () => {
    expect(scrubText('Cast to ObjectId failed for value "jean@exemple.fr" (type string) at path "_id"'))
      .toBe('Cast to ObjectId failed for value [masqué] (type string) at path "_id"');
    expect(scrubText('compte 64b7f0c2a1b2c3d4e5f60718 depuis 203.0.113.9 et ::1')).toBe('compte [id] depuis [ip] et [ip]');
  });

  it('ne touche pas à un message sans donnée personnelle', () => {
    expect(scrubText('Cannot read properties of undefined (reading \'x\') à 12:30:45')).toBe('Cannot read properties of undefined (reading \'x\') à 12:30:45');
  });

  it('retire l\'origine, les paramètres de requête et les identifiants d\'un chemin', () => {
    expect(cleanPath('https://exemple.fr/api/users/search?q=jean')).toBe('/api/users/search');
    expect(cleanPath('/api/workouts/64b7f0c2a1b2c3d4e5f60718?x=1#y')).toBe('/api/workouts/:id');
    expect(cleanPath('/api/friends/profile/Jean%231234')).toBe('/api/friends/profile/:id');
  });

  it('supporte un rapport sans exception ni requête', () => {
    expect(scrubEvent({ message: 'écrit à a@b.fr', user: { email: 'a@b.fr' } })).toEqual({ message: 'écrit à [email]' });
  });
});

describe('Activation et envoi (#63)', () => {
  let reporting;
  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    reporting = require('../utils/errorReporting');
  });

  it('n\'initialise rien sans SENTRY_DSN', () => {
    const SDK = require('@sentry/node');
    expect(reporting.initErrorReporting({})).toBe(false);
    expect(SDK.init).not.toHaveBeenCalled();
    reporting.reportServerError(new Error('x'), { method: 'GET', originalUrl: '/' });
    reporting.reportError(new Error('x'));
    expect(SDK.captureException).not.toHaveBeenCalled();
  });

  it('initialise avec SENTRY_DSN, sans donnée par défaut ni capture automatique', () => {
    const SDK = require('@sentry/node');
    expect(reporting.initErrorReporting({ SENTRY_DSN: 'https://cle@exemple.invalid/1', SENTRY_ENVIRONMENT: 'recette' })).toBe(true);
    const options = SDK.init.mock.calls[0][0];
    expect(options).toMatchObject({ sendDefaultPii: false, defaultIntegrations: false, environment: 'recette', maxBreadcrumbs: 0 });
    expect(options.release).toMatch(/^\d+\.\d+\.\d+/);
    expect(options.beforeSend(rawEvent())).toEqual(scrubEvent(rawEvent()));
    expect(options.beforeBreadcrumb()).toBeNull();
  });

  it('envoie une erreur serveur avec la route, la méthode et le statut', () => {
    const SDK = require('@sentry/node');
    reporting.initErrorReporting({ SENTRY_DSN: 'https://cle@exemple.invalid/1' });
    const err = new Error('boom');
    reporting.reportServerError(err, { method: 'PUT', baseUrl: '/api/users', route: { path: '/me/frame' } }, 500);
    expect(SDK.captureException).toHaveBeenCalledWith(err);
    expect(SDK.__scope.setTag).toHaveBeenCalledWith('route', '/api/users/me/frame');
    expect(SDK.__scope.setTag).toHaveBeenCalledWith('method', 'PUT');
    expect(SDK.__scope.setTag).toHaveBeenCalledWith('status_code', '500');
  });
});

describe('Gestionnaire d\'erreurs Express (#63)', () => {
  const reporting = require('../utils/errorReporting');
  let spy;
  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) await mongoose.connect(process.env.MONGO_URI);
    spy = jest.spyOn(reporting, 'reportServerError');
  });
  afterAll(async () => {
    spy.mockRestore();
    await User.deleteMany({});
    await mongoose.connection.close();
  });
  beforeEach(() => spy.mockClear());

  it('ne remonte pas un 401 ni un 404', async () => {
    expect((await request(app).get('/api/users/me')).statusCode).toBe(401);
    expect((await request(app).get('/api/introuvable')).statusCode).toBe(404);
    expect(spy).not.toHaveBeenCalled();
  });

  it('ne remonte pas une erreur de validation', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'pas-un-email' });
    expect(res.statusCode).toBe(400);
    expect(spy).not.toHaveBeenCalled();
  });

  describe('route de test', () => {
    const token = async () => {
      await User.deleteMany({});
      const user = await User.create({ pseudo: 'Testeur', name: 'Testeur', email: 'testeur@athly.fr', password: 'x', isVerified: true });
      return jwt.sign({ id: user._id.toString() }, config.jwtSecret, { expiresIn: '5m' });
    };

    it('lève une erreur inattendue : 500 sans détail, remontée une fois', async () => {
      const res = await request(app).post('/api/debug/error-test').set('Authorization', `Bearer ${await token()}`);
      expect(res.statusCode).toBe(500);
      expect(JSON.stringify(res.body)).not.toContain('Erreur de test');
      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.mock.calls[0][0].message).toBe('Erreur de test (#63)');
    });

    it('refuse un appel sans jeton', async () => {
      expect((await request(app).post('/api/debug/error-test')).statusCode).toBe(401);
      expect(spy).not.toHaveBeenCalled();
    });

    it('est introuvable en production', async () => {
      const previous = config.nodeEnv;
      config.nodeEnv = 'production';
      try {
        const res = await request(app).post('/api/debug/error-test').set('Authorization', `Bearer ${await token()}`);
        expect(res.statusCode).toBe(404);
        expect(spy).not.toHaveBeenCalled();
      } finally {
        config.nodeEnv = previous;
      }
    });
  });
});
