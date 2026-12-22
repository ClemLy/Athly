'use strict';

// Limites des codes envoyés par courrier et des messages d'erreur de
// l'authentification. Chaque bloc correspond à un cas du cahier de recettes.

const request      = require('supertest');
const mongoose     = require('mongoose');
const app          = require('../app');
const User         = require('../models/User');
const emailService = require('../services/email.service');

const PASSWORD = 'Password123!';

function lastCodeSentTo(mockFn, email) {
  const calls = mockFn.mock.calls.filter(([to]) => to === email);
  return calls.length ? calls[calls.length - 1][1] : null;
}

function otherCode(code) {
  return code === '000000' ? '111111' : '000000';
}

// Le serveur n'envoie qu'un code par minute : on recule l'heure du dernier
// envoi au lieu d'attendre.
async function minutePassed(email) {
  await User.updateOne({ email }, { lastCodeSentAt: new Date(Date.now() - 61 * 1000) });
}

async function expireCode(email) {
  await User.updateOne({ email }, { codeExpires: new Date(Date.now() - 1000) });
}

async function register(pseudo, email) {
  await request(app).post('/api/auth/register').send({ pseudo, email, password: PASSWORD });
  return lastCodeSentTo(emailService.sendVerificationEmail, email);
}

describe('Codes et limites de l\'authentification', () => {
  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
  });

  beforeEach(async () => {
    await User.deleteMany({});
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await User.deleteMany({});
    await mongoose.connection.close();
  });

  describe('INS-02 : mot de passe sans chiffre', () => {
    it('refuse 8 caractères ou plus sans chiffre, avec un message lisible', async () => {
      const res = await request(app).post('/api/auth/register')
        .send({ pseudo: 'SansChiffre', email: 'sans.chiffre@athly.fr', password: 'motdepasse' });

      expect(res.statusCode).toBe(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
      expect(res.body.message).toBe('Le mot de passe doit contenir au moins une lettre et un chiffre.');
      expect(await User.exists({ email: 'sans.chiffre@athly.fr' })).toBeNull();
    });
  });

  describe('INS-05 : renvoi du code après la minute', () => {
    it('envoie un nouveau code qui remplace l\'ancien', async () => {
      const email = 'renvoi@athly.fr';
      const first = await register('Renvoi', email);
      await minutePassed(email);

      const res = await request(app).post('/api/auth/resend-verification').send({ email });
      expect(res.statusCode).toBe(200);

      const sent = emailService.sendVerificationEmail.mock.calls.filter(([to]) => to === email);
      expect(sent).toHaveLength(2);
      const second = sent[1][1];
      expect(second).toMatch(/^\d{6}$/);
      expect(second).not.toBe(first);

      const old = await request(app).post('/api/auth/verify-email').send({ email, code: first });
      expect(old.statusCode).toBe(400);
      expect(old.body.code).toBe('INVALID_CODE');

      const ok = await request(app).post('/api/auth/verify-email').send({ email, code: second });
      expect(ok.statusCode).toBe(200);
      expect(ok.body.token).toBeTruthy();
    });
  });

  describe('INS-06 : code de vérification expiré', () => {
    it('refuse le code expiré, puis accepte un nouveau code', async () => {
      const email = 'expire@athly.fr';
      const code = await register('Expire', email);
      await expireCode(email);

      const res = await request(app).post('/api/auth/verify-email').send({ email, code });
      expect(res.statusCode).toBe(400);
      expect(res.body.code).toBe('CODE_EXPIRED');
      expect(res.body.message).toBe('Ce code a expiré. Demande un nouveau code.');

      await minutePassed(email);
      await request(app).post('/api/auth/resend-verification').send({ email });
      const fresh = lastCodeSentTo(emailService.sendVerificationEmail, email);

      const ok = await request(app).post('/api/auth/verify-email').send({ email, code: fresh });
      expect(ok.statusCode).toBe(200);
    });
  });

  describe('INS-07 : 5 codes erronés', () => {
    it('refuse le 6e essai, même avec le bon code, et un nouveau code remet le compteur à zéro', async () => {
      const email = 'essais@athly.fr';
      const code = await register('Essais', email);
      const wrong = otherCode(code);

      for (let i = 1; i <= 5; i++) {
        const res = await request(app).post('/api/auth/verify-email').send({ email, code: wrong });
        expect(res.statusCode).toBe(400);
        expect(res.body.code).toBe('INVALID_CODE');
      }

      const sixth = await request(app).post('/api/auth/verify-email').send({ email, code });
      expect(sixth.statusCode).toBe(429);
      expect(sixth.body.code).toBe('TOO_MANY_ATTEMPTS');
      expect((await User.findOne({ email }).select('isVerified')).isVerified).toBe(false);

      await minutePassed(email);
      await request(app).post('/api/auth/resend-verification').send({ email });
      expect((await User.findOne({ email }).select('verifyAttempts')).verifyAttempts).toBe(0);

      const fresh = lastCodeSentTo(emailService.sendVerificationEmail, email);
      const again = await request(app).post('/api/auth/verify-email').send({ email, code: otherCode(fresh) });
      expect(again.statusCode).toBe(400);
      expect(again.body.message).toBe('Ce code n\'est pas le bon. Il te reste 4 essais.');

      const ok = await request(app).post('/api/auth/verify-email').send({ email, code: fresh });
      expect(ok.statusCode).toBe(200);
    });
  });

  describe('limites communes aux codes', () => {
    const PARCOURS = [
      ['vérification', '/api/auth/verify-email', {}],
      ['réinitialisation', '/api/auth/reset-password', { newPassword: 'NouveauMdp42' }],
    ];

    async function preparer(route, email) {
      let code = await register('Limites', email);
      if (route.endsWith('reset-password')) {
        await User.updateOne({ email }, { isVerified: true });
        await minutePassed(email);
        await request(app).post('/api/auth/forgot-password').send({ email });
        code = lastCodeSentTo(emailService.sendResetPasswordEmail, email);
      }
      return code;
    }

    it.each(PARCOURS)('%s : des essais simultanés ne dépassent pas la limite', async (_nom, route, extra) => {
      const email = 'simultanes@athly.fr';
      const wrong = otherCode(await preparer(route, email));

      const statuts = (await Promise.all(Array.from({ length: 12 }, () => (
        request(app).post(route).send({ email, code: wrong, ...extra })
      )))).map((r) => r.statusCode);

      expect(statuts.filter((s) => s === 400)).toHaveLength(5);
      expect(statuts.filter((s) => s === 429)).toHaveLength(7);
    });

    it.each(PARCOURS)('%s : la limite sur 24 heures tient malgré un nouveau code', async (_nom, route, extra) => {
      const email = 'journee@athly.fr';
      const code = await preparer(route, email);
      await User.updateOne({ email }, { codeAttempts: 20, codeAttemptsSince: new Date(), verifyAttempts: 0 });

      const bloque = await request(app).post(route).send({ email, code, ...extra });
      expect(bloque.statusCode).toBe(429);
      expect(bloque.body.code).toBe('TOO_MANY_ATTEMPTS');
      expect(bloque.body.message).toBe('Trop de codes erronés. Réessaie dans 24 heures.');

      await User.updateOne({ email }, { codeAttemptsSince: new Date(Date.now() - 24 * 60 * 60 * 1000 - 1000) });
      const ok = await request(app).post(route).send({ email, code, ...extra });
      expect(ok.statusCode).toBe(200);
      const user = await User.findOne({ email });
      expect([user.verifyAttempts, user.codeAttempts]).toEqual([0, 0]);
    });
  });

  describe('CON-02 : mot de passe erroné', () => {
    it('renvoie la même réponse que pour une adresse inconnue', async () => {
      const email = 'connu@athly.fr';
      await register('Connu', email);
      await User.updateOne({ email }, { isVerified: true });

      const wrongPassword = await request(app).post('/api/auth/login')
        .send({ email, password: 'Mauvais123' });
      const unknownEmail = await request(app).post('/api/auth/login')
        .send({ email: 'inconnu@athly.fr', password: 'Mauvais123' });

      expect(wrongPassword.statusCode).toBe(401);
      expect(unknownEmail.statusCode).toBe(wrongPassword.statusCode);
      expect(wrongPassword.body.code).toBe('INVALID_CREDENTIALS');
      expect(unknownEmail.body.code).toBe(wrongPassword.body.code);
      expect(unknownEmail.body.message).toBe(wrongPassword.body.message);
    });
  });

  describe('MDP-02 : code de réinitialisation expiré ou erroné', () => {
    const email = 'oubli@athly.fr';

    async function askResetCode() {
      await minutePassed(email);
      await request(app).post('/api/auth/forgot-password').send({ email });
      return lastCodeSentTo(emailService.sendResetPasswordEmail, email);
    }

    beforeEach(async () => {
      await register('Oubli', email);
      await User.updateOne({ email }, { isVerified: true });
    });

    it('refuse un code expiré, puis accepte un nouveau code', async () => {
      const code = await askResetCode();
      await expireCode(email);

      const res = await request(app).post('/api/auth/reset-password')
        .send({ email, code, newPassword: 'NouveauMdp42' });
      expect(res.statusCode).toBe(400);
      expect(res.body.code).toBe('CODE_EXPIRED');

      const fresh = await askResetCode();
      const ok = await request(app).post('/api/auth/reset-password')
        .send({ email, code: fresh, newPassword: 'NouveauMdp42' });
      expect(ok.statusCode).toBe(200);

      const login = await request(app).post('/api/auth/login')
        .send({ email, password: 'NouveauMdp42' });
      expect(login.statusCode).toBe(200);
    });

    it('refuse un code erroné sans changer le mot de passe, puis accepte le bon code', async () => {
      const code = await askResetCode();

      const res = await request(app).post('/api/auth/reset-password')
        .send({ email, code: otherCode(code), newPassword: 'NouveauMdp42' });
      expect(res.statusCode).toBe(400);
      expect(res.body.code).toBe('INVALID_CODE');
      expect(res.body.message).toBe('Ce code n\'est pas le bon. Il te reste 4 essais.');

      const oldLogin = await request(app).post('/api/auth/login').send({ email, password: PASSWORD });
      expect(oldLogin.statusCode).toBe(200);

      const ok = await request(app).post('/api/auth/reset-password')
        .send({ email, code, newPassword: 'NouveauMdp42' });
      expect(ok.statusCode).toBe(200);
    });
  });
});
