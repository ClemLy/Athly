'use strict';

// Envoi du code de vérification (#195) : avertissement quand l'envoi n'est pas
// configuré, cause lisible d'un échec, indicateur emailSent pour l'écran.

const request      = require('supertest');
const mongoose     = require('mongoose');
const app          = require('../app');
const User         = require('../models/User');
const emailService = require('../services/email.service');

const PASSWORD = 'Password123!';
const SMTP_VARS = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'];

// Charge le vrai service de courrier avec un nodemailer simulé : aucune
// connexion réseau, quelles que soient les variables lues dans .env.
function loadRealEmailService(env, { verifyError = null, sendError = null } = {}) {
  const saved = Object.fromEntries(SMTP_VARS.map((k) => [k, process.env[k]]));
  for (const k of SMTP_VARS) delete process.env[k];
  Object.assign(process.env, env);

  const transport = {
    verify: jest.fn((cb) => cb(verifyError)),
    sendMail: jest.fn(() => (sendError ? Promise.reject(sendError) : Promise.resolve({ messageId: 'x' }))),
  };
  const createTransport = jest.fn(() => transport);
  let service;
  try {
    jest.isolateModules(() => {
      jest.doMock('nodemailer', () => ({ createTransport }));
      service = jest.requireActual('../services/email.service');
    });
  } finally {
    jest.dontMock('nodemailer');
    for (const k of SMTP_VARS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  }
  return { service, transport, createTransport };
}

const FULL_ENV = {
  SMTP_HOST: 'hote.exemple.test',
  SMTP_USER: 'utilisateur-fictif',
  SMTP_PASS: 'cle-fictive-123',
};

async function minutePassed(email) {
  await User.updateOne({ email }, { lastCodeSentAt: new Date(Date.now() - 61 * 1000) });
}

describe('Courrier de vérification (#195)', () => {
  let warnSpy;
  let errorSpy;

  beforeEach(() => {
    warnSpy  = jest.spyOn(console, 'warn').mockImplementation(() => {});
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
    errorSpy.mockRestore();
  });

  describe('configuration du service de courrier', () => {
    it('liste les variables manquantes ou vides', () => {
      const { service } = loadRealEmailService(FULL_ENV);
      expect(service.missingSmtpVars({ SMTP_HOST: 'h', SMTP_USER: '', SMTP_PASS: '  ' }))
        .toEqual(['SMTP_USER', 'SMTP_PASS']);
      expect(service.missingSmtpVars(FULL_ENV)).toEqual([]);
    });

    it('avertit au démarrage sans afficher de valeur et n\'essaie aucun envoi', async () => {
      const { service, createTransport } = loadRealEmailService({ SMTP_HOST: 'hote.exemple.test' });

      expect(service.isConfigured()).toBe(false);
      expect(createTransport).not.toHaveBeenCalled();
      expect(warnSpy).toHaveBeenCalledTimes(1);
      const message = warnSpy.mock.calls[0].join(' ');
      expect(message).toMatch(/SMTP_USER, SMTP_PASS/);
      expect(message).not.toMatch(/SMTP_HOST/);
      expect(message).not.toMatch(/hote\.exemple\.test/);

      await expect(service.sendVerificationEmail('quelquun@athly.fr', '123456'))
        .rejects.toMatchObject({ code: 'EMAIL_NOT_CONFIGURED' });
    });

    it('nomme la cause quand le serveur d\'envoi refuse la connexion', () => {
      const err = Object.assign(new Error('Invalid login'), { code: 'EAUTH', responseCode: 535 });
      const { service } = loadRealEmailService(FULL_ENV, { verifyError: err });

      expect(service.isConfigured()).toBe(true);
      expect(warnSpy).not.toHaveBeenCalled();
      expect(errorSpy).toHaveBeenCalledTimes(1);
      const logged = JSON.stringify(errorSpy.mock.calls[0]);
      expect(logged).toMatch(/refuse l'utilisateur ou la clé/);
      expect(logged).not.toMatch(/cle-fictive-123|utilisateur-fictif/);
    });

    it('traduit les codes d\'erreur courants', () => {
      const { service } = loadRealEmailService(FULL_ENV);
      expect(service.describeSmtpError({ code: 'ETIMEDOUT' })).toMatch(/ne répond pas à temps/);
      expect(service.describeSmtpError({ code: 'EDNS' })).toMatch(/introuvable/);
      expect(service.describeSmtpError({ code: 'ECONNECTION' })).toMatch(/connexion impossible/);
      expect(service.describeSmtpError({ code: 'EENVELOPE' })).toMatch(/adresse/);
      expect(service.describeSmtpError({ code: 'AUTRE' })).toMatch(/cause inconnue/);
    });

    it('un envoi en échec n\'écrit pas l\'adresse du destinataire dans les journaux', async () => {
      const sendError = Object.assign(new Error('550 destinataire@athly.fr rejected'), {
        code: 'EENVELOPE', responseCode: 550, response: '550 destinataire@athly.fr rejected',
      });
      const { service } = loadRealEmailService(FULL_ENV, { sendError });

      await expect(service.sendVerificationEmail('destinataire@athly.fr', '123456')).rejects.toBe(sendError);
      const logged = JSON.stringify(errorSpy.mock.calls);
      expect(logged).toMatch(/adresse d'expéditeur ou de destination est refusée/);
      expect(logged).not.toMatch(/destinataire@athly\.fr/);
    });

    it('le courrier annonce une validité de 30 minutes', () => {
      const { service } = loadRealEmailService(FULL_ENV);
      const html = service.verificationTemplate('123456');
      expect(html).toMatch(/30&nbsp;minutes/);
      expect(html).not.toMatch(/10&nbsp;minutes/);
    });
  });

  describe('indicateur emailSent', () => {
    beforeAll(async () => {
      if (mongoose.connection.readyState === 0) {
        await mongoose.connect(process.env.MONGO_URI);
      }
    });

    beforeEach(async () => {
      await User.deleteMany({});
      jest.clearAllMocks();
      emailService.isConfigured.mockReturnValue(true);
    });

    afterAll(async () => {
      await User.deleteMany({});
      await mongoose.connection.close();
    });

    it('inscription : le code est valable 30 minutes', async () => {
      const before = Date.now();
      await request(app).post('/api/auth/register')
        .send({ pseudo: 'Trente', email: 'trente@athly.fr', password: PASSWORD });
      const user = await User.findOne({ email: 'trente@athly.fr' }).select('codeExpires');

      const ttl = user.codeExpires.getTime() - before;
      expect(ttl).toBeGreaterThan(29 * 60 * 1000);
      expect(ttl).toBeLessThanOrEqual(30 * 60 * 1000 + 5000);
    });

    it('inscription réussie : 201 avec emailSent vrai', async () => {
      const res = await request(app).post('/api/auth/register')
        .send({ pseudo: 'Envoye', email: 'envoye@athly.fr', password: PASSWORD });

      expect(res.statusCode).toBe(201);
      expect(res.body.emailSent).toBe(true);
    });

    it('inscription avec un envoi en échec : le compte est créé, 201 avec emailSent faux', async () => {
      emailService.sendVerificationEmail.mockRejectedValueOnce(new Error('panne'));

      const res = await request(app).post('/api/auth/register')
        .send({ pseudo: 'Echec', email: 'echec@athly.fr', password: PASSWORD });

      expect(res.statusCode).toBe(201);
      expect(res.body.message).toBe('Compte créé. Vérifie ta boîte mail.');
      expect(res.body.emailSent).toBe(false);
      expect(await User.exists({ email: 'echec@athly.fr' })).not.toBeNull();
    });

    it('renvoi : un compte en attente dont l\'envoi échoue reçoit emailSent faux', async () => {
      await request(app).post('/api/auth/register')
        .send({ pseudo: 'Renvoi', email: 'renvoi@athly.fr', password: PASSWORD });
      await minutePassed('renvoi@athly.fr');
      emailService.sendVerificationEmail.mockRejectedValueOnce(new Error('panne'));

      const res = await request(app).post('/api/auth/resend-verification').send({ email: 'renvoi@athly.fr' });

      expect(res.statusCode).toBe(200);
      expect(res.body.message).toBe("Si cette adresse a un compte en attente, un nouveau code vient d'être envoyé.");
      expect(res.body.emailSent).toBe(false);
    });

    it('renvoi réussi : même réponse que pour une adresse inconnue', async () => {
      await request(app).post('/api/auth/register')
        .send({ pseudo: 'Pareil', email: 'pareil@athly.fr', password: PASSWORD });
      await minutePassed('pareil@athly.fr');

      const known   = await request(app).post('/api/auth/resend-verification').send({ email: 'pareil@athly.fr' });
      const unknown = await request(app).post('/api/auth/resend-verification').send({ email: 'personne@athly.fr' });

      expect(known.statusCode).toBe(200);
      expect(unknown.statusCode).toBe(200);
      expect(known.body).toEqual(unknown.body);
      expect(unknown.body).not.toHaveProperty('emailSent');
      expect(emailService.sendVerificationEmail).toHaveBeenCalledTimes(2);
    });

    it('renvoi sans envoi configuré : emailSent faux pour toutes les adresses, aucun envoi', async () => {
      await request(app).post('/api/auth/register')
        .send({ pseudo: 'Config', email: 'config@athly.fr', password: PASSWORD });
      await minutePassed('config@athly.fr');
      jest.clearAllMocks();
      emailService.isConfigured.mockReturnValue(false);

      const known   = await request(app).post('/api/auth/resend-verification').send({ email: 'config@athly.fr' });
      const unknown = await request(app).post('/api/auth/resend-verification').send({ email: 'personne@athly.fr' });

      expect(known.statusCode).toBe(200);
      expect(known.body).toEqual(unknown.body);
      expect(unknown.body.emailSent).toBe(false);
      expect(emailService.sendVerificationEmail).not.toHaveBeenCalled();
    });

    it('connexion d\'un compte non vérifié avec un envoi en échec : 403 avec emailSent faux', async () => {
      await request(app).post('/api/auth/register')
        .send({ pseudo: 'NonVerif', email: 'nonverif@athly.fr', password: PASSWORD });
      await minutePassed('nonverif@athly.fr');
      emailService.sendVerificationEmail.mockRejectedValueOnce(new Error('panne'));

      const res = await request(app).post('/api/auth/login')
        .send({ email: 'nonverif@athly.fr', password: PASSWORD });

      expect(res.statusCode).toBe(403);
      expect(res.body.code).toBe('EMAIL_NOT_VERIFIED');
      expect(res.body.emailSent).toBe(false);
    });

    it('connexion d\'un compte non vérifié avec un envoi réussi : 403 sans indicateur', async () => {
      await request(app).post('/api/auth/register')
        .send({ pseudo: 'NonVerif2', email: 'nonverif2@athly.fr', password: PASSWORD });
      await minutePassed('nonverif2@athly.fr');

      const res = await request(app).post('/api/auth/login')
        .send({ email: 'nonverif2@athly.fr', password: PASSWORD });

      expect(res.statusCode).toBe(403);
      expect(res.body.code).toBe('EMAIL_NOT_VERIFIED');
      expect(res.body).not.toHaveProperty('emailSent');
    });
  });
});
