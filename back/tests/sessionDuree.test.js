'use strict';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const app = require('../app');
const config = require('../config/env');
const User = require('../models/User');

const DAY = 86400;
const me = (token) => request(app).get('/api/users/me').set('Authorization', `Bearer ${token}`);

describe('Durée de la session (décision 0002)', () => {
  const configured = config.jwtExpires;
  let user;

  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) await mongoose.connect(process.env.MONGO_URI);
    await User.deleteMany({ email: 'session.duree@athly.fr' });
    user = await User.create({
      pseudo: 'SessionDuree', discriminator: '4821', email: 'session.duree@athly.fr',
      password: await bcrypt.hash('Password123!', 4), isVerified: true, referralCode: 'ATH-DUREE',
    });
  });

  afterEach(() => { config.jwtExpires = configured; });

  afterAll(async () => {
    await User.deleteOne({ _id: user._id });
    await mongoose.connection.close();
  });

  // Jeton de 7 jours émis il y a `age` secondes.
  const issuedAgo = (age) => {
    const iat = Math.floor(Date.now() / 1000) - age;
    return jwt.sign({ id: user._id.toString(), iat }, config.jwtSecret, { expiresIn: '7d' });
  };

  it.each([['1d', DAY], ['7d', 7 * DAY]])('la connexion donne un jeton de %s selon le réglage', async (setting, seconds) => {
    config.jwtExpires = setting;
    const res = await request(app).post('/api/auth/login')
      .send({ email: 'session.duree@athly.fr', password: 'Password123!' });
    expect(res.statusCode).toBe(200);
    const { iat, exp } = jwt.decode(res.body.token);
    expect(exp - iat).toBe(seconds);
  });

  it('un jeton de 7 jours est accepté le lendemain et le sixième jour', async () => {
    expect((await me(issuedAgo(DAY + 60))).statusCode).toBe(200);
    expect((await me(issuedAgo(6 * DAY))).statusCode).toBe(200);
  });

  it('il est refusé après 7 jours, avec le code de session expirée', async () => {
    const res = await me(issuedAgo(7 * DAY + 60));
    expect(res.statusCode).toBe(401);
    expect(res.body).toMatchObject({ success: false, code: 'SESSION_EXPIRED' });
  });
});
